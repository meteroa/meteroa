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

// ── 指标记录 ────────────────────────────────────────────────

// GET /api/health/metrics?entityId=&metricType=&startDate=&endDate=
router.get(
  '/metrics',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const { entityId, metricType, startDate, endDate } = req.query;
    const where: any = { familyId };
    if (entityId) where.entityId = parseInt(entityId as string);
    if (metricType) where.metricType = metricType;
    if (startDate || endDate) {
      where.recordDate = {};
      if (startDate) where.recordDate.gte = startDate as string;
      if (endDate) where.recordDate.lte = endDate as string;
    }

    const metrics = await prisma.healthMetric.findMany({
      where,
      orderBy: { recordDate: 'asc' },
      include: { entity: { select: { id: true, name: true, icon: true } } },
    });
    res.json(success(metrics));
  })
);

// POST /api/health/metrics
router.post(
  '/metrics',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId, metricType, value, unit, recordDate, remark } = req.body;

    if (!entityId || !metricType || !value || value === '') throw new AppError(422, 'entityId, metricType and value are required');
    await verifyPerson(familyId, entityId);
    if (recordDate && !/^\d{4}-\d{2}-\d{2}$/.test(recordDate)) throw new AppError(422, 'Invalid recordDate');

    const metric = await prisma.healthMetric.create({
      data: {
        familyId,
        entityId,
        metricType,
        value: String(value),
        unit: unit || '',
        recordDate: recordDate || new Date().toISOString().slice(0, 10),
        remark: remark || null,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(metric));
  })
);

// PUT /api/health/metrics/:id
router.put(
  '/metrics/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.healthMetric.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Metric not found');

    const { value, unit, recordDate, remark } = req.body;
    const data: Record<string, unknown> = {};
    if (value !== undefined) data.value = String(value);
    if (unit !== undefined) data.unit = unit || '';
    if (recordDate !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(recordDate)) throw new AppError(422, 'Invalid recordDate');
      data.recordDate = recordDate;
    }
    if (remark !== undefined) data.remark = remark || null;

    const updated = await prisma.healthMetric.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/health/metrics/:id
router.delete(
  '/metrics/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.healthMetric.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Metric not found');
    await prisma.healthMetric.delete({ where: { id } });
    res.json(success(null));
  })
);

// ── 健康档案（过敏史/慢病史等）──────────────────────────────

// GET /api/health/profiles?entityId=
router.get(
  '/profiles',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId } = req.query;

    const where: any = { familyId };
    if (entityId) where.entityId = parseInt(entityId as string);

    const profiles = await prisma.healthProfile.findMany({
      where,
      include: { entity: { select: { id: true, name: true, icon: true } } },
    });
    res.json(success(profiles));
  })
);

// PUT /api/health/profiles/:entityId - 更新或创建档案
router.put(
  '/profiles/:entityId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const entityId = parseInt(req.params.entityId);
    await verifyPerson(familyId, entityId);

    const { bloodType, allergies, chronicConditions, medicationInfo, notes } = req.body;
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (bloodType !== undefined) data.bloodType = bloodType || null;
    if (allergies !== undefined) data.allergies = allergies || null;
    if (chronicConditions !== undefined) data.chronicConditions = chronicConditions || null;
    if (medicationInfo !== undefined) data.medicationInfo = medicationInfo || null;
    if (notes !== undefined) data.notes = notes || null;

    const profile = await prisma.healthProfile.upsert({
      where: { entityId },
      update: data,
      create: { familyId, entityId, ...data },
    });
    res.json(success(profile));
  })
);

// ── 用药提醒 ────────────────────────────────────────────────

// GET /api/health/medications?entityId=
router.get(
  '/medications',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId } = req.query;
    const where: any = { familyId };
    if (entityId) where.entityId = parseInt(entityId as string);

    const meds = await prisma.medicationReminder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { entity: { select: { id: true, name: true, icon: true } } },
    });
    res.json(success(meds));
  })
);

// POST /api/health/medications
router.post(
  '/medications',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { entityId, name, dosage, schedule, startDate, endDate, note } = req.body;
    if (!entityId || !name || !name.trim()) throw new AppError(422, 'entityId and name are required');
    await verifyPerson(familyId, entityId);

    const med = await prisma.medicationReminder.create({
      data: {
        familyId,
        entityId,
        name: name.trim(),
        dosage: dosage || null,
        schedule: schedule ? JSON.stringify(schedule) : null,
        startDate: startDate || null,
        endDate: endDate || null,
        note: note || null,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(med));
  })
);

// PUT /api/health/medications/:id
router.put(
  '/medications/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.medicationReminder.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Medication not found');

    const { name, dosage, schedule, startDate, endDate, note } = req.body;
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (dosage !== undefined) data.dosage = dosage || null;
    if (schedule !== undefined) data.schedule = schedule ? JSON.stringify(schedule) : null;
    if (startDate !== undefined) data.startDate = startDate || null;
    if (endDate !== undefined) data.endDate = endDate || null;
    if (note !== undefined) data.note = note || null;

    const updated = await prisma.medicationReminder.update({ where: { id }, data });
    res.json(success(updated));
  })
);

// DELETE /api/health/medications/:id
router.delete(
  '/medications/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.medicationReminder.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Medication not found');
    await prisma.medicationReminder.delete({ where: { id } });
    res.json(success(null));
  })
);

export default router;
