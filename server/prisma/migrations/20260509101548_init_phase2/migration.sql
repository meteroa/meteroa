-- CreateTable
CREATE TABLE "assets" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'cash',
    "balance" TEXT NOT NULL DEFAULT '0',
    "remark" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "assets_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "assets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "family_todos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "creatorId" INTEGER NOT NULL,
    "assigneeId" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TEXT,
    "status" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_todos_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_todos_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_todos_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
