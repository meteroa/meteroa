-- CreateTable
CREATE TABLE "gift_persons" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "relationship" TEXT NOT NULL DEFAULT '亲友',
    "phone" TEXT,
    "wechat" TEXT,
    "notes" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "gift_persons_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gift_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "personId" INTEGER NOT NULL,
    "direction" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "lunarDate" TEXT,
    "amount" REAL NOT NULL DEFAULT 0,
    "giftItem" TEXT,
    "returnAmount" REAL NOT NULL DEFAULT 0,
    "returnItem" TEXT,
    "returnDate" TEXT,
    "isReturned" BOOLEAN NOT NULL DEFAULT false,
    "todoId" INTEGER,
    "notes" TEXT,
    "createdAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "gift_records_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "gift_records_personId_fkey" FOREIGN KEY ("personId") REFERENCES "gift_persons" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "gift_persons_familyId_idx" ON "gift_persons"("familyId");

-- CreateIndex
CREATE INDEX "gift_persons_name_idx" ON "gift_persons"("name");

-- CreateIndex
CREATE INDEX "gift_records_familyId_idx" ON "gift_records"("familyId");

-- CreateIndex
CREATE INDEX "gift_records_personId_idx" ON "gift_records"("personId");

-- CreateIndex
CREATE INDEX "gift_records_direction_idx" ON "gift_records"("direction");

-- CreateIndex
CREATE INDEX "gift_records_date_idx" ON "gift_records"("date");
