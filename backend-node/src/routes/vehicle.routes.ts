import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  return currentFamilyId;
}

async function requireVehicleEntity(entityId: number, familyId: number) {
  const entity = await prisma.entity.findFirst({
    where: { id: entityId, familyId, type: 'vehicle', status: 1 },
    include: { vehicleDetail: true },
  });
  if (!entity || !entity.vehicleDetail) {
    throw new AppError(404, 'Vehicle not found');
  }
  return { entity, detail: entity.vehicleDetail };
}

/**
 * POST /vehicles — 创建车辆（同时创建 Entity + VehicleDetail）
 */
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
      purchaseAmount,
      currentMileage = 0,
      fuelType = '92#',
      defaultPrice = '0',
      vin,
      insuranceExpiry,
      inspectionExpiry,
      parentId, // 可选：关联到哪个人实体下
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);

    // 车辆名称自动生成
    const vehicleName = plate || `${brand} ${series}`.trim() || '新车辆';

    // 在事务中同时创建 Entity 和 VehicleDetail
    const result = await prisma.$transaction(async (tx) => {
      const entity = await tx.entity.create({
        data: {
          familyId,
          type: 'vehicle',
          name: vehicleName,
          icon: 'car',
          parentId: parentId ?? null,
          ownerId: user.id,
        },
      });

      const detail = await tx.vehicleDetail.create({
        data: {
          entityId: entity.id,
          brand,
          series,
          modelYear,
          model,
          plate,
          purchaseDate,
          purchaseAmount: purchaseAmount ? String(purchaseAmount) : null,
          currentMileage,
          fuelType,
          defaultPrice: String(defaultPrice),
          vin: vin ?? null,
          insuranceExpiry: insuranceExpiry ?? null,
          inspectionExpiry: inspectionExpiry ?? null,
        },
      });

      return { entityId: entity.id, detailId: detail.id };
    });

    res.json(success({ id: result.entityId }));
  })
);

/**
 * GET /vehicles — 获取车辆列表
 */
router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);

    const entities = await prisma.entity.findMany({
      where: { familyId, type: 'vehicle', status: 1 },
      include: {
        vehicleDetail: true,
        owner: { select: { id: true, nickname: true } },
      },
      orderBy: { id: 'desc' },
    });

    res.json(
      success(
        entities.map((e) => ({
          id: e.id, // entityId 作为车辆 ID
          name: e.name,
          ownerId: e.ownerId,
          ownerName: e.owner?.nickname ?? null,
          parentId: e.parentId,
          brand: e.vehicleDetail?.brand ?? '',
          series: e.vehicleDetail?.series ?? '',
          modelYear: e.vehicleDetail?.modelYear ?? '',
          model: e.vehicleDetail?.model ?? '',
          plate: e.vehicleDetail?.plate ?? '',
          currentMileage: e.vehicleDetail?.currentMileage ?? 0,
          fuelType: e.vehicleDetail?.fuelType ?? '92#',
          defaultPrice: e.vehicleDetail?.defaultPrice ?? '0',
        }))
      )
    );
  })
);

/**
 * GET /vehicles/:id — 获取车辆详情
 */
router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    res.json(
      success({
        id: entity.id,
        name: entity.name,
        ownerId: entity.ownerId,
        parentId: entity.parentId,
        brand: detail.brand,
        series: detail.series,
        modelYear: detail.modelYear,
        model: detail.model,
        plate: detail.plate,
        purchaseDate: detail.purchaseDate,
        purchaseAmount: detail.purchaseAmount,
        currentMileage: detail.currentMileage,
        fuelType: detail.fuelType,
        defaultPrice: detail.defaultPrice,
        vin: detail.vin,
        insuranceExpiry: detail.insuranceExpiry,
        inspectionExpiry: detail.inspectionExpiry,
      })
    );
  })
);

