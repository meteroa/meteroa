import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { EXPENSE_TYPE_CATEGORY_MAP } from '../scripts/seed';
import { createSystemLog } from '../utils/timeline';

const router = Router();

const VALID_EXPENSE_TYPES = [
  'maintenance',
  'insurance',
  'tax',
  'parking',
  'toll',
  'wash',
  'fine',
  'other',
];

async function requireFamilyId(currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  return currentFamilyId;
}

async function requireVehicleEntity(entityId: number, familyId: number) {
  const entity = await prisma.entity.findFirst({
    where: { id: entityId, familyId, type: 'vehicle', status: 1 },
    include: { vehicleDetail: true },
  });
  if (!entity || !entity.vehicleDetail) {
    throw new AppError(404, 'Vehicle not found');
  }
  return { entity, detail: entity.vehicleDetail };
}

/**
 * 根据费用类型查找对应的记账子分类
 * 查找顺序：交通子分类 → 交通一级分类 → 失败
 */
async function findCategoryForExpenseType(
  expenseType: string,
  familyId: number
): Promise<{ id: number; name: string }> {
  const subcategoryName = EXPENSE_TYPE_CATEGORY_MAP[expenseType];
  if (!subcategoryName) {
    throw new AppError(400, `Unknown expense type: ${expenseType}`);
  }

  // 先找子分类
  const subcategory = await prisma.accountingCategory.findFirst({
    where: {
      OR: [{ familyId: null }, { familyId }],
      name: subcategoryName,
      type: 2,
      parent: { name: '交通' },
    },
  });

  if (subcategory) {
    return { id: subcategory.id, name: subcategory.name };
  }

  // 退回到一级"交通"分类
  const transport = await prisma.accountingCategory.findFirst({
    where: {
      OR: [{ familyId: null }, { familyId }],
      name: '交通',
      type: 2,
      parentId: null,
    },
  });

  if (transport) {
    return { id: transport.id, name: transport.name };
  }

  throw new AppError(500, 'Category "交通" not found, please run seed');
}

/**
 * POST /vehicles/:id/expenses — 创建车辆费用（自动同步记账）
 */
router.post(
  '/:id/expenses',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const {
      expenseType,
      expenseDate,
      amount,
      mileage,
      title,
      description: rawDescription,
      note,
      remark,
      parts,
      pics,
    } = req.body;

    const description = rawDescription !== undefined ? rawDescription : (note !== undefined ? note : (remark !== undefined ? remark : null));

    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    // 验证
    if (!expenseType || !VALID_EXPENSE_TYPES.includes(expenseType)) {
      throw new AppError(422, `expenseType must be one of: ${VALID_EXPENSE_TYPES.join(', ')}`);
    }
    if (!expenseDate) throw new AppError(422, 'expenseDate is required');
    if (!amount || parseFloat(amount) <= 0) throw new AppError(422, 'amount must be positive');
    if (!title) throw new AppError(422, 'title is required');

    // 查找对应的记账分类
    const category = await findCategoryForExpenseType(expenseType, familyId);
    const vehicleLabel = detail.plate || detail.brand || entity.name;

    // 事务内同时创建 VehicleExpense + AccountingRecord
    const result = await prisma.$transaction(async (tx) => {
      // 1. 创建记账记录
      const accountingRecord = await tx.accountingRecord.create({
        data: {
          familyId,
          userId: user.id,
          type: 2, // 支出
          categoryId: category.id,
          amount: String(amount),
          remark: `${title} - ${vehicleLabel}`,
          recordDate: expenseDate,
          pics: pics?.length ? (Array.isArray(pics) ? pics.join(',') : pics) : null,
          entityId, // 归属到车辆实体
        },
      });

      // 2. 创建车辆费用
      const expense = await tx.vehicleExpense.create({
        data: {
          entityId,
          familyId,
          userId: user.id,
          expenseType,
          expenseDate,
          amount: String(amount),
          mileage: mileage ?? null,
          title,
          description: description ?? null,
          parts: parts ? (typeof parts === 'string' ? parts : JSON.stringify(parts)) : null,
          pics: pics?.length ? (Array.isArray(pics) ? pics.join(',') : pics) : null,
          accountingRecordId: accountingRecord.id,
        },
      });

      // 3. 如果有里程且大于当前里程，更新车辆里程
      if (mileage && mileage > detail.currentMileage) {
        await tx.vehicleDetail.update({
          where: { id: detail.id },
          data: { currentMileage: mileage },
        });
      }

      return { expenseId: expense.id, accountingRecordId: accountingRecord.id };
    });

    try {
      const expenseLabel = EXPENSE_TYPE_CATEGORY_MAP[expenseType] || expenseType;
      const actionText = `创建了费用记录 [${title} (类型: ${expenseLabel}, 金额: ${amount}元)]`;
      await createSystemLog({
        userId: user.id,
        familyId,
        action: actionText,
        entityId,
        logType: 'expense',
        content: description
      });
    } catch (e) {
      console.error('Failed to create timeline log for vehicle expense creation:', e);
    }

    res.json(success(result));
  })
);

