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

// 统一的导出数据构建（供 JSON 响应与文件下载复用）
async function buildExportData(familyId: number, scope: string, yearMonth?: string, year?: string): Promise<Record<string, unknown>> {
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

  return result;
}

// JSON 数据导出
router.get(
  '/export',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { scope = 'all', format = 'json', yearMonth, year } = req.query;

    const result = await buildExportData(familyId, String(scope), yearMonth as string | undefined, year as string | undefined);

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

// GET /data/export/download - 导出为可下载 JSON 文件（各端下载落盘共用）
router.get(
  '/export/download',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { scope = 'all', yearMonth, year } = req.query;

    const result = await buildExportData(familyId, String(scope), yearMonth as string | undefined, year as string | undefined);
    const json = '﻿' + JSON.stringify(result, null, 2);
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=familyhub_export_${stamp}.json`);
    res.send(json);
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

      // Generate CSV（防公式注入：以 =+-@ 开头的单元格前置单引号，避免在 Excel 中被执行）
      const sanitizeCsvCell = (v: unknown): string => {
        const s = String(v ?? '');
        return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      };
      const header = '日期,类型,分类,金额,备注,创建时间';
      const rows = records.map(r =>
        `${r.recordDate},${r.type === 1 ? '收入' : '支出'},${sanitizeCsvCell(r.category?.name || '')},${r.amount},"${(r.remark || '').replace(/"/g, '""')}",${r.createdAt}`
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

// JSON 数据导入（从导出的 JSON 恢复记录）
router.post(
  '/import',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const payload = req.body?.data && typeof req.body.data === 'object' ? req.body.data : (req.body || {});

    const counts: Record<string, number> = { records: 0, todos: 0, entities: 0, assets: 0, logs: 0, categories: 0 };

    // 1) 记账记录（分类按名称映射/创建）
    if (Array.isArray(payload.records)) {
      const catMap = new Map<string, number>();
      for (const r of payload.records) {
        if (!r.categoryName) continue;
        let catId = catMap.get(r.categoryName);
        if (!catId) {
          const existing = await prisma.accountingCategory.findFirst({ where: { familyId, name: r.categoryName } });
          if (existing) catId = existing.id;
          else {
            const created = await prisma.accountingCategory.create({
              data: { familyId, name: r.categoryName, type: r.type === 1 ? 1 : 2, icon: 'wallet' },
            });
            catId = created.id;
            counts.categories++;
          }
          catMap.set(r.categoryName, catId);
        }
        const recordDate = r.recordDate && /^\d{4}-\d{2}-\d{2}$/.test(r.recordDate)
          ? r.recordDate
          : new Date().toISOString().slice(0, 10);
        await prisma.accountingRecord.create({
          data: {
            familyId,
            userId: user.id,
            type: r.type === 1 ? 1 : 2,
            categoryId: catId,
            amount: String(r.amount ?? '0'),
            remark: r.remark || null,
            recordDate,
            entityId: r.entityId || null,
            createdAt: new Date().toISOString(),
          },
        });
        counts.records++;
      }
    }

    // 2) 待办
    if (Array.isArray(payload.todos)) {
      for (const t of payload.todos) {
        if (!t.title) continue;
        await prisma.familyTodo.create({
          data: {
            familyId,
            creatorId: user.id,
            title: String(t.title),
            description: t.description || null,
            dueDate: t.dueDate || null,
            status: t.status === 1 ? 1 : 0,
            priority: t.priority || 0,
            reminderTime: t.reminderTime || null,
            createdAt: new Date().toISOString(),
          },
        });
        counts.todos++;
      }
    }

    // 3) 实体（按 名称+类型 去重）
    if (Array.isArray(payload.entities)) {
      for (const e of payload.entities) {
        if (!e.name || !e.type) continue;
        const exists = await prisma.entity.findFirst({ where: { familyId, name: e.name, type: e.type } });
        if (exists) continue;
        await prisma.entity.create({
          data: {
            familyId,
            type: e.type,
            name: e.name,
            icon: e.icon || 'default',
            meta: e.meta ? (typeof e.meta === 'string' ? e.meta : JSON.stringify(e.meta)) : null,
            status: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });
        counts.entities++;
      }
    }

    // 4) 家庭日志 / 事件
    if (Array.isArray(payload.logs)) {
      for (const l of payload.logs) {
        if (!l.title) continue;
        await prisma.familyLog.create({
          data: {
            familyId,
            userId: user.id,
            title: String(l.title),
            content: l.content || null,
            logDate: l.logDate || new Date().toISOString().slice(0, 10),
            logType: l.logType || 'event',
            pics: l.pics || null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });
        counts.logs++;
      }
    }

    // 5) 资产
    if (Array.isArray(payload.assets)) {
      for (const a of payload.assets) {
        if (!a.name) continue;
        await prisma.familyAsset.create({
          data: {
            familyId,
            userId: user.id,
            name: String(a.name),
            assetType: a.assetType || 'other',
            value: String(a.value ?? '0'),
            cost: a.cost != null ? String(a.cost) : null,
            purchaseDate: a.purchaseDate || null,
            location: a.location || null,
            description: a.description || null,
            pics: a.pics || null,
            status: a.status === 0 ? 0 : 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });
        counts.assets++;
      }
    }

    res.json(success({ message: '导入完成', counts }));
  })
);

export default router;