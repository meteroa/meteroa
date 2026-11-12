import { prisma } from '../lib/prisma';

/**
 * EntityService — 实体递归查询引擎
 *
 * 核心能力：
 * 1. 向下钻取：获取某个实体及其所有子孙实体的 ID 列表
 * 2. 向上追溯：获取某个实体的完整祖先链
 * 3. 实体树构建：获取家庭完整实体树
 * 4. 费用/任务汇总：按实体维度聚合业务数据
 */
export class EntityService {
  /**
   * 获取某实体及其所有后代实体的 ID 列表（向下钻取）
   * 应用场景：点击"张三" → 自动汇总张三 + 他的车 + 他的宠物的所有费用
   */
  static async getDescendantIds(entityId: number, familyId: number): Promise<number[]> {
    const allEntities = await prisma.entity.findMany({
      where: { familyId, status: 1 },
      select: { id: true, parentId: true },
    });

    const ids: number[] = [entityId];
    const visited = new Set<number>([entityId]);
    const collect = (parentId: number) => {
      for (const e of allEntities) {
        if (e.parentId === parentId && !visited.has(e.id)) {
          visited.add(e.id);
          ids.push(e.id);
          collect(e.id);
        }
      }
    };
    collect(entityId);
    return ids;
  }

  /**
   * 获取某实体的完整祖先链（向上追溯）
   * 返回从根到当前实体的有序数组
   */
  static async getAncestors(entityId: number, familyId: number): Promise<{ id: number; name: string; type: string }[]> {
    const allEntities = await prisma.entity.findMany({
      where: { familyId, status: 1 },
      select: { id: true, parentId: true, name: true, type: true },
    });

    const entityMap = new Map(allEntities.map((e) => [e.id, e]));
    const ancestors: { id: number; name: string; type: string }[] = [];

    let current = entityMap.get(entityId);
    // visited 防止脏数据形成 parentId 环导致死循环
    const visited = new Set<number>([entityId]);
    while (current?.parentId && !visited.has(current.parentId)) {
      const parent = entityMap.get(current.parentId);
      if (!parent) break;
      visited.add(parent.id);
      ancestors.unshift({ id: parent.id, name: parent.name, type: parent.type });
      current = parent;
    }

    return ancestors;
  }