/**
 * GET /vehicles/:id/expenses — 获取车辆费用列表
 */
router.get(
  '/:id/expenses',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const expenseType = req.query.expenseType as string | undefined;
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const whereClause: Record<string, unknown> = { entityId };
    if (expenseType) whereClause.expenseType = expenseType;
    if (year) {
      whereClause.expenseDate = { gte: `${year}-01-01`, lte: `${year}-12-31` };
    }

    const [total, expenses] = await Promise.all([
      prisma.vehicleExpense.count({ where: whereClause }),
      prisma.vehicleExpense.findMany({
        where: whereClause,
        orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        include: {
          user: { select: { id: true, nickname: true } },
          accountingRecord: {
            select: { id: true, categoryId: true, category: { select: { name: true } } },
          },
        },
      }),
    ]);

    res.json(
      success({
        total,
        page,
        size,
        items: expenses.map((e) => ({
          id: e.id,
          userId: e.user.id,
          expenseType: e.expenseType,
          expenseDate: e.expenseDate,
          amount: e.amount,
          mileage: e.mileage,
          title: e.title,
          description: e.description,
          note: e.description,
          remark: e.description,
          parts: e.parts ? JSON.parse(e.parts) : null,
          pics: e.pics ? e.pics.split(',') : [],
          createdBy: e.user.nickname,
          accountingRecordId: e.accountingRecordId,
          categoryName: e.accountingRecord?.category?.name ?? null,
        })),
      })
    );
  })
);

/**
 * GET /vehicles/:id/expenses/:expenseId — 费用详情
 */
router.get(
  '/:id/expenses/:expenseId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const expenseId = parseInt(req.params.expenseId);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const expense = await prisma.vehicleExpense.findFirst({
      where: { id: expenseId, entityId },
      include: {
        user: { select: { id: true, nickname: true } },
        accountingRecord: {
          select: {
            id: true,
            amount: true,
            recordDate: true,
            categoryId: true,
            category: { select: { name: true, parent: { select: { name: true } } } },
          },
        },
      },
    });

    if (!expense) {
      throw new AppError(404, 'Expense not found');
    }

    res.json(
      success({
        id: expense.id,
        entityId: expense.entityId,
        expenseType: expense.expenseType,
        expenseDate: expense.expenseDate,
        amount: expense.amount,
        mileage: expense.mileage,
        title: expense.title,
        description: expense.description,
        note: expense.description,
        remark: expense.description,
        parts: expense.parts ? JSON.parse(expense.parts) : null,
        pics: expense.pics ? expense.pics.split(',') : [],
        createdBy: expense.user.nickname,
        accountingRecordId: expense.accountingRecordId,
        accountingCategory: expense.accountingRecord
          ? {
              id: expense.accountingRecord.categoryId,
              name: expense.accountingRecord.category.name,
              parentName: expense.accountingRecord.category.parent?.name ?? null,
            }
          : null,
      })
    );
  })
);

/**
 * PUT /vehicles/:id/expenses/:expenseId — 更新费用（同步更新记账）
 */
