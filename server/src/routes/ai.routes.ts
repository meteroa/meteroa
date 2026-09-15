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

<<<<<<< HEAD
  const TABLE_DATE_FIELDS: Record<string, string> = {
    fuel_records: 'fuelDate',
    fuel: 'fuelDate',
    fuelrecord: 'fuelDate',
    vehicle_logs: 'logDate',
    vehiclelogs: 'logDate',
    vehiclelog: 'logDate',
    vehicle_expenses: 'expenseDate',
    vehicleexpenses: 'expenseDate',
    vehicleexpense: 'expenseDate',
    receipt_items: 'purchaseDate',
    receiptitems: 'purchaseDate',
    receiptitem: 'purchaseDate',
    receipts: 'purchaseDate',
    receipt: 'purchaseDate',
    pantry_ingredients: 'expireDate',
    pantry: 'expireDate',
    pantryingredient: 'expireDate',
    family_todos: 'dueDate',
    todos: 'dueDate',
    todo: 'dueDate',
    familytodo: 'dueDate',
    family_logs: 'logDate',
    logs: 'logDate',
    events: 'logDate',
    familylog: 'logDate',
    important_dates: 'date',
    dates: 'date',
    importantdate: 'date',
    accounting_records: 'recordDate',
    accounting: 'recordDate',
    accountingrecord: 'recordDate',
  };

  // 日期范围过滤
  if (spec.dateRange) {
    const tableDefaultDateField = TABLE_DATE_FIELDS[table] || 'recordDate';
    let dateField = spec.dateRange.field;
    if (!dateField || ['date', 'recordDate', 'time', 'datetime', 'createdAt'].includes(dateField)) {
      dateField = tableDefaultDateField;
    }
=======
  // 日期范围过滤
  if (spec.dateRange) {
    const dateField = spec.dateRange.field || 'recordDate';
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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

<<<<<<< HEAD
  try {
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
          include: { entity: { select: { name: true, vehicleDetail: { select: { plate: true, brand: true, series: true } } } } },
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
          include: { entity: { select: { name: true, vehicleDetail: { select: { plate: true, brand: true, series: true } } } } },
          orderBy: orderField ? { [orderField]: orderDirection } : { logDate: 'desc' },
          take: limit,
        });
        break;
      }

      case 'vehicle_expenses':
      case 'vehicleexpenses':
      case 'vehicleexpense': {
        rawList = await prisma.vehicleExpense.findMany({
          where: baseWhere,
          include: { entity: { select: { name: true, vehicleDetail: { select: { plate: true, brand: true, series: true } } } } },
          orderBy: orderField ? { [orderField]: orderDirection } : { expenseDate: 'desc' },
          take: limit,
        });
        break;
      }
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465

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

