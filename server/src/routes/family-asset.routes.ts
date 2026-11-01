import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { createSystemLog } from '../utils/timeline';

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

// 资产类型中文映射
const ASSET_TYPE_LABELS: Record<string, string> = {
  financial: '金融资产',
  real_estate: '不动产',
  physical: '实物资产',
  other: '其他',
};

// 预定义图表配色
const CHART_COLORS: Record<string, string> = {
  financial: '#1fbe6b',
  real_estate: '#ffb74d',
  physical: '#4fc3f7',
  other: '#bdbdbd',
};

// 获取资产列表
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const assetType = req.query.assetType as string | undefined;

    const where: Record<string, unknown> = { familyId, status: 1 };
    if (assetType) where.assetType = assetType;

    const assets = await prisma.familyAsset.findMany({
      where,
      orderBy: [{ assetType: 'asc' }, { createdAt: 'desc' }],
      include: {
        user: { select: { id: true, nickname: true } },
      },
    });

    res.json(success(assets.map(a => ({
      id: a.id,
      name: a.name,
      assetType: a.assetType,
      assetTypeLabel: ASSET_TYPE_LABELS[a.assetType] || a.assetType,
      value: a.value,
      cost: a.cost,
      purchaseDate: a.purchaseDate,
      location: a.location,
      description: a.description,
      pics: a.pics,
      ownerId: a.ownerId,
      status: a.status,
      creator: a.user,
      createdAt: a.createdAt,
    }))));
  })
);

// 获取资产统计
router.get(
  '/stats',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const assets = await prisma.familyAsset.findMany({
      where: { familyId, status: 1 },
    });

    const totalValue = assets.reduce((sum, a) => sum + parseFloat(a.value) || 0, 0);
    const byType: Record<string, { count: number; value: number }> = {};

    for (const a of assets) {
      const t = a.assetType;
      if (!byType[t]) byType[t] = { count: 0, value: 0 };
      byType[t].count++;
      byType[t].value += parseFloat(a.value) || 0;
    }

    res.json(success({
      totalValue,
      totalCount: assets.length,
      byType: Object.entries(byType).map(([type, data]) => ({
        assetType: type,
        assetTypeLabel: ASSET_TYPE_LABELS[type] || type,
        count: data.count,
        value: data.value,
        percent: totalValue > 0 ? Math.round(data.value / totalValue * 100) : 0,
        color: CHART_COLORS[type] || CHART_COLORS.other,
      })),
    }));
  })
);

// 获取资产图表数据
router.get(
  '/chart',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const assets = await prisma.familyAsset.findMany({
      where: { familyId, status: 1 },
    });

    const totalValue = assets.reduce((sum, a) => sum + parseFloat(a.value) || 0, 0);
    const byType: Record<string, { count: number; value: number }> = {};

    for (const a of assets) {
      const t = a.assetType;
      if (!byType[t]) byType[t] = { count: 0, value: 0 };
      byType[t].count++;
      byType[t].value += parseFloat(a.value) || 0;
    }

    // 按月统计资产添加时间线
    const timeline: Record<string, number> = {};
    for (const a of assets) {
      if (a.purchaseDate) {
        const month = a.purchaseDate.substring(0, 7);
        timeline[month] = (timeline[month] || 0) + parseFloat(a.value) || 0;
      } else {
        const month = a.createdAt.substring(0, 7);
        timeline[month] = (timeline[month] || 0) + parseFloat(a.value) || 0;
      }
    }

    res.json(success({
      pie: Object.entries(byType).map(([type, data]) => ({
        assetType: type,
        assetTypeLabel: ASSET_TYPE_LABELS[type] || type,
        count: data.count,
        value: data.value,
        percent: totalValue > 0 ? Math.round(data.value / totalValue * 100) : 0,
        color: CHART_COLORS[type] || CHART_COLORS.other,
      })),
      timeline: Object.entries(timeline)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, value]) => ({ month, value })),
    }));
  })
);

// 创建资产
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, assetType, value, cost, purchaseDate, location, description, pics, ownerId } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!name || name.trim().length === 0) {
      throw new AppError(422, 'Asset name is required');
    }
    if (!assetType) {
      throw new AppError(422, 'Asset type is required');
    }

    const asset = await prisma.familyAsset.create({
      data: {
        familyId,
        userId: user.id,
        name,
        assetType,
        value: value !== undefined && value !== null ? String(value) : '0',
        cost: cost !== undefined && cost !== null && cost !== '' ? String(cost) : null,
        purchaseDate: purchaseDate || null,
        location: location || null,
        description: description || null,
        pics: pics || null,
        ownerId: ownerId ? Number(ownerId) : null,
      },
    });

    try {
      await createSystemLog({
        userId: user.id,
        familyId,
        action: `创建了家庭资产 [${name}]`,
        entityId: null,
        logType: 'asset_change',
        content: description
      });
    } catch (e) {
      console.error('Failed to create timeline log for asset creation:', e);
    }

    res.json(success({ id: asset.id }));
  })
);

// NOTE: PUT /:id is handled by asset-change.routes.ts (mounted at same path)
// asset-change.routes provides the same update + automatic change tracking

// 删除资产（归档）
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const assetId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyAsset.findUnique({ where: { id: assetId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Asset not found');
    }

    await prisma.familyAsset.update({
      where: { id: assetId },
      data: { status: 0, updatedAt: new Date().toISOString() },
    });

    res.json(success(null));
  })
);

export default router;