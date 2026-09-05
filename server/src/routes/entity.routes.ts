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

// ============================================================
// 车辆 / 房屋 联动到资产
// 添加车辆自动进入「实物资产」，房屋自动进入「不动产」，修改同步
// ============================================================

function assetTypeOf(entityType: string): string | null {
  if (entityType === 'vehicle') return 'physical';
  if (entityType === 'house') return 'real_estate';
  return null;
}

function assetDescPattern(entityId: number): string {
  return `(entityId: ${entityId})`;
}

// 实体 → 资产价值（元）。车辆取购车金额；房屋 purchasePrice 单位为「万」，转元
function entityToAssetValue(type: string, meta: any): string {
  if (type === 'vehicle') {
    return meta?.purchaseAmount ? String(meta.purchaseAmount) : '0';
  }
  if (type === 'house') {
    const p = Number(meta?.purchasePrice);
    return p ? String(Math.round(p * 10000)) : '0';
  }
  return '0';
}

function parseMeta(meta: any): any {
  if (!meta) return {};
  return typeof meta === 'string' ? JSON.parse(meta) : meta;
}

// ============================================================
// 实体 CRUD
// ============================================================

/**
 * GET /entities — 获取实体列表（支持 type 筛选）
 */
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const type = req.query.type as string | undefined;

    // Auto-sync Family Members to Entity 'person'
    try {
      const members = await prisma.familyMember.findMany({
        where: { familyId },
        include: { user: true },
      });

      const existingPersons = await prisma.entity.findMany({
        where: { familyId, type: 'person', status: 1 },
      });

      const existingUserIds = existingPersons
        .map(p => p.ownerId)
        .filter((id): id is number => id !== null);

      for (const member of members) {
        if (!existingUserIds.includes(member.userId)) {
          const roleName = member.role === 1 ? '家长' : '成员';
          await prisma.entity.create({
            data: {
              familyId,
              type: 'person',
              name: member.user.nickname || `成员_${member.userId}`,
              ownerId: member.userId,
              meta: JSON.stringify({
                birthday: member.user.birthday || '',
                role: roleName,
                phone: member.user.phone || '',
                sysPermission: '读写',
                bloodType: 'O',
                allergyHistory: '无',
                emergencyContact: '',
              }),
            },
          });
        } else {
          const match = existingPersons.find(p => p.ownerId === member.userId);
          if (match && match.name !== member.user.nickname && member.user.nickname) {
            await prisma.entity.update({
              where: { id: match.id },
              data: { name: member.user.nickname },
            });
          }
        }
      }

      // Cleanup archived members
      const memberUserIds = members.map(m => m.userId);
      for (const p of existingPersons) {
        if (p.ownerId && !memberUserIds.includes(p.ownerId)) {
          await prisma.entity.update({
            where: { id: p.id },
            data: { status: 0 },
          });
        }
      }
    } catch (err) {
      console.error('Failed to sync family members to entity', err);
    }

    const entities = await prisma.entity.findMany({
      where: {
        familyId,
        status: 1,
        ...(type ? { type } : {}),
      },
      include: {
        owner: { select: { id: true, nickname: true } },
        vehicleDetail: true,
        _count: {
          select: {
            children: true,
            accountingRecords: true,
            todos: true,
          },
        },
      },
      orderBy: [{ type: 'asc' }, { id: 'asc' }],
    });

    res.json(
      success(
        entities.map((e) => ({
          id: e.id,
          type: e.type,
          name: e.name,
          icon: e.icon,
          parentId: e.parentId,
          ownerId: e.ownerId,
          ownerName: e.owner?.nickname ?? null,
          meta: e.meta ? JSON.parse(e.meta) : null,
          vehicleDetail: e.vehicleDetail,
          childrenCount: e._count.children,
          recordsCount: e._count.accountingRecords,
          todosCount: e._count.todos,
        }))
      )
    );
  })
);

/**
 * GET /entities/tree — 获取实体树形结构
 */
router.get(
  '/tree',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const type = req.query.type as string | undefined;

    const tree = await EntityService.getEntityTree(familyId, type);
    res.json(success(tree));
  })
);

/**
 * GET /entities/:id — 获取实体详情（含祖先链 + 实体关系）
 */
