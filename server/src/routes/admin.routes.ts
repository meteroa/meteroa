import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AdminAuthRequest, adminAuthMiddleware } from '../middleware/adminAuth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { createAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';
import { getAiConfig } from '../services/ai.service';
import { exportFamilyData, importFamilyData } from '../services/data-transfer.service';

const router = Router();

// POST /api/admin/login - 管理员登录
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) throw new AppError(422, 'username and password are required');
    const admin = await prisma.adminUser.findUnique({ where: { username: String(username).trim() } });
    if (!admin || !verifyPassword(String(password), admin.passwordHash)) {
      throw new AppError(401, '用户名或密码错误');
    }
    const token = createAccessToken(admin.id, 'admin');
    res.json(success({ token, admin: { id: admin.id, username: admin.username, nickname: admin.nickname } }));
  })
);

// GET /api/admin/me - 当前管理员信息
router.get(
  '/me',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    res.json(success(req.admin));
  })
);

// GET /api/admin/users - 用户列表（分页 + 搜索 + 状态筛选）
router.get(
  '/users',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const status = req.query.status !== undefined ? parseInt(req.query.status as string) : undefined;

    const where: Record<string, unknown> = {};
    if (keyword) {
      where.OR = [
        { phone: { contains: keyword } },
        { nickname: { contains: keyword } },
      ];
    }
    if (status !== undefined && !isNaN(status)) where.status = status;

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
        select: {
          id: true, phone: true, nickname: true, avatar: true, gender: true, birthday: true,
          status: true, currentFamilyId: true, createdAt: true,
        },
      }),
    ]);

    // 每个用户的家庭数
    const familyCounts = await prisma.familyMember.groupBy({
      by: ['userId'],
      _count: { userId: true },
    });
    const countMap = new Map(familyCounts.map(f => [f.userId, f._count.userId]));

    res.json(success({
      total,
      page,
      size,
      items: users.map(u => ({ ...u, familyCount: countMap.get(u.id) || 0 })),
    }));
  })
);

// PUT /api/admin/users/:id - 编辑用户（手机号/昵称/性别/生日/状态/密码）
router.put(
  '/users/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { nickname, phone, gender, birthday, status, password } = req.body;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'User not found');

    const data: Record<string, unknown> = {};
    if (nickname !== undefined) data.nickname = String(nickname).trim();
    if (phone !== undefined) {
      const p = String(phone).trim();
      if (!/^\d{6,15}$/.test(p)) throw new AppError(422, '请输入有效手机号');
      const dup = await prisma.user.findFirst({ where: { phone: p, id: { not: id } } });
      if (dup) throw new AppError(409, '该手机号已被其他用户使用');
      data.phone = p;
    }
    if (gender !== undefined) data.gender = gender || null;
    if (birthday !== undefined) data.birthday = birthday || null;
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    if (password && String(password).length >= 6) data.passwordHash = hashPassword(String(password));

    const updated = await prisma.user.update({ where: { id }, data });
    res.json(success({ id: updated.id }));
  })
);

// DELETE /api/admin/users/:id - 删除用户（转移其创建的数据给家庭创建人、转移家庭所有权，清理关联后删除）
router.delete(
  '/users/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError(404, 'User not found');

    await prisma.$transaction(async (tx) => {
      // 1) 用户拥有的家庭：转给最早加入的其他成员，无则 ownerId 置 0（管理员托管）
      const ownedFamilies = await tx.familyGroup.findMany({ where: { ownerId: id }, select: { id: true } });
      for (const fam of ownedFamilies) {
        const other = await tx.familyMember.findFirst({
          where: { familyId: fam.id, userId: { not: id } },
          orderBy: { joinedAt: 'asc' },
        });
        await tx.familyGroup.update({ where: { id: fam.id }, data: { ownerId: other ? other.userId : 0 } });
      }

      // 2) 该用户创建的数据：改派给对应家庭 owner，owner 无效则删除
      const memberships = await tx.familyMember.findMany({ where: { userId: id }, select: { familyId: true } });
      const famIds = [...new Set(memberships.map(m => m.familyId))];
      const familyOwners = await tx.familyGroup.findMany({
        where: { id: { in: famIds } },
        select: { id: true, ownerId: true },
      });
      const ownerByFamily = new Map(familyOwners.map(f => [f.id, f.ownerId]));

      for (const fid of famIds) {
        const owner = ownerByFamily.get(fid) ?? 0;
        const target = owner && owner !== id ? owner : null;
        if (target) {
          await tx.accountingRecord.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyTodo.updateMany({ where: { familyId: fid, creatorId: id }, data: { creatorId: target } });
          await tx.fuelRecord.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.vehicleExpense.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.vehicleLog.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyLog.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyAsset.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.purchasePlan.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyNote.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyMessage.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.secret.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
          await tx.familyFile.updateMany({ where: { familyId: fid, userId: id }, data: { userId: target } });
        } else {
          await tx.accountingRecord.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyTodo.deleteMany({ where: { familyId: fid, creatorId: id } });
          await tx.fuelRecord.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.vehicleExpense.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.vehicleLog.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyLog.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyAsset.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.purchasePlan.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyNote.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyMessage.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.secret.deleteMany({ where: { familyId: fid, userId: id } });
          await tx.familyFile.deleteMany({ where: { familyId: fid, userId: id } });
        }
      }

      // 3) 清理关联
      await tx.familyMember.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.dataExport.deleteMany({ where: { userId: id } });
      await tx.assetChange.deleteMany({ where: { userId: id } });
      await tx.rewardRecord.updateMany({ where: { approvedById: id }, data: { approvedById: null } });
      await tx.familyAsset.updateMany({ where: { ownerId: id }, data: { ownerId: null } });
      await tx.entity.updateMany({ where: { ownerId: id }, data: { ownerId: null } });

      // 4) 删除用户
      await tx.user.delete({ where: { id } });
    });

    res.json(success({ success: true }));
  })
);

// GET /api/admin/accounting/records - 记账记录列表（跨家庭，分页 + 筛选 + 排序）
router.get(
  '/accounting/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const type = req.query.type !== undefined ? parseInt(req.query.type as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;
    const sortField = (req.query.sortField as string) || 'recordDate';
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 'asc' : 'desc';

    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (type !== undefined && !isNaN(type)) where.type = type;
    if (categoryId) where.categoryId = categoryId;
    if (startDate || endDate) {
      where.recordDate = {};
      if (startDate) (where.recordDate as Record<string, string>).gte = startDate;
      if (endDate) (where.recordDate as Record<string, string>).lte = endDate;
    }
    if (keyword) where.remark = { contains: keyword };

    const orderBy: Record<string, string> = { [sortField]: sortOrder };

    const [total, items] = await Promise.all([
      prisma.accountingRecord.count({ where }),
      prisma.accountingRecord.findMany({
        where,
        orderBy,
        skip: (page - 1) * size,
        take: size,
        include: {
          category: { select: { name: true } },
          user: { select: { nickname: true } },
          family: { select: { name: true } },
        },
      }),
    ]);

    res.json(success({
      total, page, size,
      items: items.map(r => ({
        id: r.id, familyId: r.familyId, familyName: r.family.name, userId: r.userId, creatorName: r.user.nickname,
        type: r.type, categoryId: r.categoryId, categoryName: r.category.name, amount: r.amount,
        remark: r.remark, recordDate: r.recordDate, createdAt: r.createdAt,
      })),
    }));
  })
);

