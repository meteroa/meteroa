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

router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const notifications = await prisma.notification.findMany({
      where: { familyId, userId: user.id },
      orderBy: [
        { isRead: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    res.json(
      success(
        notifications.map((n) => ({
          id: n.id,
          familyId: n.familyId,
          userId: n.userId,
          title: n.title,
          content: n.content,
          type: n.type,
          isRead: n.isRead,
          entityId: n.entityId,
          senderId: n.senderId ?? null,
          senderName: n.senderName || '系统',
          senderRole: n.senderRole || 'system',
          createdAt: n.createdAt,
        }))
      )
    );
  })
);

router.post(
  '/:id/read',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const notificationId = parseInt(req.params.id);
    const user = req.user!;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification || notification.userId !== user.id) {
      throw new AppError(404, 'Notification not found');
    }

    await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: 1 },
    });

    res.json(success({ id: notificationId }));
  })
);

router.post(
  '/read-all',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    await prisma.notification.updateMany({
      where: { familyId, userId: user.id, isRead: 0 },
      data: { isRead: 1 },
    });

    res.json(success(null));
  })
);

export default router;