<<<<<<< HEAD
      default:
        rawList = [];
    }
  } catch (queryErr) {
    console.warn(`executeUniversalQuery failed on table ${table} with spec:`, spec, queryErr);
    // 降级兜底：使用最简基础条件重新尝试
    try {
      if (['fuel_records', 'fuel', 'fuelrecord'].includes(table)) {
        rawList = await prisma.fuelRecord.findMany({ where: { familyId }, orderBy: { fuelDate: 'desc' }, take: limit });
      } else if (['accounting_records', 'accounting', 'accountingrecord'].includes(table)) {
        rawList = await prisma.accountingRecord.findMany({ where: { familyId }, orderBy: { recordDate: 'desc' }, take: limit });
      } else {
        rawList = [];
      }
    } catch {
      rawList = [];
    }
=======
    default:
      rawList = [];
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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

<<<<<<< HEAD
async function executeAction(
  familyId: number,
  userId: number,
  user: AuthRequest['user'],
  intent: Intent,
  userMessage: string,
  history?: Array<{ role: string; content: string }>
) {
=======
async function executeAction(familyId: number, userId: number, user: AuthRequest['user'], intent: Intent, userMessage: string) {
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
      const historySummary = history && history.length > 0
        ? `前序对话上下文：\n${history.slice(-4).map((h) => `${h.role === 'assistant' ? '助手' : '用户'}: ${h.content}`).join('\n')}\n---`
        : '';
      const stage2Prompt = [
        historySummary,
        `用户当前提问：${userMessage}`,
        `系统安全查询数据库（表：${querySpec.table}）真实返回数据如下：`,
        JSON.stringify(queryResult, null, 2),
        '请扮演“觅途家”温和、专业、智能的家庭生活管家。',
        '依据上述客观事实回答用户的问题。如果结合前序上下文，请保持回答连贯；如果有统计求和、均值、油耗对比，请明确给出结果并进行贴心分析；如果查无数据，请委婉告知并给出建议。',
      ].filter(Boolean).join('\n');
=======
      const stage2Prompt = [
        `用户原始提问：${userMessage}`,
        `系统安全查询数据库（表：${querySpec.table}）真实返回数据如下：`,
        JSON.stringify(queryResult, null, 2),
        '请扮演“觅途家”温和、专业、智能的家庭生活管家。',
        '依据上述客观事实回答用户的问题。如果有统计求和或对比，请明确给出结果并简要分析；如果查无数据，请委婉告知并给出建议。',
      ].join('\n');
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465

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
    const { message, history } = req.body;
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

    const historyPrompt = Array.isArray(history) && history.length > 0
      ? `前序对话上下文：\n${history.slice(-4).map((h: any) => `${h.role === 'assistant' ? '助手' : '用户'}: ${h.content}`).join('\n')}\n---`
      : '';

    const system = [
      '你是"觅途家"智能家庭生活助手的通用意图解析与数据调度器。',
<<<<<<< HEAD
      '请结合前序上下文与用户当前消息，只返回一个 JSON 对象，不要任何额外文字。',
      historyPrompt,
      'JSON 结构：{"action":"...","params":{...},"reply":"简短初步回复"}',
      '可用 action：',
      '1. data_query (通用数据查询)：当用户询问关于历史账单、消费、小票、车辆行驶公里、加油统计、百公里油耗、食材过期、待办、纪念日等问题时，使用此 action。',
      '   params 格式：{',
      '     "table": "accounting_records" | "receipt_items" | "receipts" | "fuel_records" | "vehicle_logs" | "vehicle_expenses" | "pantry_ingredients" | "family_todos" | "family_logs" | "important_dates",',
      '     "where": { 字段名: 值 }, // 如 { type: 2 } 或 { status: 0 }',
      '     "dateRange": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "field": "日期字段名" },',
      '     "orderBy": { "field": "字段名", "direction": "desc" | "asc" },',
      '     "limit": 10,',
      '     "aggregate": { "type": "sum" | "count" | "avg" | "max" | "min", "field": "求和或求平均的数值字段名" }',
      '   }',
      '   数据库核心表结构与字段参考字典（必须使用真实字段名）：',
      '   - fuel_records (车辆加油/充电记录): fuelDate(日期), mileage(当前里程数), volume(加油/充电升数或度数), unitPrice(单价), actualAmount(实付总金额), consumption(百公里油耗/能耗 L/100km或kWh/100km), isFullTank(是否满箱 0|1), station(站名), remark(备注)',
      '   - vehicle_expenses (车辆保养/保险/洗车等费用): expenseDate(日期), amount(金额), title(标题), expenseType(maintenance|insurance|parking|toll|wash|fine|tax|other), description(说明), mileage(当时里程)',
      '   - vehicle_logs (车辆日志/违章/年检): logDate(日期), logType(maintenance_detail|repair|insurance|inspection|violation|accident|custom), title(标题), content(说明), mileage(里程), meta(如违章罚款 {"fineAmount":200})',
      '   - accounting_records (家庭日常记账): recordDate(日期), type(1收入|2支出), amount(金额), remark(备注)',
      '   - receipt_items (购物小票明细): purchaseDate(日期), name(品名), standardName(标准名), actualPrice(价格), quantity(数量), storeName(超市名)',
      '   - pantry_ingredients (厨房食材库存): expireDate(过期日期), name(食材名), category(食材分类), quantity(数量), status(0在库|1已用完|2已过期)',
      '   - family_todos (家庭待办任务): dueDate(截止日期), title(任务标题), priority(0普通|1高|2紧急), status(0未完成|1已完成)',
      '   - important_dates (家庭重要纪念日): date(日期), title(纪念日标题), dateType(birthday|anniversary|memorial|custom)',
      '   示例映射：',
      '   - "车辆最近一个月百公里油耗" -> table: "fuel_records", dateRange: { start: 一个月前, end: 今天, field: "fuelDate" }, orderBy: { field: "fuelDate", direction: "desc" }, limit: 10',
      '   - "昨天买的最贵的东西是什么" -> table: "receipt_items", dateRange: { start: 昨天, end: 昨天, field: "purchaseDate" }, orderBy: { field: "actualPrice", direction: "desc" }, limit: 1',
      '   - "这个月车辆加了多少油" -> table: "fuel_records", dateRange: 当月, aggregate: { type: "sum", field: "volume" }',
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
      '2. create_accounting (记账)：params {type:1收入|2支出, amount:数字元, category:"类目名", remark?:"备注", date?:"YYYY-MM-DD默认今天"}',
      '3. create_todo (创建待办)：params {title, dueDate?:"YYYY-MM-DD", priority?:0普通|1高|2紧急}',
      '4. create_event (记录家庭事件)：params {title, date?:"YYYY-MM-DD默认今天", content?:描述}',
      '5. create_date (记录重要日期)：params {title, date:"YYYY-MM-DD", repeatYearly?:bool}',
<<<<<<< HEAD
      '6. chat (日常寒暄与建议)：params {}',
      `当前时间基准：今天是 ${todayStr()}，昨天是 ${yesterdayStr()}，当前月份是 ${currentMonth()}。`,
      `支出类目可选：${expenseCats}`,
      `收入类目可选：${incomeCats}`,
    ].filter(Boolean).join('\n');
=======
      '6. chat (日常寒暄)：params {}',
      `当前时间：今天是 ${todayStr()}，昨天是 ${yesterdayStr()}，当前月份是 ${currentMonth()}。`,
      `支出类目可选：${expenseCats}`,
      `收入类目可选：${incomeCats}`,
    ].join('\n');
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465

    const raw = await callChatCompletion({ system, user: message.trim(), temperature: 0.2 });
    const intent = parseLooseJson<Intent>(raw);
    if (!intent || typeof intent.action !== 'string') {
      res.json(success({ reply: raw || '抱歉，我没理解您的意思', executed: null }));
      return;
    }

<<<<<<< HEAD
    const result = await executeAction(familyId, user.id, user, intent, message.trim(), history);
    res.json(success(result));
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

// ── 智能推导食材分类与保质期天数 ──────────────────────────────
export function inferPantryCategoryAndShelfLife(name: string): { isIngredient: boolean; pantryCategory: string; shelfLifeDays: number } {
  const n = (name || '').trim().toLowerCase();

  // 1. 非食材/日用品
  if (/纸|巾|洗发|沐浴|牙膏|牙刷|洗衣|洗洁|香皂|清洁|电池|垃圾袋|塑料袋|保鲜袋|拖把|抹布|洗碗|工具/.test(n)) {
    return { isIngredient: false, pantryCategory: 'other', shelfLifeDays: 365 };
  }

  // 2. 蔬菜类（优先判定常见菜蔬瓜豆）
  if (/菜|西红柿|番茄|黄瓜|苦瓜|丝瓜|南瓜|冬瓜|玉米|土豆|洋葱|莲藕|生菜|油麦|油菜|白菜|菠菜|芹菜|西兰花|花菜|胡萝卜|萝卜|辣椒|青椒|尖椒|红椒|青豆|毛豆|四季豆|荷兰豆|豆角|扁豆|茄子|香菇|蘑菇|金针菇|菌|木耳|竹笋|芦笋|豆腐|豆皮|豆芽|海带|紫菜/.test(n)) {
    const isLeaf = /菜|菠菜|生菜|油麦|油菜|白菜/.test(n);
    return { isIngredient: true, pantryCategory: 'vegetable', shelfLifeDays: isLeaf ? 3 : 7 };
  }

  // 3. 蛋奶类（在肉禽前匹配，防止"鸡蛋"被"鸡"抢先匹配）
  if (/蛋|奶|酸奶|奶酪|乳|芝士|黄油|奶油/.test(n)) {
    if (/蛋卷|蛋糕|蛋挞|点心|饼干/.test(n)) {
      return { isIngredient: true, pantryCategory: 'staple', shelfLifeDays: 14 };
    }
    const isEgg = /蛋/.test(n);
    return { isIngredient: true, pantryCategory: 'dairy', shelfLifeDays: isEgg ? 30 : 7 };
  }

  // 4. 水产海鲜
  if (/鱼|虾|蟹|贝|蛤|蚝|鱿|鲍|海鲜|三文鱼|鳕鱼|带鱼|鲈鱼|鲫鱼|黄鱼|秋刀鱼|墨鱼|皮皮虾|基围虾|生蚝|花甲|扇贝/.test(n)) {
    return { isIngredient: true, pantryCategory: 'seafood', shelfLifeDays: 3 };
  }

  // 5. 肉禽类
  if (/肉|牛|羊|猪|鸡|鸭|鹅|排骨|龙骨|酥肉|火腿|培根|香肠|腊肉|肉丸|肉丝|肉馅|肉片|肉块|肉丁|卤肉|酱肉|烧肉|肘子|猪头|肥肠|鸭掌|鸡翅|鸡爪|牛腱|牛排|羊排|羊腿/.test(n)) {
    return { isIngredient: true, pantryCategory: 'meat', shelfLifeDays: 5 };
  }

  // 6. 水果类
  if (/苹果|香蕉|梨|橘|橙|西瓜|葡萄|桃|草莓|蓝莓|芒果|柠檬|猕猴桃|荔枝|龙眼|柚|樱桃|哈密瓜|菠萝|木瓜|火龙果|水果|椰子|榴莲|杨梅|枇杷/.test(n)) {
    return { isIngredient: true, pantryCategory: 'fruit', shelfLifeDays: 7 };
  }

  // 7. 调料葱姜蒜
  if (/盐|糖|酱油|生抽|老抽|料酒|香醋|陈醋|白醋|蚝油|豆瓣|芝麻油|老姜|生姜|姜|蒜|蒜仔|大蒜|香葱|大葱|小葱|胡椒|花椒|八角|桂皮|咖喱|鸡精|味精|十三香/.test(n)) {
    const isAlliums = /姜|蒜|葱/.test(n);
    return { isIngredient: true, pantryCategory: 'seasoning', shelfLifeDays: isAlliums ? 14 : 180 };
  }

  // 8. 粮油主食面点烘焙干货零食
  if (/米|面|粉|麦|油|馒头|包子|水饺|饺子|烧麦|手抓饼|饼|油条|面包|吐司|蛋糕|蛋挞|芝麻球|年糕|花生|瓜子|坚果|核桃|腰果|挂面|意面|粉丝|米线|点心|饼干/.test(n)) {
    const isFresh = /馒头|包子|烧麦|手抓饼|面包|蛋糕|蛋挞|芝麻球/.test(n);
    return { isIngredient: true, pantryCategory: 'staple', shelfLifeDays: isFresh ? 5 : 90 };
  }

  return { isIngredient: true, pantryCategory: 'vegetable', shelfLifeDays: 5 };
}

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
      '从图片中准确提取商店超市名称 storeName, 购买日期 purchaseDate (YYYY-MM-DD), 合计金额 totalAmount (数值类型或字符串), 以及商品明细 items。',
      '每个 item 包含以下字段：',
      '- name: 商品小票原名',
      '- standardName: 规范化商品通用名（如"广白菜"、"油麦菜"、"鲜猪肉"）',
      '- spec: 规格或计量单位（如"kg"、"份"、"20枚"、"袋"）',
      '- quantity: 数量或斤两（数值）',
      '- unitPrice: 标价或单价（数值）',
      '- actualPrice: 实付结算金额（数值）',
      '- discountType: 优惠说明（如"特价"、"立减"，无则留空）',
      '- unitCost: 折合单价说明',
      '- isIngredient: 布尔值，是否是生鲜果蔬/肉蛋奶/厨房食材（生鲜菜肉粮油为 true，非食品百货为 false）',
      '- pantryCategory: 食材分类，限 vegetable|meat|seafood|dairy|fruit|seasoning|staple|other',
      '- shelfLifeDays: 预估常温或冷藏保质期天数（整数，如绿叶菜3、鲜肉3、鸡蛋30、面点5）',
      '严格只返回标准 JSON 结构。',
      `当前日期：${todayStr()}`,
    ].join('\n');

    const raw = await callVisionCompletion({
      system,
      userPrompt: '识别小票并输出 JSON。',
      imageUrl: finalImage,
      temperature: 0.1,
    });
    const parsed = parseLooseJson<any>(raw);
    if (parsed && Array.isArray(parsed.items)) {
      parsed.items = parsed.items.map((it: any) => {
        const inf = inferPantryCategoryAndShelfLife(it.name || it.standardName || '');
        const finalCategory = (it.pantryCategory && it.pantryCategory !== 'vegetable')
          ? it.pantryCategory
          : inf.pantryCategory;
        const finalDays = (it.shelfLifeDays && Number(it.shelfLifeDays) !== 3)
          ? Number(it.shelfLifeDays)
          : inf.shelfLifeDays;
        const isIng = it.isIngredient !== undefined && it.isIngredient !== null ? !!it.isIngredient : inf.isIngredient;
        return {
          ...it,
          isIngredient: isIng,
          pantryCategory: finalCategory,
          shelfLifeDays: finalDays,
        };
      });
    }
    res.json(success(parsed));
  })
);

