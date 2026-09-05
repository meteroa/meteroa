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

async function verifyPerson(familyId: number, entityId: number): Promise<void> {
  const entity = await prisma.entity.findFirst({ where: { id: entityId, familyId, type: 'person', status: 1 } });
  if (!entity) throw new AppError(404, 'Person entity not found');
}

// GET /api/biographies?entityId=
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId } = req.query;
    const where: any = { familyId };
    if (entityId) where.entityId = parseInt(entityId as string);

    const bios = await prisma.biography.findMany({
      where,
      orderBy: [{ periodStart: 'asc' }, { createdAt: 'asc' }],
      include: { entity: { select: { id: true, name: true, icon: true } } },
    });
    res.json(success(bios));
  })
);

// POST /api/biographies
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId, title, content, periodStart, periodEnd } = req.body;
    if (!entityId || !title || !title.trim()) throw new AppError(422, 'entityId and title are required');
    await verifyPerson(familyId, entityId);

    const bio = await prisma.biography.create({
      data: {
        familyId,
        entityId,
        title: title.trim(),
        content: content || null,
        periodStart: periodStart || null,
        periodEnd: periodEnd || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    res.json(success(bio));
  })
);

// PUT /api/biographies/:id
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.biography.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Biography not found');

    const { title, content, periodStart, periodEnd } = req.body;
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    if (periodStart !== undefined) data.periodStart = periodStart || null;
    if (periodEnd !== undefined) data.periodEnd = periodEnd || null;

    const updated = await prisma.biography.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/biographies/:id
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.biography.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Biography not found');
    await prisma.biography.delete({ where: { id } });
    res.json(success(null));
  })
);

export default router;
