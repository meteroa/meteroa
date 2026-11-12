import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { createSystemLog } from '../utils/timeline';

const router = Router();

// 与移动端 log.vue 表单选项、AI 视觉提示词保持一致（repair/insurance/accident 为合法类型）
const VALID_LOG_TYPES = [
  'mileage_update',
  'maintenance_detail',
  'repair',
  'insurance',
  'accident',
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
    const { logType, logDate, title, content, mileage, pics, meta: rawMeta, amount } = req.body;
    let meta = rawMeta;
    if (logType === 'violation' && amount !== undefined && (!meta || (typeof meta === 'object' && !meta.fineAmount))) {
      meta = { ...(typeof meta === 'object' ? meta : {}), fineAmount: amount };
    }
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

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

    // 同步违章罚款到车辆费用
    let parsedMeta = meta;
    if (typeof meta === 'string') {
      try { parsedMeta = JSON.parse(meta); } catch (e) { }
    }
    if (logType === 'violation' && parsedMeta && parsedMeta.fineAmount && Number(parsedMeta.fineAmount) > 0) {
      const fineCat = await prisma.accountingCategory.findFirst({
        where: {
          OR: [{ familyId: null }, { familyId }],
          name: '违章罚款',
          type: 2,
        },
      });
      const fallbackCat = await prisma.accountingCategory.findFirst({
        where: { name: '交通', familyId: null },
      });
      const categoryId = fineCat?.id || fallbackCat?.id || 1;

      const vehicleLabel = detail.plate || detail.brand || entity.name;

      const accRecord = await prisma.accountingRecord.create({
        data: {
          familyId,
          userId: user.id,
          type: 2, // 支出
          categoryId,
          amount: String(parsedMeta.fineAmount),
          remark: `${title} 罚款 - ${vehicleLabel}`,
          recordDate: logDate,
          entityId,
        }
      });

      await prisma.vehicleExpense.create({
        data: {
          entityId,
          familyId,
          userId: user.id,
          expenseType: 'fine',
          expenseDate: logDate,
          amount: String(parsedMeta.fineAmount),
          title: `${title} 罚款`,
          description: `违章罚款记录 (logId: ${log.id})`,
          accountingRecordId: accRecord.id,
        }
      });
    }

    try {
      const vehicleLabel = detail.plate || detail.brand || entity.name;
      await createSystemLog({
        userId: user.id,
        familyId,
        action: `记录了车辆事件 [${vehicleLabel}: ${title}]`,
        entityId,
        logType: 'vehicle_log',
        content: content || null,
        relatedIds: `vehicleLog:${log.id}`,
      });
    } catch (e) {
      console.error('Failed to create timeline log for vehicle log:', e);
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
        items: logs.map((l) => {
          const parsedMeta = l.meta ? JSON.parse(l.meta) : null;
          return {
            id: l.id,
            userId: l.user.id,
            logType: l.logType,
            logDate: l.logDate,
            title: l.title,
            content: l.content,
            mileage: l.mileage,
            pics: l.pics ? l.pics.split(',') : [],
            meta: parsedMeta,
            amount: parsedMeta?.fineAmount || null,
            createdBy: l.user.nickname,
            createdAt: l.createdAt,
          };
        }),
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
    const { logDate, title, content, mileage, pics, meta: rawMeta, amount } = req.body;
    let meta = rawMeta;
    if (amount !== undefined && (!meta || (typeof meta === 'object' && !meta.fineAmount))) {
      meta = { ...(typeof meta === 'object' ? meta : {}), fineAmount: amount };
    }
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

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

    // 同步违章罚款更新
    let parsedMeta = meta;
    if (typeof meta === 'string') {
      try { parsedMeta = JSON.parse(meta); } catch (e) { }
    }
    if (existing.logType === 'violation' && parsedMeta) {
      const expenseDescPattern = `(logId: ${logId})`;
      const matchedExpense = await prisma.vehicleExpense.findFirst({
        where: {
          entityId,
          expenseType: 'fine',
          description: { contains: expenseDescPattern }
        }
      });

      if (parsedMeta.fineAmount && Number(parsedMeta.fineAmount) > 0) {
        if (matchedExpense) {
          // Update both VehicleExpense and AccountingRecord
          await prisma.vehicleExpense.update({
            where: { id: matchedExpense.id },
            data: {
              amount: String(parsedMeta.fineAmount),
              expenseDate: logDate || existing.logDate,
              title: `${title || existing.title} 罚款`,
            }
          });

          if (matchedExpense.accountingRecordId) {
            const vehicleLabel = detail.plate || detail.brand || entity.name;
            await prisma.accountingRecord.update({
              where: { id: matchedExpense.accountingRecordId },
              data: {
                amount: String(parsedMeta.fineAmount),
                recordDate: logDate || existing.logDate,
                remark: `${title || existing.title} 罚款 - ${vehicleLabel}`,
              }
            });
          }
        } else {
          const fineCat = await prisma.accountingCategory.findFirst({
            where: {
              OR: [{ familyId: null }, { familyId }],
              name: '违章罚款',
              type: 2,
            },
          });
          const fallbackCat = await prisma.accountingCategory.findFirst({
            where: { name: '交通', familyId: null },
          });
          const categoryId = fineCat?.id || fallbackCat?.id || 1;

          const vehicleLabel = detail.plate || detail.brand || entity.name;

          const accRecord = await prisma.accountingRecord.create({
            data: {
              familyId,
              userId: user.id,
              type: 2,
              categoryId,
              amount: String(parsedMeta.fineAmount),
              remark: `${title || existing.title} 罚款 - ${vehicleLabel}`,
              recordDate: logDate || existing.logDate,
              entityId,
            }
          });

          await prisma.vehicleExpense.create({
            data: {
              entityId,
              familyId,
              userId: user.id,
              expenseType: 'fine',
              expenseDate: logDate || existing.logDate,
              amount: String(parsedMeta.fineAmount),
              title: `${title || existing.title} 罚款`,
              description: `违章罚款记录 (logId: ${logId})`,
              accountingRecordId: accRecord.id,
            }
          });
        }
      } else if (matchedExpense) {
        // Delete both VehicleExpense and AccountingRecord
        await prisma.vehicleExpense.delete({
          where: { id: matchedExpense.id }
        });
        if (matchedExpense.accountingRecordId) {
          await prisma.accountingRecord.delete({
            where: { id: matchedExpense.accountingRecordId }
          });
        }
      }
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

    if (existing.logType === 'violation') {
      const expenseDescPattern = `(logId: ${logId})`;
      const matchedExpenses = await prisma.vehicleExpense.findMany({
        where: {
          entityId,
          expenseType: 'fine',
          description: { contains: expenseDescPattern }
        }
      });
      for (const exp of matchedExpenses) {
        await prisma.vehicleExpense.delete({ where: { id: exp.id } });
        if (exp.accountingRecordId) {
          await prisma.accountingRecord.delete({ where: { id: exp.accountingRecordId } });
        }
      }
    }

    res.json(success(null));
  })
);

export default router;
