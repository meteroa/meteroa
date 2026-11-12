import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { EntityService } from '../services/entity.service';
import { createSystemLog } from '../utils/timeline';

const router = Router();

// 通用校验工具
function validateAmount(amount: unknown): number {
  const n = typeof amount === 'number' ? amount : parseFloat(String(amount ?? ''));
  if (!isFinite(n) || n <= 0) {
    throw new AppError(422, '金额必须为大于 0 的数字');
  }
  if (n > 99999999) {
    throw new AppError(422, '金额超出合理范围');
  }
  return Math.round(n * 100) / 100;
}

function validateRecordDate(recordDate: unknown): string {
  if (typeof recordDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(recordDate)) {
    throw new AppError(422, '记账日期格式必须为 YYYY-MM-DD');
  }
  return recordDate;
}

function validateRecordType(type: unknown): number {
  const t = Number(type);
  if (t !== 1 && t !== 2) {
    throw new AppError(422, '记账类型必须为 1(收入) 或 2(支出)');
  }
  return t;
}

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

router.get(
  '/categories',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const type = req.query.type ? parseInt(req.query.type as string) : undefined;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const categories = await prisma.accountingCategory.findMany({
      where: {
        OR: [{ familyId: null }, { familyId }],
        ...(type ? { type } : {}),
      },
      orderBy: [{ type: 'asc' }, { sort: 'asc' }, { id: 'asc' }],
    });

    res.json(
      success(
        categories.map((c) => ({
          id: c.id,
          familyId: c.familyId,
          parentId: c.parentId,
          name: c.name,
          type: c.type,
          icon: c.icon,
          sort: c.sort,
        }))
      )
    );
  })
);

/**
 * GET /categories/tree — 树形结构返回所有分类
 */
router.get(
  '/categories/tree',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const type = req.query.type ? parseInt(req.query.type as string) : undefined;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const categories = await prisma.accountingCategory.findMany({
      where: {
        OR: [{ familyId: null }, { familyId }],
        ...(type ? { type } : {}),
      },
      orderBy: [{ type: 'asc' }, { sort: 'asc' }, { id: 'asc' }],
    });

    type CatNode = {
      id: number;
      familyId: number | null;
      parentId: number | null;
      name: string;
      type: number;
      icon: string;
      sort: number;
      children: CatNode[];
    };

    const nodeMap = new Map<number, CatNode>();
    const roots: CatNode[] = [];

    for (const c of categories) {
      nodeMap.set(c.id, {
        id: c.id,
        familyId: c.familyId,
        parentId: c.parentId,
        name: c.name,
        type: c.type,
        icon: c.icon,
        sort: c.sort,
        children: [],
      });
    }

    for (const node of nodeMap.values()) {
      if (node.parentId && nodeMap.has(node.parentId)) {
        nodeMap.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    res.json(success(roots));
  })
);

router.post(
  '/categories',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, type, icon = 'wallet', sort = 0, parentId } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!name || name.length < 1 || name.length > 50) {
      throw new AppError(422, 'name: String should have at least 1 character');
    }
    if (!type || type < 1 || type > 2) {
      throw new AppError(422, 'type: must be 1 or 2');
    }

    // 验证父类目
    if (parentId) {
      const parent = await prisma.accountingCategory.findFirst({
        where: {
          id: parentId,
          OR: [{ familyId: null }, { familyId }],
        },
      });
      if (!parent) throw new AppError(404, 'Parent category not found');
      if (parent.parentId) throw new AppError(400, 'Only 2-level categories allowed');
    }

    const category = await prisma.accountingCategory.create({
      data: { familyId, name, type, icon, sort, parentId: parentId ?? null },
    });

    res.json(success({ id: category.id }));
  })
);

/**
 * PUT /categories/:id — 编辑分类
 */