// ── 智能菜谱生成（按人数荤素搭配套餐，临期食材优先组合） ─────────────
const recipeGenDebounce = new Map<number, number>();

router.post(
  '/generate-recipe',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const now = Date.now();
    const lastTime = recipeGenDebounce.get(user.id) || 0;
    if (now - lastTime < 3000) {
      throw new AppError(429, '大厨正在精心搭配中，请稍候片刻...');
    }
    recipeGenDebounce.set(user.id, now);

    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const servings = Math.max(1, Math.min(8, Number(req.body.servings) || 2));
    const taste = req.body.taste || '家常清淡';
    const mealType = req.body.mealType || '晚餐';
    const specifiedIngredients = req.body.specifiedIngredients ? String(req.body.specifiedIngredients).trim() : '';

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
    const inStockNameSet = new Set<string>();

    for (const item of inStock) {
      inStockNameSet.add(item.name.trim().toLowerCase());
      const exp = new Date(item.expireDate);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const desc = `${item.name}(${item.quantity}${item.unit}，类别:${item.category}，剩${daysLeft}天)`;
      if (daysLeft <= 3) {
        urgentList.push(desc);
      } else {
        normalList.push(desc);
      }
    }

    // 菜品数量规则：菜的数量和人数一致或多一个
    const minDishes = servings === 1 ? 1 : servings;
    const maxDishes = servings + 1;

    const system = [
      '你是一名拥有家庭营养师背景的智能五星级家常菜大厨。',
      '【任务目标】',
      `用户家庭有 ${servings} 人就餐，用餐类型为【${mealType}】，口味偏好【${taste}】。请为用户设计一套完整的【今日家常食谱套餐】。`,
      '【硬性业务规则，必须严格执行】：',
      `1. 菜品数量：必须严格生成 ${minDishes} 道 或 ${maxDishes} 道菜（菜的数量和人数一致或多一个，绝不能只生成1道菜，除非只有1人就餐）！`,
      '2. 荤素搭配：整套食谱必须科学荤素平衡！必须合理组合荤菜（肉禽/水产/蛋奶）、素菜（绿叶时蔬/菌菇/瓜果）或清润靓汤，严禁全荤或全素！',
      '3. 在库主食材硬性要求：每个菜谱里必须要有至少一个主食材（主料）！',
      '   - 必须优先从【高优先级必用临期食材】和【在库食材】中挑选核心食材作为每道菜的主料。',
      '   - 必须在每道菜的 mainIngredient 字段明确写出该道菜使用的是哪一样在库食材名称。',
      '   - 如果菜谱需要用到食材库里没有的辅料调料（如生抽、蒜末、料酒、淀粉、甚至自备配菜辅料）完全没关系，请标记为自备调料/辅料。',
      '4. 菜名必须完整有食欲：每道菜必须具有明确响亮的中文菜品名（如"滑炒鲜牛肉片"、"蒜蓉油麦菜"、"番茄玉米排骨汤"），绝对不能无名字或留空！',
      '5. 仅返回一个标准 JSON 对象，不要任何 Markdown 标记或多余废话。',
      '',
      '【JSON 返回格式示例】：',
      '{',
      `  "mealTitle": "今日${taste}${servings}人${mealType}套餐",`,
      '  "summary": "荤素搭配与营养亮点说明",',
      `  "servings": ${servings},`,
      '  "expiringIngredientsUsed": ["鲜牛肉", "油麦菜"],',
      '  "dishes": [',
      '    {',
      '      "name": "菜品中文名（必须有，如：滑炒鲜牛肉片）",',
      '      "dishType": "荤菜 | 素菜 | 汤羹 | 主食点心",',
      '      "mainIngredient": "在库主食材名（如：鲜牛肉）",',
      '      "cookingTime": "制作时长（如：15分钟）",',
      '      "difficulty": "简单 | 中等",',
      '      "description": "菜品风味特色介绍",',
      '      "ingredients": [',
      '        { "name": "鲜牛肉", "amount": "0.3个", "isFromPantry": true, "isExpiring": true },',
      '        { "name": "生抽", "amount": "1勺", "isFromPantry": false, "isExpiring": false }',
      '      ],',
      '      "missingCondiments": ["生抽", "料酒", "淀粉"],',
      '      "steps": [',
      '        { "step": 1, "title": "处理食材", "desc": "步骤说明..." }',
      '      ],',
      '      "tips": "大厨贴士"',
      '    }',
      '  ]',
      '}',
    ].join('\n');

    const userPrompt = [
      `就餐人数：${servings} 人`,
      `口味偏好：${taste}`,
      `用餐类型：${mealType}`,
      urgentList.length > 0
        ? `【高优先级在库临期食材（必须优先安排进菜品主料）】：\n${urgentList.join('、')}`
        : '【临期食材】：暂无特急临期食材',
      normalList.length > 0
        ? `【其他在库可用食材】：\n${normalList.join('、')}`
        : '【其他在库食材】：无',
      specifiedIngredients ? `【用户特别指定想吃的食材】：${specifiedIngredients}` : '',
      `请严格生成 ${minDishes} 至 ${maxDishes} 道荤素搭配的今日食谱套餐，确保每道菜都有在库主食材与清晰菜名！`,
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

    const parsed = parseLooseJson<any>(raw);
    if (!parsed) {
      throw new AppError(502, 'AI 菜谱生成解析异常，请稍后重试');
    }

    // 结构归一化：提取 dishes 列表
    let dishes: any[] = [];
    if (Array.isArray(parsed.dishes) && parsed.dishes.length > 0) {
      dishes = parsed.dishes;
    } else if (Array.isArray(parsed) && parsed.length > 0) {
      dishes = parsed;
    } else if (parsed.recipes && Array.isArray(parsed.recipes)) {
      dishes = parsed.recipes;
    } else if (parsed.menu && Array.isArray(parsed.menu)) {
      dishes = parsed.menu;
    } else if (parsed.title || parsed.name) {
      // 兼容单菜回退
      dishes = [parsed];
    }

    if (dishes.length === 0) {
      throw new AppError(502, '未能生成有效的菜品列表，请稍后重试');
    }

    // 逐道菜校验、修复与补全
    const normalizedDishes = dishes.map((d: any, index: number) => {
      // 菜名保障：绝对不能无名字
      const name = (d.name || d.title || d.dishName || d.recipeName || '').trim() ||
        (d.mainIngredient ? `家常${d.mainIngredient}` : `精选家常菜${index + 1}`);

      // 主食材保障
      let mainIng = (d.mainIngredient || d.mainIngredientFromPantry || '').trim();
      if (!mainIng && Array.isArray(d.ingredients)) {
        const found = d.ingredients.find((ing: any) =>
          ing.isFromPantry || (ing.name && inStockNameSet.has(String(ing.name).trim().toLowerCase()))
        );
        if (found) mainIng = found.name;
      }
      if (!mainIng && inStock.length > 0) {
        mainIng = inStock[index % inStock.length].name;
      }

      // 用料清单规范化
      const ingredients = Array.isArray(d.ingredients) ? d.ingredients.map((ing: any) => {
        const ingName = String(ing.name || '').trim();
        const fromPantry = ing.isFromPantry !== undefined
          ? !!ing.isFromPantry
          : (ingName && inStockNameSet.has(ingName.toLowerCase()));
        return {
          name: ingName || '辅助食材',
          amount: String(ing.amount || '适量'),
          isFromPantry: fromPantry,
          isExpiring: !!ing.isExpiring,
        };
      }) : [];

      // 步骤规范化
      const steps = Array.isArray(d.steps) ? d.steps.map((st: any, sIdx: number) => ({
        step: st.step || sIdx + 1,
        title: st.title || `步骤 ${sIdx + 1}`,
        desc: st.desc || st.description || String(st),
      })) : [{ step: 1, title: '下锅烹制', desc: '按常规家常做法炒制入味即可。' }];

      return {
        id: index + 1,
        name,
        title: name,
        dishType: d.dishType || (index === 0 ? '荤菜' : '素菜'),
        mainIngredient: mainIng,
        cookingTime: d.cookingTime || '20分钟',
        difficulty: d.difficulty || '简单',
        description: d.description || `以在库食材${mainIng}精心制作的美味家常菜。`,
        tags: Array.isArray(d.tags) && d.tags.length > 0 ? d.tags : [d.dishType || '家常菜', '营养健康'],
        ingredients,
        missingCondiments: Array.isArray(d.missingCondiments) ? d.missingCondiments : [],
        steps,
        tips: d.tips || '大火快炒锁住鲜甜，调味适度保持原汁原味。',
      };
    });

    // 统计已优先消耗的在库临期食材
    const usedExpiringSet = new Set<string>();
    normalizedDishes.forEach((d) => {
      d.ingredients.forEach((ing: any) => {
        if (ing.isExpiring || (ing.isFromPantry && urgentList.some((u) => u.includes(ing.name)))) {
          usedExpiringSet.add(ing.name);
        }
      });
      if (d.mainIngredient && urgentList.some((u) => u.includes(d.mainIngredient))) {
        usedExpiringSet.add(d.mainIngredient);
      }
    });

    // 汇集全部所需食材
    const allIngredientsMap = new Map<string, any>();
    normalizedDishes.forEach((d) => {
      d.ingredients.forEach((ing: any) => {
        if (!allIngredientsMap.has(ing.name)) {
          allIngredientsMap.set(ing.name, { ...ing });
        }
      });
    });

    const mealTitle = (parsed.mealTitle || parsed.title || `今日${taste}${servings}人${mealType}食谱`).trim();
    const summary = parsed.summary || parsed.description ||
      `为你量身定制的 ${servings} 人食谱，共 ${normalizedDishes.length} 道菜，荤素均衡搭配，优先消化食材库临期生鲜。`;

    const result = {
      mealTitle,
      title: mealTitle, // 兼容前端旧标题字段
      summary,
      description: summary,
      servings,
      taste,
      mealType,
      expiringIngredientsUsed: Array.from(usedExpiringSet),
      dishes: normalizedDishes,
      ingredients: Array.from(allIngredientsMap.values()),
      steps: normalizedDishes[0]?.steps || [],
      cookingTime: normalizedDishes[0]?.cookingTime || '25分钟',
      difficulty: normalizedDishes[0]?.difficulty || '简单',
      tips: normalizedDishes.map((d) => `${d.name}: ${d.tips}`).join('； '),
    };

=======
    const result = await executeAction(familyId, user.id, user, intent, message.trim());
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