router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const entity = await prisma.entity.findFirst({
      where: { id: entityId, familyId, status: 1 },
      include: {
        owner: { select: { id: true, nickname: true } },
        vehicleDetail: true,
        children: {
          where: { status: 1 },
          include: {
            owner: { select: { id: true, nickname: true } },
          },
        },
        relationsAsSource: {
          include: {
            targetEntity: { select: { id: true, type: true, name: true, icon: true } },
          },
        },
        relationsAsTarget: {
          include: {
            sourceEntity: { select: { id: true, type: true, name: true, icon: true } },
          },
        },
      },
    });

    if (!entity) {
      throw new AppError(404, 'Entity not found');
    }

    const ancestors = await EntityService.getAncestors(entityId, familyId);

    // 整合关系数据
    const relations = [
      ...entity.relationsAsSource.map((r) => ({
        id: r.id,
        direction: 'outgoing' as const,
        relationType: r.relationType,
        label: r.label,
        entity: r.targetEntity,
        meta: r.meta ? JSON.parse(r.meta) : null,
      })),
      ...entity.relationsAsTarget.map((r) => ({
        id: r.id,
        direction: 'incoming' as const,
        relationType: r.relationType,
        label: r.label,
        entity: r.sourceEntity,
        meta: r.meta ? JSON.parse(r.meta) : null,
      })),
    ];

    res.json(
      success({
        id: entity.id,
        type: entity.type,
        name: entity.name,
        icon: entity.icon,
        parentId: entity.parentId,
        ownerId: entity.ownerId,
        ownerName: entity.owner?.nickname ?? null,
        meta: entity.meta ? JSON.parse(entity.meta) : null,
        vehicleDetail: entity.vehicleDetail,
        ancestors,
        children: entity.children.map((c) => ({
          id: c.id,
          type: c.type,
          name: c.name,
          icon: c.icon,
          ownerId: c.ownerId,
          ownerName: c.owner?.nickname ?? null,
        })),
        relations,
      })
    );
  })
);

/**
 * POST /entities — 创建实体
 */
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { type, name, icon, parentId, ownerId, meta } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!type || !name || name.trim().length === 0) {
      throw new AppError(422, 'Entity type and name are required');
    }

    // 验证 parentId
    if (parentId) {
      const parent = await prisma.entity.findFirst({
        where: { id: parentId, familyId, status: 1 },
      });
      if (!parent) {
        throw new AppError(404, 'Parent entity not found');
      }
    }

    // 验证 ownerId
    if (ownerId) {
      const ownerMember = await prisma.familyMember.findFirst({
        where: { familyId, userId: ownerId },
      });
      if (!ownerMember) {
        throw new AppError(400, 'Owner is not a family member');
      }
    }

    const entity = await prisma.entity.create({
      data: {
        familyId,
        type,
        name,
        icon: icon ?? 'default',
        parentId: parentId ?? null,
        ownerId: ownerId ?? user.id,
        meta: meta ? JSON.stringify(meta) : null,
      },
    });

    // 车辆 / 房屋 → 自动同步创建对应资产
    const assetType = assetTypeOf(type);
    if (assetType) {
      const metaObj = parseMeta(meta);
      await prisma.familyAsset.create({
        data: {
          familyId,
          userId: user.id,
          name,
          assetType,
          value: entityToAssetValue(type, metaObj),
          cost: null,
          purchaseDate: metaObj?.purchaseDate || null,
          ownerId: ownerId ?? user.id,
          description: `添加${type === 'vehicle' ? '车辆' : '房屋'}自动生成 ${assetDescPattern(entity.id)}`,
        },
      });
    }

    res.json(success({ id: entity.id }));
  })
);