router.put(
  '/categories/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const categoryId = parseInt(req.params.id);
    const { name, icon, sort } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.accountingCategory.findUnique({
      where: { id: categoryId },
    });
    if (!existing) {
      throw new AppError(404, 'Category not found');
    }
    if (existing.familyId !== null && existing.familyId !== familyId) {
      throw new AppError(403, 'Category not available for modification');
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined && name.trim().length > 0) updateData.name = name.trim();
    if (icon !== undefined) updateData.icon = icon;
    if (sort !== undefined) updateData.sort = sort;

    await prisma.accountingCategory.update({
      where: { id: categoryId },
      data: updateData,
    });

    res.json(success({ id: categoryId }));
  })
);

/**
 * DELETE /categories/:id — 删除分类
 */
router.delete(
  '/categories/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const categoryId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.accountingCategory.findUnique({
      where: { id: categoryId },
    });
    if (!existing) {
      throw new AppError(404, 'Category not found');
    }
    if (existing.familyId !== null && existing.familyId !== familyId) {
      throw new AppError(403, 'Cannot delete system categories or categories from another family');
    }

    // 删除前检查引用：存在记账记录的分类不允许删除，避免 FK 约束 500
    const subCategories = await prisma.accountingCategory.findMany({
      where: { parentId: categoryId },
      select: { id: true },
    });
    const relatedIds = [categoryId, ...subCategories.map((c) => c.id)];
    const recordCount = await prisma.accountingRecord.count({
      where: { categoryId: { in: relatedIds } },
    });
    if (recordCount > 0) {
      throw new AppError(409, `该分类（含子分类）下仍有 ${recordCount} 条记账记录，请先删除或迁移这些记录`);
    }

    // 删除关联的子分类与该分类
    await prisma.accountingCategory.deleteMany({
      where: { parentId: categoryId },
    });
    await prisma.accountingCategory.delete({
      where: { id: categoryId },
    });

    res.json(success(null));
  })
);

router.post(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { type, categoryId, amount, remark, recordDate, pics, entityId, entityIds } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!categoryId || isNaN(parseInt(categoryId))) {
      throw new AppError(422, 'categoryId is required');
    }
    const safeType = validateRecordType(type);
    const safeAmount = validateAmount(amount);
    const safeDate = validateRecordDate(recordDate);

    const category = await prisma.accountingCategory.findUnique({
      where: { id: parseInt(categoryId) },
    });
    if (!category) {
      throw new AppError(404, 'Category not found');
    }
    if (category.type !== safeType) {
      throw new AppError(400, 'Category type mismatch');
    }
    if (category.familyId !== null && category.familyId !== familyId) {
      throw new AppError(403, 'Category not available');
    }

    // 验证 entityIds
    let resolvedEntityId: number | null = entityId ? parseInt(entityId) : null;
    let validatedIds: number[] = [];

    if (entityIds && Array.isArray(entityIds)) {
      validatedIds = entityIds.map(id => parseInt(id)).filter(id => !isNaN(id));
      if (validatedIds.length > 0 && !resolvedEntityId) {
        resolvedEntityId = validatedIds[0];
      }
    }

    if (resolvedEntityId) {
      const entity = await prisma.entity.findFirst({
        where: { id: resolvedEntityId, familyId, status: 1 },
      });
      if (!entity) {
        throw new AppError(404, 'Primary entity not found');
      }
    }

    const record = await prisma.accountingRecord.create({
      data: {
        familyId,
        userId: user.id,
        type: safeType,
        categoryId: category.id,
        amount: String(safeAmount),
        remark,
        recordDate: safeDate,
        pics: Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null),
        entityId: resolvedEntityId ?? null,
        createdAt: new Date().toISOString(),
      },
    });

    // 创建多实体关联的 RecordLink 记录
    if (validatedIds.length > 0) {
      for (const entId of validatedIds) {
        await prisma.recordLink.create({
          data: {
            familyId,
            sourceType: 'accounting_record',
            sourceId: record.id,
            targetType: 'entity',
            targetId: entId,
            linkType: 'associated_entity',
          },
        });
      }
    }

    const categoryName = category?.name || (safeType === 1 ? '收入' : '支出');
    const verb = safeType === 1 ? '创建了记账收入' : '创建了记账支出';
    const actionText = `${verb} [${categoryName}: ${safeAmount}元]`;

    // 针对每个关联的实体各自生成一条系统日志，保证每位关联实体的详情页都能展示该记账记录
    if (validatedIds.length > 0) {
      for (const entId of validatedIds) {
        try {
          await createSystemLog({
            userId: user.id,
            familyId,
            action: actionText,
            entityId: entId,
            logType: 'consumption',
            content: remark,
          });
        } catch (e) {
          console.error(`Failed to create system log for entity ${entId}:`, e);
        }
      }
    } else {
      try {
        await createSystemLog({
          userId: user.id,
          familyId,
          action: actionText,
          entityId: resolvedEntityId ?? null,
          logType: 'consumption',
          content: remark,
        });
      } catch (e) {
        console.error('Failed to create system timeline log:', e);
      }
    }

    res.json(success({ id: record.id }));
  })
);

