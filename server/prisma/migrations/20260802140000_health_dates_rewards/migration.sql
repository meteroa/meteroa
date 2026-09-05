-- CreateTable
CREATE TABLE "important_dates" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "dateType" TEXT NOT NULL,
    "entityId" INTEGER,
    "repeatYearly" INTEGER NOT NULL DEFAULT 1,
    "remindDays" INTEGER NOT NULL DEFAULT 7,
    "notes" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "important_dates_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "important_dates_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "date_reminders" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dateId" INTEGER NOT NULL,
    "occurrenceDate" TEXT NOT NULL,
    "todoId" INTEGER NOT NULL,
    CONSTRAINT "date_reminders_dateId_fkey" FOREIGN KEY ("dateId") REFERENCES "important_dates" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "date_reminders_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "family_todos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "health_metrics" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "metricType" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "recordDate" TEXT NOT NULL,
    "remark" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "health_metrics_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "health_metrics_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "health_profiles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "bloodType" TEXT,
    "allergies" TEXT,
    "chronicConditions" TEXT,
    "medicationInfo" TEXT,
    "notes" TEXT,
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "health_profiles_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "health_profiles_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "medication_reminders" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT,
    "schedule" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "note" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "medication_reminders_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "medication_reminders_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "reward_rules" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "description" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "reward_rules_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "reward_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 0,
    "approvedById" INTEGER,
    "approvedAt" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "reward_records_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "reward_records_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "reward_records_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "important_dates_familyId_idx" ON "important_dates"("familyId");
CREATE INDEX "important_dates_date_idx" ON "important_dates"("date");
CREATE UNIQUE INDEX "date_reminders_dateId_occurrenceDate_key" ON "date_reminders"("dateId", "occurrenceDate");
CREATE INDEX "date_reminders_todoId_idx" ON "date_reminders"("todoId");
CREATE INDEX "health_metrics_entityId_metricType_idx" ON "health_metrics"("entityId", "metricType");
CREATE INDEX "health_metrics_recordDate_idx" ON "health_metrics"("recordDate");
CREATE UNIQUE INDEX "health_profiles_entityId_key" ON "health_profiles"("entityId");
CREATE INDEX "medication_reminders_entityId_idx" ON "medication_reminders"("entityId");
CREATE INDEX "reward_rules_familyId_idx" ON "reward_rules"("familyId");
CREATE INDEX "reward_records_familyId_idx" ON "reward_records"("familyId");
CREATE INDEX "reward_records_entityId_idx" ON "reward_records"("entityId");
CREATE INDEX "reward_records_status_idx" ON "reward_records"("status");
