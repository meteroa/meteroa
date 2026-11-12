import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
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

/**
 * POST /budgets — 设定月度预算
 */
router.post(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { categoryId, yearMonth, amount } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!categoryId) throw new AppError(422, 'categoryId is required');
    if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) {
      throw new AppError(422, 'yearMonth must be YYYY-MM format');
    }
    if (!amount || parseFloat(amount) <= 0) {
      throw new AppError(422, 'amount must be positive');
    }

    // 验证分类存在
    const category = await prisma.accountingCategory.findFirst({
      where: {
        id: categoryId,
        OR: [{ familyId: null }, { familyId }],
        type: 2, // 只允许支出类目
      },
    });
    if (!category) throw new AppError(404, 'Category not found or not an expense category');

    // Upsert：如果已存在则更新
    const budget = await prisma.budget.upsert({
      where: {
        familyId_categoryId_yearMonth: {
          familyId,
          categoryId,
          yearMonth,
        },
      },
      create: {
        familyId,
        categoryId,
        yearMonth,
        amount: String(amount),
      },
      update: {
        amount: String(amount),
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success({ id: budget.id }));
  })
);

/**
 * GET /budgets — 查询预算列表（含实际支出对比）
 */
router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const yearMonth = (req.query.yearMonth as string) || new Date().toISOString().slice(0, 7);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const budgets = await prisma.budget.findMany({
      where: { familyId, yearMonth },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            icon: true,
            parentId: true,
            parent: { select: { name: true } },
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    // 计算实际支出
    const [year, month] = yearMonth.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    // 获取所有分类 ID（含子分类）用于查询实际支出
    const categoryIds = budgets.map((b) => b.categoryId);

    // 对于一级类目，需要包含其子分类的支出
    const parentCategoryIds = budgets
      .filter((b) => b.category.parentId === null)
      .map((b) => b.categoryId);

    let childCategoryIds: number[] = [];
    if (parentCategoryIds.length > 0) {
      const children = await prisma.accountingCategory.findMany({
        where: { parentId: { in: parentCategoryIds } },
        select: { id: true, parentId: true },
      });
      childCategoryIds = children.map((c) => c.id);
    }

    const allCategoryIds = [...new Set([...categoryIds, ...childCategoryIds])];

    const records = await prisma.accountingRecord.findMany({
      where: {
        familyId,
        type: 2,
        categoryId: { in: allCategoryIds },
        recordDate: { gte: startDate, lte: endDate },
      },
      select: { categoryId: true, amount: true },
    });

    // 子分类 → 父分类映射
    const childToParent: Record<number, number> = {};
    if (parentCategoryIds.length > 0) {
      const children = await prisma.accountingCategory.findMany({
        where: { parentId: { in: parentCategoryIds } },
        select: { id: true, parentId: true },
      });
      for (const c of children) {
        if (c.parentId) childToParent[c.id] = c.parentId;
      }
    }

    // 按分类汇总实际支出
    const actualMap: Record<number, number> = {};
    for (const r of records) {
      const catId = r.categoryId;
      // 直接归到该分类
      actualMap[catId] = (actualMap[catId] || 0) + parseFloat(r.amount);
      // 如果是子分类，也归到父分类
      if (childToParent[catId]) {
        actualMap[childToParent[catId]] =
          (actualMap[childToParent[catId]] || 0) + parseFloat(r.amount);
      }
    }

    const result = budgets.map((b) => {
      const budgetAmount = parseFloat(b.amount);
      const actualAmount = actualMap[b.categoryId] || 0;
      const remaining = budgetAmount - actualAmount;
      const usagePercent =
        budgetAmount > 0 ? Math.round((actualAmount / budgetAmount) * 10000) / 100 : 0;

      return {
        id: b.id,
        categoryId: b.categoryId,
        categoryName: b.category.name,
        categoryIcon: b.category.icon,
        parentCategoryName: b.category.parent?.name ?? null,
        yearMonth: b.yearMonth,
        budgetAmount: Math.round(budgetAmount * 100) / 100,
        actualAmount: Math.round(actualAmount * 100) / 100,
        remaining: Math.round(remaining * 100) / 100,
        usagePercent,
        isOverBudget: remaining < 0,
      };
    });

    res.json(success(result));
  })
);

