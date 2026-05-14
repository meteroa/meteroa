/**
 * 数据迁移脚本：将旧的 Vehicle 和 Asset 数据迁移到统一实体系统
 *
 * 运行方式：npx tsx src/scripts/migrate-to-entities.ts
 *
 * 迁移策略：
 * 1. 将 vehicles 表的每条记录迁移为 Entity(type='vehicle') + VehicleDetail
 * 2. 将 assets 表的每条记录迁移为 Entity(type='account')
 * 3. 更新 fuel_records 的 vehicleId → entityId 映射
 * 4. 为每个家庭成员创建 Entity(type='person')
 *
 * 注意：此脚本设计为幂等操作，可重复执行
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrate() {
  console.log('🚀 开始实体系统数据迁移...\n');

  // ============================================================
  // 步骤 1：为家庭成员创建 person 实体
  // ============================================================
  console.log('📌 步骤 1: 迁移家庭成员 → person 实体');

  const familyMembers = await prisma.$queryRaw<
    Array<{ userId: number; familyId: number; nickname: string }>
  >`
    SELECT fm.userId, fm.familyId, u.nickname
    FROM family_members fm
    JOIN users u ON u.id = fm.userId
  `;

  let personCount = 0;
  for (const member of familyMembers) {
    // 检查是否已存在
    const existing = await prisma.entity.findFirst({
      where: {
        familyId: member.familyId,
        type: 'person',
        ownerId: member.userId,
        meta: { contains: `"userId":${member.userId}` },
      },
    });

    if (!existing) {
      await prisma.entity.create({
        data: {
          familyId: member.familyId,
          type: 'person',
          name: member.nickname,
          icon: 'person',
          ownerId: member.userId,
          meta: JSON.stringify({ userId: member.userId }),
        },
      });
      personCount++;
    }
  }
  console.log(`   ✅ 创建了 ${personCount} 个 person 实体\n`);

  // ============================================================
  // 步骤 2：迁移车辆 → vehicle 实体 + VehicleDetail
  // ============================================================
  console.log('📌 步骤 2: 迁移车辆 → vehicle 实体');

  // 检查旧 vehicles 表是否存在
  let vehicles: Array<{
    id: number;
    familyId: number;
    ownerId: number;
    brand: string;
    series: string;
    modelYear: string;
    model: string;
    plate: string;
    purchaseDate: string | null;
    currentMileage: number;
    fuelType: string;
    defaultPrice: string;
  }> = [];

  try {
    vehicles = await prisma.$queryRaw`SELECT * FROM vehicles`;
  } catch {
    console.log('   ⚠️  旧 vehicles 表不存在，跳过车辆迁移\n');
  }

  const vehicleIdMap = new Map<number, number>(); // oldVehicleId → newEntityId

  for (const v of vehicles) {
    // 查找车主对应的 person 实体作为 parent
    const personEntity = await prisma.entity.findFirst({
      where: {
        familyId: v.familyId,
        type: 'person',
        ownerId: v.ownerId,
      },
    });

    const vehicleName = v.plate || `${v.brand} ${v.series}`.trim() || '车辆';

    // 检查是否已迁移
    const existingEntity = await prisma.entity.findFirst({
      where: {
        familyId: v.familyId,
        type: 'vehicle',
        meta: { contains: `"legacyVehicleId":${v.id}` },
      },
    });

    let entityId: number;
    if (existingEntity) {
      entityId = existingEntity.id;
    } else {
      const entity = await prisma.entity.create({
        data: {
          familyId: v.familyId,
          type: 'vehicle',
          name: vehicleName,
          icon: 'car',
          parentId: personEntity?.id ?? null,
          ownerId: v.ownerId,
          meta: JSON.stringify({ legacyVehicleId: v.id }),
        },
      });
      entityId = entity.id;

      // 创建 VehicleDetail
      await prisma.vehicleDetail.create({
        data: {
          entityId,
          brand: v.brand,
          series: v.series,
          modelYear: v.modelYear,
          model: v.model,
          plate: v.plate,
          purchaseDate: v.purchaseDate,
          currentMileage: v.currentMileage,
          fuelType: v.fuelType,
          defaultPrice: v.defaultPrice,
        },
      });
    }

    vehicleIdMap.set(v.id, entityId);
  }
  console.log(`   ✅ 迁移了 ${vehicleIdMap.size} 个车辆实体\n`);

  // ============================================================
  // 步骤 3：迁移资产 → account 实体
  // ============================================================
  console.log('📌 步骤 3: 迁移资产 → account 实体');

  let assets: Array<{
    id: number;
    familyId: number;
    userId: number;
    name: string;
    type: string;
    balance: string;
    remark: string | null;
  }> = [];

  try {
    assets = await prisma.$queryRaw`SELECT * FROM assets`;
  } catch {
    console.log('   ⚠️  旧 assets 表不存在，跳过资产迁移\n');
  }

  let assetCount = 0;
  for (const a of assets) {
    const existing = await prisma.entity.findFirst({
      where: {
        familyId: a.familyId,
        meta: { contains: `"legacyAssetId":${a.id}` },
      },
    });

    if (!existing) {
      const personEntity = await prisma.entity.findFirst({
        where: {
          familyId: a.familyId,
          type: 'person',
          ownerId: a.userId,
        },
      });

      await prisma.entity.create({
        data: {
          familyId: a.familyId,
          type: 'account',
          name: a.name,
          icon: a.type === 'credit_card' ? 'credit-card' : 'wallet',
          parentId: personEntity?.id ?? null,
          ownerId: a.userId,
          meta: JSON.stringify({
            legacyAssetId: a.id,
            assetType: a.type,
            balance: a.balance,
            remark: a.remark,
          }),
        },
      });
      assetCount++;
    }
  }
  console.log(`   ✅ 迁移了 ${assetCount} 个资产实体\n`);

  // ============================================================
  // 步骤 4：更新 fuel_records 的 vehicleId → entityId
  // ============================================================
  console.log('📌 步骤 4: 更新 fuel_records 关联');

  let fuelUpdateCount = 0;
  for (const [oldId, newEntityId] of vehicleIdMap) {
    try {
      const result = await prisma.$executeRaw`
        UPDATE fuel_records SET entityId = ${newEntityId} WHERE vehicleId = ${oldId}
      `;
      fuelUpdateCount += Number(result);
    } catch {
      // entityId 列可能已存在且已设置
    }
  }
  console.log(`   ✅ 更新了 ${fuelUpdateCount} 条加油记录\n`);

  // ============================================================
  // 迁移完成摘要
  // ============================================================
  console.log('━'.repeat(50));
  console.log('🎉 数据迁移完成！');
  console.log(`   - Person 实体: ${personCount}`);
  console.log(`   - Vehicle 实体: ${vehicleIdMap.size}`);
  console.log(`   - Account 实体: ${assetCount}`);
  console.log(`   - FuelRecord 关联更新: ${fuelUpdateCount}`);
  console.log('━'.repeat(50));
}

migrate()
  .catch((error) => {
    console.error('❌ 迁移失败:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
