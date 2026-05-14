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

// 关系类型中文映射
const RELATION_TYPE_LABELS: Record<string, string> = {
  spouse: '配偶',
  parent: '父母',
  child: '子女',
  sibling: '兄弟姐妹',
  grandparent: '祖父母',
  grandchild: '孙子女',
  friend: '朋友',
  colleague: '同事',
};

// 获取关系图谱数据
router.get(
  '/graph',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    // 获取所有 person 类型的实体
    const persons = await prisma.entity.findMany({
      where: { familyId, type: 'person', status: 1 },
      select: { id: true, name: true, icon: true, ownerId: true, meta: true },
    });

    // 获取所有 person 间的关系
    const personIds = persons.map(p => p.id);
    const relations = await prisma.entityRelation.findMany({
      where: {
        familyId,
        sourceEntityId: { in: personIds },
        targetEntityId: { in: personIds },
      },
    });

    // 构建图谱数据
    const nodes = persons.map(p => {
      let meta: Record<string, unknown> | null = null;
      if (p.meta) {
        try { meta = JSON.parse(p.meta); } catch { meta = null; }
      }
      return {
        id: p.id,
        name: p.name,
        icon: p.icon,
        userId: p.ownerId,
        gender: meta?.gender || null,
        avatar: meta?.avatar || null,
      };
    });

    const edges = relations.map(r => ({
      id: r.id,
      source: r.sourceEntityId,
      target: r.targetEntityId,
      relationType: r.relationType,
      label: r.label || RELATION_TYPE_LABELS[r.relationType] || r.relationType,
    }));

    res.json(success({ nodes, edges }));
  })
);

// 获取所有家庭成员实体
router.get(
  '/persons',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const persons = await prisma.entity.findMany({
      where: { familyId, type: 'person', status: 1 },
      select: { id: true, name: true, icon: true, ownerId: true, meta: true },
      orderBy: { id: 'asc' },
    });

    res.json(success(persons.map(p => {
      let meta: Record<string, unknown> | null = null;
      if (p.meta) {
        try { meta = JSON.parse(p.meta); } catch { meta = null; }
      }
      return {
        id: p.id,
        name: p.name,
        icon: p.icon,
        userId: p.ownerId,
        gender: meta?.gender || null,
      };
    })));
  })
);

// 获取所有关系列表
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const personIds = (await prisma.entity.findMany({
      where: { familyId, type: 'person', status: 1 },
      select: { id: true },
    })).map(p => p.id);

    const relations = await prisma.entityRelation.findMany({
      where: {
        familyId,
        sourceEntityId: { in: personIds },
        targetEntityId: { in: personIds },
      },
      include: {
        sourceEntity: { select: { id: true, name: true, icon: true } },
        targetEntity: { select: { id: true, name: true, icon: true } },
      },
    });

    res.json(success(relations.map(r => ({
      id: r.id,
      source: r.sourceEntity,
      target: r.targetEntity,
      relationType: r.relationType,
      label: r.label || RELATION_TYPE_LABELS[r.relationType] || r.relationType,
      createdAt: r.createdAt,
    }))));
  })
);

// 创建关系
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { sourceEntityId, targetEntityId, relationType, label } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!sourceEntityId || !targetEntityId || !relationType) {
      throw new AppError(422, 'sourceEntityId, targetEntityId and relationType are required');
    }
    if (sourceEntityId === targetEntityId) {
      throw new AppError(400, 'Cannot create relation between the same entity');
    }

    // 验证两个实体都是 person 类型且属于当前家庭
    const [source, target] = await Promise.all([
      prisma.entity.findFirst({ where: { id: sourceEntityId, familyId, type: 'person', status: 1 } }),
      prisma.entity.findFirst({ where: { id: targetEntityId, familyId, type: 'person', status: 1 } }),
    ]);
    if (!source) throw new AppError(404, 'Source person entity not found');
    if (!target) throw new AppError(404, 'Target person entity not found');

    // 检查是否已存在相同关系
    const existing = await prisma.entityRelation.findFirst({
      where: { sourceEntityId, targetEntityId, relationType },
    });
    if (existing) {
      throw new AppError(409, 'Relation already exists');
    }

    const relation = await prisma.entityRelation.create({
      data: {
        familyId,
        sourceEntityId,
        targetEntityId,
        relationType,
        label: label || null,
      },
    });

    // 自动创建反向关系（部分关系类型有对称反向）
    const SYMMETRIC_TYPES: Record<string, string> = {
      spouse: 'spouse',
      sibling: 'sibling',
      friend: 'friend',
      colleague: 'colleague',
    };
    const REVERSE_TYPES: Record<string, string> = {
      parent: 'child',
      child: 'parent',
      grandparent: 'grandchild',
      grandchild: 'grandparent',
    };

    const reverseType = SYMMETRIC_TYPES[relationType] || REVERSE_TYPES[relationType];
    if (reverseType) {
      await prisma.entityRelation.create({
        data: {
          familyId,
          sourceEntityId: targetEntityId,
          targetEntityId: sourceEntityId,
          relationType: reverseType,
          label: label || RELATION_TYPE_LABELS[reverseType] || null,
        },
      });
    }

    res.json(success({ id: relation.id }));
  })
);

// 删除关系
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const relationId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.entityRelation.findUnique({ where: { id: relationId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Relation not found');
    }

    // 删除关系及其反向关系
    const SYMMETRIC_TYPES = ['spouse', 'sibling', 'friend', 'colleague'];
    const REVERSE_MAP: Record<string, string> = {
      parent: 'child',
      child: 'parent',
      grandparent: 'grandchild',
      grandchild: 'grandparent',
    };

    if (SYMMETRIC_TYPES.includes(existing.relationType) || REVERSE_MAP[existing.relationType]) {
      const reverseType = SYMMETRIC_TYPES.includes(existing.relationType)
        ? existing.relationType
        : REVERSE_MAP[existing.relationType];
      await prisma.entityRelation.deleteMany({
        where: {
          sourceEntityId: existing.targetEntityId,
          targetEntityId: existing.sourceEntityId,
          relationType: reverseType,
        },
      });
    }

    await prisma.entityRelation.delete({ where: { id: relationId } });
    res.json(success(null));
  })
);

export default router;