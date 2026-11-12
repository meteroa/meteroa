import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { maskPhone } from '../utils/phone';
import crypto from 'crypto';

const router = Router();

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

    // 限制：每个用户只能加入/创建一个家庭
    const anyMembership = await prisma.familyMember.findFirst({ where: { userId: user.id } });
    if (anyMembership) {
      throw new AppError(409, '已在一个家庭中，请先退出当前家庭');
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

    // 自动关联到家庭档案成员：创建 person 实体并绑定 personEntityId
    const nowIso = new Date().toISOString();
    const personEntity = await prisma.entity.create({
      data: {
        familyId: family.id,
        type: 'person',
        name: user.nickname || `成员${user.id}`,
        icon: 'default',
        ownerId: user.id,
        status: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { currentFamilyId: family.id, personEntityId: personEntity.id },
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

    // 限制：每个用户只能加入一个家庭
    const anyMembership = await prisma.familyMember.findFirst({ where: { userId: user.id } });
    if (anyMembership) {
      throw new AppError(409, '已在一个家庭中，请先退出当前家庭');
    }

    const family = await prisma.familyGroup.findFirst({
      where: { inviteCode: inviteCode.toUpperCase() },
    });

    if (!family) {
      throw new AppError(404, 'Invite code not found');
    }

    await prisma.familyMember.create({
      data: {
        familyId: family.id,
        userId: user.id,
        role: 0,
      },
    });

    // 自动关联到家庭档案成员：复用既有 person 实体（重新加入同一家庭时），否则创建，并绑定 personEntityId
    const existingPerson = await prisma.entity.findFirst({
      where: { familyId: family.id, ownerId: user.id, type: 'person' },
    });
    const personEntity = existingPerson ?? await prisma.entity.create({
      data: {
        familyId: family.id,
        type: 'person',
        name: user.nickname || `成员${user.id}`,
        icon: 'default',
        ownerId: user.id,
        status: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { currentFamilyId: family.id, personEntityId: personEntity.id },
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

/**
 * PUT /family/:id — 修改家庭名称
 */
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const familyId = parseInt(req.params.id);
    const { name } = req.body;
    const user = req.user!;

    if (!name || name.length < 1 || name.length > 100) {
      throw new AppError(422, 'name: String should have at least 1 character');
    }

    const membership = await prisma.familyMember.findFirst({
      where: { familyId, userId: user.id },
    });

    if (!membership) {
      throw new AppError(403, 'Not a member of this family');
    }

    const family = await prisma.familyGroup.findUnique({
      where: { id: familyId },
    });

    if (!family) {
      throw new AppError(404, 'Family not found');
    }

    if (family.ownerId !== user.id) {
      throw new AppError(403, 'Only family owner can modify family info');
    }

    const updated = await prisma.familyGroup.update({
      where: { id: familyId },
      data: { name },
    });

    res.json(success({ id: updated.id, name: updated.name }));
  })
);

/**
 * DELETE /family/:id — 解散（Owner）或退出（Member）家庭
 */
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const familyId = parseInt(req.params.id);
    const user = req.user!;

    const membership = await prisma.familyMember.findFirst({
      where: { familyId, userId: user.id },
    });

    if (!membership) {
      throw new AppError(403, 'Not a member of this family');
    }

    const family = await prisma.familyGroup.findUnique({
      where: { id: familyId },
    });

    if (!family) {
      throw new AppError(404, 'Family not found');
    }

    if (family.ownerId === user.id) {
      // Owner: Delete everything in the family
      await prisma.$transaction(async (tx) => {
        await tx.recordLink.deleteMany({ where: { familyId } });
        await tx.entityRelation.deleteMany({ where: { familyId } });
        await tx.dateReminder.deleteMany({ where: { date: { familyId } } });
        await tx.assetChange.deleteMany({ where: { asset: { familyId } } });
        await tx.vehicleDetail.deleteMany({ where: { entity: { familyId } } });
        await tx.vehicleExpense.deleteMany({ where: { familyId } });
        await tx.vehicleLog.deleteMany({ where: { familyId } });
        await tx.fuelRecord.deleteMany({ where: { familyId } });
        await tx.accountingRecord.deleteMany({ where: { familyId } });
        await tx.budget.deleteMany({ where: { familyId } });
        await tx.accountingCategory.deleteMany({ where: { familyId } });
        await tx.familyTodo.deleteMany({ where: { familyId } });
        await tx.importantDate.deleteMany({ where: { familyId } });
        await tx.familyLog.deleteMany({ where: { familyId } });
        await tx.familyAsset.deleteMany({ where: { familyId } });
        await tx.purchasePlan.deleteMany({ where: { familyId } });
        await tx.dataExport.deleteMany({ where: { familyId } });
        await tx.familyNote.deleteMany({ where: { familyId } });
        await tx.moduleOrder.deleteMany({ where: { familyId } });
        await tx.healthMetric.deleteMany({ where: { familyId } });
        await tx.healthProfile.deleteMany({ where: { familyId } });
        await tx.medicationReminder.deleteMany({ where: { familyId } });
        await tx.rewardRecord.deleteMany({ where: { familyId } });
        await tx.rewardRule.deleteMany({ where: { familyId } });
        await tx.biography.deleteMany({ where: { familyId } });
        await tx.secret.deleteMany({ where: { familyId } });
        await tx.familyFile.deleteMany({ where: { familyId } });
        await tx.familyMessage.deleteMany({ where: { familyId } });
        await tx.privateMessage.deleteMany({ where: { familyId } });
        await tx.notification.deleteMany({ where: { familyId } });
        await tx.giftRecord.deleteMany({ where: { familyId } });
        await tx.giftPerson.deleteMany({ where: { familyId } });
        await tx.pantryIngredient.deleteMany({ where: { familyId } });
        await tx.receiptItem.deleteMany({ where: { familyId } });
        await tx.receipt.deleteMany({ where: { familyId } });
        await tx.familyRecipe.deleteMany({ where: { familyId } });
        await tx.familyMember.deleteMany({ where: { familyId } });

        await tx.entity.updateMany({ where: { familyId }, data: { parentId: null } });
        await tx.entity.deleteMany({ where: { familyId } });

        await tx.user.updateMany({
          where: { currentFamilyId: familyId },
          data: { currentFamilyId: null, personEntityId: null },
        });

        await tx.familyGroup.delete({ where: { id: familyId } });
      });
    } else {
      // Member: Just leave the family
      await prisma.familyMember.delete({
        where: { id: membership.id },
      });
    }

    // Reset user currentFamilyId if it was the active one
    if (user.currentFamilyId === familyId) {
      const remainingMembership = await prisma.familyMember.findFirst({
        where: { userId: user.id },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { currentFamilyId: remainingMembership ? remainingMembership.familyId : null, personEntityId: null },
      });
    }

    res.json(success({ success: true }));
  })
);

/**
 * DELETE /family/:id/members/:userId — 移除成员（仅 Owner 可操作）
 */
router.delete(
  '/:id/members/:userId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const familyId = parseInt(req.params.id);
    const targetUserId = parseInt(req.params.userId);
    const user = req.user!;

    const family = await prisma.familyGroup.findUnique({
      where: { id: familyId },
    });

    if (!family) {
      throw new AppError(404, 'Family not found');
    }

    if (family.ownerId !== user.id) {
      throw new AppError(403, 'Only family owner can remove members');
    }

    if (targetUserId === user.id) {
      throw new AppError(400, 'Owner cannot remove themselves');
    }

    await prisma.familyMember.deleteMany({
      where: { familyId, userId: targetUserId },
    });

    // Reset target user's currentFamilyId if they were active in this family
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (targetUser && targetUser.currentFamilyId === familyId) {
      const remaining = await prisma.familyMember.findFirst({
        where: { userId: targetUserId },
      });
      await prisma.user.update({
        where: { id: targetUserId },
        data: { currentFamilyId: remaining ? remaining.familyId : null },
      });
    }

    res.json(success({ success: true }));
  })
);

/**
 * PUT /family/:id/members/:userId - 修改成员角色（仅 Owner 可操作，不可改自己）
 * body: { role: 0=成员 | 1=管理员 }
 */
router.put(
  '/:id/members/:userId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const familyId = parseInt(req.params.id);
    const targetUserId = parseInt(req.params.userId);
    const user = req.user!;
    const { role } = req.body;

    if (Number(role) !== 0 && Number(role) !== 1) {
      throw new AppError(422, 'role must be 0 (member) or 1 (admin)');
    }

    const family = await prisma.familyGroup.findUnique({ where: { id: familyId } });
    if (!family) throw new AppError(404, 'Family not found');
    if (family.ownerId !== user.id) throw new AppError(403, 'Only family owner can set member roles');
    if (targetUserId === user.id) throw new AppError(400, 'Owner cannot change own role');

    const target = await prisma.familyMember.findUnique({
      where: { familyId_userId: { familyId, userId: targetUserId } },
    });
    if (!target) throw new AppError(404, 'Member not found');

    await prisma.familyMember.update({
      where: { familyId_userId: { familyId, userId: targetUserId } },
      data: { role: Number(role) },
    });

    res.json(success({ success: true }));
  })
);

export default router;