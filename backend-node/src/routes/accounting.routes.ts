import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();
const prisma = new PrismaClient();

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
          name: c.name,
          type: c.type,
          icon: c.icon,
          sort: c.sort,
        }))
      )
    );
  })
);

router.post(
  '/categories',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, type, icon = 'wallet', sort = 0 } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!name || name.length < 1 || name.length > 50) {
      throw new AppError(422, 'name: String should have at least 1 character');
    }
    if (!type || type < 1 || type > 2) {
      throw new AppError(422, 'type: must be 1 or 2');
    }

    const category = await prisma.accountingCategory.create({
      data: { familyId, name, type, icon, sort },
    });

    res.json(success({ id: category.id }));
  })
);

router.post(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { type, categoryId, amount, remark, recordDate, pics } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const category = await prisma.accountingCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new AppError(404, 'Category not found');
    }
    if (category.type !== type) {
      throw new AppError(400, 'Category type mismatch');
    }
    if (category.familyId !== null && category.familyId !== familyId) {
      throw new AppError(403, 'Category not available');
    }

    const record = await prisma.accountingRecord.create({
      data: {
        familyId,
        userId: user.id,
        type,
        categoryId,
        amount: String(amount),
        remark,
        recordDate,
        pics: pics?.length ? pics.join(',') : null,
      },
    });

    res.json(success({ id: record.id }));
  })
);

router.put(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const recordId = parseInt(req.params.id);
    const { type, categoryId, amount, remark, recordDate } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.accountingRecord.findUnique({
      where: { id: recordId },
    });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Record not found');
    }

    const updateData: Record<string, unknown> = {};

    if (type !== undefined) updateData.type = type;
    if (categoryId !== undefined) {
      const cat = await prisma.accountingCategory.findUnique({
        where: { id: categoryId },
      });
      if (!cat) throw new AppError(404, 'Category not found');
      if (cat.familyId !== null && cat.familyId !== familyId)
        throw new AppError(403, 'Category not available');
      updateData.categoryId = categoryId;
    }
    if (amount !== undefined) updateData.amount = String(amount);
    if (remark !== undefined) updateData.remark = remark;
    if (recordDate !== undefined) updateData.recordDate = recordDate;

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

    await prisma.accountingRecord.delete({ where: { id: recordId } });
    res.json(success(null));
  })
);

router.get(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const yearMonth = req.query.yearMonth as string;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const [year, month] = yearMonth.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    const [total, records] = await Promise.all([
      prisma.accountingRecord.count({
        where: { familyId, recordDate: { gte: startDate, lte: endDate } },
      }),
      prisma.accountingRecord.findMany({
        where: { familyId, recordDate: { gte: startDate, lte: endDate } },
        orderBy: [{ recordDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        include: {
          category: { select: { name: true } },
          user: { select: { nickname: true } },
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
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const [year, month] = yearMonth.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    const records = await prisma.accountingRecord.findMany({
      where: { familyId, recordDate: { gte: startDate, lte: endDate } },
      include: { category: { select: { name: true } } },
    });

    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};
    const dailyMap: Record<string, { day: number; income: number; expense: number }> = {};

    for (const r of records) {
      const amount = parseFloat(r.amount);
      if (r.type === 1) income += amount;
      else {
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

    res.json(
      success({
        yearMonth,
        income,
        expense,
        balance: income - expense,
        byCategory,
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
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;

    const records = await prisma.accountingRecord.findMany({
      where: { familyId, recordDate: { gte: startDate, lte: endDate } },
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

export default router;