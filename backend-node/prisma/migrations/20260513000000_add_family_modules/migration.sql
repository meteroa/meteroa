-- CreateTable
CREATE TABLE "family_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "logDate" TEXT NOT NULL,
    "logType" TEXT NOT NULL DEFAULT 'general',
    "pics" TEXT,
    "entityId" INTEGER,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_logs_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_logs_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "family_assets" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "assetType" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "purchaseDate" TEXT,
    "location" TEXT,
    "description" TEXT,
    "pics" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_assets_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_assets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_family_todos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "creatorId" INTEGER NOT NULL,
    "assigneeId" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TEXT,
    "status" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TEXT,
    "entityId" INTEGER,
    "reminderTime" TEXT,
    "reminderSent" INTEGER NOT NULL DEFAULT 0,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_todos_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_todos_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_todos_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "family_todos_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_family_todos" ("assigneeId", "completedAt", "createdAt", "creatorId", "description", "dueDate", "entityId", "familyId", "id", "status", "title", "updatedAt") SELECT "assigneeId", "completedAt", "createdAt", "creatorId", "description", "dueDate", "entityId", "familyId", "id", "status", "title", "updatedAt" FROM "family_todos";
DROP TABLE "family_todos";
ALTER TABLE "new_family_todos" RENAME TO "family_todos";
CREATE INDEX "family_todos_entityId_idx" ON "family_todos"("entityId");
CREATE INDEX "family_todos_reminderTime_idx" ON "family_todos"("reminderTime");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "family_logs_familyId_idx" ON "family_logs"("familyId");
CREATE INDEX "family_logs_logDate_idx" ON "family_logs"("logDate");
CREATE INDEX "family_logs_logType_idx" ON "family_logs"("logType");

-- CreateIndex
CREATE INDEX "family_assets_familyId_idx" ON "family_assets"("familyId");
CREATE INDEX "family_assets_assetType_idx" ON "family_assets"("assetType");
CREATE INDEX "family_assets_status_idx" ON "family_assets"("status");