router.put(
  '/:id/expenses/:expenseId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const expenseId = parseInt(req.params.expenseId);
    const { expenseDate, amount, mileage, title, description: rawDescription, note, remark, parts, pics } = req.body;
    const effectiveDescription = rawDescription !== undefined ? rawDescription : (note !== undefined ? note : remark);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    const expense = await prisma.vehicleExpense.findFirst({
      where: { id: expenseId, entityId },
    });
    if (!expense) throw new AppError(404, 'Expense not found');

    await prisma.$transaction(async (tx) => {
      // 更新 VehicleExpense
      const expenseUpdate: Record<string, unknown> = {};
      if (expenseDate !== undefined) expenseUpdate.expenseDate = expenseDate;
      if (amount !== undefined) expenseUpdate.amount = String(amount);
      if (mileage !== undefined) expenseUpdate.mileage = mileage;
      if (title !== undefined) expenseUpdate.title = title;
      if (effectiveDescription !== undefined) expenseUpdate.description = effectiveDescription;
      if (parts !== undefined)
        expenseUpdate.parts = parts ? (typeof parts === 'string' ? parts : JSON.stringify(parts)) : null;
      if (pics !== undefined)
        expenseUpdate.pics = pics?.length ? (Array.isArray(pics) ? pics.join(',') : pics) : null;

      if (Object.keys(expenseUpdate).length > 0) {
        await tx.vehicleExpense.update({
          where: { id: expenseId },
          data: expenseUpdate,
        });
      }

      // 同步更新记账记录
      if (expense.accountingRecordId) {
        const accountingUpdate: Record<string, unknown> = {};
        if (amount !== undefined) accountingUpdate.amount = String(amount);
        if (expenseDate !== undefined) accountingUpdate.recordDate = expenseDate;
        if (title !== undefined) {
          const vehicleLabel = detail.plate || detail.brand || entity.name;
          accountingUpdate.remark = `${title} - ${vehicleLabel}`;
        }

        if (Object.keys(accountingUpdate).length > 0) {
          await tx.accountingRecord.update({
            where: { id: expense.accountingRecordId },
            data: accountingUpdate,
          });
        }
      }

      // 更新里程
      if (mileage && mileage > detail.currentMileage) {
        await tx.vehicleDetail.update({
          where: { id: detail.id },
          data: { currentMileage: mileage },
        });
      }
    });

    res.json(success({ id: expenseId }));
  })
);

/**
 * DELETE /vehicles/:id/expenses/:expenseId — 删除费用（同步删除记账）
 */
router.delete(
  '/:id/expenses/:expenseId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const expenseId = parseInt(req.params.expenseId);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const expense = await prisma.vehicleExpense.findFirst({
      where: { id: expenseId, entityId },
    });
    if (!expense) throw new AppError(404, 'Expense not found');

    await prisma.$transaction(async (tx) => {
      // 删除 VehicleExpense
      await tx.vehicleExpense.delete({ where: { id: expenseId } });

      // 同步删除记账记录
      if (expense.accountingRecordId) {
        await tx.accountingRecord.delete({
          where: { id: expense.accountingRecordId },
        });
      }
    });

    res.json(success(null));
  })
);

// ==========================================================
// 车辆报表 API
// ==========================================================

function computeLifecycleStartDate(range: string): string | null {
  const monthsMap: Record<string, number> = {
    '1m': 1,
    '6m': 6,
    '1y': 12,
  };
  const months = monthsMap[range];
  if (!months) return null;

  const now = new Date();
  const anchor = new Date(now.getFullYear(), now.getMonth() - months, 1);
  const lastDay = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  const day = Math.min(now.getDate(), lastDay);
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), day);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

/**
 * GET /vehicles/:id/lifecycle — 生命周期费用总览
 * 汇总所有费用类型（含加油 FuelRecord + VehicleExpense）
 * 支持可选查询参数 range: '1m' | '6m' | '1y' | 'all'（默认 'all'）
 */
