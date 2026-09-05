-- CreateTable
CREATE TABLE "biographies" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "periodStart" TEXT,
    "periodEnd" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "biographies_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "biographies_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "secrets" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "username" TEXT,
    "encryptedValue" TEXT,
    "iv" TEXT,
    "authTag" TEXT,
    "notes" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "secrets_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "secrets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "family_files" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "tags" TEXT,
    "fileUrl" TEXT NOT NULL,
    "size" INTEGER,
    "expiryDate" TEXT,
    "remark" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_files_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_files_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "family_messages" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "pics" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_messages_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "biographies_entityId_idx" ON "biographies"("entityId");
CREATE INDEX "secrets_familyId_idx" ON "secrets"("familyId");
CREATE INDEX "family_files_familyId_idx" ON "family_files"("familyId");
CREATE INDEX "family_files_category_idx" ON "family_files"("category");
CREATE INDEX "family_files_expiryDate_idx" ON "family_files"("expiryDate");
CREATE INDEX "family_messages_familyId_idx" ON "family_messages"("familyId");
CREATE INDEX "family_messages_type_idx" ON "family_messages"("type");
