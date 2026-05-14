import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { maskPhone } from '../utils/phone';
import crypto from 'crypto';

const router = Router();
const prisma = new PrismaClient();

function generateInviteCode(): string {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

async function getCurrentFamily(userId: number, currentFamilyId: number | null) {
  if (!currentFamilyId) {
    throw new AppError(400, 'No active family selected');
  }
  const family = await prisma.familyGroup.findUnique({
    where: { id: currentFamilyId },
  });
  if (!family) {
    throw new AppError(404, 'Family not found');
  }
  return family;
}

router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name } = req.body;
    const user = req.user!;

    if (!name || name.length < 1 || name.length > 100) {
      throw new AppError(422, 'name: String should have at least 1 character');
    }

    const inviteCode = generateInviteCode();

    const family = await prisma.familyGroup.create({
      data: {
        name,
        ownerId: user.id,
        inviteCode,
      },
    });

    await prisma.familyMember.create({
      data: {
        familyId: family.id,
        userId: user.id,
        role: 1,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { currentFamilyId: family.id },
    });

    res.json(success({ id: family.id, inviteCode }));
  })
);

router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const family = await getCurrentFamily(user.id, user.currentFamilyId);

    const members = await prisma.familyMember.findMany({
      where: { familyId: family.id },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: {
          select: { id: true, nickname: true, phone: true },
        },
      },
    });

    res.json(
      success({
        id: family.id,
        name: family.name,
        inviteCode: family.inviteCode,
        ownerId: family.ownerId,
        members: members.map((m) => ({
          id: m.id,
          userId: m.user.id,
          nickname: m.user.nickname,
          phone: maskPhone(m.user.phone),
          role: m.role,
          joinedAt: m.joinedAt,
        })),
      })
    );
  })
);

router.get(
  '/list',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;

    const memberships = await prisma.familyMember.findMany({
      where: { userId: user.id },
      orderBy: { joinedAt: 'desc' },
      include: {
        family: {
          select: { id: true, name: true, inviteCode: true },
        },
      },
    });

    res.json(
      success(
        memberships.map((m) => ({
          id: m.family.id,
          name: m.family.name,
          inviteCode: m.family.inviteCode,
          role: m.role,
          isCurrent: m.family.id === user.currentFamilyId,
        }))
      )
    );
  })
);

router.post(
  '/switch',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { familyId } = req.body;
    const user = req.user!;

    if (!familyId) {
      throw new AppError(422, 'familyId is required');
    }

    const membership = await prisma.familyMember.findFirst({
      where: { familyId, userId: user.id },
    });

    if (!membership) {
      throw new AppError(403, 'Not a member of that family');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { currentFamilyId: familyId },
    });

    res.json(success({ currentFamilyId: familyId }));
  })
);

router.post(
  '/invite',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const family = await getCurrentFamily(user.id, user.currentFamilyId);

    if (family.ownerId !== user.id) {
      throw new AppError(403, 'Only owner can refresh invite code');
    }

    const inviteCode = generateInviteCode();
    await prisma.familyGroup.update({
      where: { id: family.id },
      data: { inviteCode },
    });

    res.json(success({ inviteCode }));
  })
);

router.post(
  '/join',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { inviteCode } = req.body;
    const user = req.user!;

    if (!inviteCode || inviteCode.length < 4 || inviteCode.length > 10) {
      throw new AppError(422, 'inviteCode: String should have at least 4 characters');
    }

    const family = await prisma.familyGroup.findFirst({
      where: { inviteCode: inviteCode.toUpperCase() },
    });

    if (!family) {
      throw new AppError(404, 'Invite code not found');
    }

    const existingMembership = await prisma.familyMember.findFirst({
      where: { familyId: family.id, userId: user.id },
    });

    if (!existingMembership) {
      await prisma.familyMember.create({
        data: {
          familyId: family.id,
          userId: user.id,
          role: 0,
        },
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { currentFamilyId: family.id },
    });

    res.json(success({ familyId: family.id }));
  })
);

router.get(
  '/members',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const family = await getCurrentFamily(user.id, user.currentFamilyId);

    const members = await prisma.familyMember.findMany({
      where: { familyId: family.id },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: {
          select: { id: true, nickname: true, phone: true },
        },
      },
    });

    res.json(
      success(
        members.map((m) => ({
          id: m.id,
          userId: m.user.id,
          nickname: m.user.nickname,
          phone: maskPhone(m.user.phone),
          role: m.role,
          joinedAt: m.joinedAt,
        }))
      )
    );
  })
);

export default router;