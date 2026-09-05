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

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s).getTime());
}

// 计算某个重要日期的下一次发生日（支持每年循环）
function nextOccurrence(dateStr: string, repeatYearly: number): string | null {
  if (!repeatYearly) {
    if (dateStr < todayStr()) return null;
    return dateStr;
  }
  const md = dateStr.slice(5); // MM-DD
  let year = new Date().getFullYear();
  let occ = `${year}-${md}`;
  if (occ < todayStr()) {
    occ = `${year + 1}-${md}`;
  }
  return occ;
}

const DATE_TYPE_LABELS: Record<string, string> = {
  birthday: '生日',
  festival: '节日',
  anniversary: '纪念日',
  custom: '自定义',
};

// GET /api/dates/upcoming?days=30 - 即将到来的日期（惰性创建提醒任务）
router.get(
  '/upcoming',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const days = Math.min(365, Math.max(1, parseInt(req.query.days as string) || 30));
    const scope = req.query.scope as string | undefined;

    const dates = await prisma.importantDate.findMany({
      where: { familyId, ...(scope === 'mine' ? { userId: user.id } : {}) },
      include: { entity: { select: { id: true, name: true, icon: true } } },
    });

    const today = todayStr();
    const limit = addDays(today, days);
    const results: any[] = [];

    for (const d of dates) {
      const occ = nextOccurrence(d.date, d.repeatYearly);
      if (!occ || occ > limit) continue;

      // 惰性创建提醒任务：今天在 [发生日 - remindDays, 发生日] 窗口内
      let reminderId: number | null = null;
      const windowStart = addDays(occ, -d.remindDays);
      if (today >= windowStart && today <= occ) {
        const existing = await prisma.dateReminder.findUnique({
          where: { dateId_occurrenceDate: { dateId: d.id, occurrenceDate: occ } },
        });
        if (!existing) {
          const todo = await prisma.familyTodo.create({
            data: {
              familyId,
              creatorId: user.id,
              title: `⏰ ${d.title}`,
              description: d.notes || null,
              dueDate: occ,
              status: 0,
            },
          });
          const reminder = await prisma.dateReminder.create({
            data: { dateId: d.id, occurrenceDate: occ, todoId: todo.id },
          });
          reminderId = reminder.id;
        } else {
          reminderId = existing.id;
        }
      }

      results.push({
        id: d.id,
        title: d.title,
        date: d.date,
        occurrenceDate: occ,
        dateType: d.dateType,
        dateTypeLabel: DATE_TYPE_LABELS[d.dateType] || d.dateType,
        repeatYearly: d.repeatYearly,
        remindDays: d.remindDays,
        daysLeft: Math.ceil((new Date(occ).getTime() - new Date(today).getTime()) / 86400000),
        notes: d.notes,
        entity: d.entity ? { id: d.entity.id, name: d.entity.name, icon: d.entity.icon } : null,
        reminderCreated: reminderId !== null,
      });
    }

    results.sort((a, b) => a.daysLeft - b.daysLeft);
    res.json(success(results));
  })
);

// GET /api/dates - 所有重要日期
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const scope = req.query.scope as string | undefined;
    const dates = await prisma.importantDate.findMany({
      where: { familyId, ...(scope === 'mine' ? { userId: user.id } : {}) },
      include: { entity: { select: { id: true, name: true, icon: true } } },
      orderBy: [{ date: 'asc' }],
    });
    res.json(success(dates));
  })
);

// POST /api/dates - 创建
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { title, date, dateType, entityId, repeatYearly, remindDays, notes } = req.body;

    if (!title || !title.trim()) throw new AppError(422, 'Title is required');
    if (!date || !isValidDate(date)) throw new AppError(422, 'Invalid date, expected YYYY-MM-DD');

    if (entityId) {
      const entity = await prisma.entity.findFirst({ where: { id: entityId, familyId, status: 1 } });
      if (!entity) throw new AppError(404, 'Person entity not found');
    }

    const record = await prisma.importantDate.create({
      data: {
        familyId,
        userId: user.id,
        title: title.trim(),
        date,
        dateType: dateType || 'custom',
        entityId: entityId ?? null,
        repeatYearly: repeatYearly === 0 ? 0 : 1,
        remindDays: Number.isInteger(remindDays) && remindDays >= 0 ? remindDays : 7,
        notes: notes || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    res.json(success(record));
  })
);

// PUT /api/dates/:id - 更新
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.importantDate.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Date not found');

    const { title, date, dateType, entityId, repeatYearly, remindDays, notes } = req.body;
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (date !== undefined) {
      if (!isValidDate(date)) throw new AppError(422, 'Invalid date, expected YYYY-MM-DD');
      data.date = date;
    }
    if (dateType !== undefined) data.dateType = dateType;
    if (entityId !== undefined) data.entityId = entityId || null;
    if (repeatYearly !== undefined) data.repeatYearly = repeatYearly === 0 ? 0 : 1;
    if (remindDays !== undefined) data.remindDays = Number.isInteger(remindDays) ? remindDays : 7;
    if (notes !== undefined) data.notes = notes || null;

    const updated = await prisma.importantDate.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/dates/:id - 删除（级联删除 DateReminder，保留已创建的待办）
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.importantDate.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Date not found');

    await prisma.importantDate.delete({ where: { id } });
    res.json(success(null));
  })
);

export default router;
