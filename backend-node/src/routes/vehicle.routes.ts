import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();
const prisma = new PrismaClient();

async function requireFamilyId(currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  return currentFamilyId;
}

async function requireVehicle(vehicleId: number, familyId: number) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, familyId },
  });
  if (!vehicle) {
    throw new AppError(404, 'Vehicle not found');
  }
  return vehicle;
}

router.post(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const {
      brand = '',
      series = '',
      modelYear = '',
      model = '',
      plate = '',
      purchaseDate,
      currentMileage = 0,
      fuelType = '92#',
      defaultPrice = '0',
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);

    const vehicle = await prisma.vehicle.create({
      data: {
        familyId,
        ownerId: user.id,
        brand,
        series,
        modelYear,
        model,
        plate,
        purchaseDate,
        currentMileage,
        fuelType,
        defaultPrice: String(defaultPrice),
      },
    });

    res.json(success({ id: vehicle.id }));
  })
);

router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);

    const vehicles = await prisma.vehicle.findMany({
      where: { familyId },
      orderBy: { id: 'desc' },
    });

    res.json(
      success(
        vehicles.map((v) => ({
          id: v.id,
          brand: v.brand,
          series: v.series,
          modelYear: v.modelYear,
          model: v.model,
          plate: v.plate,
          currentMileage: v.currentMileage,
          fuelType: v.fuelType,
          defaultPrice: v.defaultPrice,
        }))
      )
    );
  })
);

router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const vehicleId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const v = await requireVehicle(vehicleId, familyId);

    res.json(
      success({
        id: v.id,
        brand: v.brand,
        series: v.series,
        modelYear: v.modelYear,
        model: v.model,
        plate: v.plate,
        purchaseDate: v.purchaseDate,
        currentMileage: v.currentMileage,
        fuelType: v.fuelType,
        defaultPrice: v.defaultPrice,
      })
    );
  })
);

router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const vehicleId = parseInt(req.params.id);
    const {
      brand,
      series,
      modelYear,
      model,
      plate,
      purchaseDate,
      currentMileage,
      fuelType,
      defaultPrice,
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicle(vehicleId, familyId);

    const updateData: Record<string, unknown> = {};
    if (brand !== undefined) updateData.brand = brand;
    if (series !== undefined) updateData.series = series;
    if (modelYear !== undefined) updateData.modelYear = modelYear;
    if (model !== undefined) updateData.model = model;
    if (plate !== undefined) updateData.plate = plate;
    if (purchaseDate !== undefined) updateData.purchaseDate = purchaseDate;
    if (currentMileage !== undefined) updateData.currentMileage = currentMileage;
    if (fuelType !== undefined) updateData.fuelType = fuelType;
    if (defaultPrice !== undefined) updateData.defaultPrice = String(defaultPrice);

    if (Object.keys(updateData).length > 0) {
      await prisma.vehicle.update({
        where: { id: vehicleId },
        data: updateData,
      });
    }

    res.json(success({ id: vehicleId }));
  })
);

router.post(
  '/:id/fuel',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const vehicleId = parseInt(req.params.id);
    const {
      fuelDate,
      fuelTime = '00:00',
      mileage,
      unitPrice = '0',
      volume = '0',
      displayAmount = '0',
      actualUnitPrice = '0',
      discountAmount = '0',
      actualAmount = '0',
      isFullTank = true,
      fuelWarning = false,
      station,
      fuelLabel,
      remark,
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const vehicle = await requireVehicle(vehicleId, familyId);

    // Calculate consumption
    let consumption: number | null = null;
    if (isFullTank) {
      const prevRecord = await prisma.fuelRecord.findFirst({
        where: { vehicleId, isFullTank: 1, mileage: { lt: mileage } },
        orderBy: { mileage: 'desc' },
      });
      if (prevRecord) {
        const distance = mileage - prevRecord.mileage;
        if (distance > 0) {
          consumption = Math.round((parseFloat(volume) / distance) * 100 * 100) / 100;
        }
      }
    }

    const fuelRecord = await prisma.fuelRecord.create({
      data: {
        vehicleId,
        familyId,
        userId: user.id,
        fuelDate,
        fuelTime,
        mileage,
        unitPrice: String(unitPrice),
        volume: String(volume),
        displayAmount: String(displayAmount),
        actualUnitPrice: String(actualUnitPrice),
        discountAmount: String(discountAmount),
        actualAmount: String(actualAmount),
        isFullTank: isFullTank ? 1 : 0,
        fuelWarning: fuelWarning ? 1 : 0,
        station,
        fuelLabel,
        remark,
        consumption: consumption !== null ? String(consumption) : null,
      },
    });

    // Update vehicle mileage
    await prisma.vehicle.updateMany({
      where: { id: vehicleId, currentMileage: { lt: mileage } },
      data: { currentMileage: mileage },
    });

    // Sync to accounting
    let accountingRecordId: number | null = null;
    if (parseFloat(actualAmount) > 0) {
      const category = await prisma.accountingCategory.findFirst({
        where: {
          OR: [{ familyId: null }, { familyId }],
          type: 2,
          name: '交通',
        },
      });

      if (category) {
        const vehicleLabel = vehicle.plate || vehicle.brand || '车辆';
        const accountingRecord = await prisma.accountingRecord.create({
          data: {
            familyId,
            userId: user.id,
            type: 2,
            categoryId: category.id,
            amount: String(actualAmount),
            remark: `加油 - ${vehicleLabel}`,
            recordDate: fuelDate,
          },
        });
        accountingRecordId = accountingRecord.id;

        await prisma.fuelRecord.update({
          where: { id: fuelRecord.id },
          data: { accountingRecordId },
        });
      }
    }

    res.json(success({ id: fuelRecord.id, consumption, accountingRecordId }));
  })
);

