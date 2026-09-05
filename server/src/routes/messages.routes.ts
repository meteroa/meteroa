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

const TYPE_LABELS: Record<string, string> = {
  message: '留言',
  announcement: '公告',
  mood: '心情',
  photo: '照片',
};

// GET /api/messages?type=&page=&size=
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { type, page = '1', size = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const sizeNum = Math.min(50, Math.max(1, parseInt(size as string) || 20));
    const skip = (pageNum - 1) * sizeNum;

    const where: any = { familyId };
    if (type && type !== 'all') where.type = type;

    const total = await prisma.familyMessage.count({ where });
    const messages = await prisma.familyMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: sizeNum,
      include: { user: { select: { id: true, nickname: true, avatar: true } } },
    });

    res.json(success({
      items: messages.map((m) => {
        let pics: string[] = [];
        try { pics = m.pics ? JSON.parse(m.pics) : []; } catch { pics = []; }
        return {
          id: m.id,
          type: m.type,
          typeLabel: TYPE_LABELS[m.type] || m.type,
          content: m.content,
          pics,
          userId: m.userId,
          creator: m.user?.nickname || '家庭成员',
          avatar: m.user?.avatar || null,
          createdAt: m.createdAt,
        };
      }),
      total,
      page: pageNum,
      size: sizeNum,
    }));
  })
);

// POST /api/messages
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { type, content, pics } = req.body;

    const msgType = type && ['message', 'announcement', 'mood', 'photo'].includes(type) ? type : 'message';
    if (!content || !String(content).trim()) {
      if (msgType !== 'photo') throw new AppError(422, 'Content is required');
    }
    const picsArr = Array.isArray(pics) ? pics.filter((p) => typeof p === 'string') : [];

    const message = await prisma.familyMessage.create({
      data: {
        familyId,
        userId: user.id,
        type: msgType,
        content: String(content || '').trim(),
        pics: picsArr.length ? JSON.stringify(picsArr) : null,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(message));
  })
);

// DELETE /api/messages/:id
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.familyMessage.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Message not found');
    if (existing.userId !== user.id) throw new AppError(403, 'Only the creator can delete this message');
    await prisma.familyMessage.delete({ where: { id } });
    res.json(success(null));
  })
);

export default router;
