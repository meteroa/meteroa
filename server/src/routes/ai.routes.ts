import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { callChatCompletion, callVisionCompletion, parseLooseJson, getAiConfig } from '../services/ai.service';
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

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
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
  if (v === 'yesterday') return yesterdayStr();
  return todayStr();
}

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

// ── 通用数据查询引擎（沙箱只读查库 + familyId 强隔离） ───────

interface UniversalQuerySpec {
  table: string; // accounting_records, receipt_items, receipts, fuel_records, vehicle_logs, pantry_ingredients, family_todos, family_logs, important_dates, family_assets
  where?: Record<string, any>;
  dateRange?: { start?: string; end?: string; field?: string };
  orderBy?: { field: string; direction?: 'asc' | 'desc' };
  limit?: number;
  aggregate?: { type: 'sum' | 'count' | 'avg' | 'max' | 'min'; field?: string };
}

async function executeUniversalQuery(familyId: number, spec: UniversalQuerySpec) {
  const table = String(spec.table || '').toLowerCase().trim();
  const limit = Math.max(1, Math.min(100, Number(spec.limit) || 20));

  // 基础查询条件：严格注入 familyId
  const baseWhere: any = { familyId, ...(spec.where || {}) };

  // 日期范围过滤
  if (spec.dateRange) {
    const dateField = spec.dateRange.field || 'recordDate';
    const dateCondition: any = {};
    if (spec.dateRange.start) dateCondition.gte = spec.dateRange.start;
    if (spec.dateRange.end) dateCondition.lte = spec.dateRange.end;
    if (Object.keys(dateCondition).length > 0) {
      baseWhere[dateField] = dateCondition;
    }
  }

  const orderDirection = spec.orderBy?.direction === 'asc' ? 'asc' : 'desc';
  const orderField = spec.orderBy?.field;

  let rawList: any[] = [];

  switch (table) {
    case 'accounting_records':
    case 'accounting':
    case 'accountingrecord': {
      rawList = await prisma.accountingRecord.findMany({
        where: baseWhere,
        include: { category: { select: { name: true } } },
        orderBy: orderField ? { [orderField]: orderDirection } : { recordDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'receipt_items':
    case 'receiptitems':
    case 'receiptitem': {
      rawList = await prisma.receiptItem.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { purchaseDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'receipts':
    case 'receipt': {
      rawList = await prisma.receipt.findMany({
        where: baseWhere,
        include: { items: true },
        orderBy: orderField ? { [orderField]: orderDirection } : { purchaseDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'fuel_records':
    case 'fuel':
    case 'fuelrecord': {
      rawList = await prisma.fuelRecord.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { fuelDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'vehicle_logs':
    case 'vehiclelogs':
    case 'vehiclelog': {
      rawList = await prisma.vehicleLog.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { logDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'vehicle_expenses':
    case 'vehicleexpense': {
      rawList = await prisma.vehicleExpense.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { expenseDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'pantry_ingredients':
    case 'pantry':
    case 'pantryingredient': {
      rawList = await prisma.pantryIngredient.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { expireDate: 'asc' },
        take: limit,
      });
      break;
    }

    case 'family_todos':
    case 'todos':
    case 'todo':
    case 'familytodo': {
      rawList = await prisma.familyTodo.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { dueDate: 'asc' },
        take: limit,
      });
      break;
    }

    case 'family_logs':
    case 'logs':
    case 'events':
    case 'familylog': {
      rawList = await prisma.familyLog.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { logDate: 'desc' },
        take: limit,
      });
      break;
    }

    case 'important_dates':
    case 'dates':
    case 'importantdate': {
      rawList = await prisma.importantDate.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { date: 'asc' },
        take: limit,
      });
      break;
    }

    case 'family_assets':
    case 'assets':
    case 'familyasset': {
      rawList = await prisma.familyAsset.findMany({
        where: baseWhere,
        orderBy: orderField ? { [orderField]: orderDirection } : { id: 'desc' },
        take: limit,
      });
      break;
    }

    default:
      rawList = [];
  }

  // 聚合计算（可选）
  let aggregateResult: any = null;
  if (spec.aggregate) {
    const { type, field } = spec.aggregate;
    if (type === 'count') {
      aggregateResult = { count: rawList.length };
    } else if (field && ['sum', 'avg', 'max', 'min'].includes(type)) {
      const numbers = rawList
        .map((r) => parseFloat(r[field]))
        .filter((n) => typeof n === 'number' && !isNaN(n));
      if (type === 'sum') {
        const sum = numbers.reduce((a, b) => a + b, 0);
        aggregateResult = { sum: Math.round(sum * 100) / 100 };
      } else if (type === 'avg') {
        const avg = numbers.length > 0 ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;
        aggregateResult = { avg: Math.round(avg * 100) / 100 };
      } else if (type === 'max') {
        aggregateResult = { max: numbers.length > 0 ? Math.max(...numbers) : 0 };
      } else if (type === 'min') {
        aggregateResult = { min: numbers.length > 0 ? Math.min(...numbers) : 0 };
      }
    }
  }

  return {
    table,
    totalFetched: rawList.length,
    aggregate: aggregateResult,
    data: rawList,
  };
}

// ── 意图执行器 ─────────────────────────────────────────────

interface Intent {
  action: string;
  params: Record<string, unknown>;
  reply?: string;
}

async function executeAction(familyId: number, userId: number, user: AuthRequest['user'], intent: Intent, userMessage: string) {
  const { action, params } = intent;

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
        reply: intent.reply || `已为您记录账目：${category.name} ${type === 1 ? '+' : '-'}¥${amount.toFixed(2)}`,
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
        reply: intent.reply || `已为您创建待办任务：${title}`,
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
        reply: intent.reply || `已为您记录家庭事件：${title}`,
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
        reply: intent.reply || `已为您记录重要纪念日：${title}`,
        executed: {
          action,
          detail: `已记录重要日期：${title}（${dateStr}）`,
          recordId: date.id,
        },
      };
    }

    // 通用数据查询：执行真实沙箱查库，并回传给大模型做二次自然语言总结
    case 'data_query':
    case 'inspect_data':
    case 'query': {
      const querySpec: UniversalQuerySpec = {
        table: String(params.table || 'accounting_records'),
        where: (params.where as Record<string, any>) || undefined,
        dateRange: (params.dateRange as any) || undefined,
        orderBy: (params.orderBy as any) || undefined,
        limit: Number(params.limit) || 20,
        aggregate: (params.aggregate as any) || undefined,
      };

      const queryResult = await executeUniversalQuery(familyId, querySpec);

      // 二次推理：将查出的真实数据库记录发送给大模型，生成精准自然语言回答
      const stage2Prompt = [
        `用户原始提问：${userMessage}`,
        `系统安全查询数据库（表：${querySpec.table}）真实返回数据如下：`,
        JSON.stringify(queryResult, null, 2),
        '请扮演“觅途家”温和、专业、智能的家庭生活管家。',
        '依据上述客观事实回答用户的问题。如果有统计求和或对比，请明确给出结果并简要分析；如果查无数据，请委婉告知并给出建议。',
      ].join('\n');

      let finalReply = intent.reply || '';
      try {
        finalReply = await callChatCompletion({
          system: '你是觅途家家庭生活助手，请严格依据真实数据客观、生动地回答。',
          user: stage2Prompt,
          temperature: 0.3,
        });
      } catch {
        finalReply = intent.reply || `已为您查询到 ${queryResult.totalFetched} 条记录。`;
      }

      return {
        reply: finalReply,
        executed: {
          action: 'data_query',
          detail: `已查询【${querySpec.table}】共 ${queryResult.totalFetched} 项记录`,
        },
      };
    }

    default:
      return { reply: intent.reply || '你好，我是觅途家生活管家，有什么可以帮您？', executed: null };
  }
}

// ── 路由 ───────────────────────────────────────────────────

// GET /api/ai/status - AI 配置状态
router.get(
  '/status',
  authMiddleware,
  asyncHandler(async (_req: AuthRequest, res) => {
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, model: ai.model, baseUrl: ai.baseUrl }));
  })
);

// POST /api/ai/chat - 自然语言通用对话与安全数据查询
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

    // 注入上下文背景
    const categories = await prisma.accountingCategory.findMany({
      where: { OR: [{ familyId }, { familyId: null }] },
      select: { name: true, type: true },
    });
    const incomeCats = categories.filter((c) => c.type === 1).map((c) => c.name).join('、');
    const expenseCats = categories.filter((c) => c.type === 2).map((c) => c.name).join('、');

    const system = [
      '你是"觅途家"智能家庭生活助手的通用意图解析与数据调度器。',
      '请根据用户消息，只返回一个 JSON 对象，不要任何额外文字。',
      'JSON 结构：{"action":"...","params":{...},"reply":"简短初步回复"}',
      '可用 action：',
      '1. data_query (通用数据查询)：当用户询问任何关于历史账单、消费、最贵物品、小票、车辆行驶公里、加油统计、食材过期、待办、纪念日等问题时，使用此 action。',
      '   params 格式：{',
      '     "table": "accounting_records" | "receipt_items" | "receipts" | "fuel_records" | "vehicle_logs" | "vehicle_expenses" | "pantry_ingredients" | "family_todos" | "family_logs" | "important_dates",',
      '     "where": { 字段名: 值 }, // 如 { type: 2 } 或 { status: 0 }',
      '     "dateRange": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "field": "日期字段名如 recordDate/purchaseDate/fuelDate/expireDate" },',
      '     "orderBy": { "field": "字段名如 amount/actualPrice/expireDate", "direction": "desc" | "asc" },',
      '     "limit": 10,',
      '     "aggregate": { "type": "sum" | "count" | "avg" | "max" | "min", "field": "求和或求平均的数值字段名" }',
      '   }',
      '   示例映射：',
      '   - "昨天买的最贵的东西是什么" -> table: "receipt_items" (或 accounting_records), dateRange: { start: 昨天, end: 昨天, field: "purchaseDate" }, orderBy: { field: "actualPrice", direction: "desc" }, limit: 1',
      '   - "这个月车辆加了多少油，开了多少公里" -> 可先查 table: "fuel_records", dateRange: 当月, aggregate: { type: "sum", field: "volume" }',
      '   - "纯牛奶哪家超市最便宜" -> table: "receipt_items", where: { standardName: "纯牛奶" }, orderBy: { field: "actualPrice", direction: "asc" }',
      '   - "家里有哪些快过期的食材" -> table: "pantry_ingredients", where: { status: 0 }, dateRange: { start: 今天, end: 三天后, field: "expireDate" }, orderBy: { field: "expireDate", direction: "asc" }',
      '2. create_accounting (记账)：params {type:1收入|2支出, amount:数字元, category:"类目名", remark?:"备注", date?:"YYYY-MM-DD默认今天"}',
      '3. create_todo (创建待办)：params {title, dueDate?:"YYYY-MM-DD", priority?:0普通|1高|2紧急}',
      '4. create_event (记录家庭事件)：params {title, date?:"YYYY-MM-DD默认今天", content?:描述}',
      '5. create_date (记录重要日期)：params {title, date:"YYYY-MM-DD", repeatYearly?:bool}',
      '6. chat (日常寒暄)：params {}',
      `当前时间：今天是 ${todayStr()}，昨天是 ${yesterdayStr()}，当前月份是 ${currentMonth()}。`,
      `支出类目可选：${expenseCats}`,
      `收入类目可选：${incomeCats}`,
    ].join('\n');

    const raw = await callChatCompletion({ system, user: message.trim(), temperature: 0.2 });
    const intent = parseLooseJson<Intent>(raw);
    if (!intent || typeof intent.action !== 'string') {
      res.json(success({ reply: raw || '抱歉，我没理解您的意思', executed: null }));
      return;
    }

    const result = await executeAction(familyId, user.id, user, intent, message.trim());
    res.json(success(result));
  })
);

