-- AlterTable: ImportantDate 加 userId（创建人，null=家庭共享）
ALTER TABLE "important_dates" ADD COLUMN "userId" INTEGER;

-- CreateIndex
CREATE INDEX "important_dates_userId_idx" ON "important_dates"("userId");
