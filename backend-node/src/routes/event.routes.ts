import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

function actorName(user: { nickname?: string | null } | null | undefined) {
  return user?.nickname || "家庭成员";
}

function targetName(entity: { name?: string | null } | null | undefined, fallback = "家庭") {
  return entity?.name || fallback;
}

function activityTitle(actor: string, action: string, target: string) {
  return `${actor} 创建了${action}，关联到 ${target}`;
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

// 家庭事件时间线（关联实体）
const SYSTEM_LOG_TYPES = ['consumption', 'task_created', 'task_completed', 'asset_change', 'refuel', 'expense', 'vehicle_log'];

router.get(
  '/timeline',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const { type, startDate, endDate, page = '1', size = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const sizeNum = parseInt(size as string) || 20;
    const skip = (pageNum - 1) * sizeNum;

    const where: any = {
      familyId,
      logType: { in: SYSTEM_LOG_TYPES }
    };

    if (type && typeof type === 'string' && type !== 'all') {
      if (type === 'task') {
        where.logType = { in: ['task_created', 'task_completed'] };
      } else {
        where.logType = type;
      }
    }

    if (startDate || endDate) {
      where.logDate = {};
      if (startDate) where.logDate.gte = startDate as string;
      if (endDate) where.logDate.lte = endDate as string;
    }

    const total = await prisma.familyLog.count({ where });
    const logs = await prisma.familyLog.findMany({
      where,
      orderBy: [{ logDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: sizeNum,
      include: {
        user: { select: { id: true, nickname: true, avatar: true } },
        entity: { select: { id: true, name: true, type: true, icon: true } },
      }
    });

    res.json(success({
      items: logs.map(l => ({
        id: l.id,
        type: l.logType,
        title: l.title,
        content: l.content,
        date: l.logDate,
        userId: l.userId,
        entityId: l.entityId,
        createdAt: l.createdAt,
        metadata: {
          pics: l.pics,
          entityName: l.entity?.name ?? null,
          creatorName: l.user?.nickname ?? null
        }
      })),
      total,
      page: pageNum,
      size: sizeNum,
    }));
  })
);

export default router;