router.get(
  '/:id/lifecycle',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    const rawRange = typeof req.query.range === 'string' ? req.query.range : 'all';
    const range = ['1m', '6m', '1y', 'all'].includes(rawRange) ? rawRange : 'all';
    const startDate = computeLifecycleStartDate(range);

    const [fuelRecords, vehicleExpenses] = await Promise.all([
      prisma.fuelRecord.findMany({
        where: {
          entityId,
          ...(startDate ? { fuelDate: { gte: startDate } } : {}),
        },
        select: { actualAmount: true, fuelDate: true },
      }),
      prisma.vehicleExpense.findMany({
        where: {
          entityId,
          ...(startDate ? { expenseDate: { gte: startDate } } : {}),
        },
        select: { expenseType: true, amount: true, expenseDate: true },
      }),
    ]);

    const fuelTotal = fuelRecords.reduce((sum, r) => sum + parseFloat(r.actualAmount), 0);
    const fuelCount = fuelRecords.length;

    const expenseByType: Record<string, { total: number; count: number }> = {};
    for (const e of vehicleExpenses) {
      if (!expenseByType[e.expenseType]) {
        expenseByType[e.expenseType] = { total: 0, count: 0 };
      }
      expenseByType[e.expenseType].total += parseFloat(e.amount);
      expenseByType[e.expenseType].count += 1;
    }

    const grandTotal =
      fuelTotal +
      Object.values(expenseByType).reduce((sum, v) => sum + v.total, 0);

    // 按类型分解
    const breakdown = [
      { type: 'fuel', label: '油费', total: fuelTotal, count: fuelCount },
      ...Object.entries(expenseByType).map(([type, data]) => ({
        type,
        label: EXPENSE_TYPE_CATEGORY_MAP[type] || type,
        total: data.total,
        count: data.count,
      })),
    ];

    // 计算百分比
    const breakdownWithPercent = breakdown.map((b) => ({
      ...b,
      total: Math.round(b.total * 100) / 100,
      percent: grandTotal > 0 ? Math.round((b.total / grandTotal) * 10000) / 100 : 0,
    }));

    res.json(
      success({
        vehicleId: entityId,
        vehicleName: entity.name,
        purchaseDate: detail.purchaseDate,
        purchaseAmount: detail.purchaseAmount,
        currentMileage: detail.currentMileage,
        range,
        startDate,
        grandTotal: Math.round(grandTotal * 100) / 100,
        breakdown: breakdownWithPercent.sort((a, b) => b.total - a.total),
      })
    );
  })
);

/**
 * GET /vehicles/:id/cost-breakdown — 费用比例饼图数据
 */
