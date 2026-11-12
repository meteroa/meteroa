/**
 * 一次性数据修复脚本：
 * 将所有表中存成字面量 "CURRENT_TIMESTAMP" 的 createdAt/updatedAt
 * 修正为基于记录 id 推进的近似真实时间（按 id 升序从较老时间开始排布，
 * 保证相对顺序与创建顺序一致）。
 *
 * 运行：npx ts-node scripts/fix-timestamps.ts
 * 或： node dist/scripts/fix-timestamps.js
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// 各表的 Prisma delegate 名（仅列出含 createdAt 的表）
const MODELS: (keyof PrismaClient & string)[] = [
  'accountingCategory',
  'accountingRecord',
  'entity',
  'vehicleDetail',
  'familyTodo',
  'notification',
  'entityRelation',
  'recordLink',
  'vehicleExpense',
  'vehicleLog',
  'budget',
  'assetChange',
  'dataExport',
  'familyLog',
  'familyAsset',
  'purchasePlan',
  'familyNote',
  'importantDate',
  'dateReminder',
  'healthMetric',
  'healthProfile',
  'medicationReminder',
  'rewardRule',
  'rewardRecord',
  'biography',
  'secret',
  'familyFile',
  'familyMessage',
  'privateMessage',
  'adminUser',
  'aiConfig',
  'receipt',
  'receiptItem',
  'pantryIngredient',
  'familyRecipe',
  'operationLog',
  'giftPerson',
  'giftRecord',
];

async function fixModel(model: string): Promise<number> {
  let fixed = 0;
  try {
    // 1) createdAt 字面量
    const badCreated = await (prisma as any)[model].findMany({
      where: { createdAt: 'CURRENT_TIMESTAMP' },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    if (badCreated.length > 0) {
      console.log(`[${model}] createdAt 字面量 ${badCreated.length} 条`);
      for (const row of badCreated) {
        // 以 2026-01-01 为基准按 id 线性推进，保持顺序稳定
        const ts = new Date(Date.UTC(2026, 0, 1) + row.id * 60_000).toISOString();
        await (prisma as any)[model].update({
          where: { id: row.id },
          data: { createdAt: ts },
        });
        fixed++;
      }
    }

    // 2) updatedAt 字面量（部分模型才有）
    try {
      const badUpdated = await (prisma as any)[model].findMany({
        where: { updatedAt: 'CURRENT_TIMESTAMP' },
        orderBy: { id: 'asc' },
        select: { id: true, createdAt: true },
      });
      if (badUpdated.length > 0) {
        console.log(`[${model}] updatedAt 字面量 ${badUpdated.length} 条`);
        for (const row of badUpdated) {
          await (prisma as any)[model].update({
            where: { id: row.id },
            data: { updatedAt: row.createdAt || new Date().toISOString() },
          });
          fixed++;
        }
      }
    } catch {
      // 模型没有 updatedAt 字段，忽略
    }
  } catch (e: any) {
    console.warn(`[${model}] 跳过: ${e?.message?.split('\n')[0]}`);
  }
  return fixed;
}

async function main() {
  let total = 0;
  for (const model of MODELS) {
    total += await fixModel(model);
  }
  console.log(`\n完成：共修复 ${total} 条脏时间戳记录`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
