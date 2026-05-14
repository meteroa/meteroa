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

// ============================================================
// 实体间关系 CRUD
// ============================================================

/**
 * GET /relations/entities — 获取实体关系列表
 * ?sourceEntityId=1  查某实体的所有出发关系
 * ?targetEntityId=1  查某实体的所有被指向关系
 * ?entityId=1        查某实体的所有关系（双向）
 * ?relationType=belongs_to  按关系类型筛选
 */
router.get(
  '/entities',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const sourceEntityId = req.query.sourceEntityId ? parseInt(req.query.sourceEntityId as string) : undefined;
    const targetEntityId = req.query.targetEntityId ? parseInt(req.query.targetEntityId as string) : undefined;
    const entityId = req.query.entityId ? parseInt(req.query.entityId as string) : undefined;
    const relationType = req.query.relationType as string | undefined;

    // 构建查询条件
    let where: Record<string, unknown> = { familyId };

    if (entityId) {
      // 双向查：entityId 既可以是 source 也可以是 target
      where.OR = [
        { sourceEntityId: entityId },
        { targetEntityId: entityId },
      ];
    } else {
      if (sourceEntityId) where.sourceEntityId = sourceEntityId;
      if (targetEntityId) where.targetEntityId = targetEntityId;
    }
    if (relationType) where.relationType = relationType;

    const relations = await prisma.entityRelation.findMany({
      where,
      include: {
        sourceEntity: { select: { id: true, type: true, name: true, icon: true } },
        targetEntity: { select: { id: true, type: true, name: true, icon: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      success(
        relations.map((r) => ({
          id: r.id,
          sourceEntity: r.sourceEntity,
          targetEntity: r.targetEntity,
          relationType: r.relationType,
          label: r.label,
          meta: r.meta ? JSON.parse(r.meta) : null,
          createdAt: r.createdAt,
        }))
      )
    );
  })
);

/**
 * POST /relations/entities — 创建实体间关系
 * body: { sourceEntityId, targetEntityId, relationType, label?, meta? }
 */
router.post(
  '/entities',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { sourceEntityId, targetEntityId, relationType, label, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!sourceEntityId || !targetEntityId || !relationType) {
      throw new AppError(422, 'sourceEntityId, targetEntityId, and relationType are required');
    }

    if (sourceEntityId === targetEntityId) {
      throw new AppError(400, 'Cannot create a relation from an entity to itself');
    }

    // 验证两个实体都存在且属于当前家庭
    const [source, target] = await Promise.all([
      prisma.entity.findFirst({ where: { id: sourceEntityId, familyId, status: 1 } }),
      prisma.entity.findFirst({ where: { id: targetEntityId, familyId, status: 1 } }),
    ]);
    if (!source) throw new AppError(404, 'Source entity not found');
    if (!target) throw new AppError(404, 'Target entity not found');

    // 检查重复
    const existing = await prisma.entityRelation.findFirst({
      where: { sourceEntityId, targetEntityId, relationType },
    });
    if (existing) {
      throw new AppError(409, 'This relation already exists');
    }

    const relation = await prisma.entityRelation.create({
      data: {
        familyId,
        sourceEntityId,
        targetEntityId,
        relationType,
        label: label ?? null,
        meta: meta ? JSON.stringify(meta) : null,
      },
    });

    res.json(success({ id: relation.id }));
  })
);

/**
 * PUT /relations/entities/:id — 更新实体关系（修改标签或元数据）
 */
router.put(
  '/entities/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const relationId = parseInt(req.params.id);
    const { relationType, label, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.entityRelation.findUnique({ where: { id: relationId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Entity relation not found');
    }

    const updateData: Record<string, unknown> = {};
    if (relationType !== undefined) updateData.relationType = relationType;
    if (label !== undefined) updateData.label = label;
    if (meta !== undefined) updateData.meta = meta ? JSON.stringify(meta) : null;

    if (Object.keys(updateData).length > 0) {
      await prisma.entityRelation.update({
        where: { id: relationId },
        data: updateData,
      });
    }

    res.json(success({ id: relationId }));
  })
);

/**
 * DELETE /relations/entities/:id — 删除实体间关系
 */
router.delete(
  '/entities/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const relationId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.entityRelation.findUnique({ where: { id: relationId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Entity relation not found');
    }

    await prisma.entityRelation.delete({ where: { id: relationId } });
    res.json(success(null));
  })
);

// ============================================================
// 记录间关联 CRUD
// ============================================================

const VALID_RECORD_TYPES = ['accounting_record', 'todo', 'notification', 'fuel_record'];

/**
 * 验证记录存在性的辅助函数
 */
async function validateRecordExists(
  recordType: string,
  recordId: number,
  familyId: number
): Promise<{ id: number; type: string; label: string }> {
  switch (recordType) {
    case 'accounting_record': {
      const r = await prisma.accountingRecord.findFirst({
        where: { id: recordId, familyId },
        include: { category: { select: { name: true } } },
      });
      if (!r) throw new AppError(404, `Accounting record #${recordId} not found`);
      return { id: r.id, type: 'accounting_record', label: `${r.category.name} ¥${r.amount}` };
    }
    case 'todo': {
      const r = await prisma.familyTodo.findFirst({ where: { id: recordId, familyId } });
      if (!r) throw new AppError(404, `Todo #${recordId} not found`);
      return { id: r.id, type: 'todo', label: r.title };
    }
    case 'notification': {
      const r = await prisma.notification.findFirst({ where: { id: recordId, familyId } });
      if (!r) throw new AppError(404, `Notification #${recordId} not found`);
      return { id: r.id, type: 'notification', label: r.title };
    }
    case 'fuel_record': {
      const r = await prisma.fuelRecord.findFirst({ where: { id: recordId, familyId } });
      if (!r) throw new AppError(404, `Fuel record #${recordId} not found`);
      return { id: r.id, type: 'fuel_record', label: `加油 ${r.fuelDate} ¥${r.actualAmount}` };
    }
    default:
      throw new AppError(400, `Invalid record type: ${recordType}`);
  }
}

