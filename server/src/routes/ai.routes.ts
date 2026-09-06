import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { callChatCompletion, parseLooseJson, getAiConfig } from '../services/ai.service';
import { config } from '../config';

const router = Router();

// 简单内存限流：每用户每分钟 20 次
const rateBuckets = new Map<number, number[]>();
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(userId: number): boolean {
  const now = Date.now();
  const bucket = (rateBuckets.get(userId) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (bucket.length >= RATE_LIMIT) {
    rateBuckets.set(userId, bucket);
    return false;
  }
  bucket.push(now);
  rateBuckets.set(userId, bucket);
  return true;
}

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, 'No access to current family');
  }
  return currentFamilyId;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ── 意图执行器 ─────────────────────────────────────────────

async function resolveCategory(familyId: number, type: number, nameHint?: string) {
  const categories = await prisma.accountingCategory.findMany({
    where: { OR: [{ familyId }, { familyId: null }] },
  });
  const typed = categories.filter((c) => c.type === type);
  if (nameHint) {
    const exact = typed.find((c) => c.name === nameHint);
    if (exact) return exact;
    const fuzzy = typed.find((c) => nameHint.includes(c.name) || c.name.includes(nameHint));
    if (fuzzy) return fuzzy;
  }
  return (
    typed.find((c) => c.name === '其他') ||
    typed.find((c) => c.name === '餐饮') ||
    typed[0]
  );
}

function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[¥￥,，元]/g, ''));
    return isFinite(n) ? n : null;
  }
  return null;
}

function parseDate(v: unknown): string {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return todayStr();
}

async function sumAmounts(where: any): Promise<number> {
  const recs = await prisma.accountingRecord.findMany({ where, select: { amount: true } });
  return recs.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
}

interface Intent {
  action: string;
  params: Record<string, unknown>;
  reply: string;
}