/**
 * PUT /entities/:id — 更新实体
 */
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const { type, name, icon, parentId, ownerId, meta, status } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.entity.findFirst({
      where: { id: entityId, familyId },
    });
    if (!existing) {
      throw new AppError(404, 'Entity not found');
    }

    // 防止循环引用：不能将实体的 parentId 设为自身或其后代
    if (parentId !== undefined && parentId !== null) {
      if (parentId === entityId) {
        throw new AppError(400, 'Cannot set entity as its own parent');
      }
      const descendants = await EntityService.getDescendantIds(entityId, familyId);
      if (descendants.includes(parentId)) {
        throw new AppError(400, 'Cannot set a descendant as parent (circular reference)');
      }
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (type !== undefined) updateData.type = type;
    if (name !== undefined) updateData.name = name;
    if (icon !== undefined) updateData.icon = icon;
    if (parentId !== undefined) updateData.parentId = parentId;
    if (ownerId !== undefined) updateData.ownerId = ownerId;
    if (meta !== undefined) updateData.meta = meta ? JSON.stringify(meta) : null;
    if (status !== undefined) updateData.status = status;

    await prisma.entity.update({
      where: { id: entityId },
      data: updateData,
    });

    // 车辆 / 房屋 → 同步更新对应资产（不存在则创建）
    const entityType = type ?? existing.type;
    const assetType = assetTypeOf(entityType);
    if (assetType) {
      const metaObj = meta !== undefined ? parseMeta(meta) : parseMeta(existing.meta);
      const finalName = name ?? existing.name;
      const pattern = assetDescPattern(entityId);
      const matchedAsset = await prisma.familyAsset.findFirst({
        where: {
          familyId,
          assetType,
          description: { contains: pattern },
        },
      });

      // 仅在请求携带 meta 时重算价值/购入日期，避免名称类编辑覆盖资产价值
      const value = meta !== undefined ? entityToAssetValue(entityType, metaObj) : undefined;
      const purchaseDate = meta !== undefined ? (metaObj?.purchaseDate || null) : undefined;

      if (matchedAsset) {
        await prisma.familyAsset.update({
          where: { id: matchedAsset.id },
          data: {
            name: finalName,
            ...(value !== undefined && { value }),
            ...(purchaseDate !== undefined && { purchaseDate }),
            ...(ownerId !== undefined && { ownerId }),
            updatedAt: new Date().toISOString(),
          },
        });
      } else {
        await prisma.familyAsset.create({
          data: {
            familyId,
            userId: user.id,
            name: finalName,
            assetType,
            value: value !== undefined ? value : entityToAssetValue(entityType, metaObj),
            cost: null,
            purchaseDate: metaObj?.purchaseDate || null,
            ownerId: ownerId ?? existing.ownerId ?? user.id,
            description: `添加${entityType === 'vehicle' ? '车辆' : '房屋'}自动生成 ${pattern}`,
          },
        });
      }
    }

    res.json(success({ id: entityId }));
  })
);

/**
 * DELETE /entities/:id — 删除实体（归档模式，将 status 置 0）
 */
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.entity.findFirst({
      where: { id: entityId, familyId, status: 1 },
    });
    if (!existing) {
      throw new AppError(404, 'Entity not found');
    }

    // 归档实体及其所有后代
    const descendantIds = await EntityService.getDescendantIds(entityId, familyId);

    await prisma.$transaction(async (tx) => {
      await tx.entity.updateMany({
        where: { id: { in: descendantIds } },
        data: { status: 0, updatedAt: new Date().toISOString() },
      });

      // 如果被归档的实体包含车辆/房屋，同步归档其对应的资产
      const syncEntities = await tx.entity.findMany({
        where: { id: { in: descendantIds }, type: { in: ['vehicle', 'house'] } }
      });

      for (const syncEntity of syncEntities) {
        const assetType = assetTypeOf(syncEntity.type);
        if (!assetType) continue;
        const assetDescPattern = `(entityId: ${syncEntity.id})`;
        await tx.familyAsset.updateMany({
          where: {
            familyId,
            assetType,
            description: { contains: assetDescPattern }
          },
          data: { status: 0, updatedAt: new Date().toISOString() }
        });
      }
    });

    res.json(success(null));
  })
);

// ============================================================
// 实体维度的数据汇总
// ============================================================

/**
 * GET /entities/:id/summary — 获取实体的费用与任务汇总
 */
router.get(
  '/:id/summary',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const includeChildren = req.query.includeChildren !== 'false';
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;

    const entity = await prisma.entity.findFirst({
      where: { id: entityId, familyId, status: 1 },
    });
    if (!entity) {
      throw new AppError(404, 'Entity not found');
    }

    const [expenseSummary, todoSummary] = await Promise.all([
      EntityService.getEntityExpenseSummary(entityId, familyId, {
        startDate,
        endDate,
        includeChildren,
      }),
      EntityService.getEntityTodoSummary(entityId, familyId, includeChildren),
    ]);

    res.json(
      success({
        entity: {
          id: entity.id,
          type: entity.type,
          name: entity.name,
        },
        expense: expenseSummary,
        todo: todoSummary,
      })
    );
  })
);

export default router;
