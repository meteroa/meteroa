import { prisma } from '../lib/prisma';

export interface TransferResult {
  message: string;
  counts: Record<string, number>;
}

// 导出指定家庭的 JSON 数据（scope: all | accounting | vehicle | asset | todo | log）
export async function exportFamilyData(familyId: number, scope = 'all'): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    familyId,
    scope,
  };

  // Accounting records
  if (scope === 'all' || scope === 'accounting') {
    const [categories, records] = await Promise.all([
      prisma.accountingCategory.findMany({ where: { familyId } }),
      prisma.accountingRecord.findMany({
        where: { familyId },
        include: { category: { select: { name: true } } },
        orderBy: { recordDate: 'desc' },
      }),
    ]);
    result.categories = categories;
    result.records = records.map(r => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      remark: r.remark,
      recordDate: r.recordDate,
      categoryName: r.category?.name,
      entityId: r.entityId,
      pics: r.pics,
      createdAt: r.createdAt,
    }));
  }

  // Vehicles + fuel + expenses + logs
  if (scope === 'all' || scope === 'vehicle') {
    const vehicleEntities = await prisma.entity.findMany({
      where: { familyId, type: 'vehicle', status: 1 },
      include: { vehicleDetail: true },
    });
    const vehiclesData = [];
    for (const ve of vehicleEntities) {
      const [fuelRecords, expenses, logs] = await Promise.all([
        prisma.fuelRecord.findMany({ where: { entityId: ve.id, familyId }, orderBy: { fuelDate: 'desc' } }),
        prisma.vehicleExpense.findMany({ where: { entityId: ve.id, familyId }, orderBy: { expenseDate: 'desc' } }),
        prisma.vehicleLog.findMany({ where: { entityId: ve.id, familyId }, orderBy: { logDate: 'desc' } }),
      ]);
      vehiclesData.push({ entity: ve, vehicleDetail: ve.vehicleDetail, fuelRecords, expenses, logs });
    }
    result.vehicles = vehiclesData;
  }

  // Assets
  if (scope === 'all' || scope === 'asset') {
    const assets = await prisma.familyAsset.findMany({
      where: { familyId, status: 1 },
      include: { user: { select: { id: true, nickname: true } } },
    });
    result.assets = assets;
  }

  // Todos
  if (scope === 'all' || scope === 'todo') {
    const todos = await prisma.familyTodo.findMany({
      where: { familyId },
      include: {
        creator: { select: { id: true, nickname: true } },
        assignee: { select: { id: true, nickname: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    result.todos = todos;
  }

  // Family logs
  if (scope === 'all' || scope === 'log') {
    const logs = await prisma.familyLog.findMany({
      where: { familyId },
      include: { user: { select: { id: true, nickname: true } } },
      orderBy: { logDate: 'desc' },
    });
    result.logs = logs;
  }

  // Members
  if (scope === 'all') {
    const members = await prisma.familyMember.findMany({
      where: { familyId },
      include: { user: { select: { id: true, nickname: true, avatar: true } } },
    });
    result.members = members;
  }

  return result;
}

// 从导出的 JSON 恢复记录到指定家庭（creatorId 作为记录创建人）
export async function importFamilyData(familyId: number, creatorId: number, payload: Record<string, unknown>): Promise<TransferResult> {
  const counts: Record<string, number> = { records: 0, todos: 0, entities: 0, assets: 0, logs: 0, categories: 0 };

  // 1) 记账记录（分类按名称映射/创建）
  if (Array.isArray(payload.records)) {
    const catMap = new Map<string, number>();
    for (const r of payload.records as Array<Record<string, unknown>>) {
      const categoryName = r.categoryName as string | undefined;
      if (!categoryName) continue;
      let catId = catMap.get(categoryName);
      if (!catId) {
        const existing = await prisma.accountingCategory.findFirst({ where: { familyId, name: categoryName } });
        if (existing) catId = existing.id;
        else {
          const created = await prisma.accountingCategory.create({
            data: { familyId, name: categoryName, type: r.type === 1 ? 1 : 2, icon: 'wallet' },
          });
          catId = created.id;
          counts.categories++;
        }
        catMap.set(categoryName, catId);
      }
      const recordDate = typeof r.recordDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.recordDate)
        ? r.recordDate
        : new Date().toISOString().slice(0, 10);
      await prisma.accountingRecord.create({
        data: {
          familyId,
          userId: creatorId,
          type: r.type === 1 ? 1 : 2,
          categoryId: catId,
          amount: String(r.amount ?? '0'),
          remark: (r.remark as string) || null,
          recordDate,
          entityId: r.entityId ? Number(r.entityId) : null,
          createdAt: new Date().toISOString(),
        },
      });
      counts.records++;
    }
  }

  // 2) 待办
  if (Array.isArray(payload.todos)) {
    for (const t of payload.todos as Array<Record<string, unknown>>) {
      if (!t.title) continue;
      await prisma.familyTodo.create({
        data: {
          familyId,
          creatorId,
          title: String(t.title),
          description: (t.description as string) || null,
          dueDate: (t.dueDate as string) || null,
          status: t.status === 1 ? 1 : 0,
          priority: Number(t.priority) || 0,
          reminderTime: (t.reminderTime as string) || null,
          createdAt: new Date().toISOString(),
        },
      });
      counts.todos++;
    }
  }

  // 3) 实体（按 名称+类型 去重）
  if (Array.isArray(payload.entities)) {
    for (const e of payload.entities as Array<Record<string, unknown>>) {
      if (!e.name || !e.type) continue;
      const exists = await prisma.entity.findFirst({ where: { familyId, name: e.name as string, type: e.type as string } });
      if (exists) continue;
      await prisma.entity.create({
        data: {
          familyId,
          type: e.type as string,
          name: e.name as string,
          icon: (e.icon as string) || 'default',
          meta: e.meta ? (typeof e.meta === 'string' ? e.meta : JSON.stringify(e.meta)) : null,
          status: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
      counts.entities++;
    }
  }

  // 4) 家庭日志 / 事件
  if (Array.isArray(payload.logs)) {
    for (const l of payload.logs as Array<Record<string, unknown>>) {
      if (!l.title) continue;
      await prisma.familyLog.create({
        data: {
          familyId,
          userId: creatorId,
          title: String(l.title),
          content: (l.content as string) || null,
          logDate: (l.logDate as string) || new Date().toISOString().slice(0, 10),
          logType: (l.logType as string) || 'event',
          pics: (l.pics as string) || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
      counts.logs++;
    }
  }

  // 5) 资产
  if (Array.isArray(payload.assets)) {
    for (const a of payload.assets as Array<Record<string, unknown>>) {
      if (!a.name) continue;
      await prisma.familyAsset.create({
        data: {
          familyId,
          userId: creatorId,
          name: String(a.name),
          assetType: (a.assetType as string) || 'other',
          value: String(a.value ?? '0'),
          cost: a.cost != null ? String(a.cost) : null,
          purchaseDate: (a.purchaseDate as string) || null,
          location: (a.location as string) || null,
          description: (a.description as string) || null,
          pics: (a.pics as string) || null,
          status: a.status === 0 ? 0 : 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
      counts.assets++;
    }
  }

  return { message: '导入完成', counts };
}