  /**
   * 构建家庭实体树（完整树形结构）
   * 用于前端渲染实体选择器 / 归属切换器
   */
  static async getEntityTree(familyId: number, type?: string) {
    const where: Record<string, unknown> = { familyId, status: 1 };
    if (type) where.type = type;

    const entities = await prisma.entity.findMany({
      where: { familyId, status: 1 },
      include: {
        owner: { select: { id: true, nickname: true } },
        vehicleDetail: true,
      },
      orderBy: [{ type: 'asc' }, { id: 'asc' }],
    });

    // 如果指定了 type 筛选，过滤后构建扁平列表
    if (type) {
      return entities
        .filter((e) => e.type === type)
        .map((e) => ({
          id: e.id,
          type: e.type,
          name: e.name,
          icon: e.icon,
          parentId: e.parentId,
          ownerId: e.ownerId,
          ownerName: e.owner?.nickname ?? null,
          meta: e.meta ? JSON.parse(e.meta) : null,
          vehicleDetail: e.vehicleDetail,
        }));
    }

    // 构建树形结构
    type TreeNode = {
      id: number;
      type: string;
      name: string;
      icon: string;
      parentId: number | null;
      ownerId: number | null;
      ownerName: string | null;
      meta: Record<string, unknown> | null;
      vehicleDetail: typeof entities[0]['vehicleDetail'];
      children: TreeNode[];
    };

    const nodeMap = new Map<number, TreeNode>();
    const roots: TreeNode[] = [];

    for (const e of entities) {
      nodeMap.set(e.id, {
        id: e.id,
        type: e.type,
        name: e.name,
        icon: e.icon,
        parentId: e.parentId,
        ownerId: e.ownerId,
        ownerName: e.owner?.nickname ?? null,
        meta: e.meta ? JSON.parse(e.meta) : null,
        vehicleDetail: e.vehicleDetail,
        children: [],
      });
    }

    for (const node of nodeMap.values()) {
      if (node.parentId && nodeMap.has(node.parentId)) {
        nodeMap.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  /**
   * 按实体维度汇总费用（支持递归汇总子实体）
   */
  static async getEntityExpenseSummary(
    entityId: number,
    familyId: number,
    options?: { startDate?: string; endDate?: string; includeChildren?: boolean }
  ) {
    const entityIds = options?.includeChildren !== false
      ? await this.getDescendantIds(entityId, familyId)
      : [entityId];

    const where: Record<string, unknown> = {
      familyId,
      entityId: { in: entityIds },
    };

    if (options?.startDate || options?.endDate) {
      where.recordDate = {
        ...(options.startDate ? { gte: options.startDate } : {}),
        ...(options.endDate ? { lte: options.endDate } : {}),
      };
    }

    const records = await prisma.accountingRecord.findMany({
      where,
      include: { category: { select: { name: true } } },
    });

    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};

    for (const r of records) {
      const amount = parseFloat(r.amount);
      if (r.type === 1) {
        income += amount;
      } else {
        expense += amount;
        const catName = r.category.name;
        categoryTotals[catName] = (categoryTotals[catName] || 0) + amount;
      }
    }

    return {
      entityId,
      entityIds,
      income,
      expense,
      balance: income - expense,
      byCategory: Object.entries(categoryTotals)
        .map(([categoryName, total]) => ({
          categoryName,
          amount: total,
          percent: expense > 0 ? Math.round((total / expense) * 10000) / 100 : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
      recordCount: records.length,
    };
  }

  /**
   * 按实体维度汇总任务
   */
  static async getEntityTodoSummary(
    entityId: number,
    familyId: number,
    includeChildren = true
  ) {
    const entityIds = includeChildren
      ? await this.getDescendantIds(entityId, familyId)
      : [entityId];

    const todos = await prisma.familyTodo.findMany({
      where: {
        familyId,
        entityId: { in: entityIds },
      },
    });

    const pending = todos.filter((t) => t.status === 0).length;
    const completed = todos.filter((t) => t.status === 1).length;

    return {
      entityId,
      entityIds,
      total: todos.length,
      pending,
      completed,
    };
  }

  /**
   * 获取某实体通过关系（EntityRelation）关联的所有实体 ID
   * 可按 relationType 筛选，支持双向查询
   */
  static async getRelatedEntityIds(
    entityId: number,
    familyId: number,
    options?: { relationType?: string; direction?: 'outgoing' | 'incoming' | 'both' }
  ): Promise<number[]> {
    const direction = options?.direction ?? 'both';
    const ids = new Set<number>();

    if (direction === 'outgoing' || direction === 'both') {
      const outgoing = await prisma.entityRelation.findMany({
        where: {
          familyId,
          sourceEntityId: entityId,
          ...(options?.relationType ? { relationType: options.relationType } : {}),
        },
        select: { targetEntityId: true },
      });
      outgoing.forEach((r) => ids.add(r.targetEntityId));
    }

    if (direction === 'incoming' || direction === 'both') {
      const incoming = await prisma.entityRelation.findMany({
        where: {
          familyId,
          targetEntityId: entityId,
          ...(options?.relationType ? { relationType: options.relationType } : {}),
        },
        select: { sourceEntityId: true },
      });
      incoming.forEach((r) => ids.add(r.sourceEntityId));
    }

    return Array.from(ids);
  }

  /**
   * 获取某条记录的所有关联记录
   * 支持双向查找（既查作为 source 的关联，也查作为 target 的关联）
   */
  static async getRecordLinks(
    recordType: string,
    recordId: number,
    familyId: number
  ) {
    const links = await prisma.recordLink.findMany({
      where: {
        familyId,
        OR: [
          { sourceType: recordType, sourceId: recordId },
          { targetType: recordType, targetId: recordId },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    return links.map((l) => {
      // 判断当前记录是 source 还是 target，返回"对面"的记录信息
      const isSource = l.sourceType === recordType && l.sourceId === recordId;
      return {
        id: l.id,
        linkedRecordType: isSource ? l.targetType : l.sourceType,
        linkedRecordId: isSource ? l.targetId : l.sourceId,
        linkType: l.linkType,
        label: l.label,
        direction: isSource ? 'outgoing' : 'incoming',
        meta: l.meta ? JSON.parse(l.meta) : null,
        createdAt: l.createdAt,
      };
    });
  }
}
