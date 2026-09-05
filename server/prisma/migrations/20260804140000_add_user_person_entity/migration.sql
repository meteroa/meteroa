-- AlterTable: User 加 personEntityId（认领的 person 实体，"我的档案"）
ALTER TABLE "users" ADD COLUMN "personEntityId" INTEGER;
