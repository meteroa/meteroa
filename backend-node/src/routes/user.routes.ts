import { Router } from 'express';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { maskPhone } from '../utils/phone';
import { asyncHandler } from '../middleware/error';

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
        currentFamilyId: user.currentFamilyId,
      })
    );
  })
);

export default router;