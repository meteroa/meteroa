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

const SYSTEM_LOG_TYPES = ['consumption', 'task_created', 'task_completed', 'asset_change', 'refuel', 'expense', 'vehicle_log'];

// 获取日志列表
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const logType = req.query.logType as string | undefined;
    const logDate = req.query.logDate as string | undefined;
    const keyword = req.query.keyword as string | undefined;
    const associatedEntityId = req.query.associatedEntityId ? parseInt(req.query.associatedEntityId as string) : undefined;
    const creatorId = req.query.creatorId ? parseInt(req.query.creatorId as string) : undefined;
    const entityType = req.query.entityType as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = parseInt(req.query.size as string) || 20;

    const allTypes = req.query.allTypes === 'true' || req.query.includeSystem === 'true' || req.query.allTypes === '1';

    // 事件内容类型筛选（消费/待办/资产/加油/费用/车辆日志/生活事件）
    const where: any = { familyId };
    if (logType) {
      if (logType === 'task') {
        where.logType = { in: ['task_created', 'task_completed'] };
      } else if (logType === 'general') {
        where.logType = { in: ['general', 'log', 'event', 'milestone', 'memory'] };
      } else {
        where.logType = logType;
      }
    } else if (!allTypes) {
      where.logType = { notIn: SYSTEM_LOG_TYPES };
    }
    if (logDate) where.logDate = logDate;
    if (creatorId) where.userId = creatorId;
    const orConditions: any[] = [];
    if (keyword && keyword.trim()) {
      orConditions.push({ title: { contains: keyword.trim() } }, { content: { contains: keyword.trim() } });
    }
    if (associatedEntityId) {
      orConditions.push({ entityId: associatedEntityId }, { relatedIds: { contains: `,${associatedEntityId},` } });
    }
    // 按关联实体类型筛选：先查出该类型的实体，再匹配 relatedIds / entityId
    if (entityType) {
      const typeEntities = await prisma.entity.findMany({
        where: { familyId, type: entityType, status: 1 },
        select: { id: true },
      });
      const typeIds = typeEntities.map((e) => e.id);
      if (typeIds.length > 0) {
        orConditions.push({ entityId: { in: typeIds } });
        for (const id of typeIds) orConditions.push({ relatedIds: { contains: `,${id},` } });
      } else {
        orConditions.push({ id: -1 });
      }
    }
    if (orConditions.length > 0) where.OR = orConditions;

    const total = await prisma.familyLog.count({ where });
    const logs = await prisma.familyLog.findMany({
      where,
      orderBy: [{ logDate: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * size,
      take: size,
      include: {
        user: { select: { id: true, nickname: true, avatar: true } },
        entity: { select: { id: true, name: true, type: true, icon: true } },
      },
    });

    // 批量获取关联实体信息
    const allEntityIds = new Set<number>();
    logs.forEach((l: any) => {
      if (l.relatedIds) {
        l.relatedIds.split(',').forEach((idStr: string) => {
          const parsed = parseInt(idStr);
          if (!isNaN(parsed)) allEntityIds.add(parsed);
        });
      }
    });

    let entityMap = new Map<number, any>();
    if (allEntityIds.size > 0) {
      const entities = await prisma.entity.findMany({
        where: { id: { in: Array.from(allEntityIds) } },
        select: { id: true, name: true, type: true, icon: true }
      });
      entityMap = new Map(entities.map(e => [e.id, e]));
    }

    res.json(success({
      total,
      page,
      size,
      items: logs.map((l: any) => {
        const entityIds = l.relatedIds ? l.relatedIds.split(',').map((id: string) => parseInt(id)).filter((id: number) => !isNaN(id)) : [];
        const relatedEntities = entityIds.map((id: number) => entityMap.get(id)).filter(Boolean);

        return {
          id: l.id,
          title: l.title,
          content: l.content,
          logDate: l.logDate,
          logType: l.logType,
          pics: l.pics,
          entity: l.entity,
          creator: l.user,
          createdAt: l.createdAt,
          relatedEntities,
        };
      }),
    }));
  })
);

// 获取单条日志详情
router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const logId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const log = await prisma.familyLog.findFirst({
      where: { id: logId, familyId },
      include: {
        user: { select: { id: true, nickname: true, avatar: true } },
        entity: { select: { id: true, name: true, type: true, icon: true } },
      },
    });
    if (!log) {
      throw new AppError(404, 'Log not found');
    }

    const entityIds = log.relatedIds
      ? log.relatedIds.split(',').map((id: string) => parseInt(id)).filter((id: number) => !isNaN(id))
      : [];
    const relatedEntities = entityIds.length > 0
      ? await prisma.entity.findMany({
          where: { id: { in: entityIds } },
          select: { id: true, name: true, type: true, icon: true },
        })
      : [];

    res.json(success({
      id: log.id,
      title: log.title,
      content: log.content,
      logDate: log.logDate,
      logType: log.logType,
      pics: log.pics,
      entity: log.entity,
      creator: log.user,
      createdAt: log.createdAt,
      relatedEntities,
    }));
  })
);

// 创建日志
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, content, logDate, pics, entityId, relatedIds } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!title || title.trim().length === 0) {
      throw new AppError(422, 'Title is required');
    }
    if (!logDate) {
      throw new AppError(422, 'Log date is required');
    }

    if (entityId) {
      const entity = await prisma.entity.findFirst({
        where: { id: entityId, familyId, status: 1 },
      });
      if (!entity) {
        throw new AppError(404, 'Entity not found');
      }
    }

    let relatedIdsStr: string | null = null;
    if (Array.isArray(relatedIds)) {
      relatedIdsStr = relatedIds.length > 0 ? `,${relatedIds.join(',')},` : null;
    } else if (typeof relatedIds === 'string' && relatedIds.trim().length > 0) {
      relatedIdsStr = `,${relatedIds.split(',').filter(Boolean).join(',')},`;
    }

    const log = await (prisma.familyLog as any).create({
      data: {
        familyId,
        userId: user.id,
        title,
        content: content || null,
        logDate,
        logType: 'general',
        pics: pics || null,
        entityId: entityId ?? null,
        relatedIds: relatedIdsStr,
      },
    });

    res.json(success({ id: log.id }));
  })
);

// 更新日志
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const logId = parseInt(req.params.id);
    const { title, content, logDate, pics, entityId, relatedIds } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyLog.findUnique({ where: { id: logId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Log not found');
    }

    let relatedIdsStr: string | null | undefined = undefined;
    if (relatedIds !== undefined) {
      if (Array.isArray(relatedIds)) {
        relatedIdsStr = relatedIds.length > 0 ? `,${relatedIds.join(',')},` : null;
      } else if (typeof relatedIds === 'string') {
        relatedIdsStr = relatedIds.trim().length > 0 ? `,${relatedIds.split(',').filter(Boolean).join(',')},` : null;
      } else {
        relatedIdsStr = null;
      }
    }

    await (prisma.familyLog as any).update({
      where: { id: logId },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(logDate !== undefined && { logDate }),
        // logType removed
        ...(pics !== undefined && { pics }),
        ...(entityId !== undefined && { entityId }),
        ...(relatedIdsStr !== undefined && { relatedIds: relatedIdsStr }),
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success({ id: logId }));
  })
);

// 删除日志
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const logId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyLog.findUnique({ where: { id: logId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Log not found');
    }

    await prisma.familyLog.delete({ where: { id: logId } });
    res.json(success(null));
  })
);

export default router;