router.put(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const recordId = parseInt(req.params.id);
    const { type, categoryId, amount, remark, recordDate, entityId, pics } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.accountingRecord.findUnique({
      where: { id: recordId },
    });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Record not found');
    }

    const updateData: Record<string, unknown> = {};

    if (type !== undefined) updateData.type = validateRecordType(type);
    if (categoryId !== undefined) {
      const cat = await prisma.accountingCategory.findUnique({
        where: { id: categoryId },
      });
      if (!cat) throw new AppError(404, 'Category not found');
      if (cat.familyId !== null && cat.familyId !== familyId)
        throw new AppError(403, 'Category not available');
      // 同时修改 type 时，校验分类与类型匹配
      const effectiveType = (updateData.type as number) ?? existing.type;
      if (cat.type !== effectiveType) throw new AppError(400, 'Category type mismatch');
      updateData.categoryId = categoryId;
    }
    if (amount !== undefined) updateData.amount = String(validateAmount(amount));
    if (remark !== undefined) updateData.remark = remark;
    if (recordDate !== undefined) updateData.recordDate = validateRecordDate(recordDate);
    if (entityId !== undefined) {
      if (entityId === null || entityId === '' || entityId === 0) {
        updateData.entityId = null;
      } else {
        const entId = Number(entityId);
        if (!Number.isInteger(entId)) throw new AppError(422, 'entityId 无效');
        const entity = await prisma.entity.findFirst({ where: { id: entId, familyId } });
        if (!entity) throw new AppError(404, 'Entity not found in current family');
        updateData.entityId = entId;
      }
    }
    if (pics !== undefined) updateData.pics = Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null);

    if (Object.keys(updateData).length > 0) {
      await prisma.accountingRecord.update({
        where: { id: recordId },
        data: updateData,
      });
    }

    res.json(success({ id: recordId }));
  })
);

router.delete(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const recordId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const record = await prisma.accountingRecord.findUnique({
      where: { id: recordId },
    });
    if (!record || record.familyId !== familyId) {
      throw new AppError(404, 'Record not found');
    }

    // 跨模块同步删除：同步删除关联的车辆费用和加油记录
    await prisma.$transaction(async (tx) => {
      // 删除关联的 VehicleExpense
      await tx.vehicleExpense.deleteMany({
        where: { accountingRecordId: recordId },
      });

      // 删除关联的 FuelRecord（解除关联）
      await tx.fuelRecord.updateMany({
        where: { accountingRecordId: recordId },
        data: { accountingRecordId: null },
      });

      // 删除记账记录
      await tx.accountingRecord.delete({ where: { id: recordId } });
    });

    res.json(success(null));
  })
);

