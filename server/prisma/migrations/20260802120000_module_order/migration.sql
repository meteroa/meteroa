-- CreateTable
CREATE TABLE "module_orders" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "familyId" INTEGER NOT NULL,
    "order" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL DEFAULT 'CURRENT_TIMESTAMP',
    CONSTRAINT "module_orders_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_groups" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "module_orders_familyId_key" ON "module_orders"("familyId");
