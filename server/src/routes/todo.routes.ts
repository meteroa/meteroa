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
    const assigneeId = req.query.assigneeId ? parseInt(req.query.assigneeId as string) : undefined;
    const includeChildren = req.query.includeChildren !== 'false';
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;

    let entityFilter: Record<string, unknown> = {};
    if (entityId) {
      const entityIds = includeChildren
        ? await EntityService.getDescendantIds(entityId, familyId)
        : [entityId];
      entityFilter = { entityId: { in: entityIds } };
    }

    if (assigneeId) {
      entityFilter = { ...entityFilter, assigneeId };
    }

    let dateFilter: Record<string, unknown> = {};
    if (startDate || endDate) {
      const rangeCond: Record<string, unknown> = {};
      if (startDate) rangeCond.gte = startDate;
      if (endDate) rangeCond.lte = endDate;
      dateFilter = {
        OR: [
          { status: 0 },
          { dueDate: rangeCond },
          { createdAt: rangeCond },
        ],
      };
    }

    const todos = await prisma.familyTodo.findMany({
      where: { familyId, ...entityFilter, ...dateFilter },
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

// 日历视图：按日期分组的待办
router.get(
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

    // 按日期分组
    const grouped: Record<string, unknown[]> = {};
    for (const t of todos) {
      const date = t.dueDate || '无期限';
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

// 获取当前用户的提醒列表
router.get(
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
    const { title, description, assigneeId, dueDate, entityId, entityIds, reminderTime, priority } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!title || title.trim().length === 0) {
      throw new AppError(422, 'Todo title is required');
    }

    // 解析并验证关联实体
    let resolvedEntityId: number | null = entityId ? parseInt(String(entityId)) : null;
    if (!resolvedEntityId && Array.isArray(entityIds) && entityIds.length > 0) {
      resolvedEntityId = parseInt(String(entityIds[0])) || null;
    }
    if (resolvedEntityId) {
      const entity = await prisma.entity.findFirst({
        where: { id: resolvedEntityId, familyId, status: 1 },
      });
      if (!entity) {
        resolvedEntityId = null;
      }
    }

    // 解析并容错 assigneeId (支持 User.id 或 FamilyMember.id)
    let resolvedAssigneeId: number | null = null;
    if (assigneeId !== undefined && assigneeId !== null && assigneeId !== '') {
      const parsedAssignee = parseInt(String(assigneeId));
      if (!isNaN(parsedAssignee)) {
        const targetUser = await prisma.user.findUnique({ where: { id: parsedAssignee } });
        if (targetUser) {
          resolvedAssigneeId = targetUser.id;
        } else {
          const member = await prisma.familyMember.findFirst({ where: { id: parsedAssignee, familyId } });
          if (member) {
            resolvedAssigneeId = member.userId;
          }
        }
      }
    }

    const numericPriority = typeof priority === 'number' ? priority : (parseInt(String(priority)) || 0);

    const todo = await prisma.familyTodo.create({
      data: {
        familyId,
        creatorId: user.id,
        assigneeId: resolvedAssigneeId,
        title: title.trim(),
        description: description || null,
        dueDate: dueDate || null,
        status: 0,
        entityId: resolvedEntityId,
        reminderTime: reminderTime || null,
        priority: numericPriority,
      },
    });

    // 通知负责人
    if (resolvedAssigneeId && resolvedAssigneeId !== user.id) {
      try {
        const content = reminderTime
          ? `${user.nickname} 给您分配了新任务: ${title}，提醒时间: ${reminderTime}`
          : `${user.nickname} 给您分配了新任务: ${title}`;
        await prisma.notification.create({
          data: {
            familyId,
            userId: resolvedAssigneeId,
            title: '新待办任务',
            content,
            type: 'todo',
            entityId: resolvedEntityId,
          }
        });
      } catch (err) {
        console.error('Failed to send todo notification:', err);
      }
    }

    res.json(success({ id: todo.id }));
  })
);

// 设置/更新提醒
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

    // 如果有负责人且提醒时间在未来，发送通知告知
    if (reminderTime && existing.assigneeId) {
      await prisma.notification.create({
        data: {
          familyId,
          userId: existing.assigneeId,
          title: '待办提醒已设置',
          content: `任务 "${existing.title}" 已设置提醒，将于 ${reminderTime} 提醒您`,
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

