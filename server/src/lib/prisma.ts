import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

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
      }
    }
  }
  return next(params);
});
