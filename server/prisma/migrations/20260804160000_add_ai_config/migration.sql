-- CreateTable: AI 大模型配置（运行时覆盖 .env）
CREATE TABLE "ai_configs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "baseUrl" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);
