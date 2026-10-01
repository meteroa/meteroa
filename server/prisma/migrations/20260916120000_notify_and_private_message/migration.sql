-- AlterTable
ALTER TABLE "notifications" ADD COLUMN "senderId" INTEGER;
ALTER TABLE "notifications" ADD COLUMN "senderName" TEXT;
ALTER TABLE "notifications" ADD COLUMN "senderRole" TEXT;

-- CreateTable
CREATE TABLE "private_messages" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "recipientId" INTEGER,
    "recipientRole" TEXT NOT NULL DEFAULT 'member',
    "content" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'text',
    "isRead" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "phone" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "avatar" TEXT,
    "gender" TEXT,
    "birthday" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "currentFamilyId" INTEGER,
    "personEntityId" INTEGER,
    "notifyEnabled" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);
INSERT INTO "new_users" ("avatar", "birthday", "createdAt", "currentFamilyId", "gender", "id", "nickname", "passwordHash", "personEntityId", "phone", "status", "updatedAt") SELECT "avatar", "birthday", "createdAt", "currentFamilyId", "gender", "id", "nickname", "passwordHash", "personEntityId", "phone", "status", "updatedAt" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "private_messages_familyId_idx" ON "private_messages"("familyId");