router.get(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    let startDate = req.query.startDate as string | undefined;
    let endDate = req.query.endDate as string | undefined;
    const yearMonth = req.query.yearMonth as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const entityId = req.query.entityId ? parseInt(req.query.entityId as string) : undefined;
    const includeChildren = req.query.includeChildren !== 'false';
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (yearMonth && !startDate && !endDate) {
      const [year, month] = yearMonth.split('-').map(Number);
      startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;
    }

    const dateFilter: Record<string, unknown> = {};
    if (startDate || endDate) {
      dateFilter.recordDate = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      };
    }

    // 构建实体筛选条件
    let entityFilter: Record<string, unknown> = {};
    if (entityId) {
      const entityIds = includeChildren
        ? await EntityService.getDescendantIds(entityId, familyId)
        : [entityId];
      entityFilter = { entityId: { in: entityIds } };
    }

    const whereClause = {
      familyId,
      ...dateFilter,
      ...entityFilter,
    };

    const [total, records] = await Promise.all([
      prisma.accountingRecord.count({ where: whereClause }),
      prisma.accountingRecord.findMany({
        where: whereClause,
        orderBy: [{ recordDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        include: {
          category: { select: { name: true } },
          user: { select: { nickname: true } },
          entity: { select: { id: true, name: true, type: true } },
          fuelRecords: { select: { id: true } },
          vehicleExpenses: { select: { id: true } },
        },
      }),
    ]);

    res.json(
      success({
        total,
        page,
        size,
        items: records.map((r) => ({
          id: r.id,
          type: r.type,
          amount: r.amount,
          remark: r.remark,
          recordDate: r.recordDate,
          categoryId: r.categoryId,
          categoryName: r.category.name,
          createdBy: r.user.nickname,
          userId: r.userId,
          entityId: r.entityId,
          entityName: r.entity?.name ?? null,
          entityType: r.entity?.type ?? null,
          fuelRecordId: r.fuelRecords?.[0]?.id ?? null,
          vehicleExpenseId: r.vehicleExpenses?.[0]?.id ?? null,
        })),
      })
    );
  })
);