/**
 * PUT /budgets/:id — 修改预算
 */
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const budgetId = parseInt(req.params.id);
    const { amount } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const budget = await prisma.budget.findFirst({
      where: { id: budgetId, familyId },
    });
    if (!budget) throw new AppError(404, 'Budget not found');

    if (amount !== undefined) {
      if (parseFloat(amount) <= 0) throw new AppError(422, 'amount must be positive');
      await prisma.budget.update({
        where: { id: budgetId },
        data: { amount: String(amount), updatedAt: new Date().toISOString() },
      });
    }

    res.json(success({ id: budgetId }));
  })
);

/**
 * DELETE /budgets/:id — 删除预算
 */
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const budgetId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const budget = await prisma.budget.findFirst({
      where: { id: budgetId, familyId },
    });
    if (!budget) throw new AppError(404, 'Budget not found');

    await prisma.budget.delete({ where: { id: budgetId } });
    res.json(success(null));
  })
);

/**
 * GET /budgets/analysis — 预算 vs 实际分析（汇总）
 */
router.get(
  '/analysis',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const yearMonth = (req.query.yearMonth as string) || new Date().toISOString().slice(0, 7);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const budgets = await prisma.budget.findMany({
      where: { familyId, yearMonth },
      include: { category: { select: { name: true, icon: true, parentId: true } } },
    });

    const [year, month] = yearMonth.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    // 一级类目预算需把子分类支出也计入（与 GET / 列表口径一致）
    const parentIds = budgets.filter((b) => b.category.parentId === null).map((b) => b.categoryId);
    const childToParent: Record<number, number> = {};
    if (parentIds.length > 0) {
      const children = await prisma.accountingCategory.findMany({
        where: { parentId: { in: parentIds } },
        select: { id: true, parentId: true },
      });
      for (const c of children) {
        if (c.parentId) childToParent[c.id] = c.parentId;
      }
    }

    // 所有支出记录
    const allExpenses = await prisma.accountingRecord.findMany({
      where: { familyId, type: 2, recordDate: { gte: startDate, lte: endDate } },
      select: { amount: true, categoryId: true },
    });

    const totalExpense = allExpenses.reduce((sum, r) => sum + parseFloat(r.amount), 0);
    const totalBudget = budgets.reduce((sum, b) => sum + parseFloat(b.amount), 0);

    // 按分类汇总实际支出（子分类同时归入父分类）
    const categoryExpense: Record<number, number> = {};
    for (const r of allExpenses) {
      categoryExpense[r.categoryId] = (categoryExpense[r.categoryId] || 0) + parseFloat(r.amount);
      const parent = childToParent[r.categoryId];
      if (parent) {
        categoryExpense[parent] = (categoryExpense[parent] || 0) + parseFloat(r.amount);
      }
    }

    const overBudgetCategories = budgets
      .filter((b) => {
        const actual = categoryExpense[b.categoryId] || 0;
        return actual > parseFloat(b.amount);
      })
      .map((b) => ({
        categoryName: b.category.name,
        budget: parseFloat(b.amount),
        actual: categoryExpense[b.categoryId] || 0,
        overAmount: (categoryExpense[b.categoryId] || 0) - parseFloat(b.amount),
      }));

    res.json(
      success({
        yearMonth,
        totalBudget: Math.round(totalBudget * 100) / 100,
        totalExpense: Math.round(totalExpense * 100) / 100,
        budgetUsagePercent:
          totalBudget > 0 ? Math.round((totalExpense / totalBudget) * 10000) / 100 : 0,
        overBudgetCount: overBudgetCategories.length,
        overBudgetCategories,
      })
    );
  })
);

export default router;
