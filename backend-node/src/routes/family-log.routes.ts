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

// 获取日志列表
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const logType = req.query.logType as string | undefined;
    const logDate = req.query.logDate as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = parseInt(req.query.size as string) || 20;

    const where: Record<string, unknown> = { familyId };
    if (logType) where.logType = logType;
    if (logDate) where.logDate = logDate;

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

    res.json(success({
      total,
      page,
      size,
      items: logs.map(l => ({
        id: l.id,
        title: l.title,
        content: l.content,
        logDate: l.logDate,
        logType: l.logType,
        pics: l.pics,
        entity: l.entity,
        creator: l.user,
        createdAt: l.createdAt,
      })),
    }));
  })
);

// 创建日志
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, content, logDate, logType, pics, entityId } = req.body;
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

    const log = await prisma.familyLog.create({
      data: {
        familyId,
        userId: user.id,
        title,
        content: content || null,
        logDate,
        logType: logType || 'general',
        pics: pics || null,
        entityId: entityId ?? null,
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
    const { title, content, logDate, logType, pics, entityId } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyLog.findUnique({ where: { id: logId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Log not found');
    }

    await prisma.familyLog.update({
      where: { id: logId },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(logDate !== undefined && { logDate }),
        ...(logType !== undefined && { logType }),
        ...(pics !== undefined && { pics }),
        ...(entityId !== undefined && { entityId }),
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