router.get(
  '/statistics/monthly',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const yearMonth = req.query.yearMonth as string;
    const entityId = req.query.entityId ? parseInt(req.query.entityId as string) : undefined;
    const includeChildren = req.query.includeChildren !== 'false';
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const [year, month] = yearMonth.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    // 构建实体筛选条件
    let entityFilter: Record<string, unknown> = {};
    if (entityId) {
      const entityIds = includeChildren
        ? await EntityService.getDescendantIds(entityId, familyId)
        : [entityId];
      entityFilter = { entityId: { in: entityIds } };
    }

    const records = await prisma.accountingRecord.findMany({
      where: { familyId, recordDate: { gte: startDate, lte: endDate }, ...entityFilter, ...(req.query.scope === 'mine' ? { userId: user.id } : {}) },
      include: { category: { select: { name: true } } },
    });

    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};
    const incomeCategoryTotals: Record<string, number> = {};
    const dailyMap: Record<string, { day: number; income: number; expense: number }> = {};

    for (const r of records) {
      const amount = parseFloat(r.amount);
      if (r.type === 1) {
        income += amount;
        const catName = r.category.name;
        incomeCategoryTotals[catName] = (incomeCategoryTotals[catName] || 0) + amount;
      } else {
        expense += amount;
        const catName = r.category.name;
        categoryTotals[catName] = (categoryTotals[catName] || 0) + amount;
      }

      const day = parseInt(r.recordDate.slice(-2));
      if (!dailyMap[r.recordDate]) {
        dailyMap[r.recordDate] = { day, income: 0, expense: 0 };
      }
      if (r.type === 1) dailyMap[r.recordDate].income += amount;
      else dailyMap[r.recordDate].expense += amount;
    }

    const byCategory = Object.entries(categoryTotals)
      .map(([categoryName, total]) => ({
        categoryName,
        amount: total,
        percent: expense > 0 ? Math.round((total / expense) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const incomeByCategory = Object.entries(incomeCategoryTotals)
      .map(([categoryName, total]) => ({
        categoryName,
        amount: total,
        percent: income > 0 ? Math.round((total / income) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    res.json(
      success({
        yearMonth,
        income,
        expense,
        balance: income - expense,
        byCategory,
        incomeByCategory,
        dailyTrend: Object.values(dailyMap).sort((a, b) => a.day - b.day),
      })
    );
  })
);

router.get(
  '/statistics/yearly',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const year = parseInt(req.query.year as string);
    const entityId = req.query.entityId ? parseInt(req.query.entityId as string) : undefined;
    const includeChildren = req.query.includeChildren !== 'false';
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;

    // 构建实体筛选条件
    let entityFilter: Record<string, unknown> = {};
    if (entityId) {
      const entityIds = includeChildren
        ? await EntityService.getDescendantIds(entityId, familyId)
        : [entityId];
      entityFilter = { entityId: { in: entityIds } };
    }

    const records = await prisma.accountingRecord.findMany({
      where: { familyId, recordDate: { gte: startDate, lte: endDate }, ...entityFilter },
      include: { category: { select: { name: true } } },
    });

    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};
    const monthlyMap: Record<string, { month: string; income: number; expense: number }> = {};

    for (const r of records) {
      const amount = parseFloat(r.amount);
      if (r.type === 1) income += amount;
      else {
        expense += amount;
        const catName = r.category.name;
        categoryTotals[catName] = (categoryTotals[catName] || 0) + amount;
      }

      const month = r.recordDate.slice(0, 7);
      if (!monthlyMap[month]) {
        monthlyMap[month] = { month, income: 0, expense: 0 };
      }
      if (r.type === 1) monthlyMap[month].income += amount;
      else monthlyMap[month].expense += amount;
    }

    const byCategory = Object.entries(categoryTotals)
      .map(([categoryName, total]) => ({
        categoryName,
        amount: total,
        percent: expense > 0 ? Math.round((total / expense) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    res.json(
      success({
        year,
        income,
        expense,
        balance: income - expense,
        monthlyTrend: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
        byCategory,
      })
    );
  })
);

// GET /statistics/range?startDate=&endDate=&scope=mine - 自定义时间段统计（按月汇总趋势）
router.get(
  '/statistics/range',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      throw new AppError(422, 'startDate and endDate (YYYY-MM-DD) are required');
    }

    const records = await prisma.accountingRecord.findMany({
      where: { familyId, recordDate: { gte: startDate, lte: endDate }, ...(req.query.scope === 'mine' ? { userId: user.id } : {}) },
      include: { category: { select: { name: true } } },
    });

    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};
    const incomeCategoryTotals: Record<string, number> = {};
    const monthlyMap: Record<string, { month: string; income: number; expense: number }> = {};

    for (const r of records) {
      const amount = parseFloat(r.amount);
      if (r.type === 1) {
        income += amount;
        const catName = r.category.name;
        incomeCategoryTotals[catName] = (incomeCategoryTotals[catName] || 0) + amount;
      } else {
        expense += amount;
        const catName = r.category.name;
        categoryTotals[catName] = (categoryTotals[catName] || 0) + amount;
      }
      const month = r.recordDate.slice(0, 7);
      if (!monthlyMap[month]) monthlyMap[month] = { month, income: 0, expense: 0 };
      if (r.type === 1) monthlyMap[month].income += amount;
      else monthlyMap[month].expense += amount;
    }

    const byCategory = Object.entries(categoryTotals)
      .map(([categoryName, total]) => ({ categoryName, amount: total, percent: expense > 0 ? Math.round((total / expense) * 10000) / 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
    const incomeByCategory = Object.entries(incomeCategoryTotals)
      .map(([categoryName, total]) => ({ categoryName, amount: total, percent: income > 0 ? Math.round((total / income) * 10000) / 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);

    const daysCount = Math.max(1, Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1);

    res.json(success({
      startDate,
      endDate,
      income,
      expense,
      balance: income - expense,
      byCategory,
      incomeByCategory,
      monthlyTrend: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
      daysCount,
    }));
  })
);

export default router;