/**
 * PUT /vehicles/:id — 更新车辆
 */
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const {
      brand,
      series,
      modelYear,
      model,
      plate,
      purchaseDate,
      purchaseAmount,
      currentMileage,
      fuelType,
      defaultPrice,
      vin,
      insuranceExpiry,
      inspectionExpiry,
      parentId,
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { detail } = await requireVehicleEntity(entityId, familyId);

    // 更新 VehicleDetail
    const detailUpdate: Record<string, unknown> = {};
    if (brand !== undefined) detailUpdate.brand = brand;
    if (series !== undefined) detailUpdate.series = series;
    if (modelYear !== undefined) detailUpdate.modelYear = modelYear;
    if (model !== undefined) detailUpdate.model = model;
    if (plate !== undefined) detailUpdate.plate = plate;
    if (purchaseDate !== undefined) detailUpdate.purchaseDate = purchaseDate;
    if (currentMileage !== undefined) detailUpdate.currentMileage = currentMileage;
    if (fuelType !== undefined) detailUpdate.fuelType = fuelType;
    if (defaultPrice !== undefined) detailUpdate.defaultPrice = String(defaultPrice);
    if (vin !== undefined) detailUpdate.vin = vin;
    if (purchaseAmount !== undefined) detailUpdate.purchaseAmount = purchaseAmount ? String(purchaseAmount) : null;
    if (insuranceExpiry !== undefined) detailUpdate.insuranceExpiry = insuranceExpiry;
    if (inspectionExpiry !== undefined) detailUpdate.inspectionExpiry = inspectionExpiry;

    // 更新 Entity
    const entityUpdate: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (parentId !== undefined) entityUpdate.parentId = parentId;
    // 同步更新实体名称
    const newPlate = plate ?? detail.plate;
    const newBrand = brand ?? detail.brand;
    const newSeries = series ?? detail.series;
    if (plate !== undefined || brand !== undefined || series !== undefined) {
      entityUpdate.name = newPlate || `${newBrand} ${newSeries}`.trim() || '车辆';
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(detailUpdate).length > 0) {
        await tx.vehicleDetail.update({
          where: { id: detail.id },
          data: { ...detailUpdate, updatedAt: new Date().toISOString() },
        });
      }
      await tx.entity.update({
        where: { id: entityId },
        data: entityUpdate,
      });
    });

    res.json(success({ id: entityId }));
  })
);

/**
 * POST /vehicles/:id/fuel — 添加加油记录
 */
router.post(
  '/:id/fuel',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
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
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    // Calculate consumption
    let consumption: number | null = null;
    if (isFullTank) {
      const prevRecord = await prisma.fuelRecord.findFirst({
        where: { entityId, isFullTank: 1, mileage: { lt: mileage } },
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
        entityId,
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
    if (mileage > detail.currentMileage) {
      await prisma.vehicleDetail.update({
        where: { id: detail.id },
        data: { currentMileage: mileage },
      });
    }

    // Sync to accounting — 费用自动归属到车辆实体
    let accountingRecordId: number | null = null;
    if (parseFloat(actualAmount) > 0) {
      const category = await prisma.accountingCategory.findFirst({
        where: {
          OR: [{ familyId: null }, { familyId }],
          type: 2,
          name: '油费',
          parent: { name: '交通' },
        },
      }) ?? await prisma.accountingCategory.findFirst({
        where: {
          OR: [{ familyId: null }, { familyId }],
          type: 2,
          name: '交通',
        },
      });

      if (category) {
        const vehicleLabel = detail.plate || detail.brand || '车辆';
        const accountingRecord = await prisma.accountingRecord.create({
          data: {
            familyId,
            userId: user.id,
            type: 2,
            categoryId: category.id,
            amount: String(actualAmount),
            remark: `加油 - ${vehicleLabel}`,
            recordDate: fuelDate,
            entityId, // 费用自动归属到车辆实体！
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

/**
 * GET /vehicles/:id/fuel — 获取加油记录列表
 */
router.get(
  '/:id/fuel',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 50, 200);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const whereClause: Record<string, unknown> = { entityId };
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

/**
 * GET /vehicles/:id/fuel/stats — 获取油耗统计
 */
router.get(
  '/:id/fuel/stats',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { detail } = await requireVehicleEntity(entityId, familyId);

    const whereClause: Record<string, unknown> = { entityId };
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
        vehicleId: entityId,
        recordCount,
        avgConsumption,
        grade,
        avgDailyDistance,
        costPerKm,
        totalCost,
        totalDiscount,
        totalDistance,
        currentMileage: detail.currentMileage,
        trend,
      })
    );
  })
);

export default router;