import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, 'No access to current family');
  }
  return currentFamilyId;
}

// JSON 数据导出
router.get(
  '/export',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { scope = 'all', format = 'json', yearMonth, year } = req.query;

    const result: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
      familyId,
      scope,
    };

    const dateFilter: Record<string, unknown> = {};
    if (yearMonth) {
      dateFilter.recordDate = { startsWith: yearMonth as string };
    } else if (year) {
      dateFilter.recordDate = { startsWith: year as string };
    }

    // Accounting records
    if (scope === 'all' || scope === 'accounting') {
      const accountingWhere: Record<string, unknown> = { familyId };
      if (yearMonth) accountingWhere.recordDate = { startsWith: yearMonth as string };
      else if (year) accountingWhere.recordDate = { startsWith: year as string };

      const [categories, records] = await Promise.all([
        prisma.accountingCategory.findMany({ where: { familyId } }),
        prisma.accountingRecord.findMany({
          where: accountingWhere,
          include: { category: { select: { name: true } } },
          orderBy: { recordDate: 'desc' },
        }),
      ]);

      result.categories = categories;
      result.records = records.map(r => ({
        id: r.id,
        type: r.type,
        amount: r.amount,
        remark: r.remark,
        recordDate: r.recordDate,
        categoryName: r.category?.name,
        entityId: r.entityId,
        pics: r.pics,
        createdAt: r.createdAt,
      }));
    }

    // Vehicles + fuel + expenses + logs
    if (scope === 'all' || scope === 'vehicle') {
      const vehicleEntities = await prisma.entity.findMany({
        where: { familyId, type: 'vehicle', status: 1 },
        include: { vehicleDetail: true },
      });

      const vehiclesData = [];
      for (const ve of vehicleEntities) {
        const vehicleWhere: Record<string, unknown> = { entityId: ve.id };

        const [fuelRecords, expenses, logs] = await Promise.all([
          prisma.fuelRecord.findMany({ where: { ...vehicleWhere, familyId }, orderBy: { fuelDate: 'desc' } }),
          prisma.vehicleExpense.findMany({ where: { ...vehicleWhere, familyId }, orderBy: { expenseDate: 'desc' } }),
          prisma.vehicleLog.findMany({ where: { ...vehicleWhere, familyId }, orderBy: { logDate: 'desc' } }),
        ]);

        vehiclesData.push({
          entity: ve,
          vehicleDetail: ve.vehicleDetail,
          fuelRecords,
          expenses,
          logs,
        });
      }

      result.vehicles = vehiclesData;
    }

    // Assets
    if (scope === 'all' || scope === 'asset') {
      const assets = await prisma.familyAsset.findMany({
        where: { familyId, status: 1 },
        include: { user: { select: { id: true, nickname: true } } },
      });
      result.assets = assets;
    }

    // Todos
    if (scope === 'all' || scope === 'todo') {
      const todos = await prisma.familyTodo.findMany({
        where: { familyId },
        include: {
          creator: { select: { id: true, nickname: true } },
          assignee: { select: { id: true, nickname: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      result.todos = todos;
    }

    // Family logs
    if (scope === 'all' || scope === 'log') {
      const logs = await prisma.familyLog.findMany({
        where: { familyId },
        include: { user: { select: { id: true, nickname: true } } },
        orderBy: { logDate: 'desc' },
      });
      result.logs = logs;
    }

    // Family members
    if (scope === 'all') {
      const members = await prisma.familyMember.findMany({
        where: { familyId },
        include: { user: { select: { id: true, nickname: true, avatar: true } } },
      });
      result.members = members;
    }

    // Format response
    if (format === 'csv') {
      // For CSV, return a specific scope as flattened CSV
      // Currently only JSON is fully supported; CSV is a placeholder
      res.json(success({ message: 'CSV export requires specifying a single scope. Use format=json for full export.', data: result }));
    } else {
      res.json(success(result));
    }
  })
);

// CSV 数据导出（单类别）
router.get(
  '/export/csv',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { scope = 'accounting', yearMonth } = req.query;

    if (scope === 'accounting') {
      const where: Record<string, unknown> = { familyId };
      if (yearMonth) where.recordDate = { startsWith: yearMonth as string };

      const records = await prisma.accountingRecord.findMany({
        where,
        include: { category: { select: { name: true } } },
        orderBy: { recordDate: 'desc' },
      });

      // Generate CSV
      const header = '日期,类型,分类,金额,备注,创建时间';
      const rows = records.map(r =>
        `${r.recordDate},${r.type === 1 ? '收入' : '支出'},${r.category?.name || ''},${r.amount},"${(r.remark || '').replace(/"/g, '""')}",${r.createdAt}`
      );
      const csv = [header, ...rows].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=accounting_${yearMonth || 'all'}.csv`);
      // Add BOM for Excel compatibility
      res.send('\uFEFF' + csv);
    } else if (scope === 'vehicle') {
      const vehicleEntities = await prisma.entity.findMany({
        where: { familyId, type: 'vehicle', status: 1 },
        include: { vehicleDetail: true },
      });

      const allFuel: string[] = [];
      allFuel.push('车辆,加油日期,里程,单价,加油量,实付金额,油耗');

      for (const ve of vehicleEntities) {
        const records = await prisma.fuelRecord.findMany({
          where: { entityId: ve.id, familyId },
          orderBy: { fuelDate: 'desc' },
        });
        for (const r of records) {
          allFuel.push(`${ve.name},${r.fuelDate},${r.mileage},${r.unitPrice},${r.volume},${r.actualAmount},${r.consumption || ''}`);
        }
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename=vehicle_fuel.csv');
      res.send('\uFEFF' + allFuel.join('\n'));
    } else {
      res.status(400).json(error(400, 'Unsupported CSV scope. Use: accounting, vehicle'));
    }
  })
);

export default router;