// ── 通用多模态视觉智能分发（拍照自动识别并录入对应事件） ─────
router.post(
  '/vision-intake',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    if (!checkRateLimit(user.id)) {
      throw new AppError(429, '请求过于频繁，请稍后再试');
    }
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const { imageUrl, imageBase64 } = req.body;
    const finalImage = imageUrl || imageBase64;
    if (!finalImage || typeof finalImage !== 'string') {
      throw new AppError(422, '请提供图片（URL 或 Base64）');
    }

    const system = [
      '你是一名全能家庭智能视觉生活助理。',
      '请仔细观察这张用户拍摄或上传的家庭照片，判断属于以下哪种类型并提取结构化字段：',
      '1. "receipt" (商超购物小票/发票/收银凭证)：',
      '   提取：storeName (商店超市名), purchaseDate (YYYY-MM-DD), totalAmount (纯数字字符串), items: [{ name, standardName, spec, quantity, unitPrice, actualPrice, discountType, unitCost, isIngredient (bool), pantryCategory, shelfLifeDays (number) }]',
      '2. "vehicle_dashboard" (车辆仪表盘/里程表/油表/续航显示)：',
      '   提取：currentMileage (纯数字公里数), fuelLevel (油量说明或百分比), remark (仪表盘状态提示)',
      '3. "fuel_record" (加油机屏幕/加油小票/油枪金额)：',
      '   提取：actualAmount (金额), volume (升数), unitPrice (油价), station (加油站名), fuelDate (YYYY-MM-DD)',
      '4. "family_moment" (家庭温馨生活照片/合影/萌宠日常/度假旅游/美食打卡)：',
      '   提取：title (生动简短的标题), content (一两句温馨优美的描述与回忆), tags (如["家庭生活","聚会"])',
      '5. "todo_note" (手写便签/任务清单/备忘便笺)：',
      '   提取：title (任务标题), description (任务说明), dueDate (截止日期 YYYY-MM-DD), priority (0普通|1高|2紧急)',
      '6. "food_ingredients" (生鲜果蔬/肉蛋奶/厨房食材实物拍照)：',
      '   提取：ingredients: [{ name (食材名), category (vegetable|meat|seafood|dairy|fruit|seasoning|staple), quantity (数量), unit (单位如个/斤/盒), shelfLifeDays (保质天数如3) }]',
      '务必只返回一个 JSON 对象，结构：{"detectedType":"...", "data":{...}, "summary":"给用户的一两句话温馨说明"}',
      `当前基准日期为：${todayStr()}`,
    ].join('\n');

    let raw: string;
    try {
      raw = await callVisionCompletion({
        system,
        userPrompt: '请分析这张照片并识别其类型与提取数据。',
        imageUrl: finalImage,
        temperature: 0.1,
      });
    } catch (err) {
      throw new AppError(502, `视觉识别失败: ${err instanceof Error ? err.message : 'AI 调用异常'}`);
    }

    const parsed = parseLooseJson<any>(raw);
    if (!parsed || !parsed.detectedType || !parsed.data) {
      throw new AppError(502, '图片内容未能成功识别，请确保主体清晰后重试');
    }

    const { detectedType, data: d, summary } = parsed;
    let autoSaved = false;
    let savedDetail: any = null;

    // 自动持久化或分流处理
    switch (detectedType) {
      case 'vehicle_dashboard': {
        const mileage = Number(d.currentMileage) || 0;
        let vehicle = await prisma.entity.findFirst({
          where: { familyId, type: 'vehicle', status: 1 },
        });
        if (!vehicle) {
          vehicle = await prisma.entity.create({
            data: {
              familyId,
              type: 'vehicle',
              name: '家庭爱车',
              ownerId: user.id,
              status: 1,
            },
          });
        }
        if (mileage > 0 && vehicle) {
          const log = await prisma.vehicleLog.create({
            data: {
              familyId,
              userId: user.id,
              entityId: vehicle.id,
              logDate: todayStr(),
              logType: 'mileage_update',
              title: '仪表盘拍照里程更新',
              mileage,
              content: `仪表盘拍照识别：当前总里程 ${mileage} km${d.fuelLevel ? `（油量/电量: ${d.fuelLevel}）` : ''}`,
            },
          });
          autoSaved = true;
          savedDetail = log;
        }
        break;
      }

      case 'fuel_record': {
        const amount = String(d.actualAmount || '0');
        let vehicle = await prisma.entity.findFirst({
          where: { familyId, type: 'vehicle', status: 1 },
        });
        if (!vehicle) {
          vehicle = await prisma.entity.create({
            data: {
              familyId,
              type: 'vehicle',
              name: '家庭爱车',
              ownerId: user.id,
              status: 1,
            },
          });
        }
        const fuel = await prisma.fuelRecord.create({
          data: {
            familyId,
            userId: user.id,
            entityId: vehicle.id,
            fuelDate: d.fuelDate && /^\d{4}-\d{2}-\d{2}$/.test(d.fuelDate) ? d.fuelDate : todayStr(),
            fuelTime: '12:00',
            mileage: 0,
            unitPrice: String(d.unitPrice || '0'),
            volume: String(d.volume || '0'),
            actualAmount: amount,
            station: d.station || null,
            remark: '加油凭证/小票拍照录入',
          },
        });
        autoSaved = true;
        savedDetail = fuel;
        break;
      }

      case 'family_moment': {
        const log = await prisma.familyLog.create({
          data: {
            familyId,
            userId: user.id,
            title: d.title || '美好生活瞬间',
            content: d.content || null,
            logDate: todayStr(),
            logType: 'event',
            pics: JSON.stringify([finalImage]),
          },
        });
        autoSaved = true;
        savedDetail = log;
        break;
      }

      case 'todo_note': {
        const todo = await prisma.familyTodo.create({
          data: {
            familyId,
            creatorId: user.id,
            title: d.title || '便签任务',
            description: d.description || null,
            dueDate: d.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(d.dueDate) ? d.dueDate : null,
            priority: Number(d.priority) || 0,
            status: 0,
          },
        });
        autoSaved = true;
        savedDetail = todo;
        break;
      }

      case 'food_ingredients': {
        const items = Array.isArray(d.ingredients) ? d.ingredients : [];
        const createdPantry = [];
        for (const item of items) {
          if (!item.name) continue;
          const shelfLife = Number(item.shelfLifeDays) > 0 ? Number(item.shelfLifeDays) : 3;
          const today = new Date();
          today.setDate(today.getDate() + shelfLife);
          const expire = today.toISOString().slice(0, 10);

          const ing = await prisma.pantryIngredient.create({
            data: {
              familyId,
              userId: user.id,
              name: String(item.name).trim(),
              category: String(item.category || 'vegetable'),
              quantity: String(item.quantity || '1'),
              unit: String(item.unit || '个'),
              purchaseDate: todayStr(),
              shelfLifeDays: shelfLife,
              expireDate: expire,
              storageType: 'refrigerated',
              status: 0,
            },
          });
          createdPantry.push(ing);
        }
        autoSaved = createdPantry.length > 0;
        savedDetail = createdPantry;
        break;
      }

      case 'receipt':
      default:
        // 小票默认返回结构化明细供前端核对卡片展示
        autoSaved = false;
        break;
    }

    res.json(
      success({
        detectedType,
        summary: summary || '已成功识别图片内容',
        autoSaved,
        savedDetail,
        data: d,
        imageUrl: finalImage,
      })
    );
  })
);