// DELETE /api/admin/accounting/records/:id - 删除记账记录（连带解除关联）
router.delete(
  '/accounting/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const record = await prisma.accountingRecord.findUnique({ where: { id } });
    if (!record) throw new AppError(404, 'Record not found');
    await prisma.$transaction(async (tx) => {
      await tx.recordLink.deleteMany({ where: { OR: [{ sourceType: 'accounting_record', sourceId: id }, { targetType: 'accounting_record', targetId: id }] } });
      await tx.vehicleExpense.deleteMany({ where: { accountingRecordId: id } });
      await tx.fuelRecord.updateMany({ where: { accountingRecordId: id }, data: { accountingRecordId: null } });
      await tx.accountingRecord.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/entities - 实体列表（跨家庭，分页 + 关键词 + 类型筛选）
router.get(
  '/entities',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const type = (req.query.type as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;

    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (type) where.type = type;
    if (keyword) where.name = { contains: keyword };

    const [total, items] = await Promise.all([
      prisma.entity.count({ where }),
      prisma.entity.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
        include: { family: { select: { name: true } } },
      }),
    ]);

    res.json(success({
      total, page, size,
      items: items.map(e => ({
        id: e.id, familyId: e.familyId, familyName: e.family.name, type: e.type, name: e.name,
        icon: e.icon, status: e.status, createdAt: e.createdAt,
      })),
    }));
  })
);

// DELETE /api/admin/entities/:id - 删除实体（软删除：归档）
router.delete(
  '/entities/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const entity = await prisma.entity.findUnique({ where: { id } });
    if (!entity) throw new AppError(404, 'Entity not found');
    await prisma.entity.update({ where: { id }, data: { status: 0 } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/todos - 待办列表（跨家庭，分页 + 关键词/状态筛选 + 排序）
router.get(
  '/todos',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const status = req.query.status !== undefined ? parseInt(req.query.status as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const sortField = (req.query.sortField as string) || 'createdAt';
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 'asc' : 'desc';

    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (status !== undefined && !isNaN(status)) where.status = status;
    if (keyword) where.title = { contains: keyword };

    const orderBy: Record<string, string> = { [sortField]: sortOrder };

    const [total, items] = await Promise.all([
      prisma.familyTodo.count({ where }),
      prisma.familyTodo.findMany({
        where,
        orderBy,
        skip: (page - 1) * size,
        take: size,
        include: {
          creator: { select: { nickname: true } },
          assignee: { select: { nickname: true } },
          family: { select: { name: true } },
        },
      }),
    ]);

    res.json(success({
      total, page, size,
      items: items.map(t => ({
        id: t.id, familyId: t.familyId, familyName: t.family.name,
        creatorName: t.creator?.nickname || '', assigneeName: t.assignee?.nickname || '',
        title: t.title, status: t.status, priority: t.priority, dueDate: t.dueDate, createdAt: t.createdAt,
      })),
    }));
  })
);

// DELETE /api/admin/todos/:id - 删除待办（连带 RecordLink / DateReminder）
router.delete(
  '/todos/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const todo = await prisma.familyTodo.findUnique({ where: { id } });
    if (!todo) throw new AppError(404, 'Todo not found');
    await prisma.$transaction(async (tx) => {
      await tx.recordLink.deleteMany({ where: { OR: [{ sourceType: 'todo', sourceId: id }, { targetType: 'todo', targetId: id }] } });
      await tx.dateReminder.deleteMany({ where: { todoId: id } });
      await tx.familyTodo.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/families - 家庭列表（分页 + 关键词 + 成员数）
router.get(
  '/families',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';

    const where: Record<string, unknown> = {};
    if (keyword) where.name = { contains: keyword };

    const [total, items] = await Promise.all([
      prisma.familyGroup.count({ where }),
      prisma.familyGroup.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size }),
    ]);

    const memberCounts = await prisma.familyMember.groupBy({ by: ['familyId'], _count: { familyId: true } });
    const countMap = new Map(memberCounts.map(m => [m.familyId, m._count.familyId]));

    res.json(success({
      total, page, size,
      items: items.map(f => ({
        id: f.id, name: f.name, ownerId: f.ownerId, inviteCode: f.inviteCode,
        memberCount: countMap.get(f.id) || 0, createdAt: f.createdAt,
      })),
    }));
  })
);

// GET /api/admin/stats/overview - 全局概览计数
router.get(
  '/stats/overview',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const [userCount, familyCount, recordCount, todoCount, entityCount] = await Promise.all([
      prisma.user.count(),
      prisma.familyGroup.count(),
      prisma.accountingRecord.count(),
      prisma.familyTodo.count(),
      prisma.entity.count(),
    ]);
    res.json(success({ userCount, familyCount, recordCount, todoCount, entityCount }));
  })
);

// GET /api/admin/stats/accounting-trend?months=6 - 近 N 月收支趋势（全家庭汇总）
router.get(
  '/stats/accounting-trend',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const months = Math.min(24, Math.max(1, parseInt(req.query.months as string) || 6));
    const labels: string[] = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    const records = await prisma.accountingRecord.findMany({
      where: { recordDate: { gte: `${labels[0]}-01` } },
      select: { type: true, amount: true, recordDate: true },
    });
    const map: Record<string, { income: number; expense: number }> = {};
    labels.forEach(l => { map[l] = { income: 0, expense: 0 }; });
    for (const r of records) {
      const m = r.recordDate.slice(0, 7);
      if (!map[m]) continue;
      const amt = parseFloat(r.amount) || 0;
      if (r.type === 1) map[m].income += amt; else map[m].expense += amt;
    }
    res.json(success({
      months: labels,
      income: labels.map(l => Math.round(map[l].income * 100) / 100),
      expense: labels.map(l => Math.round(map[l].expense * 100) / 100),
    }));
  })
);

// GET /api/admin/stats/accounting-categories?type=1|2 - 收支分类占比（全家庭）
router.get(
  '/stats/accounting-categories',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const type = parseInt(req.query.type as string) || 2;
    const records = await prisma.accountingRecord.findMany({
      where: { type },
      select: { amount: true, category: { select: { name: true } } },
    });
    const totals: Record<string, number> = {};
    let sum = 0;
    for (const r of records) {
      const amt = parseFloat(r.amount) || 0;
      const name = r.category?.name || '未知';
      totals[name] = (totals[name] || 0) + amt;
      sum += amt;
    }
    const items = Object.entries(totals)
      .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100, percent: sum > 0 ? Math.round((amount / sum) * 10000) / 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
    res.json(success({ items, total: Math.round(sum * 100) / 100 }));
  })
);

// GET /api/admin/stats/entity-types - 实体类型分布
router.get(
  '/stats/entity-types',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const groups = await prisma.entity.groupBy({ by: ['type'], _count: { type: true } });
    res.json(success(groups.map(g => ({ type: g.type, count: g._count.type }))));
  })
);

// GET /api/admin/ai/config - 当前生效的大模型配置
router.get(
  '/ai/config',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, baseUrl: ai.baseUrl, apiKey: ai.apiKey, model: ai.model }));
  })
);

// PUT /api/admin/ai/config - 保存大模型配置（运行生效，无需重启）
router.put(
  '/ai/config',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { baseUrl, apiKey, model } = req.body;
    const current = await prisma.aiConfig.findFirst() || {
      baseUrl: config.ai.baseUrl,
      apiKey: config.ai.apiKey,
      model: config.ai.model,
    };
    const next = {
      baseUrl: typeof baseUrl === 'string' ? baseUrl.trim() : current.baseUrl,
      apiKey: typeof apiKey === 'string' ? apiKey.trim() : current.apiKey,
      model: typeof model === 'string' ? model.trim() : current.model,
      updatedAt: new Date().toISOString(),
    };
    await prisma.aiConfig.upsert({ where: { id: 1 }, update: next, create: { id: 1, ...next } });
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, baseUrl: ai.baseUrl, apiKey: ai.apiKey, model: ai.model }));
  })
);

