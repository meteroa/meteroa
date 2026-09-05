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

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.filter((t) => typeof t === 'string').slice(0, 10);
  if (typeof tags === 'string' && tags.trim()) return tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 10);
  return [];
}

const CATEGORY_LABELS: Record<string, string> = {
  id_card: '证件',
  contract: '合同',
  insurance: '保险',
  education: '教育',
  health: '健康',
  other: '其他',
};

// GET /api/files?category=&tag=&expiring=30
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { category, tag, expiring } = req.query;

    const where: any = { familyId, OR: [{ isPrivate: 0 }, { userId: user.id }] };
    if (category) where.category = category;
    if (expiring) {
      const days = Math.max(0, parseInt(expiring as string) || 30);
      where.expiryDate = { not: null, lte: addDays(todayStr(), days) };
    }

    const files = await prisma.familyFile.findMany({
      where,
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
      include: { user: { select: { id: true, nickname: true } } },
    });

    const today = todayStr();
    res.json(success(files.map((f) => {
      let tags: string[] = [];
      try { tags = f.tags ? JSON.parse(f.tags) : []; } catch { tags = []; }
      let expiringSoon = false;
      let expired = false;
      if (f.expiryDate) {
        expired = f.expiryDate < today;
        expiringSoon = !expired && f.expiryDate <= addDays(today, 30);
      }
      return {
        id: f.id,
        name: f.name,
        category: f.category,
        categoryLabel: CATEGORY_LABELS[f.category] || f.category,
        tags,
        fileUrl: f.fileUrl,
        size: f.size,
        expiryDate: f.expiryDate,
        expired,
        expiringSoon,
        remark: f.remark,
        isPrivate: f.isPrivate,
        creatorName: f.user?.nickname || '未知',
        createdAt: f.createdAt,
      };
    })));
  })
);

// POST /api/files
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { name, category, tags, fileUrl, size, expiryDate, remark, isPrivate } = req.body;
    if (!name || !name.trim()) throw new AppError(422, 'Name is required');
    if (!fileUrl) throw new AppError(422, 'fileUrl is required');

    const file = await prisma.familyFile.create({
      data: {
        familyId,
        userId: user.id,
        name: name.trim(),
        category: category || 'other',
        tags: JSON.stringify(parseTags(tags)),
        fileUrl,
        size: Number.isInteger(size) ? size : null,
        expiryDate: expiryDate || null,
        remark: remark || null,
        isPrivate: isPrivate === 0 ? 0 : 1,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(file));
  })
);

// PUT /api/files/:id
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'File not found');

    const { name, category, tags, fileUrl, size, expiryDate, remark, isPrivate } = req.body;
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (category !== undefined) data.category = category || 'other';
    if (tags !== undefined) data.tags = JSON.stringify(parseTags(tags));
    if (fileUrl !== undefined) data.fileUrl = fileUrl;
    if (size !== undefined) data.size = Number.isInteger(size) ? size : null;
    if (expiryDate !== undefined) data.expiryDate = expiryDate || null;
    if (remark !== undefined) data.remark = remark || null;
    if (isPrivate !== undefined) data.isPrivate = isPrivate === 0 ? 0 : 1;

    const updated = await prisma.familyFile.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/files/:id
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'File not found');
    await prisma.familyFile.delete({ where: { id } });
    res.json(success(null));
  })
);

export default router;
