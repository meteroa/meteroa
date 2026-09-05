import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { encryptSecret, decryptSecret } from '../utils/crypto';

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

// 列表/详情返回元数据（绝不返回密文）
function stripSecret(s: any) {
  const { encryptedValue, iv, authTag, ...meta } = s;
  return meta;
}

const CATEGORY_LABELS: Record<string, string> = {
  website: '网站账号',
  bank: '银行卡',
  wifi: 'WiFi',
  id_card: '证件',
  other: '其他',
};

// GET /api/secrets - 保险箱条目（仅元数据）
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { category } = req.query;
    const where: any = { familyId };
    if (category) where.category = category;

    const secrets = await prisma.secret.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, nickname: true } } },
    });
    res.json(success(secrets.map((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      categoryLabel: CATEGORY_LABELS[s.category] || s.category,
      username: s.username,
      notes: s.notes,
      ownerId: s.userId,
      ownerName: s.user?.nickname || '未知',
      isOwner: s.userId === user.id,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }))));
  })
);

// POST /api/secrets - 创建（加密存储）
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { title, category, username, value, notes } = req.body;
    if (!title || !title.trim()) throw new AppError(422, 'Title is required');

    const enc = encryptSecret(value || '');

    const secret = await prisma.secret.create({
      data: {
        familyId,
        userId: user.id,
        title: title.trim(),
        category: category || 'other',
        username: username || null,
        encryptedValue: enc.encryptedValue,
        iv: enc.iv,
        authTag: enc.authTag,
        notes: notes || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    res.json(success(stripSecret(secret)));
  })
);

// PUT /api/secrets/:id - 更新（value 提供时重新加密）
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.secret.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Secret not found');
    if (existing.userId !== user.id) throw new AppError(403, 'Only the creator can edit this secret');

    const { title, category, username, value, notes } = req.body;
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (category !== undefined) data.category = category || 'other';
    if (username !== undefined) data.username = username || null;
    if (notes !== undefined) data.notes = notes || null;
    if (value !== undefined) {
      const enc = encryptSecret(value || '');
      data.encryptedValue = enc.encryptedValue;
      data.iv = enc.iv;
      data.authTag = enc.authTag;
    }

    const updated = await prisma.secret.update({ where: { id }, data });
    res.json(success(stripSecret(updated)));
  })
);

// DELETE /api/secrets/:id
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.secret.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Secret not found');
    if (existing.userId !== user.id) throw new AppError(403, 'Only the creator can delete this secret');

    await prisma.secret.delete({ where: { id } });
    res.json(success(null));
  })
);

// GET /api/secrets/:id/decrypt - 仅创建者可解密查看明文
router.get(
  '/:id/decrypt',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const secret = await prisma.secret.findUnique({ where: { id } });
    if (!secret || secret.familyId !== familyId) throw new AppError(404, 'Secret not found');
    if (secret.userId !== user.id) throw new AppError(403, '只有创建者可以查看密码明文');

    let value = '';
    try {
      value = decryptSecret(secret.encryptedValue || '', secret.iv || '', secret.authTag || '');
    } catch {
      throw new AppError(500, '解密失败，密钥可能已变更');
    }
    res.json(success({ value }));
  })
);

export default router;
