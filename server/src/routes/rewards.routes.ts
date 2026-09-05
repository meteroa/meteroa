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

async function verifyPerson(familyId: number, entityId: number): Promise<void> {
  const entity = await prisma.entity.findFirst({ where: { id: entityId, familyId, type: 'person', status: 1 } });
  if (!entity) throw new AppError(404, 'Person entity not found');
}

// ── 奖励规则 ────────────────────────────────────────────────

// GET /api/rewards/rules
router.get(
  '/rules',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const rules = await prisma.rewardRule.findMany({
      where: { familyId, status: 1 },
      orderBy: { points: 'asc' },
    });
    res.json(success(rules));
  })
);

// POST /api/rewards/rules
router.post(
  '/rules',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { title, type, points, description } = req.body;
    if (!title || !title.trim()) throw new AppError(422, 'Title is required');
    if (!Number.isInteger(points)) throw new AppError(422, 'points must be an integer');

    const rule = await prisma.rewardRule.create({
      data: {
        familyId,
        title: title.trim(),
        type: ['add', 'consume'].includes(type) ? type : 'add',
        points,
        description: description || null,
        status: 1,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(rule));
  })
);

// PUT /api/rewards/rules/:id
router.put(
  '/rules/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.rewardRule.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Rule not found');

    const { title, type, points, description, status } = req.body;
    const data: Record<string, unknown> = {};
    if (title !== undefined) data.title = String(title).trim();
    if (type !== undefined) data.type = ['add', 'consume'].includes(type) ? type : 'add';
    if (points !== undefined) {
      if (!Number.isInteger(points)) throw new AppError(422, 'points must be an integer');
      data.points = points;
    }
    if (description !== undefined) data.description = description || null;
    if (status !== undefined) data.status = [0, 1].includes(status) ? status : 1;

    const updated = await prisma.rewardRule.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/rewards/rules/:id
router.delete(
  '/rules/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.rewardRule.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Rule not found');
    await prisma.rewardRule.delete({ where: { id } });
    res.json(success(null));
  })
);

// ── 积分流水 ────────────────────────────────────────────────

// GET /api/rewards/records?entityId=&status=
router.get(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId, status } = req.query;

    const where: any = { familyId };
    if (entityId) where.entityId = parseInt(entityId as string);
    if (status !== undefined) where.status = parseInt(status as string);

    const records = await prisma.rewardRecord.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        entity: { select: { id: true, name: true, icon: true } },
        approvedBy: { select: { id: true, nickname: true } },
        rule: { select: { id: true, title: true, type: true } },
      },
    });
    res.json(success(records));
  })
);

// POST /api/rewards/records
router.post(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId, ruleId, title, points, type, remark } = req.body;
    if (!entityId) throw new AppError(422, 'entityId is required');
    await verifyPerson(familyId, entityId);

    // 从规则取值：选择规则后标题/积分/类型以规则为准；也可手动填写
    let finalTitle = String(title || '').trim();
    let finalPoints = points;
    let finalType = ['add', 'consume'].includes(type) ? type : 'add';
    let finalRuleId: number | null = null;

    if (ruleId) {
      const rule = await prisma.rewardRule.findFirst({ where: { id: ruleId, familyId, status: 1 } });
      if (!rule) throw new AppError(404, 'Reward rule not found');
      finalTitle = rule.title;
      finalPoints = rule.points;
      finalType = rule.type;
      finalRuleId = rule.id;
    }

    if (!finalTitle) throw new AppError(422, 'title is required');
    if (!Number.isInteger(finalPoints) || finalPoints <= 0) throw new AppError(422, 'points must be a positive integer');

    const record = await prisma.rewardRecord.create({
      data: {
        familyId,
        entityId,
        title: finalTitle,
        type: finalType,
        points: finalPoints,
        ruleId: finalRuleId,
        remark: remark || null,
        status: 0,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(record));
  })
);

// POST /api/rewards/records/:id/approve {approved: 1|2}
router.post(
  '/records/:id/approve',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const { approved } = req.body;

    const existing = await prisma.rewardRecord.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Record not found');
    if (![1, 2].includes(Number(approved))) throw new AppError(422, 'approved must be 1 (pass) or 2 (reject)');

    const updated = await prisma.rewardRecord.update({
      where: { id },
      data: {
        status: Number(approved),
        approvedById: user.id,
        approvedAt: new Date().toISOString(),
      },
    });
    res.json(success(updated));
  })
);

// DELETE /api/rewards/records/:id
router.delete(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.rewardRecord.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Record not found');
    await prisma.rewardRecord.delete({ where: { id } });
    res.json(success(null));
  })
);

// GET /api/rewards/balance?entityId= - 某成员积分余额（添加 - 消耗）
router.get(
  '/balance',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const entityId = parseInt(req.query.entityId as string);

    if (!entityId) {
      // 全部成员余额
      const rows = await prisma.rewardRecord.groupBy({
        by: ['entityId', 'type'],
        where: { familyId, status: 1 },
        _sum: { points: true },
      });
      const names = await prisma.entity.findMany({
        where: { familyId, type: 'person', status: 1 },
        select: { id: true, name: true, icon: true },
      });
      const perEntity = new Map<number, number>();
      for (const r of rows) {
        const delta = r.type === 'consume' ? -(r._sum.points || 0) : (r._sum.points || 0);
        perEntity.set(r.entityId, (perEntity.get(r.entityId) || 0) + delta);
      }
      res.json(success(
        Array.from(perEntity.entries()).map(([eid, points]) => {
          const person = names.find((n) => n.id === eid);
          return { entityId: eid, name: person?.name || '成员', icon: person?.icon || 'default', points };
        })
      ));
      return;
    }

    await verifyPerson(familyId, entityId);
    const [addAgg, consumeAgg] = await Promise.all([
      prisma.rewardRecord.aggregate({ where: { familyId, entityId, status: 1, type: 'add' }, _sum: { points: true } }),
      prisma.rewardRecord.aggregate({ where: { familyId, entityId, status: 1, type: 'consume' }, _sum: { points: true } }),
    ]);
    const points = (addAgg._sum.points || 0) - (consumeAgg._sum.points || 0);
    res.json(success({ entityId, points }));
  })
);

export default router;
