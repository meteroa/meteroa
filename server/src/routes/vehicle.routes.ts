import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { createSystemLog } from '../utils/timeline';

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
 * 满箱法油耗重算：
 * 消耗量 = 自上次满箱以来（含本次）累计加油量；区间内有"部分加油"记录时，
 * 其油量也必须计入累计，否则油耗会系统性偏低。
 * 任何一次加油记录的增/改/删后调用，按里程升序重算该车辆全部满箱记录的油耗，
 * 保证历史记录回填/修正后数据一致。
 */
async function recomputeFuelConsumption(entityId: number): Promise<void> {
  const records = await prisma.fuelRecord.findMany({
    where: { entityId },
    orderBy: [{ mileage: 'asc' }, { id: 'asc' }],
  });

  let lastFullMileage: number | null = null;
  let pendingVolume = 0; // 距上次满箱以来的累计加油量

  for (const r of records) {
    const volume = parseFloat(r.volume) || 0;
    const isFull = r.isFullTank === 1;
    const mileage = r.mileage;

    if (isFull && lastFullMileage !== null && mileage > lastFullMileage) {
      const distance = mileage - lastFullMileage;
      const totalVolume = pendingVolume + volume;
      const consumption = distance > 0 && totalVolume > 0
        ? Math.round((totalVolume / distance) * 100 * 100) / 100
        : null;
      if (consumption !== (r.consumption ? parseFloat(r.consumption) : null)) {
        await prisma.fuelRecord.update({
          where: { id: r.id },
          data: { consumption: consumption !== null ? String(consumption) : null },
        });
      }
      // 本箱区间结束，重置窗口
      pendingVolume = 0;
      lastFullMileage = mileage;
    } else if (isFull) {
      // 首次满箱基准点：只记位置，不计油耗
      lastFullMileage = mileage;
      pendingVolume = 0;
    } else if (lastFullMileage !== null) {
      // 满箱之间的部分加油：油量计入下次满箱的消耗
      pendingVolume += volume;
    }
  }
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
      parentId,
      icon,
      meta,
      value,
      cost,
      pics,
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);

    const vehicleName = plate || `${brand} ${series}`.trim() || '新车辆';
    const finalIcon = pics ? pics.split(',')[0] : (icon || 'car');

    const result = await prisma.$transaction(async (tx) => {
      const entity = await tx.entity.create({
        data: {
          familyId,
          type: 'vehicle',
          name: vehicleName,
          icon: finalIcon,
          parentId: parentId ?? null,
          ownerId: user.id,
          meta: meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null,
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

      await tx.familyAsset.create({
        data: {
          familyId,
          userId: user.id,
          name: vehicleName,
          assetType: 'physical',
          value: value !== undefined ? String(value) : (purchaseAmount ? String(purchaseAmount) : '0'),
          cost: cost !== undefined ? (cost ? String(cost) : null) : (purchaseAmount ? String(purchaseAmount) : null),
          purchaseDate: purchaseDate || null,
          ownerId: user.id,
          pics: pics || null,
          description: `添加车辆自动生成 (entityId: ${entity.id})`,
        }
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

    const assets = await prisma.familyAsset.findMany({
      where: { familyId, assetType: 'physical', description: { contains: '(entityId:' } }
    });

    res.json(
      success(
        entities.map((e) => {
          const asset = assets.find(a => a.description?.includes(`(entityId: ${e.id})`));
          return {
            id: e.id,
            name: e.name,
            ownerId: e.ownerId,
            ownerName: e.owner?.nickname ?? null,
            parentId: e.parentId,
            icon: e.icon,
            brand: e.vehicleDetail?.brand ?? '',
            series: e.vehicleDetail?.series ?? '',
            modelYear: e.vehicleDetail?.modelYear ?? '',
            model: e.vehicleDetail?.model ?? '',
            plate: e.vehicleDetail?.plate ?? '',
            currentMileage: e.vehicleDetail?.currentMileage ?? 0,
            fuelType: e.vehicleDetail?.fuelType ?? '92#',
            defaultPrice: e.vehicleDetail?.defaultPrice ?? '0',
            assetId: asset?.id ?? null,
            value: asset?.value ?? '0',
            cost: asset?.cost ?? null,
            pics: asset?.pics ?? null,
          };
        })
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

    const asset = await prisma.familyAsset.findFirst({
      where: { familyId, assetType: 'physical', description: { contains: `(entityId: ${entityId})` } }
    });

    res.json(
      success({
        id: entity.id,
        name: entity.name,
        ownerId: entity.ownerId,
        parentId: entity.parentId,
        icon: entity.icon,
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
        assetId: asset?.id ?? null,
        value: asset?.value ?? '0',
        cost: asset?.cost ?? null,
        pics: asset?.pics ?? null,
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
      icon,
      value,
      cost,
      pics,
      ownerId,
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
    const { meta } = req.body;
    const entityUpdate: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (parentId !== undefined) entityUpdate.parentId = parentId;
    if (icon !== undefined) entityUpdate.icon = icon;
    if (pics !== undefined && pics !== null && pics.length > 0) {
      entityUpdate.icon = pics.split(',')[0];
    }
    if (meta !== undefined) entityUpdate.meta = meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null;
    if (ownerId !== undefined) entityUpdate.ownerId = ownerId;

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

      // 同步更新实物资产
      const assetDescPattern = `(entityId: ${entityId})`;
      const matchedAsset = await tx.familyAsset.findFirst({
        where: {
          familyId,
          assetType: 'physical',
          description: { contains: assetDescPattern }
        }
      });

      const finalName = entityUpdate.name ? String(entityUpdate.name) : (plate || `${brand} ${series}`.trim() || detail.plate || '车辆');

      if (matchedAsset) {
        await tx.familyAsset.update({
          where: { id: matchedAsset.id },
          data: {
            name: finalName,
            value: value !== undefined ? String(value) : (purchaseAmount !== undefined ? (purchaseAmount ? String(purchaseAmount) : '0') : undefined),
            cost: cost !== undefined ? (cost ? String(cost) : null) : (purchaseAmount !== undefined ? (purchaseAmount ? String(purchaseAmount) : null) : undefined),
            pics: pics !== undefined ? pics : undefined,
            purchaseDate: purchaseDate !== undefined ? (purchaseDate || null) : undefined,
            ownerId: ownerId !== undefined ? ownerId : undefined,
            updatedAt: new Date().toISOString(),
          }
        });
      } else {
        await tx.familyAsset.create({
          data: {
            familyId,
            userId: user.id,
            name: finalName,
            assetType: 'physical',
            value: value !== undefined ? String(value) : (purchaseAmount ? String(purchaseAmount) : '0'),
            cost: cost !== undefined ? (cost ? String(cost) : null) : (purchaseAmount ? String(purchaseAmount) : null),
            pics: pics || null,
            purchaseDate: purchaseDate || null,
            ownerId: ownerId || user.id,
            description: `添加车辆自动生成 (entityId: ${entityId})`,
          }
        });
      }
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
      unitPrice: rawUnitPrice,
      pricePerUnit,
      volume: rawVolume,
      liters,
      displayAmount = '0',
      actualUnitPrice = '0',
      discountAmount = '0',
      actualAmount = '0',
      isFullTank = true,
      fuelWarning = false,
      station,
      fuelLabel,
      remark: rawRemark,
      note,
    } = req.body;

    const unitPrice = rawUnitPrice !== undefined ? String(rawUnitPrice) : (pricePerUnit !== undefined ? String(pricePerUnit) : '0');
    const volume = rawVolume !== undefined ? String(rawVolume) : (liters !== undefined ? String(liters) : '0');
    const remark = rawRemark !== undefined ? rawRemark : (note !== undefined ? note : null);

    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    const { entity, detail } = await requireVehicleEntity(entityId, familyId);

    if (mileage === undefined || mileage === null || !Number.isFinite(Number(mileage)) || Number(mileage) < 0) {
      throw new AppError(422, '加油里程表读数无效');
    }
    if (!fuelDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(fuelDate))) {
      throw new AppError(422, '加油日期格式必须为 YYYY-MM-DD');
    }
    const mileageNum = Number(mileage);
    if (mileageNum < detail.currentMileage) {
      throw new AppError(422, `加油里程（${mileageNum}）不能小于当前里程（${detail.currentMileage}）`);
    }

    // 油耗统一由重算器维护（满箱法 + 部分加油累计）
    const fuelRecord = await prisma.fuelRecord.create({
      data: {
        entityId,
        familyId,
        userId: user.id,
        fuelDate,
        fuelTime,
        mileage: mileageNum,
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
        consumption: null,
        createdAt: new Date().toISOString(),
      },
    });

    await recomputeFuelConsumption(entityId);

    // Update vehicle mileage
    if (mileageNum > detail.currentMileage) {
      await prisma.vehicleDetail.update({
        where: { id: detail.id },
        data: { currentMileage: mileageNum },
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

    // 同步到家庭动态流 (FamilyFeed / family_logs)
    try {
      const vehicleLabel = detail.plate || detail.brand || '车辆';
      const isElectric = detail.fuelType === '纯电';
      const actionName = isElectric ? '充电' : '加油';
      const volUnit = isElectric ? '度' : '升';
      const volText = volume ? ` ${volume}${volUnit}` : '';
      const labelText = fuelLabel ? ` [${fuelLabel}]` : '';
      const actionText = `登记了${actionName}记录 [${vehicleLabel}${labelText}${volText}，支出: ¥${actualAmount}元]`;
      await createSystemLog({
        userId: user.id,
        familyId,
        action: actionText,
        entityId,
        logType: 'refuel',
        content: remark || null,
        relatedIds: `fuelRecord:${fuelRecord.id}`,
      });
    } catch (e) {
      console.error('Failed to create timeline log for refuel record:', e);
    }

    // 取重算后的本条记录油耗，返回给前端展示
    const refreshed = await prisma.fuelRecord.findUnique({ where: { id: fuelRecord.id }, select: { consumption: true } });

    res.json(success({ id: fuelRecord.id, consumption: refreshed?.consumption ?? null, accountingRecordId }));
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
        include: {
          user: { select: { id: true } },
        },
      }),
    ]);

    res.json(
      success({
        total,
        page,
        size,
        items: records.map((r) => ({
          id: r.id,
          userId: r.user.id,
          fuelDate: r.fuelDate,
          fuelTime: r.fuelTime,
          mileage: r.mileage,
          unitPrice: r.unitPrice,
          pricePerUnit: r.unitPrice,
          volume: r.volume,
          liters: r.volume,
          displayAmount: r.displayAmount,
          actualUnitPrice: r.actualUnitPrice,
          discountAmount: r.discountAmount,
          actualAmount: r.actualAmount,
          isFullTank: r.isFullTank === 1,
          fuelWarning: r.fuelWarning === 1,
          station: r.station,
          fuelLabel: r.fuelLabel,
          remark: r.remark,
          note: r.remark,
          consumption: r.consumption,
          accountingRecordId: r.accountingRecordId,
        })),
      })
    );
  })
);

/**
 * PUT /vehicles/:id/fuel/:fuelId — 更新加油记录
 */
router.put(
  '/:id/fuel/:fuelId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const fuelId = parseInt(req.params.fuelId);
    const {
      fuelDate,
      fuelTime,
      mileage,
      unitPrice: rawUnitPrice,
      pricePerUnit,
      volume: rawVolume,
      liters,
      actualAmount,
      isFullTank,
      fuelWarning,
      station,
      fuelLabel,
      remark: rawRemark,
      note,
    } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const existing = await prisma.fuelRecord.findFirst({
      where: { id: fuelId, entityId },
    });
    if (!existing) throw new AppError(404, 'Fuel record not found');

    const updateData: Record<string, unknown> = {};
    const effectiveUnitPrice = rawUnitPrice !== undefined ? rawUnitPrice : pricePerUnit;
    const effectiveVolume = rawVolume !== undefined ? rawVolume : liters;
    const effectiveRemark = rawRemark !== undefined ? rawRemark : note;

    if (fuelDate !== undefined) updateData.fuelDate = fuelDate;
    if (fuelTime !== undefined) updateData.fuelTime = fuelTime;
    if (mileage !== undefined) updateData.mileage = mileage;
    if (effectiveUnitPrice !== undefined) updateData.unitPrice = String(effectiveUnitPrice);
    if (effectiveVolume !== undefined) updateData.volume = String(effectiveVolume);
    if (actualAmount !== undefined) updateData.actualAmount = String(actualAmount);
    if (isFullTank !== undefined) updateData.isFullTank = isFullTank ? 1 : 0;
    if (fuelWarning !== undefined) updateData.fuelWarning = fuelWarning ? 1 : 0;
    if (station !== undefined) updateData.station = station;
    if (fuelLabel !== undefined) updateData.fuelLabel = fuelLabel;
    if (effectiveRemark !== undefined) updateData.remark = effectiveRemark;

    if (Object.keys(updateData).length > 0) {
      await prisma.fuelRecord.update({
        where: { id: fuelId },
        data: updateData,
      });
      // 里程/油量/满箱标记变化后全量重算油耗（含后续记录）
      if (mileage !== undefined || effectiveVolume !== undefined || isFullTank !== undefined) {
        await recomputeFuelConsumption(entityId);
      }
    }

    // Update vehicle mileage if higher
    if (mileage !== undefined && Number(mileage) > existing.mileage) {
      const { detail } = await requireVehicleEntity(entityId, familyId);
      if (Number(mileage) > detail.currentMileage) {
        await prisma.vehicleDetail.update({
          where: { id: detail.id },
          data: { currentMileage: Number(mileage) },
        });
      }
    }

    res.json(success({ id: fuelId }));
  })
);

/**
 * DELETE /vehicles/:id/fuel/:fuelId — 删除加油记录（同步删除记账）
 */
router.delete(
  '/:id/fuel/:fuelId',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const fuelId = parseInt(req.params.fuelId);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const existing = await prisma.fuelRecord.findFirst({
      where: { id: fuelId, entityId },
    });
    if (!existing) throw new AppError(404, 'Fuel record not found');

    await prisma.$transaction(async (tx) => {
      await tx.fuelRecord.delete({ where: { id: fuelId } });
      // 同步删除关联的记账记录
      if (existing.accountingRecordId) {
        await tx.accountingRecord.delete({
          where: { id: existing.accountingRecordId },
        });
      }
    });

    // 删除后重算剩余记录的油耗
    await recomputeFuelConsumption(entityId);

    res.json(success(null));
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

/**
 * GET /vehicles/:id/operations — 获取合并的历史记录列表（加油、费用、日志）
 */
router.get(
  '/:id/operations',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.currentFamilyId);
    await requireVehicleEntity(entityId, familyId);

    const type = req.query.type as string | undefined; // all, fuel, expense, log
    const sortBy = req.query.sortBy as string | undefined; // time, cost
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);

    // 每个数据源最多加载 500 条参与合并排序，避免大车型全表载入内存
    const PER_SOURCE_LIMIT = 500;

    const promises: Promise<any[]>[] = [];

    if (!type || type === 'all' || type === 'fuel') {
      promises.push(
        prisma.fuelRecord.findMany({
          where: { entityId },
          orderBy: [{ fuelDate: 'desc' }, { id: 'desc' }],
          take: PER_SOURCE_LIMIT,
        }).then(items => items.map(item => ({
          id: `fuel-${item.id}`,
          recordId: item.id,
          type: 'fuel',
          date: item.fuelDate,
          time: item.fuelTime || '00:00',
          amount: parseFloat(item.actualAmount) || 0,
          title: `加油 - ${item.fuelLabel || ''}`,
          description: item.remark || '',
          mileage: item.mileage,
          meta: { volume: item.volume, liters: item.volume, unitPrice: item.unitPrice, pricePerUnit: item.unitPrice, isFullTank: item.isFullTank === 1 }
        })))
      );
    }

    if (!type || type === 'all' || type === 'expense') {
      promises.push(
        prisma.vehicleExpense.findMany({
          where: { entityId },
          orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
          take: PER_SOURCE_LIMIT,
        }).then(items => items.map(item => ({
          id: `expense-${item.id}`,
          recordId: item.id,
          type: 'expense',
          date: item.expenseDate,
          time: '00:00',
          amount: parseFloat(item.amount) || 0,
          title: item.title,
          description: item.description || '',
          note: item.description || '',
          remark: item.description || '',
          mileage: item.mileage,
          meta: { expenseType: item.expenseType }
        })))
      );
    }

    if (!type || type === 'all' || type === 'log') {
      promises.push(
        prisma.vehicleLog.findMany({
          where: { entityId },
          orderBy: [{ logDate: 'desc' }, { id: 'desc' }],
          take: PER_SOURCE_LIMIT,
        }).then(items => items.map(item => {
          let parsedMeta: any = {};
          if (item.meta) {
            try { parsedMeta = typeof item.meta === 'string' ? JSON.parse(item.meta) : item.meta; } catch (e) {}
          }
          const fineAmount = parseFloat(parsedMeta.fineAmount) || 0;
          return {
            id: `log-${item.id}`,
            recordId: item.id,
            type: 'log',
            date: item.logDate,
            time: '00:00',
            amount: fineAmount,
            title: item.title,
            description: item.content || '',
            mileage: item.mileage,
            meta: { logType: item.logType, ...parsedMeta }
          };
        }))
      );
    }

    const allResults = await Promise.all(promises);
    let combined = allResults.flat();

    // Sort
    if (sortBy === 'cost') {
      combined.sort((a, b) => b.amount - a.amount || new Date(b.date).getTime() - new Date(a.date).getTime());
    } else {
      // Default time sort
      combined.sort((a, b) => {
        const timeA = (a.time || '00:00').length === 5 ? `${a.time || '00:00'}:00` : (a.time || '00:00:00');
        const timeB = (b.time || '00:00').length === 5 ? `${b.time || '00:00'}:00` : (b.time || '00:00:00');
        const timeValA = new Date(`${a.date}T${timeA}`).getTime() || 0;
        const timeValB = new Date(`${b.date}T${timeB}`).getTime() || 0;
        return timeValB - timeValA;
      });
    }

    const total = combined.length;
    const items = combined.slice((page - 1) * size, page * size);

    res.json(success({ total, page, size, items }));
  })
);

export default router;