// GET /api/admin/accounting/categories - 记账分类（含系统分类）
router.get(
  '/accounting/categories',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const type = req.query.type ? parseInt(req.query.type as string) : undefined;
    const categories = await prisma.accountingCategory.findMany({
      where: { ...(type ? { type } : {}) },
      orderBy: [{ type: 'asc' }, { sort: 'asc' }, { id: 'asc' }],
    });
    res.json(success(categories.map(c => ({
      id: c.id, familyId: c.familyId, parentId: c.parentId, name: c.name, type: c.type, icon: c.icon, sort: c.sort,
    }))));
  })
);

// POST /api/admin/accounting/categories - 创建系统分类（familyId=null）
router.post(
  '/accounting/categories',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { name, type, icon, sort, parentId } = req.body;
    if (!name || !name.trim()) throw new AppError(422, 'name is required');
    if (type !== 1 && type !== 2) throw new AppError(422, 'type must be 1 or 2');
    const category = await prisma.accountingCategory.create({
      data: { familyId: null, name: String(name).trim(), type, icon: icon || 'wallet', sort: Number(sort) || 0, parentId: parentId ? Number(parentId) : null },
    });
    res.json(success({ id: category.id }));
  })
);

// PUT /api/admin/accounting/categories/:id
router.put(
  '/accounting/categories/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, icon, sort, type } = req.body;
    const existing = await prisma.accountingCategory.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Category not found');
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (icon !== undefined) data.icon = icon;
    if (sort !== undefined) data.sort = Number(sort);
    if (type === 1 || type === 2) data.type = type;
    await prisma.accountingCategory.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// DELETE /api/admin/accounting/categories/:id - 删除分类（含子类；有记账记录则失败）
router.delete(
  '/accounting/categories/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.accountingCategory.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Category not found');
    try {
      await prisma.$transaction(async (tx) => {
        await tx.accountingCategory.deleteMany({ where: { parentId: id } });
        await tx.accountingCategory.delete({ where: { id } });
      });
    } catch {
      throw new AppError(409, '该分类下已有记账记录，无法删除');
    }
    res.json(success({ success: true }));
  })
);

// GET /api/admin/data/export?familyId= - 导出指定家庭全部数据 (JSON)
router.get(
  '/data/export',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = parseInt(req.query.familyId as string);
    if (!familyId || isNaN(familyId)) throw new AppError(422, 'familyId is required');
    const family = await prisma.familyGroup.findUnique({ where: { id: familyId } });
    if (!family) throw new AppError(404, 'Family not found');
    const data = await exportFamilyData(familyId, 'all');
    res.json(success(data));
  })
);

// POST /api/admin/data/import?familyId= - 从 JSON 恢复数据到指定家庭
router.post(
  '/data/import',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = parseInt(req.query.familyId as string);
    if (!familyId || isNaN(familyId)) throw new AppError(422, 'familyId is required');
    const family = await prisma.familyGroup.findUnique({ where: { id: familyId } });
    if (!family) throw new AppError(404, 'Family not found');
    const payload = req.body?.data && typeof req.body.data === 'object' ? req.body.data : (req.body || {});
    const creatorId = family.ownerId || req.admin?.id || 0;
    const result = await importFamilyData(familyId, creatorId, payload);
    res.json(success(result));
  })
);

// POST /api/admin/notifications - 推送消息到 mobile（target: all | family | user）
router.post(
  '/notifications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { target, familyId, userId, title, content, type } = req.body;
    if (!title || !title.trim()) throw new AppError(422, 'title is required');
    const t = String(title).trim();
    const nowIso = new Date().toISOString();
    const rows: Array<{ familyId: number; userId: number; title: string; content: string | null; type: string; createdAt: string }> = [];

    if (target === 'family' && familyId) {
      const members = await prisma.familyMember.findMany({ where: { familyId: Number(familyId) } });
      for (const m of members) rows.push({ familyId: m.familyId, userId: m.userId, title: t, content: content || null, type: type || 'system', createdAt: nowIso });
    } else if (target === 'user' && userId) {
      const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
      if (!user) throw new AppError(404, 'User not found');
      if (!user.currentFamilyId) throw new AppError(400, '该用户不在任何家庭，无法推送');
      rows.push({ familyId: user.currentFamilyId, userId: user.id, title: t, content: content || null, type: type || 'system', createdAt: nowIso });
    } else {
      const users = await prisma.user.findMany({ where: { currentFamilyId: { not: null } } });
      for (const u of users) rows.push({ familyId: u.currentFamilyId!, userId: u.id, title: t, content: content || null, type: type || 'system', createdAt: nowIso });
    }

    if (rows.length === 0) throw new AppError(400, '没有可推送的目标用户');
    await prisma.notification.createMany({ data: rows as any });
    res.json(success({ count: rows.length }));
  })
);

// GET /api/admin/notifications - 推送记录列表
router.get(
  '/notifications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const [total, items] = await Promise.all([
      prisma.notification.count(),
      prisma.notification.findMany({
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
        include: { user: { select: { nickname: true } } },
      }),
    ]);
    res.json(success({
      total, page, size,
      items: items.map(n => ({
        id: n.id, familyId: n.familyId, userId: n.userId, userNickname: n.user?.nickname || '',
        title: n.title, content: n.content, type: n.type, isRead: n.isRead, createdAt: n.createdAt,
      })),
    }));
  })
);

// ── 增删改补全 ─────────────────────────────────────────────

// POST /api/admin/users - 新增用户
router.post(
  '/users',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { phone, password, nickname } = req.body;
    if (!phone || !/^\d{6,15}$/.test(String(phone))) throw new AppError(422, '请输入有效手机号');
    if (!password || String(password).length < 6) throw new AppError(422, '密码至少 6 位');
    const existing = await prisma.user.findUnique({ where: { phone: String(phone) } });
    if (existing) throw new AppError(409, '该手机号已注册');
    const user = await prisma.user.create({
      data: {
        phone: String(phone),
        passwordHash: hashPassword(String(password)),
        nickname: String(nickname || `用户${phone}`).trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: user.id }));
  })
);

// POST /api/admin/accounting/records - 新增记账记录
router.post(
  '/accounting/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, type, categoryId, amount, remark, recordDate, userId } = req.body;
    if (!familyId || !categoryId || amount === undefined) throw new AppError(422, 'familyId, categoryId, amount are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const category = await prisma.accountingCategory.findUnique({ where: { id: Number(categoryId) } });
    if (!category) throw new AppError(404, 'Category not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定记账人');
    const record = await prisma.accountingRecord.create({
      data: {
        familyId: Number(familyId),
        userId: creatorId,
        type: Number(type) === 1 ? 1 : 2,
        categoryId: Number(categoryId),
        amount: String(amount),
        remark: remark || null,
        recordDate: recordDate && /^\d{4}-\d{2}-\d{2}$/.test(String(recordDate)) ? String(recordDate) : new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: record.id }));
  })
);

