import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

const VALID_LOG_TYPES = [
  'mileage_update',
  'maintenance_detail',
  'violation',
  'inspection',
  'custom',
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
 * POST /vehicles/:id/logs — 创建车辆日志
 */
router.post(
  '/:id/logs',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const { logType, logDate, title, content, mileage, pics, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { detail } = await requireVehicleEntity(entityId, familyId);

    if (!logType || !VALID_LOG_TYPES.includes(logType)) {
      throw new AppError(422, `logType must be one of: ${VALID_LOG_TYPES.join(', ')}`);
    }
    if (!logDate) throw new AppError(422, 'logDate is required');
    if (!title) throw new AppError(422, 'title is required');

    const log = await prisma.vehicleLog.create({
      data: {
        entityId,
        familyId,
        userId: user.id,
        logType,
        logDate,
        title,
        content: content ?? null,
        mileage: mileage ?? null,
        pics: pics?.length ? (Array.isArray(pics) ? pics.join(',') : pics) : null,
        meta: meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null,
      },
    });

    // 如果是里程更新日志，同步更新车辆里程
    if (logType === 'mileage_update' && mileage && mileage > detail.currentMileage) {
      await prisma.vehicleDetail.update({
        where: { id: detail.id },
        data: { currentMileage: mileage },
      });
    }

    res.json(success({ id: log.id }));
  })
);

/**
 * GET /vehicles/:id/logs — 获取车辆日志列表
 */
router.get(
  '/:id/logs',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const logType = req.query.logType as string | undefined;
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const whereClause: Record<string, unknown> = { entityId };
    if (logType) whereClause.logType = logType;
    if (year) {
      whereClause.logDate = { gte: `${year}-01-01`, lte: `${year}-12-31` };
    }

    const [total, logs] = await Promise.all([
      prisma.vehicleLog.count({ where: whereClause }),
      prisma.vehicleLog.findMany({
        where: whereClause,
        orderBy: [{ logDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        include: {
          user: { select: { id: true, nickname: true } },
        },
      }),
    ]);

    res.json(
      success({
        total,
        page,
        size,
        items: logs.map((l) => ({
          id: l.id,
          userId: l.user.id,
          logType: l.logType,
          logDate: l.logDate,
          title: l.title,
          content: l.content,
          mileage: l.mileage,
          pics: l.pics ? l.pics.split(',') : [],
          meta: l.meta ? JSON.parse(l.meta) : null,
          createdBy: l.user.nickname,
          createdAt: l.createdAt,
        })),
      })
    );
  })
);

/**
 * PUT /vehicles/:id/logs/:logId — 更新日志
 */
router.put(
  '/:id/logs/:logId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const logId = parseInt(req.params.logId);
    const { logDate, title, content, mileage, pics, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { detail } = await requireVehicleEntity(entityId, familyId);

    const existing = await prisma.vehicleLog.findFirst({
      where: { id: logId, entityId },
    });
    if (!existing) throw new AppError(404, 'Log not found');

    const updateData: Record<string, unknown> = {};
    if (logDate !== undefined) updateData.logDate = logDate;
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (mileage !== undefined) updateData.mileage = mileage;
    if (pics !== undefined)
      updateData.pics = pics?.length ? (Array.isArray(pics) ? pics.join(',') : pics) : null;
    if (meta !== undefined)
      updateData.meta = meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null;

    if (Object.keys(updateData).length > 0) {
      await prisma.vehicleLog.update({
        where: { id: logId },
        data: updateData,
      });
    }

    // 如果更新了里程，同步更新车辆
    if (mileage && mileage > detail.currentMileage) {
      await prisma.vehicleDetail.update({
        where: { id: detail.id },
        data: { currentMileage: mileage },
      });
    }

    res.json(success({ id: logId }));
  })
);

/**
 * DELETE /vehicles/:id/logs/:logId — 删除日志
 */
router.delete(
  '/:id/logs/:logId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const logId = parseInt(req.params.logId);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const existing = await prisma.vehicleLog.findFirst({
      where: { id: logId, entityId },
    });
    if (!existing) throw new AppError(404, 'Log not found');

    await prisma.vehicleLog.delete({ where: { id: logId } });
    res.json(success(null));
  })
);

export default router;