// ── 兼容保留旧版小票 OCR 接口 ──────────────────────────────
router.post(
  '/ocr-receipt',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { imageUrl, imageBase64 } = req.body;
    const finalImage = imageUrl || imageBase64;
    if (!finalImage) throw new AppError(422, '图片不能为空');

    const system = [
      '你是一名商业收据/购物小票 OCR 提取专家。',
      '提取 storeName, purchaseDate (YYYY-MM-DD), totalAmount, items: [{ name, standardName, spec, quantity, unitPrice, actualPrice, discountType, unitCost, isIngredient, pantryCategory, shelfLifeDays }]',
      '只返回标准 JSON 结构。',
      `当前日期：${todayStr()}`,
    ].join('\n');

    const raw = await callVisionCompletion({
      system,
      userPrompt: '识别小票并输出 JSON。',
      imageUrl: finalImage,
      temperature: 0.1,
    });
    const parsed = parseLooseJson<any>(raw);
    res.json(success(parsed));
  })
);

// ── 智能菜谱生成（临期食材优先组合） ─────────────────────────
router.post(
  '/generate-recipe',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    if (!checkRateLimit(user.id)) {
      throw new AppError(429, '请求过于频繁，请稍后再试');
    }
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const { servings = 2, taste = '家常清淡', mealType = '晚餐', specifiedIngredients } = req.body;

    const inStock = await prisma.pantryIngredient.findMany({
      where: { familyId, status: 0 },
      orderBy: { expireDate: 'asc' },
    });

    if (inStock.length === 0 && (!specifiedIngredients || specifiedIngredients.length === 0)) {
      throw new AppError(400, '当前家庭食材库暂无在库食材，请先从小票同步或手动添加食材');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const urgentList: string[] = []; // <= 3 天
    const normalList: string[] = [];

    for (const item of inStock) {
      const exp = new Date(item.expireDate);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const desc = `${item.name}(${item.quantity}${item.unit}，剩${daysLeft}天)`;
      if (daysLeft <= 3) {
        urgentList.push(desc);
      } else {
        normalList.push(desc);
      }
    }

    const system = [
      '你是一名拥有家庭营养师背景的智能家常菜大厨。',
      '你的首要原则是【避免食材浪费】，必须优先消耗濒危/即将过期的食材，结合其他在库食材搭配出美味营养的家常菜谱。',
      '只返回一个 JSON 对象，不要任何 Markdown 围栏或额外废话。',
      'JSON 格式：',
      '{',
      '  "title": "菜品名称（如：西红柿炖牛腩）",',
      '  "description": "介绍这道菜的亮点",',
      '  "cookingTime": "制作时长，如 25分钟",',
      '  "difficulty": "简单 | 中等 | 进阶",',
      '  "tags": ["快手菜", "下饭菜", "高蛋白", "消耗临期"],',
      '  "expiringIngredientsUsed": ["消耗了哪几样临期食材名称及数量"],',
      '  "ingredients": [',
      '    { "name": "食材名", "amount": "用量，如 2个 或 300g", "isExpiring": true或false }',
      '  ],',
      '  "missingCondiments": ["缺少的常备调料，如盐、生抽、蒜末、料酒"],',
      '  "steps": [',
      '    { "step": 1, "title": "处理食材", "desc": "..." }',
      '  ],',
      '  "tips": "大厨贴士"',
      '}',
    ].join('\n');

    const userPrompt = [
      `就餐人数：${servings} 人`,
      `口味偏好：${taste}`,
      `用餐类型：${mealType}`,
      urgentList.length > 0
        ? `【高优先级必用临期食材（必须优先搭配进去）】：\n${urgentList.join('、')}`
        : '【临期食材】：暂无特急临期食材',
      normalList.length > 0
        ? `【其他可在库搭配食材】：\n${normalList.join('、')}`
        : '【其他可在库食材】：无',
      specifiedIngredients ? `【用户特别指定想吃的食材】：${specifiedIngredients}` : '',
      '请依据上述食材，为家庭设计一道美味家常菜谱！',
    ].filter(Boolean).join('\n');

    let raw: string;
    try {
      raw = await callChatCompletion({
        system,
        user: userPrompt,
        temperature: 0.3,
      });
    } catch (err) {
      throw new AppError(502, `菜谱生成失败: ${err instanceof Error ? err.message : 'AI 服务异常'}`);
    }

    const recipe = parseLooseJson<any>(raw);
    if (!recipe || !recipe.title) {
      throw new AppError(502, '菜谱生成格式异常，请稍后重试');
    }

    res.json(success(recipe));
  })
);

export default router;