// PUT /api/admin/accounting/records/:id - 编辑记账记录
router.put(
  '/accounting/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { type, categoryId, amount, remark, recordDate } = req.body;
    const existing = await prisma.accountingRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Record not found');
    const data: Record<string, unknown> = {};
    if (type !== undefined) data.type = Number(type) === 1 ? 1 : 2;
    if (categoryId !== undefined) data.categoryId = Number(categoryId);
    if (amount !== undefined) data.amount = String(amount);
    if (remark !== undefined) data.remark = remark || null;
    if (recordDate !== undefined) data.recordDate = recordDate;
    await prisma.accountingRecord.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// POST /api/admin/entities - 新增实体
router.post(
  '/entities',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, type, name, icon } = req.body;
    if (!familyId || !type || !name) throw new AppError(422, 'familyId, type, name are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const entity = await prisma.entity.create({
      data: {
        familyId: Number(familyId), type: String(type), name: String(name).trim(), icon: icon || 'default',
        status: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: entity.id }));
  })
);

// PUT /api/admin/entities/:id - 编辑实体
router.put(
  '/entities/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { type, name, icon, status } = req.body;
    const existing = await prisma.entity.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Entity not found');
    const data: Record<string, unknown> = {};
    if (type !== undefined) data.type = String(type);
    if (name !== undefined) data.name = String(name).trim();
    if (icon !== undefined) data.icon = icon;
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    await prisma.entity.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// POST /api/admin/todos - 新增待办
router.post(
  '/todos',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, description, dueDate, priority, status, assigneeId } = req.body;
    if (!familyId || !title || !title.trim()) throw new AppError(422, 'familyId and title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = family.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const todo = await prisma.familyTodo.create({
      data: {
        familyId: Number(familyId), creatorId, title: String(title).trim(),
        description: description || null, dueDate: dueDate || null,
        status: Number(status) === 1 ? 1 : 0, priority: Number(priority) || 0,
        assigneeId: assigneeId ? Number(assigneeId) : null,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: todo.id }));
  })
);

// PUT /api/admin/todos/:id - 编辑待办
router.put(
  '/todos/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, description, dueDate, priority, status, assigneeId } = req.body;
    const existing = await prisma.familyTodo.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Todo not found');
    const data: Record<string, unknown> = {};
    if (title !== undefined) data.title = String(title).trim();
    if (description !== undefined) data.description = description || null;
    if (dueDate !== undefined) data.dueDate = dueDate || null;
    if (priority !== undefined) data.priority = Number(priority);
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    if (assigneeId !== undefined) data.assigneeId = assigneeId ? Number(assigneeId) : null;
    await prisma.familyTodo.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// POST /api/admin/families - 新增家庭（ownerId=0，由管理员管理）
router.post(
  '/families',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { name } = req.body;
    if (!name || !name.trim()) throw new AppError(422, 'name is required');
    const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    const family = await prisma.familyGroup.create({
      data: { name: String(name).trim(), ownerId: 0, inviteCode, createdAt: new Date().toISOString() },
    });
    res.json(success({ id: family.id, inviteCode }));
  })
);

// PUT /api/admin/families/:id - 修改家庭名
router.put(
  '/families/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name } = req.body;
    if (!name || !name.trim()) throw new AppError(422, 'name is required');
    const existing = await prisma.familyGroup.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Family not found');
    await prisma.familyGroup.update({ where: { id }, data: { name: String(name).trim() } });
    res.json(success({ id }));
  })
);

// DELETE /api/admin/families/:id - 解散家庭（级联删除全部数据）
router.delete(
  '/families/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyGroup.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Family not found');
    await prisma.$transaction(async (tx) => {
      await tx.recordLink.deleteMany({ where: { familyId: id } });
      await tx.entityRelation.deleteMany({ where: { familyId: id } });
      await tx.dateReminder.deleteMany({ where: { date: { familyId: id } } });
      await tx.assetChange.deleteMany({ where: { asset: { familyId: id } } });
      await tx.vehicleDetail.deleteMany({ where: { entity: { familyId: id } } });
      await tx.familyMember.deleteMany({ where: { familyId: id } });
      await tx.notification.deleteMany({ where: { familyId: id } });
      await tx.fuelRecord.deleteMany({ where: { familyId: id } });
      await tx.vehicleExpense.deleteMany({ where: { familyId: id } });
      await tx.vehicleLog.deleteMany({ where: { familyId: id } });
      await tx.accountingRecord.deleteMany({ where: { familyId: id } });
      await tx.budget.deleteMany({ where: { familyId: id } });
      await tx.accountingCategory.deleteMany({ where: { familyId: id } });
      await tx.familyTodo.deleteMany({ where: { familyId: id } });
      await tx.importantDate.deleteMany({ where: { familyId: id } });
      await tx.familyLog.deleteMany({ where: { familyId: id } });
      await tx.familyAsset.deleteMany({ where: { familyId: id } });
      await tx.purchasePlan.deleteMany({ where: { familyId: id } });
      await tx.dataExport.deleteMany({ where: { familyId: id } });
      await tx.familyNote.deleteMany({ where: { familyId: id } });
      await tx.moduleOrder.deleteMany({ where: { familyId: id } });
      await tx.healthMetric.deleteMany({ where: { familyId: id } });
      await tx.healthProfile.deleteMany({ where: { familyId: id } });
      await tx.medicationReminder.deleteMany({ where: { familyId: id } });
      await tx.rewardRecord.deleteMany({ where: { familyId: id } });
      await tx.rewardRule.deleteMany({ where: { familyId: id } });
      await tx.biography.deleteMany({ where: { familyId: id } });
      await tx.secret.deleteMany({ where: { familyId: id } });
      await tx.familyFile.deleteMany({ where: { familyId: id } });
      await tx.familyMessage.deleteMany({ where: { familyId: id } });
      await tx.entity.deleteMany({ where: { familyId: id } });
      await tx.familyGroup.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/events - 事件/家庭日志列表（跨家庭，分页 + 关键词/类型/家庭筛选）
router.get(
  '/events',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const logType = (req.query.logType as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;

    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (logType) where.logType = logType;
    if (keyword) where.title = { contains: keyword };

    const [total, items] = await Promise.all([
      prisma.familyLog.count({ where }),
      prisma.familyLog.findMany({
        where,
        orderBy: { logDate: 'desc' },
        skip: (page - 1) * size,
        take: size,
        include: { user: { select: { nickname: true } }, family: { select: { name: true } } },
      }),
    ]);

    res.json(success({
      total, page, size,
      items: items.map(l => ({
        id: l.id, familyId: l.familyId, familyName: l.family.name, userId: l.userId,
        creatorName: l.user?.nickname || '', title: l.title, content: l.content,
        logDate: l.logDate, logType: l.logType, createdAt: l.createdAt,
      })),
    }));
  })
);

// POST /api/admin/events - 新增事件
router.post(
  '/events',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, content, logDate, logType, userId } = req.body;
    if (!familyId || !title || !title.trim()) throw new AppError(422, 'familyId and title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定事件发起人');
    const log = await prisma.familyLog.create({
      data: {
        familyId: Number(familyId), userId: creatorId, title: String(title).trim(),
        content: content || null,
        logDate: logDate && /^\d{4}-\d{2}-\d{2}$/.test(String(logDate)) ? String(logDate) : new Date().toISOString().slice(0, 10),
        logType: logType || 'event',
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: log.id }));
  })
);