async function executeAction(familyId: number, userId: number, user: AuthRequest['user'], intent: Intent) {
  const { action, params, reply } = intent;
  const detail: string | null = null;

  switch (action) {
    case 'create_accounting': {
      const amount = parseAmount(params.amount);
      if (!amount || amount <= 0) throw new AppError(422, '记账金额无效');
      const type = params.type === 1 || params.type === '1' ? 1 : 2;
      const category = await resolveCategory(familyId, type, params.category as string | undefined);
      if (!category) throw new AppError(422, '未找到可用的记账分类');
      const recordDate = parseDate(params.date);
      const record = await prisma.accountingRecord.create({
        data: {
          familyId,
          userId,
          type,
          categoryId: category.id,
          amount: String(amount),
          remark: (params.remark as string) || null,
          recordDate,
        },
      });
      return {
        reply,
        executed: {
          action,
          detail: `已记账：${category.name} ${type === 1 ? '+' : '-'}¥${amount.toFixed(2)}（${recordDate}）`,
          recordId: record.id,
        },
      };
    }

    case 'create_todo': {
      const title = String(params.title || '').trim();
      if (!title) throw new AppError(422, '任务标题无效');
      const dueDate = typeof params.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate) ? params.dueDate : null;
      const priority = [0, 1, 2].includes(Number(params.priority)) ? Number(params.priority) : 0;
      const todo = await prisma.familyTodo.create({
        data: {
          familyId,
          creatorId: userId,
          title,
          description: (params.description as string) || null,
          dueDate,
          status: 0,
          priority,
        },
      });
      return {
        reply,
        executed: {
          action,
          detail: `已创建任务：${title}${dueDate ? `（截止 ${dueDate}）` : ''}`,
          recordId: todo.id,
        },
      };
    }

    case 'create_event': {
      const title = String(params.title || '').trim();
      if (!title) throw new AppError(422, '事件标题无效');
      const logDate = parseDate(params.date);
      const log = await prisma.familyLog.create({
        data: {
          familyId,
          userId,
          title,
          content: (params.content as string) || null,
          logDate,
          logType: 'event',
        },
      });
      return {
        reply,
        executed: {
          action,
          detail: `已记录事件：${title}（${logDate}）`,
          recordId: log.id,
        },
      };
    }

    case 'create_date': {
      const title = String(params.title || '').trim();
      const dateStr = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : '';
      if (!title || !dateStr) throw new AppError(422, '日期标题或日期无效');
      const date = await prisma.importantDate.create({
        data: {
          familyId,
          title,
          date: dateStr,
          dateType: String(params.dateType || 'custom'),
          entityId: null,
          repeatYearly: params.repeatYearly === false ? 0 : 1,
          remindDays: Number.isInteger(params.remindDays) ? Number(params.remindDays) : 7,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
      return {
        reply,
        executed: {
          action,
          detail: `已记录重要日期：${title}（${dateStr}）`,
          recordId: date.id,
        },
      };
    }

    case 'query': {
      const queryType = String(params.queryType || '');
      const ym = typeof params.yearMonth === 'string' && /^\d{4}-\d{2}$/.test(params.yearMonth)
        ? params.yearMonth
        : currentMonth();
      const scope = params.scope === 'mine' ? 'mine' : 'family';
      const mineWhere = scope === 'mine' && user ? { userId: user.id } : {};
      const scopePrefix = scope === 'mine' ? '我的 ' : '';
      let result = '';

      if (queryType === 'monthly_spend') {
        const total = await sumAmounts({ familyId, type: 2, recordDate: { startsWith: ym }, ...mineWhere });
        result = `${scopePrefix}${ym} 支出合计 ¥${total.toFixed(2)}`;
      } else if (queryType === 'income') {
        const total = await sumAmounts({ familyId, type: 1, recordDate: { startsWith: ym }, ...mineWhere });
        result = `${scopePrefix}${ym} 收入合计 ¥${total.toFixed(2)}`;
      } else if (queryType === 'balance') {
        const income = await sumAmounts({ familyId, type: 1, recordDate: { startsWith: ym }, ...mineWhere });
        const expense = await sumAmounts({ familyId, type: 2, recordDate: { startsWith: ym }, ...mineWhere });
        result = `${scopePrefix}${ym} 结余 ¥${(income - expense).toFixed(2)}（收入 ¥${income.toFixed(2)}，支出 ¥${expense.toFixed(2)}）`;
      } else if (queryType === 'category_spend') {
        const category = await resolveCategory(familyId, 2, params.category as string | undefined);
        const total = await sumAmounts({ familyId, type: 2, categoryId: category?.id, recordDate: { startsWith: ym }, ...mineWhere });
        result = `${scopePrefix}${ym} ${category?.name || '该分类'} 支出 ¥${total.toFixed(2)}`;
      } else if (queryType === 'open_todos') {
        const todos = await prisma.familyTodo.findMany({
          where: { familyId, status: 0, ...(scope === 'mine' && user ? { assigneeId: user.id } : {}) },
          orderBy: { dueDate: 'asc' },
          take: 10,
        });
        result = todos.length
          ? `${scopePrefix}待办 ${todos.length} 项：${todos.map((t) => t.title + (t.dueDate ? `(${t.dueDate})` : '')).join('、')}`
          : `${scopePrefix}暂无待办任务 🎉`;
      } else if (queryType === 'recent_fuel') {
        const months = Math.max(1, Math.min(12, Number(params.months) || 1));
        const from = new Date();
        from.setMonth(from.getMonth() - months);
        const fromStr = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-01`;
        const fuels = await prisma.fuelRecord.findMany({
          where: { familyId, fuelDate: { gte: fromStr }, ...mineWhere },
          select: { actualAmount: true },
        });
        const total = fuels.reduce((s, r) => s + (parseFloat(r.actualAmount) || 0), 0);
        result = `${scopePrefix}最近 ${months} 个月加油合计 ¥${total.toFixed(2)}`;
      } else if (queryType === 'upcoming_dates') {
        const dates = await prisma.importantDate.findMany({ where: { familyId, ...mineWhere } });
        const today = todayStr();
        const up = dates
          .map((d) => {
            if (!d.repeatYearly) {
              if (d.date < today) return null;
              return { title: d.title, occ: d.date };
            }
            const md = d.date.slice(5);
            let occ = `${new Date().getFullYear()}-${md}`;
            if (occ < today) occ = `${new Date().getFullYear() + 1}-${md}`;
            return { title: d.title, occ };
          })
          .filter((x) => !!x)
          .sort((a, b) => (a!.occ < b!.occ ? -1 : 1))
          .slice(0, 8);
        result = up.length ? `即将到来的日子：${up.map((u) => `${u!.title}（${u!.occ}）`).join('、')}` : '还没有记录重要日期';
      } else if (queryType === 'my_health') {
        const metricType = String(params.metricType || 'blood_pressure');
        const metricLabel: Record<string, string> = { blood_pressure: '血压', weight: '体重', blood_sugar: '血糖', heart_rate: '心率', height: '身高' };
        const label = metricLabel[metricType] || metricType;
        if (!user || !user.personEntityId) {
          result = '尚未认领健康档案，请在健康页「我的健康」中选择你的档案';
        } else {
          const m = await prisma.healthMetric.findFirst({
            where: { entityId: user.personEntityId, metricType },
            orderBy: { recordDate: 'desc' },
          });
          result = m ? `我的最近${label}：${m.value}${m.unit || ''}（${m.recordDate}）` : `暂无我的${label}记录`;
        }
      } else {
        result = '暂不支持该查询';
      }

      return {
        reply,
        executed: { action, detail: result },
      };
    }

    default:
      // chat 或未知 action：仅返回文本回复
      return { reply, executed: null };
  }
}

// ── 路由 ───────────────────────────────────────────────────

// GET /api/ai/status - AI 配置状态（不返回密钥）
router.get(
  '/status',
  authMiddleware,
  asyncHandler(async (_req: AuthRequest, res) => {
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, model: ai.model, baseUrl: ai.baseUrl }));
  })
);

// POST /api/ai/chat - 自然语言 → 意图执行
router.post(
  '/chat',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    if (!checkRateLimit(user.id)) {
      throw new AppError(429, '请求过于频繁，请稍后再试');
    }
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { message } = req.body;
    if (!message || typeof message !== 'string' || !message.trim()) {
      throw new AppError(422, 'message is required');
    }

    // 构建上下文：家庭成员 + 记账类目
    const members = await prisma.familyMember.findMany({
      where: { familyId },
      include: { user: { select: { nickname: true } } },
    });
    const memberNames = members.map((m) => m.user?.nickname).filter(Boolean);
    const persons = await prisma.entity.findMany({
      where: { familyId, type: 'person', status: 1 },
      select: { name: true },
    });
    const categories = await prisma.accountingCategory.findMany({
      where: { OR: [{ familyId }, { familyId: null }] },
      orderBy: { type: 'asc' },
    });
    const incomeCats = categories.filter((c) => c.type === 1).map((c) => c.name).join('、');
    const expenseCats = categories.filter((c) => c.type === 2).map((c) => c.name).join('、');

    const system = [
      '你是"觅途家"家庭管理助手的意图解析器。根据用户消息，只返回一个 JSON 对象，不要任何额外文字。',
      'JSON 格式：{"action":"...","params":{...},"reply":"给用户的一句话回复"}',
      'action 可选值：',
      '- create_accounting 记账：params {type:1收入|2支出, amount:数字元, category:"类目名", remark?:"备注", date?:"YYYY-MM-DD默认今天"}',
      '- create_todo 创建待办：params {title, dueDate?:"YYYY-MM-DD", priority?:0普通|1高|2紧急}',
      '- create_event 记录家庭事件：params {title, date?:"YYYY-MM-DD默认今天", content?:描述}',
      '- create_date 记录重要日期：params {title, date:"YYYY-MM-DD", dateType?:"birthday|festival|anniversary|custom", repeatYearly?:bool, remindDays?:数字}',
      '- query 查询数据：params {queryType:"monthly_spend|income|balance|category_spend|open_todos|upcoming_dates|recent_fuel|my_health", yearMonth?:"YYYY-MM", category?:"类目名", months?:数字, scope?:"mine", metricType?:"blood_pressure|weight|blood_sugar|heart_rate|height"}。当用户问的是"我的/我个人/我自己"的数据时，必须设 scope="mine"（如"我的支出""我负责的待办"）。查"我的血压/体重/血糖/心率/身高"用 queryType="my_health" + metricType（无需 scope）',
      '- chat 寒暄或无需执行的动作：params {}',
      '约束：reply 用中文、口语化；无法从消息中推断的字段给合理默认。',
      `今天是 ${todayStr()}，当前月份 ${currentMonth()}。`,
      `家庭成员：${memberNames.join('、') || '无'}`,
      `收入类目：${incomeCats || '无'}`,
      `支出类目：${expenseCats || '无'}`,
    ].join('\n');

    const raw = await callChatCompletion({ system, user: message.trim(), temperature: 0.2 });
    const intent = parseLooseJson<Intent>(raw);
    if (!intent || typeof intent.action !== 'string') {
      res.json(success({ reply: raw || '抱歉，我没理解你的意思', executed: null }));
      return;
    }

    const result = await executeAction(familyId, user.id, user, intent);
    res.json(success(result));
  })
);

export default router;
