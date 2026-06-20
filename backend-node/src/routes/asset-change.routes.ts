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

// 获取资产变更历史
router.get(
  '/:id/changes',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const assetId = parseInt(req.params.id);

    const asset = await prisma.familyAsset.findUnique({
      where: { id: assetId },
    });

    if (!asset || asset.familyId !== familyId) {
      throw new AppError(404, 'Asset not found');
    }

    const changes = await prisma.assetChange.findMany({
      where: { assetId },
      include: {
        user: { select: { id: true, nickname: true, avatar: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(success(changes.map(c => ({
      id: c.id,
      assetId: c.assetId,
      changeType: c.changeType,
      oldValue: c.oldValue ? JSON.parse(c.oldValue) : null,
      newValue: c.newValue ? JSON.parse(c.newValue) : null,
      remark: c.remark,
      operator: c.user,
      createdAt: c.createdAt,
    }))));
  })
);

// 创建资产时自动记录初始状态变更
// 更新资产时自动对比并记录变更
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, assetType, value, purchaseDate, location, description, pics } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const assetId = parseInt(req.params.id);

    const existing = await prisma.familyAsset.findUnique({ where: { id: assetId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Asset not found');
    }

    // Track changes
    const changes: { changeType: string; oldValue: string | null; newValue: string | null }[] = [];

    if (value !== undefined && value !== existing.value) {
      changes.push({ changeType: 'value_change', oldValue: existing.value, newValue: value });
    }
    if (assetType !== undefined && assetType !== existing.assetType) {
      changes.push({ changeType: 'type_change', oldValue: existing.assetType, newValue: assetType });
    }
    if (location !== undefined && location !== (existing.location || '')) {
      changes.push({ changeType: 'location_change', oldValue: existing.location, newValue: location });
    }
    if (purchaseDate !== undefined && purchaseDate !== (existing.purchaseDate || '')) {
      changes.push({ changeType: 'date_change', oldValue: existing.purchaseDate, newValue: purchaseDate });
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

    // Record changes
    for (const change of changes) {
      await prisma.assetChange.create({
        data: {
          assetId,
          userId: user.id,
          changeType: change.changeType,
          oldValue: change.oldValue ? JSON.stringify(change.oldValue) : null,
          newValue: change.newValue ? JSON.stringify(change.newValue) : null,
        },
      });
    }

    if (changes.length > 0) {
      try {
        const valChange = changes.find(c => c.changeType === 'value_change');
        let actionMsg = `修改了家庭资产 [${name || existing.name}]`;
        if (valChange) {
          actionMsg = `更新了家庭资产 [${name || existing.name}] 的价值为 ${valChange.newValue}元`;
        }
        await createSystemLog({
          userId: user.id,
          familyId,
          action: actionMsg,
          entityId: null,
          logType: 'asset_change',
          content: description !== undefined ? description : existing.description
        });
      } catch (e) {
        console.error('Failed to create timeline log for asset update:', e);
      }
    }

    res.json(success({ id: assetId, changes: changes.length }));
  })
);

export default router;