// PUT /api/admin/events/:id - 编辑事件
router.put(
  '/events/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, content, logDate, logType } = req.body;
    const existing = await prisma.familyLog.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Event not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    if (logDate !== undefined) data.logDate = logDate;
    if (logType !== undefined) data.logType = logType;
    await prisma.familyLog.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// DELETE /api/admin/events/:id - 删除事件
router.delete(
  '/events/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyLog.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Event not found');
    await prisma.familyLog.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// ═══ 笔记 / 采购 / 日期 / 留言板 ═══
// GET /api/admin/notes - 笔记列表
router.get(
  '/notes',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.familyNote.count({ where }),
      prisma.familyNote.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(n => ({ id: n.id, familyId: n.familyId, familyName: n.family.name, userId: n.userId, creatorName: n.user?.nickname || '', title: n.title, content: n.content, createdAt: n.createdAt })) }));
  })
);
// POST /api/admin/notes
router.post(
  '/notes',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, content, userId } = req.body;
    if (!familyId || !title || !title.trim()) throw new AppError(422, 'familyId and title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定作者');
    const note = await prisma.familyNote.create({ data: { familyId: Number(familyId), userId: creatorId, title: String(title).trim(), content: content || null, status: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: note.id }));
  })
);
// PUT /api/admin/notes/:id
router.put(
  '/notes/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, content } = req.body;
    const existing = await prisma.familyNote.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Note not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    await prisma.familyNote.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/notes/:id
router.delete(
  '/notes/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyNote.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Note not found');
    await prisma.familyNote.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/purchases - 采购计划列表
router.get(
  '/purchases',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const status = req.query.status !== undefined ? parseInt(req.query.status as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (status !== undefined && !isNaN(status)) where.status = status;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.purchasePlan.count({ where }),
      prisma.purchasePlan.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(p => ({ id: p.id, familyId: p.familyId, familyName: p.family.name, userId: p.userId, creatorName: p.user?.nickname || '', title: p.title, status: p.status, items: p.items, totalAmount: p.totalAmount, createdAt: p.createdAt })) }));
  })
);
// POST /api/admin/purchases
router.post(
  '/purchases',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, items, totalAmount, status, userId } = req.body;
    if (!familyId || !title || !title.trim()) throw new AppError(422, 'familyId and title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定创建人');
    const plan = await prisma.purchasePlan.create({ data: { familyId: Number(familyId), userId: creatorId, title: String(title).trim(), status: Number(status) === 1 ? 1 : 0, items: typeof items === 'string' ? items : JSON.stringify(items || []), totalAmount: totalAmount != null ? String(totalAmount) : null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: plan.id }));
  })
);
// PUT /api/admin/purchases/:id
router.put(
  '/purchases/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, items, totalAmount, status } = req.body;
    const existing = await prisma.purchasePlan.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Purchase not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    if (items !== undefined) data.items = typeof items === 'string' ? items : JSON.stringify(items || []);
    if (totalAmount !== undefined) data.totalAmount = totalAmount != null ? String(totalAmount) : null;
    await prisma.purchasePlan.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/purchases/:id
router.delete(
  '/purchases/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.purchasePlan.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Purchase not found');
    await prisma.purchasePlan.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/dates - 重要日期列表
router.get(
  '/dates',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.importantDate.count({ where }),
      prisma.importantDate.findMany({ where, orderBy: { date: 'asc' }, skip: (page - 1) * size, take: size, include: { family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(d => ({ id: d.id, familyId: d.familyId, familyName: d.family.name, userId: d.userId, title: d.title, date: d.date, dateType: d.dateType, repeatYearly: d.repeatYearly, remindDays: d.remindDays, notes: d.notes })) }));
  })
);
// POST /api/admin/dates
router.post(
  '/dates',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, date, dateType, repeatYearly, remindDays, notes } = req.body;
    if (!familyId || !title || !title.trim() || !date) throw new AppError(422, 'familyId, title, date are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const record = await prisma.importantDate.create({ data: { familyId: Number(familyId), title: String(title).trim(), date: String(date), dateType: dateType || 'custom', repeatYearly: repeatYearly === 0 ? 0 : 1, remindDays: Number.isInteger(remindDays) ? Number(remindDays) : 7, notes: notes || null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: record.id }));
  })
);
// PUT /api/admin/dates/:id
router.put(
  '/dates/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, date, dateType, repeatYearly, remindDays, notes } = req.body;
    const existing = await prisma.importantDate.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Date not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (date !== undefined) data.date = date;
    if (dateType !== undefined) data.dateType = dateType;
    if (repeatYearly !== undefined) data.repeatYearly = repeatYearly === 0 ? 0 : 1;
    if (remindDays !== undefined) data.remindDays = Number(remindDays);
    if (notes !== undefined) data.notes = notes || null;
    await prisma.importantDate.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/dates/:id
router.delete(
  '/dates/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.importantDate.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Date not found');
    await prisma.$transaction(async (tx) => {
      await tx.dateReminder.deleteMany({ where: { dateId: id } });
      await tx.importantDate.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/messages - 留言板列表
router.get(
  '/messages',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.content = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.familyMessage.count({ where }),
      prisma.familyMessage.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(m => ({ id: m.id, familyId: m.familyId, familyName: m.family.name, userId: m.userId, creatorName: m.user?.nickname || '', type: m.type, content: m.content, createdAt: m.createdAt })) }));
  })
);
// POST /api/admin/messages
router.post(
  '/messages',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, content, type, userId } = req.body;
    if (!familyId || !content || !content.trim()) throw new AppError(422, 'familyId and content are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定发布人');
    const msg = await prisma.familyMessage.create({ data: { familyId: Number(familyId), userId: creatorId, type: type || 'message', content: String(content).trim(), createdAt: new Date().toISOString() } });
    res.json(success({ id: msg.id }));
  })
);
// PUT /api/admin/messages/:id
router.put(
  '/messages/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { content, type } = req.body;
    const existing = await prisma.familyMessage.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Message not found');
    const data: Record<string, unknown> = {};
    if (content !== undefined) data.content = String(content).trim();
    if (type !== undefined) data.type = type;
    await prisma.familyMessage.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/messages/:id
router.delete(
  '/messages/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyMessage.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Message not found');
    await prisma.familyMessage.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// ═══ 资产 / 证件库 / 传记 / 积分 ═══
// GET /api/admin/assets - 资产列表
router.get(
  '/assets',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const assetType = (req.query.assetType as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (assetType) where.assetType = assetType;
    if (keyword) where.name = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.familyAsset.count({ where }),
      prisma.familyAsset.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(a => ({ id: a.id, familyId: a.familyId, familyName: a.family.name, userId: a.userId, creatorName: a.user?.nickname || '', name: a.name, assetType: a.assetType, value: a.value, cost: a.cost, purchaseDate: a.purchaseDate, location: a.location, description: a.description, status: a.status, createdAt: a.createdAt })) }));
  })
);
// POST /api/admin/assets
router.post(
  '/assets',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, name, assetType, value, cost, purchaseDate, location, description, userId } = req.body;
    if (!familyId || !name || !name.trim()) throw new AppError(422, 'familyId and name are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定添加人');
    const asset = await prisma.familyAsset.create({ data: { familyId: Number(familyId), userId: creatorId, name: String(name).trim(), assetType: assetType || 'other', value: String(value ?? '0'), cost: cost != null ? String(cost) : null, purchaseDate: purchaseDate || null, location: location || null, description: description || null, status: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: asset.id }));
  })
);
// PUT /api/admin/assets/:id
router.put(
  '/assets/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, assetType, value, cost, purchaseDate, location, description, status } = req.body;
    const existing = await prisma.familyAsset.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Asset not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (name !== undefined) data.name = String(name).trim();
    if (assetType !== undefined) data.assetType = assetType;
    if (value !== undefined) data.value = String(value);
    if (cost !== undefined) data.cost = cost != null ? String(cost) : null;
    if (purchaseDate !== undefined) data.purchaseDate = purchaseDate || null;
    if (location !== undefined) data.location = location || null;
    if (description !== undefined) data.description = description || null;
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    await prisma.familyAsset.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/assets/:id - 软删除（归档）
router.delete(
  '/assets/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyAsset.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Asset not found');
    await prisma.familyAsset.update({ where: { id }, data: { status: 0 } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/files - 证件库列表
router.get(
  '/files',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const category = (req.query.category as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (category) where.category = category;
    if (keyword) where.name = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.familyFile.count({ where }),
      prisma.familyFile.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(f => ({ id: f.id, familyId: f.familyId, familyName: f.family.name, userId: f.userId, creatorName: f.user?.nickname || '', name: f.name, category: f.category, tags: f.tags, fileUrl: f.fileUrl, size: f.size, expiryDate: f.expiryDate, remark: f.remark, isPrivate: f.isPrivate, createdAt: f.createdAt })) }));
  })
);
// PUT /api/admin/files/:id
router.put(
  '/files/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, category, remark, expiryDate, isPrivate } = req.body;
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'File not found');
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (category !== undefined) data.category = category;
    if (remark !== undefined) data.remark = remark || null;
    if (expiryDate !== undefined) data.expiryDate = expiryDate || null;
    if (isPrivate !== undefined) data.isPrivate = Number(isPrivate) === 1 ? 1 : 0;
    await prisma.familyFile.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/files/:id
