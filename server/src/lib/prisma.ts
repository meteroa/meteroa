import { PrismaClient } from '@prisma/client';
import { config } from '../config';
import { logger } from '../utils/logger';

export const prisma = new PrismaClient();

/**
 * 启动时初始化 SQLite 工程基线 PRAGMA：
 * - foreign_keys = ON：强制外键约束生效
 * - busy_timeout：写入并发等待，避免瞬间 SQLITE_BUSY
 * - journal_mode：本地/同步盘默认 DELETE 防 -wal/-shm 冲突；Docker 生产默认 WAL 提升并发
 */
export async function initSqlitePragmas(): Promise<void> {
  const mode = config.sqlite.journalMode;
  const timeout = config.sqlite.busyTimeoutMs;
  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
  await prisma.$queryRawUnsafe(`PRAGMA busy_timeout = ${timeout};`);
  await prisma.$queryRawUnsafe(`PRAGMA journal_mode = ${mode};`);
  if (mode === 'WAL') {
    await prisma.$executeRawUnsafe('PRAGMA synchronous = NORMAL;');
  }
  logger.info({ journalMode: mode, busyTimeoutMs: timeout }, 'SQLite PRAGMA initialized');
}

/**
 * 启动期幂等自愈：清理历史遗留的字面量 "CURRENT_TIMESTAMP" 时间戳字符串
 * （旧版本未经过时间兜底中间件写入的数据在管理后台会被格式化成 "CURREN _TIMESTAMP"）。
 */
export async function repairLiteralTimestamps(): Promise<void> {
  try {
    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    );
    const now = new Date().toISOString();
    let repaired = 0;
    for (const { name } of tables) {
      if (!/^[A-Za-z0-9_]+$/.test(name)) continue;
      const cols = await prisma.$queryRawUnsafe<Array<{ name: string }>>(`PRAGMA table_info("${name}")`);
      for (const col of cols) {
        if (!/^(createdAt|updatedAt|joinedAt|created_at|updated_at|joined_at)$/.test(col.name)) continue;
        const affected = await prisma.$executeRawUnsafe(
          `UPDATE "${name}" SET "${col.name}" = ? WHERE "${col.name}" = 'CURRENT_TIMESTAMP'`,
          now
        );
        if (affected > 0) repaired += affected;
      }
    }
    if (repaired > 0) {
      logger.info({ repaired }, 'Repaired legacy literal CURRENT_TIMESTAMP values');
    }
  } catch (err) {
    logger.warn({ err }, 'repairLiteralTimestamps skipped');
  }
}

/**
 * 各模型拥有的时间戳字段（与 schema.prisma 同步维护）。
 * 注意：部分模型没有 createdAt（如 FamilyMember 只有 joinedAt），
 * 部分模型没有 updatedAt —— 注入前必须按此白名单匹配，否则 Prisma 会抛
 * "Unknown argument" 校验错误。
 */
const TIMESTAMP_FIELDS: Record<string, string[]> = {
  Entity: ['createdAt', 'updatedAt'],
  VehicleDetail: ['createdAt', 'updatedAt'],
  User: ['createdAt', 'updatedAt'],
  FamilyGroup: ['createdAt'],
  FamilyMember: ['joinedAt'],
  AccountingRecord: ['createdAt'],
  FuelRecord: ['createdAt'],
  FamilyTodo: ['createdAt', 'updatedAt'],
  Notification: ['createdAt'],
  EntityRelation: ['createdAt'],
  RecordLink: ['createdAt'],
  VehicleExpense: ['createdAt'],
  VehicleLog: ['createdAt'],
  Budget: ['createdAt', 'updatedAt'],
  AssetChange: ['createdAt'],
  DataExport: ['createdAt', 'updatedAt'],
  FamilyLog: ['createdAt', 'updatedAt'],
  FamilyAsset: ['createdAt', 'updatedAt'],
  PurchasePlan: ['createdAt', 'updatedAt'],
  FamilyNote: ['createdAt', 'updatedAt'],
  ModuleOrder: ['updatedAt'],
  ImportantDate: ['createdAt', 'updatedAt'],
  HealthMetric: ['createdAt'],
  MedicationReminder: ['createdAt'],
  RewardRule: ['createdAt'],
  RewardRecord: ['createdAt'],
  Biography: ['createdAt', 'updatedAt'],
  Secret: ['createdAt', 'updatedAt'],
  FamilyFile: ['createdAt'],
  FamilyMessage: ['createdAt'],
  PrivateMessage: ['createdAt'],
  AdminUser: ['createdAt', 'updatedAt'],
  AiConfig: ['updatedAt'],
  Receipt: ['createdAt', 'updatedAt'],
  ReceiptItem: ['createdAt'],
  PantryIngredient: ['createdAt', 'updatedAt'],
  FamilyRecipe: ['createdAt', 'updatedAt'],
  OperationLog: ['createdAt'],
  GiftPerson: ['createdAt', 'updatedAt'],
  GiftRecord: ['createdAt', 'updatedAt'],
  IdempotencyRecord: ['createdAt'],
};

/**
 * 全局时间戳兜底中间件。
 *
 * 背景：schema 中 createdAt/updatedAt 为 String 类型且默认值是字面量 "CURRENT_TIMESTAMP"，
 * 任何未显式传 createdAt 的 create 都会把该字符串原样写库，导致时间线排序错乱
 * （实测曾出现在 accounting_records / entities / family_assets 等表）。
 * 此中间件为所有 create/createMany 自动补齐缺失的时间戳（仅对白名单中确实存在的字段注入）。
 */
prisma.$use(async (params, next) => {
  if ((params.action === 'create' || params.action === 'createMany') && params.args?.data) {
    const allowed = params.model ? TIMESTAMP_FIELDS[params.model] : undefined;
    if (allowed) {
      const now = new Date().toISOString();
      const data = params.args.data;
      const rows: Record<string, unknown>[] = Array.isArray(data) ? data : [data];
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        if (allowed.includes('createdAt') && row.createdAt === undefined) {
          row.createdAt = now;
        }
        if (allowed.includes('updatedAt') && !('updatedAt' in row)) {
          row.updatedAt = now;
        }
        if (allowed.includes('joinedAt') && row.joinedAt === undefined) {
          row.joinedAt = now;
        }
      }
    }
  }
  return next(params);
});
