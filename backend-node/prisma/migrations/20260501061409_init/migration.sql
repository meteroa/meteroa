-- CreateTable
CREATE TABLE "users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "phone" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "avatar" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "currentFamilyId" INTEGER,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);

-- CreateTable
CREATE TABLE "family_groups" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);

-- CreateTable
CREATE TABLE "family_members" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "role" INTEGER NOT NULL DEFAULT 0,
    "joinedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "family_members_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "family_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accounting_categories" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER,
    "name" TEXT NOT NULL,
    "type" INTEGER NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'wallet',
    "sort" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "accounting_categories_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accounting_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "amount" TEXT NOT NULL,
    "remark" TEXT,
    "recordDate" TEXT NOT NULL,
    "pics" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "accounting_records_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "accounting_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "accounting_records_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "accounting_categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "brand" TEXT NOT NULL DEFAULT '',
    "series" TEXT NOT NULL DEFAULT '',
    "modelYear" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "plate" TEXT NOT NULL DEFAULT '',
    "purchaseDate" TEXT,
    "currentMileage" INTEGER NOT NULL DEFAULT 0,
    "fuelType" TEXT NOT NULL DEFAULT '92#',
    "defaultPrice" TEXT NOT NULL DEFAULT '0',
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "vehicles_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "vehicles_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "fuel_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "vehicleId" INTEGER NOT NULL,
    "familyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "fuelDate" TEXT NOT NULL,
    "fuelTime" TEXT NOT NULL DEFAULT '00:00',
    "mileage" INTEGER NOT NULL,
    "unitPrice" TEXT NOT NULL DEFAULT '0',
    "volume" TEXT NOT NULL DEFAULT '0',
    "displayAmount" TEXT NOT NULL DEFAULT '0',
    "actualUnitPrice" TEXT NOT NULL DEFAULT '0',
    "discountAmount" TEXT NOT NULL DEFAULT '0',
    "actualAmount" TEXT NOT NULL DEFAULT '0',
    "isFullTank" INTEGER NOT NULL DEFAULT 1,
    "fuelWarning" INTEGER NOT NULL DEFAULT 0,
    "station" TEXT,
    "fuelLabel" TEXT,
    "remark" TEXT,
    "consumption" TEXT,
    "accountingRecordId" INTEGER,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "fuel_records_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "fuel_records_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "fuel_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "fuel_records_accountingRecordId_fkey" FOREIGN KEY ("accountingRecordId") REFERENCES "accounting_records" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "schema_migrations" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "version" INTEGER NOT NULL,
    "appliedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP'
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "family_groups_inviteCode_key" ON "family_groups"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "family_members_familyId_userId_key" ON "family_members"("familyId", "userId");

-- CreateIndex
CREATE INDEX "fuel_records_vehicleId_idx" ON "fuel_records"("vehicleId");

-- CreateIndex
CREATE INDEX "fuel_records_fuelDate_idx" ON "fuel_records"("fuelDate");

-- CreateIndex
CREATE UNIQUE INDEX "schema_migrations_version_key" ON "schema_migrations"("version");