router.delete(
  '/files/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'File not found');
    await prisma.familyFile.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/biographies - 人生传记列表
router.get(
  '/biographies',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.biography.count({ where }),
      prisma.biography.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(b => ({ id: b.id, familyId: b.familyId, familyName: b.family.name, entityId: b.entityId, entityName: b.entity?.name || '', title: b.title, content: b.content, periodStart: b.periodStart, periodEnd: b.periodEnd, createdAt: b.createdAt })) }));
  })
);
// POST /api/admin/biographies
router.post(
  '/biographies',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, entityId, title, content, periodStart, periodEnd } = req.body;
    if (!familyId || !entityId || !title || !title.trim()) throw new AppError(422, 'familyId, entityId, title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const entity = await prisma.entity.findFirst({ where: { id: Number(entityId), familyId: Number(familyId), type: 'person' } });
    if (!entity) throw new AppError(404, 'Person entity not found');
    const bio = await prisma.biography.create({ data: { familyId: Number(familyId), entityId: Number(entityId), title: String(title).trim(), content: content || null, periodStart: periodStart || null, periodEnd: periodEnd || null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: bio.id }));
  })
);
// PUT /api/admin/biographies/:id
router.put(
  '/biographies/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { entityId, title, content, periodStart, periodEnd } = req.body;
    const existing = await prisma.biography.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Biography not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (entityId !== undefined) data.entityId = Number(entityId);
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    if (periodStart !== undefined) data.periodStart = periodStart || null;
    if (periodEnd !== undefined) data.periodEnd = periodEnd || null;
    await prisma.biography.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/biographies/:id
router.delete(
  '/biographies/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.biography.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Biography not found');
    await prisma.biography.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/rewards/rules - 积分规则列表
router.get(
  '/rewards/rules',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.rewardRule.count({ where }),
      prisma.rewardRule.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(r => ({ id: r.id, familyId: r.familyId, familyName: r.family.name, title: r.title, type: r.type, points: r.points, description: r.description, status: r.status, createdAt: r.createdAt })) }));
  })
);
// POST /api/admin/rewards/rules
router.post(
  '/rewards/rules',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, type, points, description, status } = req.body;
    if (!familyId || !title || !title.trim()) throw new AppError(422, 'familyId and title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const rule = await prisma.rewardRule.create({ data: { familyId: Number(familyId), title: String(title).trim(), type: type === 'consume' ? 'consume' : 'add', points: Number(points) || 0, description: description || null, status: Number(status) === 0 ? 0 : 1, createdAt: new Date().toISOString() } });
    res.json(success({ id: rule.id }));
  })
);
// PUT /api/admin/rewards/rules/:id
router.put(
  '/rewards/rules/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, type, points, description, status } = req.body;
    const existing = await prisma.rewardRule.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Rule not found');
    const data: Record<string, unknown> = {};
    if (title !== undefined) data.title = String(title).trim();
    if (type !== undefined) data.type = type === 'consume' ? 'consume' : 'add';
    if (points !== undefined) data.points = Number(points);
    if (description !== undefined) data.description = description || null;
    if (status !== undefined) data.status = Number(status) === 0 ? 0 : 1;
    await prisma.rewardRule.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/rewards/rules/:id
router.delete(
  '/rewards/rules/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.rewardRule.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Rule not found');
    await prisma.$transaction(async (tx) => {
      await tx.rewardRecord.updateMany({ where: { ruleId: id }, data: { ruleId: null } });
      await tx.rewardRule.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/rewards/records - 积分流水列表
router.get(
  '/rewards/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const status = req.query.status !== undefined ? parseInt(req.query.status as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (status !== undefined && !isNaN(status)) where.status = status;
    const [total, items] = await Promise.all([
      prisma.rewardRecord.count({ where }),
      prisma.rewardRecord.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(r => ({ id: r.id, familyId: r.familyId, familyName: r.family.name, entityId: r.entityId, entityName: r.entity?.name || '', title: r.title, type: r.type, points: r.points, status: r.status, remark: r.remark, createdAt: r.createdAt })) }));
  })
);
// POST /api/admin/rewards/records
router.post(
  '/rewards/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, entityId, title, type, points, status, remark, ruleId } = req.body;
    if (!familyId || !entityId || !title) throw new AppError(422, 'familyId, entityId, title are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const record = await prisma.rewardRecord.create({ data: { familyId: Number(familyId), entityId: Number(entityId), title: String(title).trim(), type: type === 'consume' ? 'consume' : 'add', points: Number(points) || 0, status: Number(status) || 0, ruleId: ruleId ? Number(ruleId) : null, remark: remark || null, createdAt: new Date().toISOString() } });
    res.json(success({ id: record.id }));
  })
);
// PUT /api/admin/rewards/records/:id - 审核
router.put(
  '/rewards/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { status } = req.body;
    const existing = await prisma.rewardRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Record not found');
    await prisma.rewardRecord.update({ where: { id }, data: { status: Number(status) === 2 ? 2 : 1, approvedAt: new Date().toISOString() } });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/rewards/records/:id
router.delete(
  '/rewards/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.rewardRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Record not found');
    await prisma.rewardRecord.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// ═══ 车辆 / 健康 / 保险箱 ═══
// GET /api/admin/vehicles - 车辆实体列表（含车牌与加油/费用数量）
router.get(
  '/vehicles',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = { type: 'vehicle' };
    if (familyId) where.familyId = familyId;
    if (keyword) where.name = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.entity.count({ where }),
      prisma.entity.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { family: { select: { name: true } }, vehicleDetail: true } }),
    ]);
    const ids = items.map(v => v.id);
    const [fuelG, expG] = await Promise.all([
      prisma.fuelRecord.groupBy({ by: ['entityId'], _count: { entityId: true }, where: { entityId: { in: ids } } }),
      prisma.vehicleExpense.groupBy({ by: ['entityId'], _count: { entityId: true }, where: { entityId: { in: ids } } }),
    ]);
    const fuelMap = new Map(fuelG.map(f => [f.entityId, f._count.entityId]));
    const expMap = new Map(expG.map(e => [e.entityId, e._count.entityId]));
    res.json(success({ total, page, size, items: items.map(v => ({ id: v.id, familyId: v.familyId, familyName: v.family.name, name: v.name, status: v.status, plate: v.vehicleDetail?.plate || '', fuelCount: fuelMap.get(v.id) || 0, expenseCount: expMap.get(v.id) || 0 })) }));
  })
);
// POST /api/admin/vehicles
router.post(
  '/vehicles',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, name, plate } = req.body;
    if (!familyId || !name || !name.trim()) throw new AppError(422, 'familyId and name are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const nowIso = new Date().toISOString();
    const entity = await prisma.entity.create({ data: { familyId: Number(familyId), type: 'vehicle', name: String(name).trim(), icon: 'car', status: 1, createdAt: nowIso, updatedAt: nowIso } });
    if (plate) await prisma.vehicleDetail.create({ data: { entityId: entity.id, plate: String(plate).trim() } });
    res.json(success({ id: entity.id }));
  })
);
// PUT /api/admin/vehicles/:id
router.put(
  '/vehicles/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, plate, status } = req.body;
    const existing = await prisma.entity.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Vehicle not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (name !== undefined) data.name = String(name).trim();
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    await prisma.entity.update({ where: { id }, data });
    if (plate !== undefined) {
      const detail = await prisma.vehicleDetail.findUnique({ where: { entityId: id } });
      if (detail) await prisma.vehicleDetail.update({ where: { entityId: id }, data: { plate: String(plate).trim() } });
      else if (plate) await prisma.vehicleDetail.create({ data: { entityId: id, plate: String(plate).trim() } });
    }
    res.json(success({ id }));
  })
);
// DELETE /api/admin/vehicles/:id - 软删除（归档）
router.delete(
  '/vehicles/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.entity.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Vehicle not found');
    await prisma.entity.update({ where: { id }, data: { status: 0 } });
    res.json(success({ success: true }));
  })
);
// GET /api/admin/fuel - 加油记录列表
router.get(
  '/fuel',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const vehicleId = req.query.vehicleId ? parseInt(req.query.vehicleId as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    const [total, items] = await Promise.all([
      prisma.fuelRecord.count({ where }),
      prisma.fuelRecord.findMany({ where, orderBy: { fuelDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(f => ({ id: f.id, entityId: f.entityId, vehicleName: f.entity?.name || '', familyId: f.familyId, familyName: f.family.name, fuelDate: f.fuelDate, mileage: f.mileage, unitPrice: f.unitPrice, volume: f.volume, actualAmount: f.actualAmount, station: f.station, remark: f.remark })) }));
  })
);
// DELETE /api/admin/fuel/:id
router.delete(
  '/fuel/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.fuelRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Fuel record not found');
    await prisma.fuelRecord.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/health/metrics - 健康指标列表
router.get(
  '/health/metrics',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const metricType = (req.query.metricType as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (metricType) where.metricType = metricType;
    const [total, items] = await Promise.all([
      prisma.healthMetric.count({ where }),
      prisma.healthMetric.findMany({ where, orderBy: { recordDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(m => ({ id: m.id, entityId: m.entityId, entityName: m.entity?.name || '', familyId: m.familyId, familyName: m.family.name, metricType: m.metricType, value: m.value, unit: m.unit, recordDate: m.recordDate, remark: m.remark })) }));
  })
);
// DELETE /api/admin/health/metrics/:id
router.delete(
  '/health/metrics/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.healthMetric.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Metric not found');
    await prisma.healthMetric.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);
// GET /api/admin/health/profiles - 健康档案列表
router.get(
  '/health/profiles',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    const items = await prisma.healthProfile.findMany({ where, orderBy: { entityId: 'asc' }, include: { entity: { select: { name: true } }, family: { select: { name: true } } } });
    res.json(success(items.map(p => ({ id: p.id, entityId: p.entityId, entityName: p.entity?.name || '', familyId: p.familyId, familyName: p.family.name, bloodType: p.bloodType, allergies: p.allergies, chronicConditions: p.chronicConditions, medicationInfo: p.medicationInfo }))));
  })
);
// DELETE /api/admin/health/profiles/:id
router.delete(
  '/health/profiles/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.healthProfile.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Profile not found');
    await prisma.healthProfile.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);