/**
 * 根据 record type 设置对应的强类型外键
 */
function buildForeignKeys(
  side: 'source' | 'target',
  recordType: string,
  recordId: number
): Record<string, number | null> {
  const keys: Record<string, number | null> = {
    [`${side}AccountingId`]: null,
    [`${side}TodoId`]: null,
    [`${side}NotificationId`]: null,
  };

  switch (recordType) {
    case 'accounting_record':
      keys[`${side}AccountingId`] = recordId;
      break;
    case 'todo':
      keys[`${side}TodoId`] = recordId;
      break;
    case 'notification':
      keys[`${side}NotificationId`] = recordId;
      break;
    // fuel_record 没有强类型外键，仅通过 sourceType/sourceId 关联
  }

  return keys;
}

/**
 * GET /relations/records — 获取记录关联列表
 * ?sourceType=accounting_record&sourceId=1  查某条记录的所有关联
 * ?targetType=todo&targetId=3               查某条记录被关联到的列表
 * ?recordType=accounting_record&recordId=1  双向查
 * ?linkType=related                         按关系类型筛选
 */
router.get(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const sourceType = req.query.sourceType as string | undefined;
    const sourceId = req.query.sourceId ? parseInt(req.query.sourceId as string) : undefined;
    const targetType = req.query.targetType as string | undefined;
    const targetId = req.query.targetId ? parseInt(req.query.targetId as string) : undefined;
    const recordType = req.query.recordType as string | undefined;
    const recordId = req.query.recordId ? parseInt(req.query.recordId as string) : undefined;
    const linkType = req.query.linkType as string | undefined;

    let where: Record<string, unknown> = { familyId };

    if (recordType && recordId) {
      // 双向查
      where.OR = [
        { sourceType: recordType, sourceId: recordId },
        { targetType: recordType, targetId: recordId },
      ];
    } else {
      if (sourceType) where.sourceType = sourceType;
      if (sourceId) where.sourceId = sourceId;
      if (targetType) where.targetType = targetType;
      if (targetId) where.targetId = targetId;
    }
    if (linkType) where.linkType = linkType;

    const links = await prisma.recordLink.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      success(
        links.map((l) => ({
          id: l.id,
          sourceType: l.sourceType,
          sourceId: l.sourceId,
          targetType: l.targetType,
          targetId: l.targetId,
          linkType: l.linkType,
          label: l.label,
          meta: l.meta ? JSON.parse(l.meta) : null,
          createdAt: l.createdAt,
        }))
      )
    );
  })
);

/**
 * POST /relations/records — 创建记录间关联
 * body: { sourceType, sourceId, targetType, targetId, linkType?, label?, meta? }
 */
router.post(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { sourceType, sourceId, targetType, targetId, linkType = 'related', label, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    // 验证类型合法性
    if (!VALID_RECORD_TYPES.includes(sourceType)) {
      throw new AppError(400, `Invalid sourceType: ${sourceType}. Must be one of: ${VALID_RECORD_TYPES.join(', ')}`);
    }
    if (!VALID_RECORD_TYPES.includes(targetType)) {
      throw new AppError(400, `Invalid targetType: ${targetType}. Must be one of: ${VALID_RECORD_TYPES.join(', ')}`);
    }

    // 不允许自己关联自己
    if (sourceType === targetType && sourceId === targetId) {
      throw new AppError(400, 'Cannot link a record to itself');
    }

    // 验证记录存在性
    await Promise.all([
      validateRecordExists(sourceType, sourceId, familyId),
      validateRecordExists(targetType, targetId, familyId),
    ]);

    // 检查重复
    const existing = await prisma.recordLink.findFirst({
      where: { sourceType, sourceId, targetType, targetId, linkType },
    });
    if (existing) {
      throw new AppError(409, 'This record link already exists');
    }

    // 构建强类型外键
    const sourceFKs = buildForeignKeys('source', sourceType, sourceId);
    const targetFKs = buildForeignKeys('target', targetType, targetId);

    const link = await prisma.recordLink.create({
      data: {
        familyId,
        sourceType,
        sourceId,
        targetType,
        targetId,
        linkType,
        label: label ?? null,
        meta: meta ? JSON.stringify(meta) : null,
        ...sourceFKs,
        ...targetFKs,
      },
    });

    res.json(success({ id: link.id }));
  })
);

/**
 * PUT /relations/records/:id — 更新记录关联
 */
router.put(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const linkId = parseInt(req.params.id);
    const { linkType, label, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.recordLink.findUnique({ where: { id: linkId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Record link not found');
    }

    const updateData: Record<string, unknown> = {};
    if (linkType !== undefined) updateData.linkType = linkType;
    if (label !== undefined) updateData.label = label;
    if (meta !== undefined) updateData.meta = meta ? JSON.stringify(meta) : null;

    if (Object.keys(updateData).length > 0) {
      await prisma.recordLink.update({
        where: { id: linkId },
        data: updateData,
      });
    }

    res.json(success({ id: linkId }));
  })
);

/**
 * DELETE /relations/records/:id — 删除记录间关联
 */
router.delete(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const linkId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.recordLink.findUnique({ where: { id: linkId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Record link not found');
    }

    await prisma.recordLink.delete({ where: { id: linkId } });
    res.json(success(null));
  })
);

export default router;
