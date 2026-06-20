import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { EntityService } from '../services/entity.service';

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

router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const entityId = req.query.entityId ? parseInt(req.query.entityId as string) : undefined;
    const includeChildren = req.query.includeChildren !== 'false';

    let entityFilter: Record<string, unknown> = {};
    if (entityId) {
      const entityIds = includeChildren
        ? await EntityService.getDescendantIds(entityId, familyId)
        : [entityId];
      entityFilter = { entityId: { in: entityIds } };
    }

    const todos = await prisma.familyTodo.findMany({
      where: { familyId, ...entityFilter },
      orderBy: [
        { priority: 'desc' },
        { status: 'asc' },
        { createdAt: 'desc' },
      ],
      include: {
        creator: { select: { id: true, nickname: true } },
        assignee: { select: { id: true, nickname: true } },
        entity: { select: { id: true, name: true, type: true } },
      }
    });

    res.json(success(todos));
  })
);

// 鏃ュ巻瑙嗗浘锛氭寜鏃ユ湡鍒嗙粍鐨勫緟鍔?router.get(
  '/calendar',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const yearMonth = req.query.yearMonth as string | undefined;

    const where: Record<string, unknown> = { familyId, status: 0 };
    if (yearMonth) where.dueDate = { startsWith: yearMonth };

    const todos = await prisma.familyTodo.findMany({
      where,
      orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
      include: {
        creator: { select: { id: true, nickname: true } },
        assignee: { select: { id: true, nickname: true } },
      },
    });

    // 鎸夋棩鏈熷垎缁?    const grouped: Record<string, unknown[]> = {};
    for (const t of todos) {
      const date = t.dueDate || '鏃犳湡闄?;
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push({
        id: t.id,
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        priority: t.priority,
        assignee: t.assignee,
        creator: t.creator,
        reminderTime: t.reminderTime,
      });
    }

    res.json(success(grouped));
  })
);

// 鑾峰彇褰撳墠鐢ㄦ埛鐨勬彁閱掑垪琛?router.get(
  '/reminders',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const todos = await prisma.familyTodo.findMany({
      where: {
        familyId,
        assigneeId: user.id,
        status: 0,
        reminderTime: { not: null },
      },
      orderBy: [{ reminderTime: 'asc' }],
      include: {
        creator: { select: { nickname: true } },
      },
    });

    const now = new Date();
    const upcoming = todos.filter(t => {
      if (!t.reminderTime) return false;
      return new Date(t.reminderTime) > now;
    });

    res.json(success(upcoming.map(t => ({
      id: t.id,
      title: t.title,
      reminderTime: t.reminderTime,
      dueDate: t.dueDate,
      priority: t.priority,
      creator: t.creator,
    }))));
  })
);

router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, description, assigneeId, dueDate, entityId, reminderTime, priority } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!title || title.trim().length === 0) {
      throw new AppError(422, 'Todo title is required');
    }

    if (entityId) {
      const entity = await prisma.entity.findFirst({
        where: { id: entityId, familyId, status: 1 },
      });
      if (!entity) {
        throw new AppError(404, 'Entity not found');
      }
    }

    const todo = await prisma.familyTodo.create({
      data: {
        familyId,
        creatorId: user.id,
        assigneeId: assigneeId ? parseInt(assigneeId) : null,
        title,
        description,
        dueDate,
        status: 0,
        entityId: entityId ?? null,
        reminderTime: reminderTime || null,
        priority: priority || 0,
      },
    });

    // 閫氱煡璐熻矗浜?    if (assigneeId && parseInt(assigneeId) !== user.id) {
      const content = reminderTime
        ? `${user.nickname} 缁欐偍鍒嗛厤浜嗘柊浠诲姟: ${title}锛屾彁閱掓椂闂? ${reminderTime}`
        : `${user.nickname} 缁欐偍鍒嗛厤浜嗘柊浠诲姟: ${title}`;
      await prisma.notification.create({
        data: {
          familyId,
          userId: parseInt(assigneeId),
          title: '鏂板緟鍔炰换鍔?,
          content,
          type: 'todo',
          entityId: entityId ?? null,
        }
      });
    }

    res.json(success({ id: todo.id }));
  })
);

// 璁剧疆/鏇存柊鎻愰啋
router.post(
  '/:id/reminder',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const todoId = parseInt(req.params.id);
    const { reminderTime } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyTodo.findUnique({ where: { id: todoId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Todo not found');
    }

    await prisma.familyTodo.update({
      where: { id: todoId },
      data: {
        reminderTime: reminderTime || null,
        reminderSent: 0,
        updatedAt: new Date().toISOString(),
      },
    });

    // 濡傛灉鏈夎礋璐ｄ汉涓旀彁閱掓椂闂村湪鏈潵锛屽彂閫氱煡鍛婄煡
    if (reminderTime && existing.assigneeId) {
      await prisma.notification.create({
        data: {
          familyId,
          userId: existing.assigneeId,
          title: '寰呭姙鎻愰啋宸茶缃?,
          content: `浠诲姟 "${existing.title}" 宸茶缃彁閱掞紝灏嗕簬 ${reminderTime} 鎻愰啋鎮╜,
          type: 'todo_reminder',
        }
      });
    }

    res.json(success({ id: todoId, reminderTime }));
  })
);

router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const todoId = parseInt(req.params.id);
    const { title, description, assigneeId, dueDate, status, entityId, reminderTime, priority } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyTodo.findUnique({ where: { id: todoId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Todo not found');
    }

    if (existing.creatorId !== user.id && (title !== undefined || description !== undefined || assigneeId !== undefined || dueDate !== undefined || entityId !== undefined || reminderTime !== undefined || priority !== undefined)) {
      throw new AppError(403, 'Only creator can edit this todo');
    }

    const completedAt = status === 1 && existing.status === 0 ? new Date().toISOString() : existing.completedAt;
    const newStatus = status !== undefined ? status : existing.status;

    await prisma.familyTodo.update({
      where: { id: todoId },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(assigneeId !== undefined && { assigneeId: assigneeId ? parseInt(assigneeId) : null }),
        ...(dueDate !== undefined && { dueDate }),
        ...(entityId !== undefined && { entityId }),
        ...(reminderTime !== undefined && { reminderTime }),
        ...(priority !== undefined && { priority }),
        status: newStatus,
        completedAt,
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success({ id: todoId }));
  })
);

router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const todoId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyTodo.findUnique({ where: { id: todoId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Todo not found');
    }
    if (existing.creatorId !== user.id) {
      throw new AppError(403, 'Only creator can delete this todo');
    }

    await prisma.familyTodo.delete({ where: { id: todoId } });
    res.json(success(null));
  })
);

export default router;