// GET /api/admin/health/medications - 用药提醒列表
router.get(
  '/health/medications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    const items = await prisma.medicationReminder.findMany({ where, orderBy: { id: 'desc' }, include: { entity: { select: { name: true } }, family: { select: { name: true } } } });
    res.json(success(items.map(m => ({ id: m.id, entityId: m.entityId, entityName: m.entity?.name || '', familyId: m.familyId, familyName: m.family.name, name: m.name, dosage: m.dosage, startDate: m.startDate, endDate: m.endDate, note: m.note }))));
  })
);
// DELETE /api/admin/health/medications/:id
router.delete(
  '/health/medications/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.medicationReminder.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Medication not found');
    await prisma.medicationReminder.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/secrets - 保险箱列表（不含密文，仅标题/账号/分类）
router.get(
  '/secrets',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.title = { contains: keyword };
    const [total, items] = await Promise.all([
      prisma.secret.count({ where }),
      prisma.secret.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { family: { select: { name: true } }, user: { select: { nickname: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(s => ({ id: s.id, familyId: s.familyId, familyName: s.family.name, userId: s.userId, creatorName: s.user?.nickname || '', title: s.title, category: s.category, username: s.username, notes: s.notes, createdAt: s.createdAt })) }));
  })
);
// DELETE /api/admin/secrets/:id
router.delete(
  '/secrets/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.secret.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Secret not found');
    await prisma.secret.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// ═══ 车辆费用 / 车辆日志 / 加油新增 / 健康增改 ═══
