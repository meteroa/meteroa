import { prisma } from '../lib/prisma';

export interface RecordLogParams {
  familyId?: number | null;
  operatorType: 'admin' | 'user' | 'system';
  operatorId?: number | null;
  operatorName?: string | null;
  module: string;
  action: string;
  description: string;
  ip?: string | null;
  userAgent?: string | null;
  status?: number;
  errorMsg?: string | null;
}

export interface LogQueryParams {
  page?: number;
  size?: number;
  keyword?: string;
  module?: string;
  action?: string;
  operatorType?: string;
  startDate?: string;
  endDate?: string;
  status?: number;
}

/**
 * 记录全局操作审计日志
 */
export async function recordOperationLog(params: RecordLogParams) {
  try {
    return await prisma.operationLog.create({
      data: {
        familyId: params.familyId ?? null,
        operatorType: params.operatorType,
        operatorId: params.operatorId ?? null,
        operatorName: params.operatorName ?? null,
        module: params.module,
        action: params.action,
        description: params.description,
        ip: params.ip ?? null,
        userAgent: params.userAgent ? params.userAgent.slice(0, 500) : null,
        status: params.status ?? 1,
        errorMsg: params.errorMsg ?? null,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    // 审计日志写入失败不应阻断主业务流程
    console.error('[OperationLog] 记录日志失败:', err);
    return null;
  }
}

/**
 * 分页查询操作日志
 */
export async function queryOperationLogs(params: LogQueryParams) {
  const page = Math.max(1, Number(params.page) || 1);
  const size = Math.max(1, Math.min(100, Number(params.size) || 20));
  const skip = (page - 1) * size;

  const where: any = {};

  if (params.module) {
    where.module = params.module;
  }
  if (params.action) {
    where.action = params.action;
  }
  if (params.operatorType) {
    where.operatorType = params.operatorType;
  }
  if (params.status !== undefined && !isNaN(Number(params.status))) {
    where.status = Number(params.status);
  }
  if (params.startDate || params.endDate) {
    where.createdAt = {};
    if (params.startDate) where.createdAt.gte = params.startDate;
    if (params.endDate) where.createdAt.lte = params.endDate + 'T23:59:59.999Z';
  }
  if (params.keyword) {
    const kw = params.keyword.trim();
    where.OR = [
      { description: { contains: kw } },
      { operatorName: { contains: kw } },
      { ip: { contains: kw } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.operationLog.count({ where }),
    prisma.operationLog.findMany({
      where,
      orderBy: { id: 'desc' },
      skip,
      take: size,
    }),
  ]);

  return {
    total,
    page,
    size,
    items,
  };
}

/**
 * 清理指定天数前的历史操作日志
 */
export async function clearOldOperationLogs(days: number = 90) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString();

  const res = await prisma.operationLog.deleteMany({
    where: {
      createdAt: { lt: cutoffStr },
    },
  });

  return res.count;
}
