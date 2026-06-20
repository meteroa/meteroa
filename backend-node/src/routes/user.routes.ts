import { Router } from 'express';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { maskPhone } from '../utils/phone';
import { asyncHandler, AppError } from '../middleware/error';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/password';

const router = Router();

router.get(
  '/info',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    res.json(
      success({
        id: user.id,
        nickname: user.nickname,
        phone: maskPhone(user.phone),
        avatar: user.avatar,
        gender: (user as any).gender || null,
        birthday: (user as any).birthday || null,
        currentFamilyId: user.currentFamilyId,
      })
    );
  })
);

router.put(
  '/info',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const { nickname, phone, avatar, gender, birthday, password, newPassword } = req.body;

    const updateData: Record<string, any> = {};
    if (nickname !== undefined) updateData.nickname = nickname;
    if (avatar !== undefined) updateData.avatar = avatar;
    if (gender !== undefined) updateData.gender = gender;
    if (birthday !== undefined) updateData.birthday = birthday;

    // Mask check for phone
    if (phone !== undefined && phone.trim() !== '' && !phone.includes('*')) {
      // Check if phone already registered by another user
      const existing = await prisma.user.findFirst({
        where: { phone, id: { not: user.id } },
      });
      if (existing) {
        throw new AppError(400, 'Phone number already registered by another user');
      }
      updateData.phone = phone;
    }

    // Password change check
    if (password && newPassword) {
      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      if (!dbUser || !verifyPassword(password, dbUser.passwordHash)) {
        throw new AppError(400, 'Current password is incorrect');
      }
      if (newPassword.length < 6) {
        throw new AppError(400, 'New password must be at least 6 characters');
      }
      updateData.passwordHash = hashPassword(newPassword);
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: updateData as any,
    });

    res.json(
      success({
        id: updatedUser.id,
        nickname: updatedUser.nickname,
        phone: maskPhone(updatedUser.phone),
        avatar: updatedUser.avatar,
        gender: (updatedUser as any).gender || null,
        birthday: (updatedUser as any).birthday || null,
        currentFamilyId: updatedUser.currentFamilyId,
      })
    );
  })
);

export default router;