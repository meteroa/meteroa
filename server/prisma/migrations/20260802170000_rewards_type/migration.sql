-- AlterTable: reward_rules 增加类型字段 (add 添加 / consume 消耗)
ALTER TABLE "reward_rules" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'add';

-- AlterTable: reward_records 增加类型与关联规则字段
ALTER TABLE "reward_records" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'add';
ALTER TABLE "reward_records" ADD COLUMN "ruleId" INTEGER;

-- CreateIndex
CREATE INDEX "reward_records_ruleId_idx" ON "reward_records"("ruleId");