router.get(
  '/:id/cost-breakdown',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const dateFilter = year
      ? { gte: `${year}-01-01`, lte: `${year}-12-31` }
      : undefined;

    const [fuelRecords, vehicleExpenses] = await Promise.all([
      prisma.fuelRecord.findMany({
        where: {
          entityId,
          ...(dateFilter ? { fuelDate: dateFilter } : {}),
        },
        select: { actualAmount: true },
      }),
      prisma.vehicleExpense.findMany({
        where: {
          entityId,
          ...(dateFilter ? { expenseDate: dateFilter } : {}),
        },
        select: { expenseType: true, amount: true },
      }),
    ]);

    const fuelTotal = fuelRecords.reduce((sum, r) => sum + parseFloat(r.actualAmount), 0);

    const typeMap: Record<string, number> = { fuel: fuelTotal };
    for (const e of vehicleExpenses) {
      typeMap[e.expenseType] = (typeMap[e.expenseType] || 0) + parseFloat(e.amount);
    }

    const total = Object.values(typeMap).reduce((sum, v) => sum + v, 0);

    const data = Object.entries(typeMap)
      .filter(([, v]) => v > 0)
      .map(([type, amount]) => ({
        type,
        label: type === 'fuel' ? '油费' : (EXPENSE_TYPE_CATEGORY_MAP[type] || type),
        amount: Math.round(amount * 100) / 100,
        percent: total > 0 ? Math.round((amount / total) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    res.json(success({ year: year ?? 'all', total: Math.round(total * 100) / 100, data }));
  })
);

/**
 * GET /vehicles/:id/cost-trend — 月度费用趋势
 */
router.get(
  '/:id/cost-trend',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const dateFilter = { gte: `${year}-01-01`, lte: `${year}-12-31` };

    const [fuelRecords, vehicleExpenses] = await Promise.all([
      prisma.fuelRecord.findMany({
        where: { entityId, fuelDate: dateFilter },
        select: { actualAmount: true, fuelDate: true },
      }),
      prisma.vehicleExpense.findMany({
        where: { entityId, expenseDate: dateFilter },
        select: { expenseType: true, amount: true, expenseDate: true },
      }),
    ]);

    // 初始化 12 个月的数据
    const monthlyData: Record<
      string,
      { month: string; fuel: number; maintenance: number; insurance: number; other: number; total: number }
    > = {};

    for (let m = 1; m <= 12; m++) {
      const month = `${year}-${String(m).padStart(2, '0')}`;
      monthlyData[month] = { month, fuel: 0, maintenance: 0, insurance: 0, other: 0, total: 0 };
    }

    // 归集加油数据
    for (const r of fuelRecords) {
      const month = r.fuelDate.slice(0, 7);
      if (monthlyData[month]) {
        const amount = parseFloat(r.actualAmount);
        monthlyData[month].fuel += amount;
        monthlyData[month].total += amount;
      }
    }

    // 归集其他费用
    for (const e of vehicleExpenses) {
      const month = e.expenseDate.slice(0, 7);
      if (monthlyData[month]) {
        const amount = parseFloat(e.amount);
        if (e.expenseType === 'maintenance') {
          monthlyData[month].maintenance += amount;
        } else if (e.expenseType === 'insurance') {
          monthlyData[month].insurance += amount;
        } else {
          monthlyData[month].other += amount;
        }
        monthlyData[month].total += amount;
      }
    }

    // 四舍五入
    const trend = Object.values(monthlyData).map((d) => ({
      ...d,
      fuel: Math.round(d.fuel * 100) / 100,
      maintenance: Math.round(d.maintenance * 100) / 100,
      insurance: Math.round(d.insurance * 100) / 100,
      other: Math.round(d.other * 100) / 100,
      total: Math.round(d.total * 100) / 100,
    }));

    res.json(success({ year, trend }));
  })
);

/**
 * GET /vehicles/:id/family-ratio — 车辆支出占家庭总支出比例
 */
router.get(
  '/:id/family-ratio',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity } = await requireVehicleEntity(entityId, familyId);

    const dateFilter = { gte: `${year}-01-01`, lte: `${year}-12-31` };

    // 家庭总支出
    const allRecords = await prisma.accountingRecord.findMany({
      where: { familyId, type: 2, recordDate: dateFilter },
      select: { amount: true, entityId: true, recordDate: true },
    });

    const familyTotal = allRecords.reduce((sum, r) => sum + parseFloat(r.amount), 0);

    // 车辆支出（通过 entityId 筛选）
    const vehicleTotal = allRecords
      .filter((r) => r.entityId === entityId)
      .reduce((sum, r) => sum + parseFloat(r.amount), 0);

    // 按月趋势
    const monthlyMap: Record<string, { month: string; familyTotal: number; vehicleTotal: number }> = {};
    for (const r of allRecords) {
      const month = r.recordDate.slice(0, 7);
      if (!monthlyMap[month]) {
        monthlyMap[month] = { month, familyTotal: 0, vehicleTotal: 0 };
      }
      monthlyMap[month].familyTotal += parseFloat(r.amount);
      if (r.entityId === entityId) {
        monthlyMap[month].vehicleTotal += parseFloat(r.amount);
      }
    }

    const trend = Object.values(monthlyMap)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((d) => ({
        ...d,
        familyTotal: Math.round(d.familyTotal * 100) / 100,
        vehicleTotal: Math.round(d.vehicleTotal * 100) / 100,
        ratio:
          d.familyTotal > 0
            ? Math.round((d.vehicleTotal / d.familyTotal) * 10000) / 100
            : 0,
      }));

    res.json(
      success({
        year,
        vehicleName: entity.name,
        familyTotal: Math.round(familyTotal * 100) / 100,
        vehicleTotal: Math.round(vehicleTotal * 100) / 100,
        ratio: familyTotal > 0 ? Math.round((vehicleTotal / familyTotal) * 10000) / 100 : 0,
        trend,
      })
    );
  })
);

export default router;