// GET /api/admin/vehicle-expenses - 车辆费用列表
router.get(
  '/vehicle-expenses',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const vehicleId = req.query.vehicleId ? parseInt(req.query.vehicleId as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const expenseType = (req.query.expenseType as string) || '';
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    if (expenseType) where.expenseType = expenseType;
    const [total, items] = await Promise.all([
      prisma.vehicleExpense.count({ where }),
      prisma.vehicleExpense.findMany({ where, orderBy: { expenseDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(e => ({ id: e.id, entityId: e.entityId, vehicleName: e.entity?.name || '', familyId: e.familyId, familyName: e.family.name, expenseType: e.expenseType, expenseDate: e.expenseDate, amount: e.amount, title: e.title, description: e.description, mileage: e.mileage })) }));
  })
);
// POST /api/admin/vehicle-expenses
router.post(
  '/vehicle-expenses',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { vehicleId, expenseType, expenseDate, amount, title, description, mileage } = req.body;
    if (!vehicleId || !amount) throw new AppError(422, 'vehicleId and amount are required');
    const entity = await prisma.entity.findFirst({ where: { id: Number(vehicleId), type: 'vehicle' } });
    if (!entity) throw new AppError(404, 'Vehicle not found');
    const family = await prisma.familyGroup.findUnique({ where: { id: entity.familyId } });
    const creatorId = family?.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const exp = await prisma.vehicleExpense.create({ data: { entityId: Number(vehicleId), familyId: entity.familyId, userId: creatorId, expenseType: expenseType || 'other', expenseDate: expenseDate || new Date().toISOString().slice(0, 10), amount: String(amount), title: title || '', description: description || null, mileage: mileage != null ? Number(mileage) : null, createdAt: new Date().toISOString() } });
    res.json(success({ id: exp.id }));
  })
);
// PUT /api/admin/vehicle-expenses/:id
router.put(
  '/vehicle-expenses/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { expenseType, expenseDate, amount, title, description, mileage } = req.body;
    const existing = await prisma.vehicleExpense.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Expense not found');
    const data: Record<string, unknown> = {};
    if (expenseType !== undefined) data.expenseType = expenseType;
    if (expenseDate !== undefined) data.expenseDate = expenseDate;
    if (amount !== undefined) data.amount = String(amount);
    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description || null;
    if (mileage !== undefined) data.mileage = mileage != null ? Number(mileage) : null;
    await prisma.vehicleExpense.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/vehicle-expenses/:id
router.delete(
  '/vehicle-expenses/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.vehicleExpense.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Expense not found');
    await prisma.vehicleExpense.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// GET /api/admin/vehicle-logs - 车辆日志列表
router.get(
  '/vehicle-logs',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const vehicleId = req.query.vehicleId ? parseInt(req.query.vehicleId as string) : undefined;
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const logType = (req.query.logType as string) || '';
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    if (logType) where.logType = logType;
    const [total, items] = await Promise.all([
      prisma.vehicleLog.count({ where }),
      prisma.vehicleLog.findMany({ where, orderBy: { logDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(l => ({ id: l.id, entityId: l.entityId, vehicleName: l.entity?.name || '', familyId: l.familyId, familyName: l.family.name, logType: l.logType, logDate: l.logDate, title: l.title, content: l.content, mileage: l.mileage })) }));
  })
);
// POST /api/admin/vehicle-logs
router.post(
  '/vehicle-logs',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { vehicleId, logType, logDate, title, content, mileage } = req.body;
    if (!vehicleId || !title || !title.trim()) throw new AppError(422, 'vehicleId and title are required');
    const entity = await prisma.entity.findFirst({ where: { id: Number(vehicleId), type: 'vehicle' } });
    if (!entity) throw new AppError(404, 'Vehicle not found');
    const family = await prisma.familyGroup.findUnique({ where: { id: entity.familyId } });
    const creatorId = family?.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const log = await prisma.vehicleLog.create({ data: { entityId: Number(vehicleId), familyId: entity.familyId, userId: creatorId, logType: logType || 'custom', logDate: logDate || new Date().toISOString().slice(0, 10), title: String(title).trim(), content: content || null, mileage: mileage != null ? Number(mileage) : null, createdAt: new Date().toISOString() } });
    res.json(success({ id: log.id }));
  })
);
// PUT /api/admin/vehicle-logs/:id
router.put(
  '/vehicle-logs/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { logType, logDate, title, content, mileage } = req.body;
    const existing = await prisma.vehicleLog.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Log not found');
    const data: Record<string, unknown> = {};
    if (logType !== undefined) data.logType = logType;
    if (logDate !== undefined) data.logDate = logDate;
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    if (mileage !== undefined) data.mileage = mileage != null ? Number(mileage) : null;
    await prisma.vehicleLog.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/vehicle-logs/:id
router.delete(
  '/vehicle-logs/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.vehicleLog.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Log not found');
    await prisma.vehicleLog.delete({ where: { id } });
    res.json(success({ success: true }));
  })
);

// POST /api/admin/fuel - 新增加油记录
router.post(
  '/fuel',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { vehicleId, fuelDate, mileage, unitPrice, volume, actualAmount, station, remark } = req.body;
    if (!vehicleId || !fuelDate) throw new AppError(422, 'vehicleId and fuelDate are required');
    const entity = await prisma.entity.findFirst({ where: { id: Number(vehicleId), type: 'vehicle' } });
    if (!entity) throw new AppError(404, 'Vehicle not found');
    const family = await prisma.familyGroup.findUnique({ where: { id: entity.familyId } });
    const creatorId = family?.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const record = await prisma.fuelRecord.create({ data: { entityId: Number(vehicleId), familyId: entity.familyId, userId: creatorId, fuelDate: String(fuelDate), fuelTime: '00:00', mileage: Number(mileage) || 0, unitPrice: String(unitPrice ?? '0'), volume: String(volume ?? '0'), actualAmount: String(actualAmount ?? '0'), station: station || null, remark: remark || null, createdAt: new Date().toISOString() } });
    res.json(success({ id: record.id }));
  })
);

// POST /api/admin/health/metrics - 新增健康指标
router.post(
  '/health/metrics',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, entityId, metricType, value, unit, recordDate, remark } = req.body;
    if (!familyId || !entityId || !metricType || !value) throw new AppError(422, 'familyId, entityId, metricType, value are required');
    const metric = await prisma.healthMetric.create({ data: { familyId: Number(familyId), entityId: Number(entityId), metricType, value: String(value), unit: unit || '', recordDate: recordDate || new Date().toISOString().slice(0, 10), remark: remark || null, createdAt: new Date().toISOString() } });
    res.json(success({ id: metric.id }));
  })
);
// PUT /api/admin/health/metrics/:id
router.put(
  '/health/metrics/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { value, unit, recordDate, remark } = req.body;
    const existing = await prisma.healthMetric.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Metric not found');
    const data: Record<string, unknown> = {};
    if (value !== undefined) data.value = String(value);
    if (unit !== undefined) data.unit = unit;
    if (recordDate !== undefined) data.recordDate = recordDate;
    if (remark !== undefined) data.remark = remark || null;
    await prisma.healthMetric.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// PUT /api/admin/health/profiles/:entityId - 新增/更新健康档案
router.put(
  '/health/profiles/:entityId',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const entityId = parseInt(req.params.entityId);
    const { familyId, bloodType, allergies, chronicConditions, medicationInfo } = req.body;
    const entity = await prisma.entity.findUnique({ where: { id: entityId } });
    if (!entity) throw new AppError(404, 'Entity not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (bloodType !== undefined) data.bloodType = bloodType || null;
    if (allergies !== undefined) data.allergies = allergies || null;
    if (chronicConditions !== undefined) data.chronicConditions = chronicConditions || null;
    if (medicationInfo !== undefined) data.medicationInfo = medicationInfo || null;
    const profile = await prisma.healthProfile.upsert({ where: { entityId }, update: data, create: { familyId: Number(familyId || entity.familyId), entityId, ...data } });
    res.json(success({ id: profile.id }));
  })
);
// POST /api/admin/health/medications - 新增用药提醒
router.post(
  '/health/medications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, entityId, name, dosage, startDate, endDate, note } = req.body;
    if (!familyId || !entityId || !name || !name.trim()) throw new AppError(422, 'familyId, entityId, name are required');
    const med = await prisma.medicationReminder.create({ data: { familyId: Number(familyId), entityId: Number(entityId), name: String(name).trim(), dosage: dosage || null, startDate: startDate || null, endDate: endDate || null, note: note || null, createdAt: new Date().toISOString() } });
    res.json(success({ id: med.id }));
  })
);
// PUT /api/admin/health/medications/:id
router.put(
  '/health/medications/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, dosage, startDate, endDate, note } = req.body;
    const existing = await prisma.medicationReminder.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Medication not found');
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (dosage !== undefined) data.dosage = dosage || null;
    if (startDate !== undefined) data.startDate = startDate || null;
    if (endDate !== undefined) data.endDate = endDate || null;
    if (note !== undefined) data.note = note || null;
    await prisma.medicationReminder.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

export default router;
