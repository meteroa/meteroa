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

// GET / - 获取所有笔记
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const scope = req.query.scope as string | undefined;

    const notes = await prisma.familyNote.findMany({
      where: { familyId, status: 1, ...(scope === 'mine' ? { userId: user.id } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, nickname: true } }
      }
    });

    res.json(success(notes));
  })
);

// POST / - 创建笔记
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, content } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    if (!title || title.trim().length === 0) {
      throw new AppError(422, 'Title is required');
    }

    const note = await prisma.familyNote.create({
      data: {
        familyId,
        userId: user.id,
        title: title.trim(),
        content: content || null,
        status: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    });

    res.json(success(note));
  })
);

// PUT /:id - 更新笔记
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const noteId = parseInt(req.params.id);
    const { title, content } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyNote.findUnique({ where: { id: noteId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Note not found');
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString()
    };
    if (title !== undefined) updateData.title = title.trim();
    if (content !== undefined) updateData.content = content || null;

    const updated = await prisma.familyNote.update({
      where: { id: noteId },
      data: updateData
    });

    res.json(success(updated));
  })
);

// DELETE /:id - 删除笔记
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const noteId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.familyNote.findUnique({ where: { id: noteId } });
    if (!existing || existing.familyId !== familyId) {
      throw new AppError(404, 'Note not found');
    }

    await prisma.familyNote.delete({ where: { id: noteId } });

    res.json(success(null));
  })
);

export default router;