router.get(
  '/:id/fuel',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const vehicleId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 50, 200);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicle(vehicleId, familyId);

    const whereClause: Record<string, unknown> = { vehicleId };
    if (year) {
      whereClause.fuelDate = { gte: `${year}-01-01`, lte: `${year}-12-31` };
    }

    const [total, records] = await Promise.all([
      prisma.fuelRecord.count({ where: whereClause }),
      prisma.fuelRecord.findMany({
        where: whereClause,
        orderBy: [{ mileage: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    res.json(
      success({
        total,
        page,
        size,
        items: records.map((r) => ({
          id: r.id,
          fuelDate: r.fuelDate,
          fuelTime: r.fuelTime,
          mileage: r.mileage,
          unitPrice: r.unitPrice,
          volume: r.volume,
          displayAmount: r.displayAmount,
          actualUnitPrice: r.actualUnitPrice,
          discountAmount: r.discountAmount,
          actualAmount: r.actualAmount,
          isFullTank: r.isFullTank === 1,
          fuelWarning: r.fuelWarning === 1,
          station: r.station,
          fuelLabel: r.fuelLabel,
          remark: r.remark,
          consumption: r.consumption,
          accountingRecordId: r.accountingRecordId,
        })),
      })
    );
  })
);

router.get(
  '/:id/fuel/stats',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const vehicleId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const vehicle = await requireVehicle(vehicleId, familyId);

    const whereClause: Record<string, unknown> = { vehicleId };
    if (year) {
      whereClause.fuelDate = { gte: `${year}-01-01`, lte: `${year}-12-31` };
    }

    const records = await prisma.fuelRecord.findMany({
      where: whereClause,
      orderBy: { mileage: 'asc' },
    });

    const recordCount = records.length;
    const totalCost = records.reduce((sum, r) => sum + parseFloat(r.actualAmount), 0);
    const totalDiscount = records.reduce((sum, r) => sum + parseFloat(r.discountAmount), 0);
    const totalVolume = records.reduce((sum, r) => sum + parseFloat(r.volume), 0);
    const mileages = records.map((r) => r.mileage);
    const minMileage = mileages.length ? Math.min(...mileages) : 0;
    const maxMileage = mileages.length ? Math.max(...mileages) : 0;
    const totalDistance = maxMileage - minMileage;

    const consumptionRecords = records.filter((r) => r.consumption !== null);
    const avgConsumption =
      consumptionRecords.length > 0
        ? Math.round(
            (consumptionRecords.reduce((sum, r) => sum + parseFloat(r.consumption!), 0) /
              consumptionRecords.length) *
              100
          ) / 100
        : null;

    let avgDailyDistance: number | null = null;
    if (recordCount >= 2 && totalDistance > 0) {
      const dates = records.map((r) => r.fuelDate).sort();
      const firstDate = new Date(dates[0]);
      const lastDate = new Date(dates[dates.length - 1]);
      const days = Math.floor((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24));
      if (days > 0) {
        avgDailyDistance = Math.round((totalDistance / days) * 100) / 100;
      }
    }

    let grade: string | null = null;
    if (avgConsumption !== null) {
      if (avgConsumption <= 6) grade = 'A';
      else if (avgConsumption <= 8) grade = 'B';
      else if (avgConsumption <= 10) grade = 'C';
      else grade = 'D';
    }

    const costPerKm = totalDistance > 0 ? Math.round((totalCost / totalDistance) * 100) / 100 : null;

    const trend = consumptionRecords.map((r) => ({
      fuelDate: r.fuelDate,
      mileage: r.mileage,
      consumption: parseFloat(r.consumption!),
    }));

    res.json(
      success({
        vehicleId,
        recordCount,
        avgConsumption,
        grade,
        avgDailyDistance,
        costPerKm,
        totalCost,
        totalDiscount,
        totalDistance,
        currentMileage: vehicle.currentMileage,
        trend,
      })
    );
  })
);

export default router;