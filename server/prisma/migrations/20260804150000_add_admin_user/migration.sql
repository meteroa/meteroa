-- CreateTable: 管理后台账号
CREATE TABLE "admin_users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nickname" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);
CREATE UNIQUE INDEX "admin_users_username_key" ON "admin_users"("username");
