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

// 资产类型中文映射
const ASSET_TYPE_LABELS: Record<string, string> = {
  property: '房产',
  vehicle: '车辆',
  jewelry: '珠宝',
  electronics: '电子设备',
  furniture: '家具',
  savings: '存款',
  investment: '投资',
  other: '其他',
};

// 预定义图表配色
const CHART_COLORS: Record<string, string> = {
  property: '#1fbe6b',
  vehicle: '#4fc3f7',
  jewelry: '#ffb74d',
  electronics: '#e57373',
  furniture: '#ba68c8',
  savings: '#81c784',
  investment: '#64b5f6',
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
      purchaseDate: a.purchaseDate,
      location: a.location,
      description: a.description,
      pics: a.pics,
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
    const { name, assetType, value, purchaseDate, location, description, pics } = req.body;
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
        value: value || '0',
        purchaseDate: purchaseDate || null,
        location: location || null,
        description: description || null,
        pics: pics || null,
      },
    });

    res.json(success({ id: asset.id }));
  })
);

// 更新资产
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const assetId = parseInt(req.params.id);
    const { name, assetType, value, purchaseDate, location, description, pics } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyAsset.findUnique({ where: { id: assetId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Asset not found');
    }

    await prisma.familyAsset.update({
      where: { id: assetId },
      data: {
        ...(name !== undefined && { name }),
        ...(assetType !== undefined && { assetType }),
        ...(value !== undefined && { value }),
        ...(purchaseDate !== undefined && { purchaseDate }),
        ...(location !== undefined && { location }),
        ...(description !== undefined && { description }),
        ...(pics !== undefined && { pics }),
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success({ id: assetId }));
  })
);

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