import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AdminAuthRequest, adminAuthMiddleware } from '../middleware/adminAuth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { createAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';
import { getAiConfig, callChatCompletion, testAiConnection } from '../services/ai.service';
import { exportFamilyData, importFamilyData } from '../services/data-transfer.service';
import { findFileReferences, safeDeleteDiskFile } from '../services/file-reference.service';
import { recordOperationLog, queryOperationLogs, clearOldOperationLogs } from '../services/operation-log.service';
import { getVectorStats, searchKnowledge, syncFamilyKnowledge, clearVectorCollection } from '../services/vector.service';
import { seedDefaultCategories } from '../scripts/seed';

const router = Router();

const adminStorage = multer.diskStorage({
  destination: (_req, file, cb) => {
    const isPdf = file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname);
    const dir = isPdf ? 'uploads/files' : 'uploads/images';
    const fullDir = path.join(process.cwd(), dir);
    if (!fs.existsSync(fullDir)) fs.mkdirSync(fullDir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname).toLowerCase());
  },
});
const adminUpload = multer({
  storage: adminStorage,
  limits: { fileSize: config.upload.maxFileSize },
});

// POST /api/admin/upload - 管理员通用上传接口（支持图片与文件）
router.post(
  '/upload',
  adminAuthMiddleware,
  adminUpload.single('file'),
  (req: AdminAuthRequest, res) => {
    if (!req.file) throw new AppError(400, 'No file uploaded');
    const isPdf = req.file.mimetype === 'application/pdf' || /\.pdf$/i.test(req.file.originalname);
    let originalName = req.file.originalname;
    try {
      originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    } catch {
      originalName = req.file.originalname;
    }
    const fileUrl = `/uploads/${isPdf ? 'files' : 'images'}/${req.file.filename}`;
    res.json(success({
      url: fileUrl,
      filename: req.file.filename,
      originalName,
      size: req.file.size,
      mimeType: req.file.mimetype,
    }));
  }
);

// POST /api/admin/login - 管理员登录
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) throw new AppError(422, 'username and password are required');
    const admin = await prisma.adminUser.findUnique({ where: { username: String(username).trim() } });
    if (!admin || !verifyPassword(String(password), admin.passwordHash)) {
      await recordOperationLog({
        operatorType: 'admin',
        operatorName: String(username).trim(),
        module: 'auth',
        action: 'login',
        description: `管理员登录失败：用户名或密码错误（尝试用户: ${username}）`,
        ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
        userAgent: (req.headers['user-agent'] as string) || null,
        status: 0,
        errorMsg: '用户名或密码错误',
      });
      throw new AppError(401, '用户名或密码错误');
    }
    const token = createAccessToken(admin.id, 'admin');
    await recordOperationLog({
      operatorType: 'admin',
      operatorId: admin.id,
      operatorName: admin.username,
      module: 'auth',
      action: 'login',
      description: `管理员【${admin.username}】成功登录系统后台`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });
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

// PUT /api/admin/password - 修改当前管理员密码
router.put(
  '/password',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { oldPassword, newPassword } = req.body || {};
    if (!oldPassword || !newPassword) {
      throw new AppError(422, '请输入原密码和新密码');
    }
    const nextPwd = String(newPassword);
    if (nextPwd.length < 6 || nextPwd.length > 64) {
      throw new AppError(422, '新密码长度需在 6 到 64 位之间');
    }
    if (String(oldPassword) === nextPwd) {
      throw new AppError(422, '新密码不能与原密码相同');
    }

    const admin = await prisma.adminUser.findUnique({ where: { id: req.admin!.id } });
    if (!admin) throw new AppError(404, '管理员账号不存在');

    if (!verifyPassword(String(oldPassword), admin.passwordHash)) {
      await recordOperationLog({
        operatorType: 'admin',
        operatorId: admin.id,
        operatorName: admin.username,
        module: 'auth',
        action: 'change_password',
        description: `管理员【${admin.username}】修改密码失败：原密码校验未通过`,
        ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
        userAgent: (req.headers['user-agent'] as string) || null,
        status: 0,
      });
      throw new AppError(400, '原密码不正确');
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: hashPassword(nextPwd) },
    });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: admin.id,
      operatorName: admin.username,
      module: 'auth',
      action: 'change_password',
      description: `管理员【${admin.username}】已成功修改后台登录密码`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ updated: true }));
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
    const { nickname, phone, gender, birthday, status, password, avatar } = req.body;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'User not found');

    const data: Record<string, unknown> = {};
    if (nickname !== undefined) data.nickname = String(nickname).trim();
    if (avatar !== undefined) data.avatar = avatar || null;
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

async function deleteUserSafely(id: number): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return false;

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
    const famIds = [...new Set(memberships.map((m) => m.familyId))];
    const familyOwners = await tx.familyGroup.findMany({
      where: { id: { in: famIds } },
      select: { id: true, ownerId: true },
    });
    const ownerByFamily = new Map(familyOwners.map((f) => [f.id, f.ownerId]));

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

  if (user.avatar) {
    await safeDeleteDiskFile(user.avatar, { table: 'User', id });
  }

  return true;
}

// DELETE /api/admin/users/:id - 删除用户
router.delete(
  '/users/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const ok = await deleteUserSafely(id);
    if (!ok) throw new AppError(404, 'User not found');
    res.json(success({ success: true }));
  })
);

// POST /api/admin/users/batch-delete - 批量彻底删除用户
router.post(
  '/users/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    for (const id of numIds) {
      await deleteUserSafely(id);
    }
    res.json(success({ success: true, count: numIds.length }));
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
        remark: r.remark, recordDate: r.recordDate, pics: r.pics, entityId: r.entityId, createdAt: r.createdAt,
      })),
    }));
  })
);

// DELETE /api/admin/accounting/records/:id - 删除记账记录（连带解除关联与图片清理）
router.delete(
  '/accounting/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const record = await prisma.accountingRecord.findUnique({ where: { id } });
    if (!record) throw new AppError(404, 'Record not found');

    if (record.pics) {
      try {
        const pics = JSON.parse(record.pics);
        if (Array.isArray(pics)) {
          for (const p of pics) await safeDeleteDiskFile(p, { table: 'AccountingRecord', id });
        }
      } catch {
        await safeDeleteDiskFile(record.pics, { table: 'AccountingRecord', id });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.recordLink.deleteMany({ where: { OR: [{ sourceType: 'accounting_record', sourceId: id }, { targetType: 'accounting_record', targetId: id }] } });
      await tx.vehicleExpense.deleteMany({ where: { accountingRecordId: id } });
      await tx.fuelRecord.updateMany({ where: { accountingRecordId: id }, data: { accountingRecordId: null } });
      await tx.accountingRecord.delete({ where: { id } });
    });
    res.json(success({ success: true }));
  })
);

// POST /api/admin/accounting/records/batch-delete - 批量删除记账记录
router.post(
  '/accounting/records/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    const records = await prisma.accountingRecord.findMany({ where: { id: { in: numIds } } });
    for (const record of records) {
      if (record.pics) {
        try {
          const pics = JSON.parse(record.pics);
          if (Array.isArray(pics)) {
            for (const p of pics) await safeDeleteDiskFile(p, { table: 'AccountingRecord', id: record.id });
          }
        } catch {
          await safeDeleteDiskFile(record.pics, { table: 'AccountingRecord', id: record.id });
        }
      }
      await prisma.$transaction(async (tx) => {
        await tx.recordLink.deleteMany({ where: { OR: [{ sourceType: 'accounting_record', sourceId: record.id }, { targetType: 'accounting_record', targetId: record.id }] } });
        await tx.vehicleExpense.deleteMany({ where: { accountingRecordId: record.id } });
        await tx.fuelRecord.updateMany({ where: { accountingRecordId: record.id }, data: { accountingRecordId: null } });
        await tx.accountingRecord.delete({ where: { id: record.id } });
      });
    }
    res.json(success({ success: true, count: numIds.length }));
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

// DELETE /api/admin/entities/:id - 删除/归档实体（支持 ?hard=1 彻底删除, ?action=restore 恢复）
router.delete(
  '/entities/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const action = req.query.action as string;
    const isHard = req.query.hard === '1' || req.query.hard === 'true';

    const entity = await prisma.entity.findUnique({ where: { id } });
    if (!entity) throw new AppError(404, 'Entity not found');

    if (action === 'restore') {
      await prisma.entity.update({ where: { id }, data: { status: 1 } });
      res.json(success({ restored: true }));
      return;
    }

    if (isHard) {
      // 事务级彻底物理清理
      await prisma.$transaction(async (tx) => {
        await tx.vehicleDetail.deleteMany({ where: { entityId: id } });
        await tx.fuelRecord.deleteMany({ where: { entityId: id } });
        await tx.vehicleExpense.deleteMany({ where: { entityId: id } });
        await tx.vehicleLog.deleteMany({ where: { entityId: id } });
        await tx.healthMetric.deleteMany({ where: { entityId: id } });
        await tx.healthProfile.deleteMany({ where: { entityId: id } });
        await tx.medicationReminder.deleteMany({ where: { entityId: id } });
        await tx.importantDate.deleteMany({ where: { entityId: id } });
        await tx.accountingRecord.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.familyTodo.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.notification.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.familyLog.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.entityRelation.deleteMany({ where: { OR: [{ sourceEntityId: id }, { targetEntityId: id }] } });
        await tx.biography.deleteMany({ where: { entityId: id } });
        await tx.rewardRecord.deleteMany({ where: { entityId: id } });
        await tx.familyAsset.deleteMany({ where: { description: { contains: `(entityId: ${id})` } } });
        await tx.entity.delete({ where: { id } });
      });
      res.json(success({ hardDeleted: true }));
      return;
    }

    await prisma.entity.update({ where: { id }, data: { status: 0 } });
    res.json(success({ archived: true }));
  })
);

// POST /api/admin/entities/batch-delete - 批量归档或批量彻底删除
router.post(
  '/entities/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids, hard } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    if (hard) {
      for (const id of numIds) {
        await prisma.$transaction(async (tx) => {
          await tx.vehicleDetail.deleteMany({ where: { entityId: id } });
          await tx.fuelRecord.deleteMany({ where: { entityId: id } });
          await tx.vehicleExpense.deleteMany({ where: { entityId: id } });
          await tx.vehicleLog.deleteMany({ where: { entityId: id } });
          await tx.healthMetric.deleteMany({ where: { entityId: id } });
          await tx.healthProfile.deleteMany({ where: { entityId: id } });
          await tx.medicationReminder.deleteMany({ where: { entityId: id } });
          await tx.importantDate.deleteMany({ where: { entityId: id } });
          await tx.accountingRecord.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.familyTodo.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.notification.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.familyLog.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.entityRelation.deleteMany({ where: { OR: [{ sourceEntityId: id }, { targetEntityId: id }] } });
          await tx.biography.deleteMany({ where: { entityId: id } });
          await tx.rewardRecord.deleteMany({ where: { entityId: id } });
          await tx.familyAsset.deleteMany({ where: { description: { contains: `(entityId: ${id})` } } });
          await tx.entity.delete({ where: { id } });
        });
      }
      res.json(success({ hardDeleted: true, count: numIds.length }));
      return;
    } else {
      await prisma.entity.updateMany({
        where: { id: { in: numIds } },
        data: { status: 0 },
      });
      res.json(success({ archived: true, count: numIds.length }));
      return;
    }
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
        title: t.title, description: t.description, status: t.status, priority: t.priority,
        dueDate: t.dueDate, assigneeId: t.assigneeId, entityId: t.entityId, reminderTime: t.reminderTime,
        createdAt: t.createdAt,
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

// POST /api/admin/todos/batch-delete - 批量删除待办
router.post(
  '/todos/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    for (const id of numIds) {
      await prisma.$transaction(async (tx) => {
        await tx.recordLink.deleteMany({ where: { OR: [{ sourceType: 'todo', sourceId: id }, { targetType: 'todo', targetId: id }] } });
        await tx.dateReminder.deleteMany({ where: { todoId: id } });
        await tx.familyTodo.delete({ where: { id } });
      });
    }
    res.json(success({ success: true, count: numIds.length }));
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

// API Key 脱敏展示（保留首尾 4 位）
function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

// GET /api/admin/ai/config - 当前生效的大模型配置（密钥脱敏）
router.get(
  '/ai/config',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, baseUrl: ai.baseUrl, apiKey: maskApiKey(ai.apiKey), hasKey: !!ai.apiKey, model: ai.model }));
  })
);

// PUT /api/admin/ai/config - 保存大模型配置（运行生效，无需重启）
// apiKey 为空或包含掩码 **** 时视为"沿用旧密钥"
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
    let nextApiKey = current.apiKey;
    if (typeof apiKey === 'string' && apiKey.trim() && !apiKey.includes('****')) {
      nextApiKey = apiKey.trim();
    }
    const next = {
      baseUrl: typeof baseUrl === 'string' ? baseUrl.trim() : current.baseUrl,
      apiKey: nextApiKey,
      model: typeof model === 'string' ? model.trim() : current.model,
      updatedAt: new Date().toISOString(),
    };
    await prisma.aiConfig.upsert({ where: { id: 1 }, update: next, create: { id: 1, ...next } });
    const ai = await getAiConfig();
    res.json(success({ enabled: !!ai.apiKey, baseUrl: ai.baseUrl, apiKey: maskApiKey(ai.apiKey), hasKey: !!ai.apiKey, model: ai.model }));
  })
);

// POST /api/admin/ai/test - 测试大模型连通性（支持测试表单中尚未保存的草稿配置）
router.post(
  '/ai/test',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { baseUrl, apiKey, model } = req.body || {};
    const result = await testAiConnection({
      baseUrl: typeof baseUrl === 'string' ? baseUrl : undefined,
      apiKey: typeof apiKey === 'string' ? apiKey : undefined,
      model: typeof model === 'string' ? model : undefined,
    });
    res.json(success(result));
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
// 尊重用户「消息推送」开关：notifyEnabled=0 的成员不再投递。
router.post(
  '/notifications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { target, familyId, userId, title, content, type } = req.body;
    if (!title || !title.trim()) throw new AppError(422, 'title is required');
    const t = String(title).trim();
    const nowIso = new Date().toISOString();
    const senderName = req.admin?.nickname || req.admin?.username || '管理系统';
    const senderId = req.admin?.id ?? null;
    const rows: Array<{
      familyId: number; userId: number; title: string; content: string | null;
      type: string; senderId: number | null; senderName: string; senderRole: string; createdAt: string;
    }> = [];
    let skipped = 0;

    const push = (fid: number, uid: number) => {
      rows.push({
        familyId: fid, userId: uid, title: t, content: content || null, type: type || 'system',
        senderId, senderName, senderRole: 'admin', createdAt: nowIso,
      });
    };

    if (target === 'family' && familyId) {
      const members = await prisma.familyMember.findMany({
        where: { familyId: Number(familyId) },
        include: { user: { select: { notifyEnabled: true } } },
      });
      for (const m of members) {
        if (m.user?.notifyEnabled === 0) { skipped++; continue; }
        push(m.familyId, m.userId);
      }
    } else if (target === 'user' && userId) {
      const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
      if (!user) throw new AppError(404, 'User not found');
      if (!user.currentFamilyId) throw new AppError(400, '该用户不在任何家庭，无法推送');
      if (user.notifyEnabled === 0) { skipped++; } else { push(user.currentFamilyId, user.id); }
    } else {
      const users = await prisma.user.findMany({ where: { currentFamilyId: { not: null } } });
      for (const u of users) {
        if (u.notifyEnabled === 0) { skipped++; continue; }
        push(u.currentFamilyId!, u.id);
      }
    }

    if (rows.length === 0) {
      throw new AppError(400, skipped > 0 ? '目标用户均已关闭消息推送' : '没有可推送的目标用户');
    }
    await prisma.notification.createMany({ data: rows as any });
    res.json(success({ count: rows.length, skipped }));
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
        title: n.title, content: n.content, type: n.type, isRead: n.isRead,
        senderId: n.senderId ?? null, senderName: n.senderName || '系统', senderRole: n.senderRole || 'system',
        createdAt: n.createdAt,
      })),
    }));
  })
);

// GET /api/admin/messages/inbox - 私信收件箱（成员→管理员）
router.get(
  '/messages/inbox',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const where = { recipientRole: 'admin' };

    const [total, items] = await Promise.all([
      prisma.privateMessage.count({ where }),
      prisma.privateMessage.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    const senderIds = [...new Set(items.map(i => i.senderId))];
    const [senders, families] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: senderIds } }, select: { id: true, nickname: true, phone: true } }),
      prisma.familyGroup.findMany({ where: { id: { in: [...new Set(items.map(i => i.familyId))] } }, select: { id: true, name: true } }),
    ]);
    const nameMap = new Map(senders.map(s => [s.id, s]));
    const famMap = new Map(families.map(f => [f.id, f.name]));

    res.json(success({
      total, page, size,
      items: items.map(m => ({
        id: m.id, familyId: m.familyId, familyName: famMap.get(m.familyId) || '',
        senderId: m.senderId,
        senderName: nameMap.get(m.senderId)?.nickname || '家庭成员',
        senderPhone: nameMap.get(m.senderId)?.phone || '',
        content: m.content, type: m.type, isRead: m.isRead, createdAt: m.createdAt,
      })),
    }));
  })
);

// POST /api/admin/messages/inbox/:id/reply - 管理员回复成员私信
router.post(
  '/messages/inbox/:id/reply',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const content = String(req.body?.content ?? '').trim();
    if (!content) throw new AppError(422, '回复内容不能为空');

    const origin = await prisma.privateMessage.findUnique({ where: { id } });
    if (!origin) throw new AppError(404, 'Message not found');

    const family = await prisma.familyGroup.findUnique({ where: { id: origin.familyId } });

    const reply = await prisma.privateMessage.create({
      data: {
        familyId: origin.familyId,
        senderId: family?.ownerId || 0,
        senderRole: 'admin',
        recipientId: origin.senderId,
        recipientRole: 'member',
        content,
        type: 'text',
        isRead: 0,
        createdAt: new Date().toISOString(),
      },
    });

    // 原私信标记为已处理
    if (origin.isRead === 0) {
      await prisma.privateMessage.update({ where: { id }, data: { isRead: 1 } });
    }

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id ?? null,
      operatorName: req.admin?.username || 'admin',
      module: 'message',
      action: 'reply',
      description: `管理员【${req.admin?.username}】回复用户私信 #${id}`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ id: reply.id }));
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
    const { familyId, type, categoryId, amount, remark, recordDate, userId, pics, entityId } = req.body;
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
        pics: Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null),
        entityId: entityId ? Number(entityId) : null,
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
    const { type, categoryId, amount, remark, recordDate, pics, entityId } = req.body;
    const existing = await prisma.accountingRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Record not found');
    const data: Record<string, unknown> = {};
    if (type !== undefined) data.type = Number(type) === 1 ? 1 : 2;
    if (categoryId !== undefined) data.categoryId = Number(categoryId);
    if (amount !== undefined) data.amount = String(amount);
    if (remark !== undefined) data.remark = remark || null;
    if (recordDate !== undefined) data.recordDate = recordDate;
    if (pics !== undefined) data.pics = Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null);
    if (entityId !== undefined) data.entityId = entityId ? Number(entityId) : null;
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
      await tx.vehicleExpense.deleteMany({ where: { familyId: id } });
      await tx.vehicleLog.deleteMany({ where: { familyId: id } });
      await tx.fuelRecord.deleteMany({ where: { familyId: id } });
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
      await tx.notification.deleteMany({ where: { familyId: id } });
      await tx.giftRecord.deleteMany({ where: { familyId: id } });
      await tx.giftPerson.deleteMany({ where: { familyId: id } });
      await tx.pantryIngredient.deleteMany({ where: { familyId: id } });
      await tx.receiptItem.deleteMany({ where: { familyId: id } });
      await tx.receipt.deleteMany({ where: { familyId: id } });
      await tx.familyRecipe.deleteMany({ where: { familyId: id } });
      await tx.familyMember.deleteMany({ where: { familyId: id } });

      // 解除实体自引用层级结构（避免外键约束冲突），再删除实体
      await tx.entity.updateMany({ where: { familyId: id }, data: { parentId: null } });
      await tx.entity.deleteMany({ where: { familyId: id } });

      // 重置所属用户的激活家庭与认领实体
      await tx.user.updateMany({
        where: { currentFamilyId: id },
        data: { currentFamilyId: null, personEntityId: null },
      });

      // 删除家庭群组本身
      await tx.familyGroup.delete({ where: { id } });
    });

    // 记录审计日志
    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'families',
      action: 'dissolve',
      description: `管理员解散家庭「${existing.name}」（ID: ${id}）及全部级联数据`,
      ip: req.ip,
      userAgent: req.headers['user-agent'] as string,
    });

    res.json(success({ success: true }));
  })
);

// POST /api/admin/system/reset-db - 清空重置全部业务数据库（保留管理员账号与AI配置，需密码验证）
router.post(
  '/system/reset-db',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { password } = req.body;
    if (!password) {
      throw new AppError(400, '请输入管理员密码以确认高危操作');
    }
    const admin = await prisma.adminUser.findUnique({ where: { id: req.admin!.id } });
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      throw new AppError(403, '管理员密码错误，无权执行数据库重置');
    }

    await prisma.$transaction(async (tx) => {
      await tx.recordLink.deleteMany({});
      await tx.entityRelation.deleteMany({});
      await tx.dateReminder.deleteMany({});
      await tx.assetChange.deleteMany({});
      await tx.vehicleDetail.deleteMany({});
      await tx.vehicleExpense.deleteMany({});
      await tx.vehicleLog.deleteMany({});
      await tx.fuelRecord.deleteMany({});
      await tx.accountingRecord.deleteMany({});
      await tx.budget.deleteMany({});
      await tx.familyTodo.deleteMany({});
      await tx.importantDate.deleteMany({});
      await tx.familyLog.deleteMany({});
      await tx.familyAsset.deleteMany({});
      await tx.purchasePlan.deleteMany({});
      await tx.dataExport.deleteMany({});
      await tx.familyNote.deleteMany({});
      await tx.moduleOrder.deleteMany({});
      await tx.healthMetric.deleteMany({});
      await tx.healthProfile.deleteMany({});
      await tx.medicationReminder.deleteMany({});
      await tx.rewardRecord.deleteMany({});
      await tx.rewardRule.deleteMany({});
      await tx.biography.deleteMany({});
      await tx.secret.deleteMany({});
      await tx.familyFile.deleteMany({});
      await tx.familyMessage.deleteMany({});
      await tx.notification.deleteMany({});
      await tx.giftRecord.deleteMany({});
      await tx.giftPerson.deleteMany({});
      await tx.pantryIngredient.deleteMany({});
      await tx.receiptItem.deleteMany({});
      await tx.receipt.deleteMany({});
      await tx.familyRecipe.deleteMany({});
      await tx.accountingCategory.deleteMany({});
      await tx.familyMember.deleteMany({});

      // 解除实体自引用并删除所有实体
      await tx.entity.updateMany({ data: { parentId: null } });
      await tx.entity.deleteMany({});

      // 解除所有用户的家庭关联，并清空所有普通用户
      await tx.user.updateMany({ data: { currentFamilyId: null, personEntityId: null } });
      await tx.familyGroup.deleteMany({});
      await tx.user.deleteMany({});
    });

    // 清理向量知识库持久化目录
    clearVectorCollection();

    // 重新播种系统默认收支分类
    await seedDefaultCategories();

    // 记录高危审计日志
    await recordOperationLog({
      operatorType: 'admin',
      operatorId: admin.id,
      operatorName: admin.username,
      module: 'system',
      action: 'reset_db',
      description: `管理员 [${admin.username}] 执行高危操作：清空重置全部业务数据库（已保留管理员与系统AI配置，已恢复默认分类）`,
      ip: req.ip,
      userAgent: req.headers['user-agent'] as string,
    });

    res.json(success({ success: true, message: '数据库业务数据已清空并完成初始化' }));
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

// POST /api/admin/notes/batch-delete - 批量删除笔记
router.post(
  '/notes/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    await prisma.familyNote.deleteMany({ where: { id: { in: numIds } } });
    res.json(success({ success: true, count: numIds.length }));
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
    res.json(success({ total, page, size, items: items.map(d => ({ id: d.id, familyId: d.familyId, familyName: d.family.name, userId: d.userId, title: d.title, date: d.date, dateType: d.dateType, entityId: d.entityId, repeatYearly: d.repeatYearly, remindDays: d.remindDays, notes: d.notes })) }));
  })
);
// POST /api/admin/dates
router.post(
  '/dates',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, title, date, dateType, repeatYearly, remindDays, notes, entityId } = req.body;
    if (!familyId || !title || !title.trim() || !date) throw new AppError(422, 'familyId, title, date are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const record = await prisma.importantDate.create({ data: { familyId: Number(familyId), title: String(title).trim(), date: String(date), dateType: dateType || 'custom', repeatYearly: repeatYearly === 0 ? 0 : 1, remindDays: Number.isInteger(remindDays) ? Number(remindDays) : 7, notes: notes || null, entityId: entityId ? Number(entityId) : null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
    res.json(success({ id: record.id }));
  })
);
// PUT /api/admin/dates/:id
router.put(
  '/dates/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { title, date, dateType, repeatYearly, remindDays, notes, entityId } = req.body;
    const existing = await prisma.importantDate.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Date not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (title !== undefined) data.title = String(title).trim();
    if (date !== undefined) data.date = date;
    if (dateType !== undefined) data.dateType = dateType;
    if (repeatYearly !== undefined) data.repeatYearly = repeatYearly === 0 ? 0 : 1;
    if (remindDays !== undefined) data.remindDays = Number(remindDays);
    if (notes !== undefined) data.notes = notes || null;
    if (entityId !== undefined) data.entityId = entityId ? Number(entityId) : null;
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

// POST /api/admin/dates/batch-delete - 批量删除重要日期
router.post(
  '/dates/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    for (const id of numIds) {
      await prisma.$transaction(async (tx) => {
        await tx.dateReminder.deleteMany({ where: { dateId: id } });
        await tx.importantDate.delete({ where: { id } });
      });
    }
    res.json(success({ success: true, count: numIds.length }));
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
function parseLooseAdminJson<T = Record<string, unknown>>(text: string): T | null {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?\s*/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

interface AssetValuationInput {
  name: string;
  assetType: string;
  currentValue: number;
  cost: number;
  purchaseDate?: string | null;
  location?: string | null;
  description?: string | null;
  vehicle?: {
    brand: string;
    series: string;
    modelYear: string;
    model: string;
    plate: string;
    fuelType: string;
    currentMileage: number;
    purchaseDate: string | null;
    purchaseAmount: string | null;
  } | null;
}

function fallbackEstimateAsset(input: AssetValuationInput): {
  estimatedValue: number;
  depreciationRate: string;
  reasoning: string;
  yearsElapsed: number;
} {
  const now = new Date();
  const effectivePurchaseDate = input.purchaseDate || input.vehicle?.purchaseDate || null;
  let yearsElapsed = 0;
  if (effectivePurchaseDate) {
    const d = new Date(effectivePurchaseDate);
    if (!isNaN(d.getTime())) {
      yearsElapsed = Math.max(0, (now.getTime() - d.getTime()) / (365.25 * 86400000));
    }
  }
  const roundedYears = Math.round(yearsElapsed * 10) / 10;
  const rawCost = input.cost > 0 ? input.cost : (Number(input.vehicle?.purchaseAmount || 0) || 0);
  const currentVal = input.currentValue > 0 ? input.currentValue : 0;
  const isVehicle =
    Boolean(input.vehicle) ||
    /车|汽车|轿车|suv|mpv|摩托|湘[a-z0-9]|粤[a-z0-9]|京[a-z0-9]|沪[a-z0-9]/i.test(input.name);
  const isEv = /纯电|电动|ev/i.test(input.vehicle?.fuelType || '');
  const mileage = input.vehicle?.currentMileage || 0;

  if (input.assetType === 'financial') {
    const val = Math.round(currentVal || rawCost);
    const diffPct = rawCost > 0 ? Math.round(((val - rawCost) / rawCost) * 100) : 0;
    return {
      estimatedValue: val,
      depreciationRate: rawCost > 0 ? `${diffPct >= 0 ? '+' : ''}${diffPct}%` : '按账面净值',
      reasoning: '金融资产建议以最新账面净值或金融机构实时余额为准，注意保持合理流动性储备。',
      yearsElapsed: roundedYears,
    };
  }

  if (input.assetType === 'real_estate') {
    const val = Math.round(currentVal || rawCost);
    const diffPct = rawCost > 0 ? Math.round(((val - rawCost) / rawCost) * 100) : 0;
    return {
      estimatedValue: val,
      depreciationRate: rawCost > 0 ? `${diffPct >= 0 ? '+' : ''}${diffPct}%` : '按挂牌参考',
      reasoning: '不动产估值受地段与区域成交行情影响较大，建议结合同小区近期成交均价定期校准。',
      yearsElapsed: roundedYears,
    };
  }

  if (isVehicle) {
    if (rawCost > 0) {
      let ratio = 1.0;
      const firstYearKeep = isEv ? 0.78 : 0.82;
      const yearlyKeep = isEv ? 0.87 : 0.91;
      if (yearsElapsed > 0) {
        ratio *= firstYearKeep;
        if (yearsElapsed > 1) {
          ratio *= Math.pow(yearlyKeep, Math.min(yearsElapsed - 1, 14));
        }
      } else if (mileage > 0) {
        // 缺少购入日期时按里程推算等效车龄（年均 1.5 万公里）
        const approxYears = mileage / 15000;
        ratio *= firstYearKeep * Math.pow(yearlyKeep, Math.max(0, approxYears - 1));
      }
      const benchmarkMileage = Math.max(1, yearsElapsed || mileage / 15000) * 15000;
      if (mileage > benchmarkMileage) {
        const excessRatio = Math.min(0.15, ((mileage - benchmarkMileage) / benchmarkMileage) * 0.1);
        ratio = Math.max(0.12, ratio - excessRatio);
      }
      const est = Math.max(3000, Math.round((rawCost * ratio) / 100) * 100);
      const depPct = Math.round((1 - est / rawCost) * 100);
      const vehicleTitle = input.vehicle
        ? `${input.vehicle.brand}${input.vehicle.series ? ' ' + input.vehicle.series : ''}`
        : input.name;
      return {
        estimatedValue: est,
        depreciationRate: `折旧 ${depPct}%`,
        reasoning: `${vehicleTitle}（${isEv ? '新能源' : '燃油'}，${roundedYears > 0 ? `车龄约 ${roundedYears} 年` : '未录购入日'}${mileage > 0 ? `，当前 ${mileage.toLocaleString()} km` : ''}），按主流二手车折旧曲线测算残值约 ¥${est.toLocaleString()}。`,
        yearsElapsed: roundedYears,
      };
    }
    const est = Math.round(currentVal || 25000);
    return {
      estimatedValue: est,
      depreciationRate: '缺少购入成本',
      reasoning: '未录入初始购置成本，暂参考现有账面估值，建议补全购入价与购入日期以提升估值准确度。',
      yearsElapsed: roundedYears,
    };
  }

  if (rawCost > 0) {
    const residualRatio = Math.max(0.12, 1 - yearsElapsed * 0.12);
    const est = Math.max(100, Math.round((rawCost * residualRatio) / 10) * 10);
    const depPct = Math.round((1 - est / rawCost) * 100);
    return {
      estimatedValue: est,
      depreciationRate: `折旧 ${depPct}%`,
      reasoning: `按购置 ${roundedYears} 年的家庭耐用实物年化折旧模型测算，预估当前合理残值约 ¥${est.toLocaleString()}。`,
      yearsElapsed: roundedYears,
    };
  }

  const est = Math.round(currentVal || 1000);
  return {
    estimatedValue: est,
    depreciationRate: '缺少成本基准',
    reasoning: '缺少初始购入成本与购入日期，当前沿用账面估值，建议补录购置信息。',
    yearsElapsed: roundedYears,
  };
}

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
    const status = req.query.status !== undefined && req.query.status !== '' ? parseInt(req.query.status as string) : undefined;
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (assetType) where.assetType = assetType;
    if (status !== undefined && !isNaN(status)) where.status = status;
    if (keyword) where.OR = [{ name: { contains: keyword } }, { location: { contains: keyword } }];
    const [total, items] = await Promise.all([
      prisma.familyAsset.count({ where }),
      prisma.familyAsset.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size, include: { user: { select: { nickname: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(a => ({ id: a.id, familyId: a.familyId, familyName: a.family.name, userId: a.userId, creatorName: a.user?.nickname || '', name: a.name, assetType: a.assetType, value: a.value, cost: a.cost, purchaseDate: a.purchaseDate, location: a.location, description: a.description, pics: a.pics, ownerId: a.ownerId, status: a.status, createdAt: a.createdAt })) }));
  })
);

// POST /api/admin/assets/ai-estimate - 单个资产 AI 估值（自动匹配关联车辆档案）
router.post(
  '/assets/ai-estimate',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const body = req.body || {};
    let existingAsset = null as null | Awaited<ReturnType<typeof prisma.familyAsset.findUnique>>;
    if (body.id) {
      existingAsset = await prisma.familyAsset.findUnique({ where: { id: Number(body.id) } });
      if (!existingAsset) throw new AppError(404, '资产不存在');
    }

    const familyId = body.familyId ? Number(body.familyId) : existingAsset?.familyId;
    const assetName = String(body.name ?? body.assetName ?? existingAsset?.name ?? '').trim();
    const assetType = String(body.assetType ?? existingAsset?.assetType ?? 'physical');
    const currentValue = Number(body.value ?? existingAsset?.value ?? 0) || 0;
    const cost = Number(body.cost ?? existingAsset?.cost ?? 0) || 0;
    const purchaseDate = (body.purchaseDate ?? existingAsset?.purchaseDate ?? null) as string | null;
    const location = (body.location ?? existingAsset?.location ?? null) as string | null;
    const description = (body.description ?? existingAsset?.description ?? null) as string | null;

    if (!assetName) throw new AppError(422, '请先填写资产名称');

    let matchedVehicle: AssetValuationInput['vehicle'] = null;
    if (familyId) {
      const vehicles = await prisma.entity.findMany({
        where: { familyId, type: 'vehicle' },
        include: { vehicleDetail: true },
      });
      const hit = vehicles.find(
        (v) =>
          v.name === assetName ||
          (v.vehicleDetail?.plate && v.vehicleDetail.plate === assetName) ||
          (v.vehicleDetail?.plate && assetName.includes(v.vehicleDetail.plate))
      );
      if (hit?.vehicleDetail) {
        matchedVehicle = {
          brand: hit.vehicleDetail.brand,
          series: hit.vehicleDetail.series,
          modelYear: hit.vehicleDetail.modelYear,
          model: hit.vehicleDetail.model,
          plate: hit.vehicleDetail.plate,
          fuelType: hit.vehicleDetail.fuelType,
          currentMileage: hit.vehicleDetail.currentMileage,
          purchaseDate: hit.vehicleDetail.purchaseDate,
          purchaseAmount: hit.vehicleDetail.purchaseAmount,
        };
      }
    }

    const input: AssetValuationInput = {
      name: assetName,
      assetType,
      currentValue,
      cost,
      purchaseDate,
      location,
      description,
      vehicle: matchedVehicle,
    };

    const fallback = fallbackEstimateAsset(input);
    const aiCfg = await getAiConfig();
    let source: 'ai' | 'fallback' = 'fallback';
    let result = { ...fallback };

    if (aiCfg.apiKey) {
      try {
        const systemPrompt = `你是拥有注册资质的中国家庭资产与二手车估值专家。
请结合当前市场行情与折旧规律，为以下单条家庭资产给出客观合理的当前预估市场价值（整数人民币元）。
必须严格返回纯 JSON，不要包含 Markdown 代码块或任何多余说明：
{
  "estimatedValue": 35000,
  "depreciationRate": "折旧 66%",
  "reasoning": "简明扼要的估值分析依据（50~90字），结合年限、里程/品类与市场行情"
}`;
        const userPrompt = `【待评估资产】
- 资产名称：${assetName}
- 资产类型：${assetType}
- 当前账面估值：${currentValue > 0 ? `¥${currentValue}` : '未填'}
- 初始购入成本：${cost > 0 ? `¥${cost}` : (matchedVehicle?.purchaseAmount ? `¥${matchedVehicle.purchaseAmount}` : '未提供')}
- 购入日期：${purchaseDate || matchedVehicle?.purchaseDate || '未提供'}（约 ${fallback.yearsElapsed} 年）
${matchedVehicle ? `- 关联车辆档案：${matchedVehicle.brand} ${matchedVehicle.series} ${matchedVehicle.modelYear} ${matchedVehicle.model}，能源类型 ${matchedVehicle.fuelType}，当前里程 ${matchedVehicle.currentMileage} km` : ''}
${location ? `- 存放位置：${location}` : ''}
${description ? `- 补充描述：${description}` : ''}`;

        const raw = await callChatCompletion({ system: systemPrompt, user: userPrompt, temperature: 0.25 });
        const parsed = parseLooseAdminJson<{ estimatedValue?: number; depreciationRate?: string; reasoning?: string }>(raw);
        if (parsed && typeof parsed.estimatedValue === 'number' && parsed.estimatedValue > 0) {
          result = {
            estimatedValue: Math.round(parsed.estimatedValue),
            depreciationRate: parsed.depreciationRate || fallback.depreciationRate,
            reasoning: parsed.reasoning || fallback.reasoning,
            yearsElapsed: fallback.yearsElapsed,
          };
          source = 'ai';
        }
      } catch {
        // 大模型不可用或超时时自动降级本地模型
      }
    }

    res.json(
      success({
        ...result,
        source,
        model: source === 'ai' ? aiCfg.model : '本地折旧基准模型',
        matchedVehicle: matchedVehicle
          ? `${matchedVehicle.brand} ${matchedVehicle.series} (${matchedVehicle.fuelType} · ${matchedVehicle.currentMileage.toLocaleString()} km)`
          : null,
      })
    );
  })
);

// POST /api/admin/assets/ai-evaluate - 当前资产组合 AI 综合评估与逐项重估建议
router.post(
  '/assets/ai-evaluate',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.body?.familyId ? Number(req.body.familyId) : undefined;
    const status = req.body?.status !== undefined && req.body?.status !== '' ? Number(req.body.status) : 1;

    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (!isNaN(status)) where.status = status;

    const assets = await prisma.familyAsset.findMany({
      where,
      orderBy: { id: 'desc' },
      include: { family: { select: { id: true, name: true } } },
    });

    if (assets.length === 0) {
      res.json(
        success({
          empty: true,
          source: 'fallback',
          model: '无待评估资产',
          evaluatedAt: new Date().toISOString(),
          scopeLabel: familyId ? '当前筛选家庭' : '全平台活跃资产',
          currentTotalValue: 0,
          estimatedTotalValue: 0,
          totalCost: 0,
          healthScore: 0,
          healthLevel: '暂无数据',
          summary: '当前筛选条件下暂无可评估的资产记录，请先新增资产后再执行 AI 评估。',
          dimensions: [],
          assetReviews: [],
          risks: [],
          suggestions: ['在「资产管理」中录入家庭金融资产、不动产或车辆/大额实物资产以开启评估。'],
        })
      );
      return;
    }

    const familyIds = [...new Set(assets.map((a) => a.familyId))];
    const [vehicleEntities, recentRecords] = await Promise.all([
      prisma.entity.findMany({
        where: { familyId: { in: familyIds }, type: 'vehicle' },
        include: { vehicleDetail: true },
      }),
      prisma.accountingRecord.findMany({
        where: {
          familyId: { in: familyIds },
          recordDate: {
            gte: new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10),
          },
        },
        select: { type: true, amount: true },
      }),
    ]);

    const vehicleByFamily = new Map<number, typeof vehicleEntities>();
    for (const v of vehicleEntities) {
      const list = vehicleByFamily.get(v.familyId) || [];
      list.push(v);
      vehicleByFamily.set(v.familyId, list);
    }

    const recentIncome = recentRecords.filter((r) => r.type === 1).reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const recentExpense = recentRecords.filter((r) => r.type === 2).reduce((s, r) => s + (Number(r.amount) || 0), 0);

    let currentTotalValue = 0;
    let totalCost = 0;
    const typeTotals: Record<string, number> = { financial: 0, real_estate: 0, physical: 0, other: 0 };
    let completeInfoCount = 0;

    const baselineReviews = assets.map((a) => {
      const val = Number(a.value) || 0;
      const cost = Number(a.cost || 0) || 0;
      currentTotalValue += val;
      totalCost += cost;
      typeTotals[a.assetType] = (typeTotals[a.assetType] || 0) + val;
      if (cost > 0 && a.purchaseDate) completeInfoCount++;

      const famVehicles = vehicleByFamily.get(a.familyId) || [];
      const hit = famVehicles.find(
        (v) =>
          v.name === a.name ||
          (v.vehicleDetail?.plate && v.vehicleDetail.plate === a.name) ||
          (v.vehicleDetail?.plate && a.name.includes(v.vehicleDetail.plate))
      );
      const vehicleInfo = hit?.vehicleDetail
        ? {
            brand: hit.vehicleDetail.brand,
            series: hit.vehicleDetail.series,
            modelYear: hit.vehicleDetail.modelYear,
            model: hit.vehicleDetail.model,
            plate: hit.vehicleDetail.plate,
            fuelType: hit.vehicleDetail.fuelType,
            currentMileage: hit.vehicleDetail.currentMileage,
            purchaseDate: hit.vehicleDetail.purchaseDate,
            purchaseAmount: hit.vehicleDetail.purchaseAmount,
          }
        : null;

      const fb = fallbackEstimateAsset({
        name: a.name,
        assetType: a.assetType,
        currentValue: val,
        cost,
        purchaseDate: a.purchaseDate,
        location: a.location,
        description: a.description,
        vehicle: vehicleInfo,
      });

      const delta = fb.estimatedValue - val;
      const verdict = Math.abs(delta) <= Math.max(500, val * 0.05) ? '估值合理' : delta > 0 ? '略低估' : '偏高估';

      return {
        id: a.id,
        name: a.name,
        assetType: a.assetType,
        familyName: a.family.name,
        currentValue: Math.round(val),
        cost: Math.round(cost),
        suggestedValue: fb.estimatedValue,
        delta: Math.round(delta),
        verdict,
        reason: fb.reasoning,
        matchedVehicle: vehicleInfo
          ? `${vehicleInfo.brand} ${vehicleInfo.series} · ${vehicleInfo.fuelType} · ${vehicleInfo.currentMileage.toLocaleString()} km`
          : null,
      };
    });

    // 量化兜底评分
    const safeTotal = Math.max(1, currentTotalValue);
    const finRatio = (typeTotals.financial || 0) / safeTotal;
    const phyRatio = (typeTotals.physical || 0) / safeTotal;
    const activeTypes = Object.values(typeTotals).filter((v) => v > 0).length;
    const completenessScore = Math.round((completeInfoCount / assets.length) * 100);
    const balanceScore = Math.min(95, 35 + activeTypes * 15);
    const liquidityScore = Math.min(96, Math.round(25 + finRatio * 75));
    const resilienceScore = Math.max(30, Math.min(92, Math.round(88 - phyRatio * 45)));
    const fallbackHealthScore = Math.round(balanceScore * 0.25 + liquidityScore * 0.3 + resilienceScore * 0.25 + completenessScore * 0.2);

    const scoreToLevel = (score: number) => {
      if (score >= 82) return '稳健优秀';
      if (score >= 66) return '结构良好';
      if (score >= 50) return '需适度优化';
      return '风险偏高';
    };

    const fallbackRisks: string[] = [];
    const fallbackSuggestions: string[] = [];
    if (finRatio < 0.15) {
      fallbackRisks.push('金融流动资产占比偏低（低于 15%），突发大额支出时变现缓冲不足。');
      fallbackSuggestions.push('建议补充录入家庭活期存款、理财或应急备用金，并保持至少 6 个月家庭日常开支的高流动性储备。');
    }
    if (phyRatio > 0.6) {
      fallbackRisks.push(`实物/车辆等折旧型资产占比达 ${Math.round(phyRatio * 100)}%，资产组合面临持续贬值压力。`);
      fallbackSuggestions.push('定期按季度或半年度重估车辆等大额实物残值，及时关注保险、维保成本与残值比。');
    }
    if (completenessScore < 80) {
      fallbackRisks.push(`有 ${assets.length - completeInfoCount} 项资产缺少购入日期或购入成本，影响折旧测算精度。`);
      fallbackSuggestions.push('建议补全各资产的初始购入日期与购置成本，便于长期追踪资产净值变动。');
    }
    if (fallbackRisks.length === 0) {
      fallbackRisks.push('当前资产台账整体结构平稳，暂无显著集中度风险。');
    }
    if (fallbackSuggestions.length === 0) {
      fallbackSuggestions.push('建议每半年结合市场行情复核一次资产估值，保持资产负债表准确更新。');
    }

    let source: 'ai' | 'fallback' = 'fallback';
    let healthScore = fallbackHealthScore;
    let healthLevel = scoreToLevel(fallbackHealthScore);
    let summary = `当前共纳管 ${assets.length} 项活跃资产，账面总估值 ¥${Math.round(currentTotalValue).toLocaleString()}，模型综合重估约 ¥${baselineReviews.reduce((s, r) => s + r.suggestedValue, 0).toLocaleString()}。`;
    let dimensions = [
      { key: 'balance', label: '结构均衡度', score: balanceScore, comment: `覆盖 ${activeTypes} 类资产，${activeTypes >= 3 ? '配置较为多元' : '品类相对集中'}。` },
      { key: 'liquidity', label: '流动性水平', score: liquidityScore, comment: `金融资产占比 ${Math.round(finRatio * 100)}%。` },
      { key: 'resilience', label: '抗贬值能力', score: resilienceScore, comment: `高折旧实物占比 ${Math.round(phyRatio * 100)}%。` },
      { key: 'completeness', label: '台账完整度', score: completenessScore, comment: `${completeInfoCount}/${assets.length} 项已录入成本与购入日期。` },
    ];
    let assetReviews = baselineReviews;
    let risks = fallbackRisks;
    let suggestions = fallbackSuggestions;

    const aiCfg = await getAiConfig();
    if (aiCfg.apiKey) {
      try {
        const systemPrompt = `你是资深中国家庭财富管理顾问与资产评估专家。
请基于用户提供的家庭当前资产台账、车辆档案及近 6 个月收支概览，给出专业、务实、不浮夸的资产组合综合评估报告，并对每项资产给出当前合理市场重估建议（整数元）。
严格输出纯 JSON，禁止 Markdown 代码块或任何额外文本：
{
  "healthScore": 72,
  "healthLevel": "结构良好",
  "summary": "80~140字综合诊断总结，直接指出核心亮点与主要短板",
  "dimensions": [
    { "key": "balance", "label": "结构均衡度", "score": 68, "comment": "25字以内客观评语" },
    { "key": "liquidity", "label": "流动性水平", "score": 60, "comment": "25字以内客观评语" },
    { "key": "resilience", "label": "抗贬值能力", "score": 70, "comment": "25字以内客观评语" },
    { "key": "completeness", "label": "台账完整度", "score": 80, "comment": "25字以内客观评语" }
  ],
  "assetReviews": [
    { "id": 1, "suggestedValue": 20000, "verdict": "估值合理", "reason": "40~70字简明估值理由" }
  ],
  "risks": ["具体风险点1", "具体风险点2"],
  "suggestions": ["可执行优化建议1", "可执行优化建议2"]
}`;
        const assetLines = baselineReviews
          .slice(0, 40)
          .map(
            (r) =>
              `- [ID:${r.id}] ${r.name} | 家庭:${r.familyName} | 类型:${r.assetType} | 账面估值:¥${r.currentValue} | 成本:${r.cost > 0 ? '¥' + r.cost : '未填'} | 模型基准:¥${r.suggestedValue}${r.matchedVehicle ? ` | 车辆:${r.matchedVehicle}` : ''}`
          )
          .join('\n');

        const userPrompt = `【当前家庭资产汇总】
- 评估范围：${familyId ? baselineReviews[0]?.familyName : '全平台活跃资产'}（共 ${assets.length} 项）
- 账面总估值：¥${Math.round(currentTotalValue).toLocaleString()}；购入总成本：¥${Math.round(totalCost).toLocaleString()}
- 分类分布：金融 ¥${Math.round(typeTotals.financial)} / 不动产 ¥${Math.round(typeTotals.real_estate)} / 实物 ¥${Math.round(typeTotals.physical)} / 其他 ¥${Math.round(typeTotals.other)}
- 近 6 个月收支参考：收入 ¥${Math.round(recentIncome).toLocaleString()}，支出 ¥${Math.round(recentExpense).toLocaleString()}

【资产逐项明细】
${assetLines}

请输出 JSON 评估报告。verdict 仅限使用「估值合理」「偏高估」「略低估」之一。`;

        const raw = await callChatCompletion({ system: systemPrompt, user: userPrompt, temperature: 0.3 });
        const parsed = parseLooseAdminJson<{
          healthScore?: number;
          healthLevel?: string;
          summary?: string;
          dimensions?: Array<{ key: string; label: string; score: number; comment: string }>;
          assetReviews?: Array<{ id: number; suggestedValue?: number; verdict?: string; reason?: string }>;
          risks?: string[];
          suggestions?: string[];
        }>(raw);

        if (parsed && typeof parsed.healthScore === 'number') {
          source = 'ai';
          healthScore = Math.max(0, Math.min(100, Math.round(parsed.healthScore)));
          healthLevel = parsed.healthLevel || scoreToLevel(healthScore);
          if (parsed.summary) summary = parsed.summary;
          if (Array.isArray(parsed.dimensions) && parsed.dimensions.length > 0) {
            dimensions = parsed.dimensions.slice(0, 4).map((d, idx) => ({
              key: d.key || dimensions[idx]?.key || `dim_${idx}`,
              label: d.label || dimensions[idx]?.label || '综合指标',
              score: Math.max(0, Math.min(100, Math.round(Number(d.score) || 0))),
              comment: String(d.comment || ''),
            }));
          }
          if (Array.isArray(parsed.assetReviews) && parsed.assetReviews.length > 0) {
            const aiMap = new Map(parsed.assetReviews.map((item) => [Number(item.id), item]));
            assetReviews = baselineReviews.map((base) => {
              const hit = aiMap.get(base.id);
              if (!hit) return base;
              const nextVal =
                typeof hit.suggestedValue === 'number' && hit.suggestedValue > 0
                  ? Math.round(hit.suggestedValue)
                  : base.suggestedValue;
              const delta = nextVal - base.currentValue;
              return {
                ...base,
                suggestedValue: nextVal,
                delta: Math.round(delta),
                verdict: hit.verdict || (Math.abs(delta) <= Math.max(500, base.currentValue * 0.05) ? '估值合理' : delta > 0 ? '略低估' : '偏高估'),
                reason: hit.reason || base.reason,
              };
            });
          }
          if (Array.isArray(parsed.risks) && parsed.risks.length > 0) {
            risks = parsed.risks.map(String).filter(Boolean).slice(0, 6);
          }
          if (Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
            suggestions = parsed.suggestions.map(String).filter(Boolean).slice(0, 6);
          }
        }
      } catch {
        // 大模型调用失败自动降级本地量化模型
      }
    }

    const estimatedTotalValue = assetReviews.reduce((s, r) => s + r.suggestedValue, 0);

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id ?? null,
      operatorName: req.admin?.username || 'admin',
      module: 'asset',
      action: 'ai_evaluate',
      description: `执行资产 AI 评估（范围: ${familyId ? baselineReviews[0]?.familyName : '全平台'}，共 ${assets.length} 项，来源: ${source === 'ai' ? aiCfg.model : '本地基准模型'}）`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(
      success({
        empty: false,
        source,
        model: source === 'ai' ? aiCfg.model : '本地量化基准模型',
        evaluatedAt: new Date().toISOString(),
        scopeLabel: familyId ? `${baselineReviews[0]?.familyName || '指定家庭'} (${assets.length} 项)` : `全平台活跃资产 (${assets.length} 项)`,
        currentTotalValue: Math.round(currentTotalValue),
        estimatedTotalValue: Math.round(estimatedTotalValue),
        totalCost: Math.round(totalCost),
        healthScore,
        healthLevel,
        summary,
        dimensions,
        assetReviews,
        risks,
        suggestions,
      })
    );
  })
);

// POST /api/admin/assets/apply-valuations - 批量应用 AI 评估建议估值并记录变动历史
router.post(
  '/assets/apply-valuations',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) throw new AppError(422, '请选择至少一项需要更新的资产');

    const nowIso = new Date().toISOString();
    let updatedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const item of items) {
        const id = Number(item.id);
        const nextVal = Number(item.value);
        if (!id || isNaN(nextVal) || nextVal < 0) continue;
        const asset = await tx.familyAsset.findUnique({ where: { id } });
        if (!asset) continue;
        const prevVal = asset.value;
        const nextValStr = String(Math.round(nextVal));
        if (prevVal === nextValStr) continue;

        await tx.familyAsset.update({
          where: { id },
          data: { value: nextValStr, updatedAt: nowIso },
        });
        await tx.assetChange.create({
          data: {
            assetId: id,
            userId: asset.userId,
            changeType: 'value_change',
            oldValue: JSON.stringify({ value: prevVal }),
            newValue: JSON.stringify({ value: nextValStr }),
            remark: item.reason ? `AI 估值校准：${String(item.reason).slice(0, 120)}` : '管理员后台 AI 资产评估同步更新',
            createdAt: nowIso,
          },
        });
        updatedCount++;
      }
    });

    if (updatedCount > 0) {
      await recordOperationLog({
        operatorType: 'admin',
        operatorId: req.admin?.id ?? null,
        operatorName: req.admin?.username || 'admin',
        module: 'asset',
        action: 'update',
        description: `批量应用 AI 资产估值建议，共校准 ${updatedCount} 项资产当前估值`,
        ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
        userAgent: (req.headers['user-agent'] as string) || null,
        status: 1,
      });
    }

    res.json(success({ updatedCount }));
  })
);
// POST /api/admin/assets
router.post(
  '/assets',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, name, assetType, value, cost, purchaseDate, location, description, userId, pics, ownerId } = req.body;
    if (!familyId || !name || !name.trim()) throw new AppError(422, 'familyId and name are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const creatorId = userId ? Number(userId) : family.ownerId;
    if (!creatorId) throw new AppError(422, '请指定添加人');
    const asset = await prisma.familyAsset.create({
      data: {
        familyId: Number(familyId),
        userId: creatorId,
        name: String(name).trim(),
        assetType: assetType || 'other',
        value: String(value ?? '0'),
        cost: cost != null ? String(cost) : null,
        purchaseDate: purchaseDate || null,
        location: location || null,
        description: description || null,
        pics: pics || null,
        ownerId: ownerId ? Number(ownerId) : null,
        status: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: asset.id }));
  })
);
// PUT /api/admin/assets/:id
router.put(
  '/assets/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, assetType, value, cost, purchaseDate, location, description, status, pics, ownerId } = req.body;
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
    if (pics !== undefined) data.pics = pics || null;
    if (ownerId !== undefined) data.ownerId = ownerId ? Number(ownerId) : null;
    if (status !== undefined) data.status = Number(status) === 1 ? 1 : 0;
    await prisma.familyAsset.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/assets/:id - 资产归档/彻底删除/恢复（含关联图片安全清理）
router.delete(
  '/assets/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const action = req.query.action as string;
    const isHard = req.query.hard === '1' || req.query.hard === 'true';

    const existing = await prisma.familyAsset.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Asset not found');

    if (action === 'restore') {
      await prisma.familyAsset.update({ where: { id }, data: { status: 1 } });
      res.json(success({ restored: true }));
      return;
    }

    if (isHard) {
      await prisma.familyAsset.delete({ where: { id } });
      let fileCleaned = false;
      const retainedFiles: string[] = [];
      if (existing.pics) {
        try {
          const pics = JSON.parse(existing.pics);
          if (Array.isArray(pics)) {
            for (const pic of pics) {
              const r = await safeDeleteDiskFile(pic, { table: 'FamilyAsset', id });
              if (r.deleted) fileCleaned = true;
              else if (r.reason === 'referenced') retainedFiles.push(r.message);
            }
          }
        } catch {
          const r = await safeDeleteDiskFile(existing.pics, { table: 'FamilyAsset', id });
          if (r.deleted) fileCleaned = true;
          else if (r.reason === 'referenced') retainedFiles.push(r.message);
        }
      }
      res.json(success({ hardDeleted: true, fileCleaned, retainedFiles }));
      return;
    }

    await prisma.familyAsset.update({ where: { id }, data: { status: 0 } });
    res.json(success({ archived: true }));
  })
);

// POST /api/admin/assets/batch-delete - 批量资产归档或批量彻底删除
router.post(
  '/assets/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids, hard } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    if (hard) {
      const assets = await prisma.familyAsset.findMany({ where: { id: { in: numIds } } });
      for (const a of assets) {
        await prisma.familyAsset.delete({ where: { id: a.id } });
        if (a.pics) {
          try {
            const pics = JSON.parse(a.pics);
            if (Array.isArray(pics)) {
              for (const pic of pics) await safeDeleteDiskFile(pic, { table: 'FamilyAsset', id: a.id });
            }
          } catch {
            await safeDeleteDiskFile(a.pics, { table: 'FamilyAsset', id: a.id });
          }
        }
      }
      res.json(success({ hardDeleted: true, count: numIds.length }));
      return;
    } else {
      await prisma.familyAsset.updateMany({ where: { id: { in: numIds } }, data: { status: 0 } });
      res.json(success({ archived: true, count: numIds.length }));
      return;
    }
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
// POST /api/admin/files - 创建证件/文件
router.post(
  '/files',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, name, category, fileUrl, tags, size, expiryDate, remark, isPrivate } = req.body;
    if (!familyId || !name || !fileUrl) throw new AppError(422, 'familyId, name and fileUrl are required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const file = await prisma.familyFile.create({
      data: {
        familyId: Number(familyId),
        userId: family.ownerId || 0,
        name: String(name).trim(),
        category: category || 'other',
        fileUrl: String(fileUrl).trim(),
        tags: tags || null,
        size: size ? Number(size) : null,
        expiryDate: expiryDate || null,
        remark: remark || null,
        isPrivate: Number(isPrivate) === 1 ? 1 : 0,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: file.id }));
  })
);
// PUT /api/admin/files/:id
router.put(
  '/files/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, category, remark, expiryDate, isPrivate, tags, fileUrl } = req.body;
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'File not found');
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (category !== undefined) data.category = category;
    if (fileUrl !== undefined) data.fileUrl = String(fileUrl).trim();
    if (tags !== undefined) data.tags = tags || null;
    if (remark !== undefined) data.remark = remark || null;
    if (expiryDate !== undefined) data.expiryDate = expiryDate || null;
    if (isPrivate !== undefined) data.isPrivate = Number(isPrivate) === 1 ? 1 : 0;
    await prisma.familyFile.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// POST /api/admin/files/check-refs - 检查物理文件引用情况
router.post(
  '/files/check-refs',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { url, excludeTable, excludeId } = req.body;
    if (!url) {
      res.json(success({ references: [] }));
      return;
    }
    const references = await findFileReferences(
      url,
      excludeTable && excludeId ? { table: excludeTable, id: Number(excludeId) } : undefined
    );
    res.json(success({ references }));
  })
);

// DELETE /api/admin/files/:id - 删除证件文件（含磁盘文件引用安全检测与清理）
router.delete(
  '/files/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyFile.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'File not found');
    await prisma.familyFile.delete({ where: { id } });

    // 智能清理磁盘物理文件
    const fileResult = await safeDeleteDiskFile(existing.fileUrl, { table: 'FamilyFile', id });
    res.json(
      success({
        success: true,
        fileCleaned: fileResult.deleted,
        fileMessage: fileResult.message,
        references: fileResult.references,
      })
    );
  })
);

// POST /api/admin/files/batch-delete - 批量删除证件文件
router.post(
  '/files/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const files = await prisma.familyFile.findMany({ where: { id: { in: ids.map(Number) } } });
    let cleanedFilesCount = 0;
    const retainedFiles: { name: string; message: string; references: any[] }[] = [];

    for (const f of files) {
      await prisma.familyFile.delete({ where: { id: f.id } });
      const cleanup = await safeDeleteDiskFile(f.fileUrl, { table: 'FamilyFile', id: f.id });
      if (cleanup.deleted) {
        cleanedFilesCount++;
      } else if (cleanup.reason === 'referenced') {
        retainedFiles.push({ name: f.name, message: cleanup.message, references: cleanup.references });
      }
    }

    res.json(
      success({
        success: true,
        deletedCount: files.length,
        cleanedFilesCount,
        retainedFiles,
      })
    );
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
// DELETE /api/admin/biographies/:id? - 单条或批量删除章节
router.delete(
  ['/biographies', '/biographies/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.biography.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/biographies/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.biography.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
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
// DELETE /api/admin/rewards/rules/:id? - 单条或批量删除积分规则
router.delete(
  ['/rewards/rules', '/rewards/rules/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    await prisma.$transaction(async (tx) => {
      await tx.rewardRecord.updateMany({ where: { ruleId: { in: ids } }, data: { ruleId: null } });
      await tx.rewardRule.deleteMany({ where: { id: { in: ids } } });
    });
    res.json(success({ success: true, count: ids.length }));
  })
);
router.post(
  '/rewards/rules/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    await prisma.$transaction(async (tx) => {
      await tx.rewardRecord.updateMany({ where: { ruleId: { in: ids } }, data: { ruleId: null } });
      await tx.rewardRule.deleteMany({ where: { id: { in: ids } } });
    });
    res.json(success({ success: true, count: ids.length }));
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
    const keyword = (req.query.keyword as string) || '';
    const where: Record<string, unknown> = {};
    if (familyId) where.familyId = familyId;
    if (status !== undefined && !isNaN(status)) where.status = status;
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { remark: { contains: keyword } },
      ];
    }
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
// DELETE /api/admin/rewards/records/:id? - 单条或批量删除积分流水
router.delete(
  ['/rewards/records', '/rewards/records/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.rewardRecord.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/rewards/records/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.rewardRecord.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);

// ═══ 车辆 / 健康 / 保险箱 ═══
// GET /api/admin/vehicles - 车辆实体列表（含全量车辆与资产详情）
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
    const statYear = String(new Date().getFullYear());
    const [fuelG, expG, yearFuels, yearExps, assets] = await Promise.all([
      prisma.fuelRecord.groupBy({ by: ['entityId'], _count: { entityId: true }, where: { entityId: { in: ids } } }),
      prisma.vehicleExpense.groupBy({ by: ['entityId'], _count: { entityId: true }, where: { entityId: { in: ids } } }),
      prisma.fuelRecord.findMany({
        where: { entityId: { in: ids }, fuelDate: { startsWith: `${statYear}-` } },
        select: { entityId: true, actualAmount: true },
      }),
      prisma.vehicleExpense.findMany({
        where: { entityId: { in: ids }, expenseDate: { startsWith: `${statYear}-` } },
        select: { entityId: true, amount: true },
      }),
      prisma.familyAsset.findMany({ where: { assetType: 'physical', description: { contains: '(entityId:' } } }),
    ]);
    const fuelMap = new Map(fuelG.map(f => [f.entityId, f._count.entityId]));
    const expMap = new Map(expG.map(e => [e.entityId, e._count.entityId]));
    const yearFuelMap = new Map<number, number>();
    for (const f of yearFuels) {
      const amt = parseFloat(String(f.actualAmount || '0')) || 0;
      yearFuelMap.set(f.entityId, (yearFuelMap.get(f.entityId) || 0) + amt);
    }
    const yearExpMap = new Map<number, number>();
    for (const e of yearExps) {
      const amt = parseFloat(String(e.amount || '0')) || 0;
      yearExpMap.set(e.entityId, (yearExpMap.get(e.entityId) || 0) + amt);
    }
    res.json(
      success({
        total,
        page,
        size,
        items: items.map(v => {
          const asset = assets.find(a => a.description?.includes(`(entityId: ${v.id})`));
          const d = v.vehicleDetail;
          const yearFuelAmount = Math.round((yearFuelMap.get(v.id) || 0) * 100) / 100;
          const yearExpenseAmount = Math.round((yearExpMap.get(v.id) || 0) * 100) / 100;
          const yearTotalCost = Math.round((yearFuelAmount + yearExpenseAmount) * 100) / 100;
          return {
            id: v.id,
            familyId: v.familyId,
            familyName: v.family.name,
            name: v.name,
            status: v.status,
            icon: v.icon,
            ownerId: v.ownerId,
            brand: d?.brand || '',
            series: d?.series || '',
            modelYear: d?.modelYear || '',
            model: d?.model || '',
            plate: d?.plate || '',
            currentMileage: d?.currentMileage ?? 0,
            fuelType: d?.fuelType || '92#',
            defaultPrice: d?.defaultPrice || '0',
            purchaseDate: d?.purchaseDate || null,
            purchaseAmount: d?.purchaseAmount || null,
            vin: d?.vin || null,
            insuranceExpiry: d?.insuranceExpiry || null,
            inspectionExpiry: d?.inspectionExpiry || null,
            assetId: asset?.id ?? null,
            value: asset?.value ?? '0',
            cost: asset?.cost ?? null,
            pics: asset?.pics ?? null,
            fuelCount: fuelMap.get(v.id) || 0,
            expenseCount: expMap.get(v.id) || 0,
            statYear,
            yearFuelAmount,
            yearExpenseAmount,
            yearTotalCost,
          };
        }),
      })
    );
  })
);
// POST /api/admin/vehicles - 创建车辆（同时关联创建 VehicleDetail 与 FamilyAsset）
router.post(
  '/vehicles',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const {
      familyId,
      name,
      plate = '',
      brand = '',
      series = '',
      modelYear = '',
      model = '',
      purchaseDate,
      purchaseAmount,
      currentMileage = 0,
      fuelType = '92#',
      defaultPrice = '0',
      vin,
      insuranceExpiry,
      inspectionExpiry,
      value,
      cost,
      pics,
      ownerId,
    } = req.body;
    if (!familyId) throw new AppError(422, 'familyId is required');
    const family = await prisma.familyGroup.findUnique({ where: { id: Number(familyId) } });
    if (!family) throw new AppError(404, 'Family not found');
    const vehicleName = (name && String(name).trim()) || (plate && String(plate).trim()) || `${brand} ${series}`.trim() || '新车辆';
    const nowIso = new Date().toISOString();
    const finalIcon = pics ? pics.split(',')[0] : 'car';
    const creatorId = ownerId ? Number(ownerId) : family.ownerId || 0;

    const result = await prisma.$transaction(async (tx) => {
      const entity = await tx.entity.create({
        data: {
          familyId: Number(familyId),
          type: 'vehicle',
          name: vehicleName,
          icon: finalIcon,
          ownerId: creatorId || null,
          status: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });

      await tx.vehicleDetail.create({
        data: {
          entityId: entity.id,
          brand: String(brand || ''),
          series: String(series || ''),
          modelYear: String(modelYear || ''),
          model: String(model || ''),
          plate: String(plate || '').trim(),
          purchaseDate: purchaseDate || null,
          purchaseAmount: purchaseAmount ? String(purchaseAmount) : null,
          currentMileage: Number(currentMileage) || 0,
          fuelType: String(fuelType || '92#'),
          defaultPrice: String(defaultPrice || '0'),
          vin: vin ? String(vin) : null,
          insuranceExpiry: insuranceExpiry || null,
          inspectionExpiry: inspectionExpiry || null,
        },
      });

      await tx.familyAsset.create({
        data: {
          familyId: Number(familyId),
          userId: creatorId,
          name: vehicleName,
          assetType: 'physical',
          value: value !== undefined ? String(value) : (purchaseAmount ? String(purchaseAmount) : '0'),
          cost: cost !== undefined ? (cost ? String(cost) : null) : (purchaseAmount ? String(purchaseAmount) : null),
          purchaseDate: purchaseDate || null,
          ownerId: creatorId || null,
          pics: pics || null,
          description: `添加车辆自动生成 (entityId: ${entity.id})`,
          status: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });

      return entity.id;
    });
    res.json(success({ id: result }));
  })
);
// PUT /api/admin/vehicles/:id - 更新车辆（同步更新 VehicleDetail 与 FamilyAsset）
router.put(
  '/vehicles/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const {
      name,
      plate,
      brand,
      series,
      modelYear,
      model,
      purchaseDate,
      purchaseAmount,
      currentMileage,
      fuelType,
      defaultPrice,
      vin,
      insuranceExpiry,
      inspectionExpiry,
      value,
      cost,
      pics,
      ownerId,
      status,
    } = req.body;
    const existing = await prisma.entity.findUnique({ where: { id }, include: { vehicleDetail: true } });
    if (!existing) throw new AppError(404, 'Vehicle not found');

    const detailUpdate: Record<string, unknown> = {};
    if (brand !== undefined) detailUpdate.brand = String(brand);
    if (series !== undefined) detailUpdate.series = String(series);
    if (modelYear !== undefined) detailUpdate.modelYear = String(modelYear);
    if (model !== undefined) detailUpdate.model = String(model);
    if (plate !== undefined) detailUpdate.plate = String(plate).trim();
    if (purchaseDate !== undefined) detailUpdate.purchaseDate = purchaseDate || null;
    if (purchaseAmount !== undefined) detailUpdate.purchaseAmount = purchaseAmount ? String(purchaseAmount) : null;
    if (currentMileage !== undefined) detailUpdate.currentMileage = Number(currentMileage) || 0;
    if (fuelType !== undefined) detailUpdate.fuelType = String(fuelType);
    if (defaultPrice !== undefined) detailUpdate.defaultPrice = String(defaultPrice);
    if (vin !== undefined) detailUpdate.vin = vin ? String(vin) : null;
    if (insuranceExpiry !== undefined) detailUpdate.insuranceExpiry = insuranceExpiry || null;
    if (inspectionExpiry !== undefined) detailUpdate.inspectionExpiry = inspectionExpiry || null;

    const entityUpdate: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (name !== undefined && String(name).trim()) entityUpdate.name = String(name).trim();
    else if (plate !== undefined || brand !== undefined || series !== undefined) {
      const p = plate ?? existing.vehicleDetail?.plate;
      const b = brand ?? existing.vehicleDetail?.brand;
      const s = series ?? existing.vehicleDetail?.series;
      entityUpdate.name = p || `${b} ${s}`.trim() || '车辆';
    }
    if (status !== undefined) entityUpdate.status = Number(status) === 1 ? 1 : 0;
    if (ownerId !== undefined) entityUpdate.ownerId = ownerId ? Number(ownerId) : null;
    if (pics !== undefined && pics !== null) {
      entityUpdate.icon = pics ? pics.split(',')[0] : 'car';
    }

    await prisma.$transaction(async (tx) => {
      if (existing.vehicleDetail) {
        if (Object.keys(detailUpdate).length > 0) {
          await tx.vehicleDetail.update({ where: { entityId: id }, data: detailUpdate });
        }
      } else {
        await tx.vehicleDetail.create({ data: { entityId: id, plate: String(plate || '').trim(), ...detailUpdate } });
      }
      await tx.entity.update({ where: { id }, data: entityUpdate });

      // 同步更新实物资产
      const assetDescPattern = `(entityId: ${id})`;
      const matchedAsset = await tx.familyAsset.findFirst({
        where: { familyId: existing.familyId, assetType: 'physical', description: { contains: assetDescPattern } },
      });
      const finalName = entityUpdate.name ? String(entityUpdate.name) : existing.name;
      if (matchedAsset) {
        await tx.familyAsset.update({
          where: { id: matchedAsset.id },
          data: {
            name: finalName,
            value: value !== undefined ? String(value) : undefined,
            cost: cost !== undefined ? (cost ? String(cost) : null) : undefined,
            pics: pics !== undefined ? pics : undefined,
            purchaseDate: purchaseDate !== undefined ? (purchaseDate || null) : undefined,
            ownerId: ownerId !== undefined ? (ownerId ? Number(ownerId) : null) : undefined,
            updatedAt: new Date().toISOString(),
          },
        });
      }
    });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/vehicles/:id - 删除/归档车辆（支持 ?hard=1 彻底删除, ?action=restore 恢复）
router.delete(
  '/vehicles/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const action = req.query.action as string;
    const isHard = req.query.hard === '1' || req.query.hard === 'true';

    const existing = await prisma.entity.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Vehicle not found');

    if (action === 'restore') {
      await prisma.entity.update({ where: { id }, data: { status: 1 } });
      await prisma.familyAsset.updateMany({
        where: { description: { contains: `(entityId: ${id})` } },
        data: { status: 1 },
      });
      res.json(success({ restored: true }));
      return;
    }

    if (isHard) {
      // 查找关联的资产记录以提取图片
      const asset = await prisma.familyAsset.findFirst({
        where: { description: { contains: `(entityId: ${id})` } },
      });
      if (asset?.pics) {
        try {
          const pics = JSON.parse(asset.pics);
          if (Array.isArray(pics)) {
            for (const pic of pics) {
              await safeDeleteDiskFile(pic, { table: 'FamilyAsset', id: asset.id });
            }
          }
        } catch {
          await safeDeleteDiskFile(asset.pics, { table: 'FamilyAsset', id: asset.id });
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.vehicleDetail.deleteMany({ where: { entityId: id } });
        await tx.fuelRecord.deleteMany({ where: { entityId: id } });
        await tx.vehicleExpense.deleteMany({ where: { entityId: id } });
        await tx.vehicleLog.deleteMany({ where: { entityId: id } });
        await tx.accountingRecord.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.familyTodo.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.notification.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.familyLog.updateMany({ where: { entityId: id }, data: { entityId: null } });
        await tx.entityRelation.deleteMany({ where: { OR: [{ sourceEntityId: id }, { targetEntityId: id }] } });
        await tx.familyAsset.deleteMany({ where: { description: { contains: `(entityId: ${id})` } } });
        await tx.entity.delete({ where: { id } });
      });

      res.json(success({ hardDeleted: true }));
      return;
    }

    await prisma.entity.update({ where: { id }, data: { status: 0 } });
    await prisma.familyAsset.updateMany({
      where: { description: { contains: `(entityId: ${id})` } },
      data: { status: 0 },
    });
    res.json(success({ archived: true }));
  })
);

// POST /api/admin/vehicles/batch-delete - 批量归档或批量彻底删除车辆
router.post(
  '/vehicles/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids, hard } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    if (hard) {
      for (const id of numIds) {
        const asset = await prisma.familyAsset.findFirst({
          where: { description: { contains: `(entityId: ${id})` } },
        });
        if (asset?.pics) {
          try {
            const pics = JSON.parse(asset.pics);
            if (Array.isArray(pics)) {
              for (const pic of pics) await safeDeleteDiskFile(pic, { table: 'FamilyAsset', id: asset.id });
            }
          } catch {
            await safeDeleteDiskFile(asset.pics, { table: 'FamilyAsset', id: asset.id });
          }
        }
        await prisma.$transaction(async (tx) => {
          await tx.vehicleDetail.deleteMany({ where: { entityId: id } });
          await tx.fuelRecord.deleteMany({ where: { entityId: id } });
          await tx.vehicleExpense.deleteMany({ where: { entityId: id } });
          await tx.vehicleLog.deleteMany({ where: { entityId: id } });
          await tx.accountingRecord.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.familyTodo.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.notification.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.familyLog.updateMany({ where: { entityId: id }, data: { entityId: null } });
          await tx.entityRelation.deleteMany({ where: { OR: [{ sourceEntityId: id }, { targetEntityId: id }] } });
          await tx.familyAsset.deleteMany({ where: { description: { contains: `(entityId: ${id})` } } });
          await tx.entity.delete({ where: { id } });
        });
      }
      res.json(success({ hardDeleted: true, count: numIds.length }));
      return;
    } else {
      await prisma.entity.updateMany({ where: { id: { in: numIds } }, data: { status: 0 } });
      await prisma.familyAsset.updateMany({
        where: { OR: numIds.map(id => ({ description: { contains: `(entityId: ${id})` } })) },
        data: { status: 0 },
      });
      res.json(success({ archived: true, count: numIds.length }));
      return;
    }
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
    const keyword = (req.query.keyword as string) || '';
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    if (keyword) {
      where.OR = [
        { station: { contains: keyword } },
        { remark: { contains: keyword } },
      ];
    }
    const [total, items] = await Promise.all([
      prisma.fuelRecord.count({ where }),
      prisma.fuelRecord.findMany({ where, orderBy: { fuelDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(f => ({
      id: f.id,
      entityId: f.entityId,
      vehicleName: f.entity?.name || '',
      familyId: f.familyId,
      familyName: f.family.name,
      fuelDate: f.fuelDate,
      mileage: f.mileage,
      unitPrice: f.unitPrice,
      pricePerUnit: f.unitPrice,
      volume: f.volume,
      liters: f.volume,
      actualAmount: f.actualAmount,
      station: f.station,
      remark: f.remark,
      note: f.remark,
    })) }));
  })
);
// PUT /api/admin/fuel/:id - 编辑加油记录
router.put(
  '/fuel/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { fuelDate, mileage, unitPrice, volume, actualAmount, station, remark, liters, pricePerUnit, note } = req.body;
    const existing = await prisma.fuelRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Fuel record not found');
    const data: Record<string, unknown> = {};
    if (fuelDate !== undefined) data.fuelDate = fuelDate;
    if (mileage !== undefined) data.mileage = Number(mileage);
    const effectiveUnitPrice = unitPrice !== undefined ? unitPrice : pricePerUnit;
    const effectiveVolume = volume !== undefined ? volume : liters;
    const effectiveRemark = remark !== undefined ? remark : note;
    if (effectiveUnitPrice !== undefined) data.unitPrice = String(effectiveUnitPrice);
    if (effectiveVolume !== undefined) data.volume = String(effectiveVolume);
    if (actualAmount !== undefined) data.actualAmount = String(actualAmount);
    if (station !== undefined) data.station = station ? String(station) : null;
    if (effectiveRemark !== undefined) data.remark = effectiveRemark ? String(effectiveRemark) : null;
    await prisma.fuelRecord.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/fuel/:id? - 单条或批量删除加油记录
router.delete(
  ['/fuel', '/fuel/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.fuelRecord.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/fuel/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.fuelRecord.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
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
// POST /api/admin/health/metrics/batch-delete - 批量删除健康指标
router.post(
  '/health/metrics/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length) {
      throw new AppError(400, 'ids must be a non-empty array');
    }
    const numIds = ids.map(Number);
    await prisma.healthMetric.deleteMany({ where: { id: { in: numIds } } });
    res.json(success({ success: true, count: numIds.length }));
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
    res.json(success(items.map(p => ({ id: p.id, entityId: p.entityId, entityName: p.entity?.name || '', familyId: p.familyId, familyName: p.family.name, bloodType: p.bloodType, allergies: p.allergies, chronicConditions: p.chronicConditions, medicationInfo: p.medicationInfo, notes: p.notes }))));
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
    res.json(success(items.map(m => ({ id: m.id, entityId: m.entityId, entityName: m.entity?.name || '', familyId: m.familyId, familyName: m.family.name, name: m.name, dosage: m.dosage, schedule: m.schedule, startDate: m.startDate, endDate: m.endDate, note: m.note }))));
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
// DELETE /api/admin/secrets/:id? - 单条或批量删除保险箱
router.delete(
  ['/secrets', '/secrets/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.secret.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/secrets/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.secret.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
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
    const keyword = (req.query.keyword as string) || '';
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    if (expenseType) where.expenseType = expenseType;
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { description: { contains: keyword } },
      ];
    }
    const [total, items] = await Promise.all([
      prisma.vehicleExpense.count({ where }),
      prisma.vehicleExpense.findMany({ where, orderBy: { expenseDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(e => ({ id: e.id, entityId: e.entityId, vehicleName: e.entity?.name || '', familyId: e.familyId, familyName: e.family.name, expenseType: e.expenseType, expenseDate: e.expenseDate, amount: e.amount, title: e.title, description: e.description, mileage: e.mileage, parts: e.parts, pics: e.pics, accountingRecordId: e.accountingRecordId })) }));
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
// DELETE /api/admin/vehicle-expenses/:id? - 单条或批量删除车辆费用
router.delete(
  ['/vehicle-expenses', '/vehicle-expenses/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.vehicleExpense.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/vehicle-expenses/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.vehicleExpense.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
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
    const keyword = (req.query.keyword as string) || '';
    const where: Record<string, unknown> = {};
    if (vehicleId) where.entityId = vehicleId;
    if (familyId) where.familyId = familyId;
    if (logType) where.logType = logType;
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { content: { contains: keyword } },
      ];
    }
    const [total, items] = await Promise.all([
      prisma.vehicleLog.count({ where }),
      prisma.vehicleLog.findMany({ where, orderBy: { logDate: 'desc' }, skip: (page - 1) * size, take: size, include: { entity: { select: { name: true } }, family: { select: { name: true } } } }),
    ]);
    res.json(success({ total, page, size, items: items.map(l => ({ id: l.id, entityId: l.entityId, vehicleName: l.entity?.name || '', familyId: l.familyId, familyName: l.family.name, logType: l.logType, logDate: l.logDate, title: l.title, content: l.content, mileage: l.mileage, pics: l.pics, meta: l.meta })) }));
  })
);
// POST /api/admin/vehicle-logs
router.post(
  '/vehicle-logs',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { vehicleId, logType, logDate, title, content, mileage, pics, meta } = req.body;
    if (!vehicleId || !title || !title.trim()) throw new AppError(422, 'vehicleId and title are required');
    const entity = await prisma.entity.findFirst({ where: { id: Number(vehicleId), type: 'vehicle' } });
    if (!entity) throw new AppError(404, 'Vehicle not found');
    const family = await prisma.familyGroup.findUnique({ where: { id: entity.familyId } });
    const creatorId = family?.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const log = await prisma.vehicleLog.create({
      data: {
        entityId: Number(vehicleId), familyId: entity.familyId, userId: creatorId,
        logType: logType || 'custom', logDate: logDate || new Date().toISOString().slice(0, 10),
        title: String(title).trim(), content: content || null, mileage: mileage != null ? Number(mileage) : null,
        pics: Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null),
        meta: meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null,
        createdAt: new Date().toISOString()
      }
    });
    res.json(success({ id: log.id }));
  })
);
// PUT /api/admin/vehicle-logs/:id
router.put(
  '/vehicle-logs/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { logType, logDate, title, content, mileage, pics, meta } = req.body;
    const existing = await prisma.vehicleLog.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Log not found');
    const data: Record<string, unknown> = {};
    if (logType !== undefined) data.logType = logType;
    if (logDate !== undefined) data.logDate = logDate;
    if (title !== undefined) data.title = String(title).trim();
    if (content !== undefined) data.content = content || null;
    if (mileage !== undefined) data.mileage = mileage != null ? Number(mileage) : null;
    if (pics !== undefined) data.pics = Array.isArray(pics) ? (pics.length ? pics.join(',') : null) : (typeof pics === 'string' ? (pics.trim() || null) : null);
    if (meta !== undefined) data.meta = meta ? (typeof meta === 'string' ? meta : JSON.stringify(meta)) : null;
    await prisma.vehicleLog.update({ where: { id }, data });
    res.json(success({ id }));
  })
);
// DELETE /api/admin/vehicle-logs/:id? - 单条或批量删除车辆日志
router.delete(
  ['/vehicle-logs', '/vehicle-logs/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = req.params.id.split(',').map(Number).filter(Boolean);
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map(Number).filter(Boolean);
    } else if (req.query.ids) {
      ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
    }
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID');
    const result = await prisma.vehicleLog.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);
router.post(
  '/vehicle-logs/batch-delete',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (!ids.length) throw new AppError(422, '请提供要删除的 ID 数组');
    const result = await prisma.vehicleLog.deleteMany({ where: { id: { in: ids } } });
    res.json(success({ success: true, count: result.count }));
  })
);

// POST /api/admin/fuel - 新增加油记录
router.post(
  '/fuel',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { vehicleId, fuelDate, mileage, unitPrice, volume, actualAmount, station, remark, liters, pricePerUnit, note } = req.body;
    if (!vehicleId || !fuelDate) throw new AppError(422, 'vehicleId and fuelDate are required');
    const entity = await prisma.entity.findFirst({ where: { id: Number(vehicleId), type: 'vehicle' } });
    if (!entity) throw new AppError(404, 'Vehicle not found');
    const family = await prisma.familyGroup.findUnique({ where: { id: entity.familyId } });
    const creatorId = family?.ownerId || 0;
    if (!creatorId) throw new AppError(422, '该家庭无有效创建人');
    const effectiveUnitPrice = unitPrice !== undefined ? unitPrice : (pricePerUnit ?? '0');
    const effectiveVolume = volume !== undefined ? volume : (liters ?? '0');
    const effectiveRemark = remark !== undefined ? remark : (note || null);
    const record = await prisma.fuelRecord.create({
      data: {
        entityId: Number(vehicleId),
        familyId: entity.familyId,
        userId: creatorId,
        fuelDate: String(fuelDate),
        fuelTime: '00:00',
        mileage: Number(mileage) || 0,
        unitPrice: String(effectiveUnitPrice),
        volume: String(effectiveVolume),
        actualAmount: String(actualAmount ?? '0'),
        station: station || null,
        remark: effectiveRemark,
        createdAt: new Date().toISOString()
      }
    });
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
// PUT /api/admin/health/profiles/:entityId - 更新/新建健康档案
router.put(
  '/health/profiles/:entityId',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const entityId = parseInt(req.params.entityId);
    const { familyId, bloodType, allergies, chronicConditions, medicationInfo, notes } = req.body;
    const entity = await prisma.entity.findUnique({ where: { id: entityId } });
    if (!entity) throw new AppError(404, 'Entity not found');
    const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (bloodType !== undefined) data.bloodType = bloodType || null;
    if (allergies !== undefined) data.allergies = allergies || null;
    if (chronicConditions !== undefined) data.chronicConditions = chronicConditions || null;
    if (medicationInfo !== undefined) data.medicationInfo = medicationInfo || null;
    if (notes !== undefined) data.notes = notes || null;
    const profile = await prisma.healthProfile.upsert({ where: { entityId }, update: data, create: { familyId: Number(familyId || entity.familyId), entityId, ...data } });
    res.json(success({ id: profile.id }));
  })
);
// POST /api/admin/health/medications - 新增用药提醒
router.post(
  '/health/medications',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, entityId, name, dosage, schedule, startDate, endDate, note } = req.body;
    if (!familyId || !entityId || !name || !name.trim()) throw new AppError(422, 'familyId, entityId, name are required');
    const med = await prisma.medicationReminder.create({
      data: {
        familyId: Number(familyId), entityId: Number(entityId), name: String(name).trim(),
        dosage: dosage || null, schedule: schedule ? (typeof schedule === 'string' ? schedule : JSON.stringify(schedule)) : null,
        startDate: startDate || null, endDate: endDate || null, note: note || null, createdAt: new Date().toISOString()
      }
    });
    res.json(success({ id: med.id }));
  })
);
// PUT /api/admin/health/medications/:id
router.put(
  '/health/medications/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const { name, dosage, schedule, startDate, endDate, note } = req.body;
    const existing = await prisma.medicationReminder.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Medication not found');
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (dosage !== undefined) data.dosage = dosage || null;
    if (schedule !== undefined) data.schedule = schedule ? (typeof schedule === 'string' ? schedule : JSON.stringify(schedule)) : null;
    if (startDate !== undefined) data.startDate = startDate || null;
    if (endDate !== undefined) data.endDate = endDate || null;
    if (note !== undefined) data.note = note || null;
    await prisma.medicationReminder.update({ where: { id }, data });
    res.json(success({ id }));
  })
);

// ============================================================
// 系统全局操作审计日志 (Operation Logs)
// ============================================================

// GET /api/admin/logs - 分页查询操作审计日志
router.get(
  '/logs',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';
    const module = (req.query.module as string) || '';
    const action = (req.query.action as string) || '';
    const operatorType = (req.query.operatorType as string) || '';
    const startDate = (req.query.startDate as string) || '';
    const endDate = (req.query.endDate as string) || '';
    const status = req.query.status !== undefined && req.query.status !== '' ? parseInt(req.query.status as string) : undefined;

    const result = await queryOperationLogs({
      page,
      size,
      keyword,
      module,
      action,
      operatorType,
      startDate,
      endDate,
      status,
    });

    res.json(success(result));
  })
);

// POST /api/admin/logs/clear - 清理历史日志
router.post(
  '/logs/clear',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const days = parseInt(req.body.days) || 90;
    const deletedCount = await clearOldOperationLogs(days);

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'system',
      action: 'clear',
      description: `清理了 ${days} 天前的历史操作审计日志，共清理 ${deletedCount} 条记录`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ deletedCount }));
  })
);

// ============================================================
// 智惠采买管理 (Receipts & Price Comparison)
// ============================================================

// GET /api/admin/receipts - 小票凭证列表
router.get(
  '/receipts',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const keyword = (req.query.keyword as string) || '';
    const startDate = (req.query.startDate as string) || '';
    const endDate = (req.query.endDate as string) || '';

    const where: any = {};
    if (familyId) where.familyId = familyId;
    if (keyword) where.storeName = { contains: keyword.trim() };
    if (startDate || endDate) {
      where.purchaseDate = {};
      if (startDate) where.purchaseDate.gte = startDate;
      if (endDate) where.purchaseDate.lte = endDate;
    }

    const [total, items] = await Promise.all([
      prisma.receipt.count({ where }),
      prisma.receipt.findMany({
        where,
        include: {
          family: { select: { id: true, name: true } },
          user: { select: { id: true, nickname: true, phone: true } },
          items: { select: { id: true } },
        },
        orderBy: { purchaseDate: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    const formatted = items.map((r) => ({
      id: r.id,
      familyId: r.familyId,
      familyName: r.family?.name || '家庭',
      userId: r.userId,
      userName: r.user?.nickname || r.user?.phone || '成员',
      storeName: r.storeName,
      purchaseDate: r.purchaseDate,
      totalAmount: r.totalAmount,
      imageUrl: r.imageUrl,
      remark: r.remark,
      itemCount: r.items.length,
      createdAt: r.createdAt,
    }));

    res.json(success({ total, page, size, items: formatted }));
  })
);

// GET /api/admin/receipts/:id - 查看小票及明细商品
router.get(
  '/receipts/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const receipt = await prisma.receipt.findUnique({
      where: { id },
      include: {
        family: { select: { id: true, name: true } },
        user: { select: { id: true, nickname: true, phone: true } },
        items: true,
      },
    });
    if (!receipt) throw new AppError(404, 'Receipt not found');
    res.json(success(receipt));
  })
);

// DELETE /api/admin/receipts/:id - 删除小票
router.delete(
  '/receipts/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.receipt.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Receipt not found');

    await prisma.receipt.delete({ where: { id } });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'receipts',
      action: 'delete',
      description: `管理员删除了采买小票【${existing.storeName} - ¥${existing.totalAmount}】`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ deletedId: id }));
  })
);

// GET /api/admin/receipt-items - 全局商品比价大盘数据
router.get(
  '/receipt-items',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const keyword = (req.query.keyword as string) || '';

    const where: any = {};
    if (keyword) {
      const kw = keyword.trim();
      where.OR = [
        { name: { contains: kw } },
        { standardName: { contains: kw } },
        { storeName: { contains: kw } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.receiptItem.count({ where }),
      prisma.receiptItem.findMany({
        where,
        orderBy: { purchaseDate: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    res.json(success({ total, page, size, items }));
  })
);

// ============================================================
// 灵感厨房管理 (Pantry Ingredients & Recipes)
// ============================================================

// GET /api/admin/pantry - 在库食材列表
router.get(
  '/pantry',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const category = (req.query.category as string) || '';
    const keyword = (req.query.keyword as string) || '';
    const status = req.query.status !== undefined && req.query.status !== '' ? parseInt(req.query.status as string) : undefined;

    const where: any = {};
    if (familyId) where.familyId = familyId;
    if (category && category !== 'all') where.category = category;
    if (status !== undefined) where.status = status;
    if (keyword) where.name = { contains: keyword.trim() };

    const [total, items] = await Promise.all([
      prisma.pantryIngredient.count({ where }),
      prisma.pantryIngredient.findMany({
        where,
        include: {
          family: { select: { id: true, name: true } },
          user: { select: { id: true, nickname: true, phone: true } },
        },
        orderBy: [{ expireDate: 'asc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const enriched = items.map((item) => {
      const exp = new Date(item.expireDate);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      let urgency = 'fresh';
      if (daysLeft < 0) urgency = 'expired';
      else if (daysLeft <= 3) urgency = 'urgent';
      else if (daysLeft <= 7) urgency = 'warning';

      return {
        ...item,
        familyName: item.family?.name || '家庭',
        userName: item.user?.nickname || item.user?.phone || '成员',
        daysLeft,
        urgency,
      };
    });

    res.json(success({ total, page, size, items: enriched }));
  })
);

// DELETE /api/admin/pantry/:id - 删除食材
router.delete(
  '/pantry/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.pantryIngredient.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Ingredient not found');

    await prisma.pantryIngredient.delete({ where: { id } });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'kitchen',
      action: 'delete',
      description: `管理员删除了在库食材【${existing.name}】`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ deletedId: id }));
  })
);

// GET /api/admin/recipes - 家庭食谱库列表
router.get(
  '/recipes',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const size = Math.min(parseInt(req.query.size as string) || 20, 100);
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const source = (req.query.source as string) || '';
    const keyword = (req.query.keyword as string) || '';

    const where: any = {};
    if (familyId) where.familyId = familyId;
    if (source && source !== 'all') where.source = source;
    if (keyword) where.title = { contains: keyword.trim() };

    const [total, items] = await Promise.all([
      prisma.familyRecipe.count({ where }),
      prisma.familyRecipe.findMany({
        where,
        include: {
          family: { select: { id: true, name: true } },
          creator: { select: { id: true, nickname: true, phone: true } },
        },
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
    ]);

    const formatted = items.map((r) => {
      let parsedTags: string[] = [];
      let parsedIngredients: any[] = [];
      let parsedSteps: any[] = [];
      try { parsedTags = r.tags ? JSON.parse(r.tags) : []; } catch {}
      try { parsedIngredients = r.ingredients ? JSON.parse(r.ingredients) : []; } catch {}
      try { parsedSteps = r.steps ? JSON.parse(r.steps) : []; } catch {}

      return {
        ...r,
        tags: parsedTags,
        ingredients: parsedIngredients,
        steps: parsedSteps,
        familyName: r.family?.name || '家庭',
        creatorName: r.creator?.nickname || r.creator?.phone || '成员',
      };
    });

    res.json(success({ total, page, size, items: formatted }));
  })
);

// DELETE /api/admin/recipes/:id - 删除菜谱
router.delete(
  '/recipes/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.familyRecipe.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Recipe not found');

    await prisma.familyRecipe.delete({ where: { id } });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'kitchen',
      action: 'delete',
      description: `管理员删除了家庭菜谱【${existing.title}】`,
      ip: req.ip || (req.headers['x-forwarded-for'] as string) || null,
      userAgent: (req.headers['user-agent'] as string) || null,
      status: 1,
    });

    res.json(success({ deletedId: id }));
  })
);

// ============================================================
// 人情礼薄管理 (Gift Ledger Admin API)
// ============================================================

// GET /api/admin/gift/records - 礼薄记录列表（分页 + 筛选）
router.get(
  '/gift/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const size = Math.min(100, Math.max(1, parseInt(req.query.size as string) || 20));
    const keyword = (req.query.keyword as string)?.trim() || '';
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const personId = req.query.personId ? parseInt(req.query.personId as string) : undefined;
    const direction = req.query.direction as string | undefined;
    const eventType = req.query.eventType as string | undefined;

    const where: any = {};
    if (familyId) where.familyId = familyId;
    if (personId) where.personId = personId;
    if (direction && ['give', 'receive'].includes(direction)) where.direction = direction;
    if (eventType) where.eventType = eventType;

    if (keyword) {
      where.OR = [
        { eventType: { contains: keyword } },
        { giftItem: { contains: keyword } },
        { returnItem: { contains: keyword } },
        { notes: { contains: keyword } },
        { person: { name: { contains: keyword } } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.giftRecord.count({ where }),
      prisma.giftRecord.findMany({
        where,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        include: {
          person: { select: { id: true, name: true, relationship: true, phone: true } },
          family: { select: { id: true, name: true } },
        },
      }),
    ]);

    res.json(success({ items, total, page, size }));
  })
);

// POST /api/admin/gift/records - 管理员新增礼薄记录
router.post(
  '/gift/records',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const {
      familyId,
      personId,
      direction,
      eventType,
      date,
      lunarDate,
      amount,
      giftItem,
      returnAmount,
      returnItem,
      returnDate,
      isReturned,
      notes,
    } = req.body;

    if (!familyId) throw new AppError(422, '请选择家庭');
    if (!personId) throw new AppError(422, '请选择亲友');
    if (!direction || !['give', 'receive'].includes(direction)) throw new AppError(422, '办事方无效');
    if (!eventType) throw new AppError(422, '事由不能为空');
    if (!date) throw new AppError(422, '日期不能为空');

    const record = await prisma.giftRecord.create({
      data: {
        familyId: parseInt(familyId),
        personId: parseInt(personId),
        direction,
        eventType: String(eventType).trim(),
        date: String(date).trim(),
        lunarDate: lunarDate ? String(lunarDate).trim() : null,
        amount: Math.max(0, parseFloat(amount) || 0),
        giftItem: giftItem ? String(giftItem).trim() : null,
        returnAmount: Math.max(0, parseFloat(returnAmount) || 0),
        returnItem: returnItem ? String(returnItem).trim() : null,
        returnDate: returnDate ? String(returnDate).trim() : null,
        isReturned: isReturned === true || isReturned === 1,
        notes: notes ? String(notes).trim() : null,
      },
      include: { person: true, family: true },
    });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'gift_ledger',
      action: 'create',
      description: `管理员新增礼薄记录【${direction === 'give' ? '随礼' : '收礼'} · ${eventType} · ${record.amount}元】`,
      ip: req.ip || null,
      status: 1,
    });

    res.json(success(record, '记录创建成功'));
  })
);

// PUT /api/admin/gift/records/:id - 管理员编辑礼薄记录
router.put(
  '/gift/records/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.giftRecord.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, '记录不存在');

    const {
      personId,
      direction,
      eventType,
      date,
      lunarDate,
      amount,
      giftItem,
      returnAmount,
      returnItem,
      returnDate,
      isReturned,
      notes,
    } = req.body;

    const updated = await prisma.giftRecord.update({
      where: { id },
      data: {
        personId: personId ? parseInt(personId) : existing.personId,
        direction: direction || existing.direction,
        eventType: eventType ? String(eventType).trim() : existing.eventType,
        date: date || existing.date,
        lunarDate: lunarDate !== undefined ? (lunarDate ? String(lunarDate).trim() : null) : existing.lunarDate,
        amount: amount !== undefined ? Math.max(0, parseFloat(amount) || 0) : existing.amount,
        giftItem: giftItem !== undefined ? (giftItem ? String(giftItem).trim() : null) : existing.giftItem,
        returnAmount: returnAmount !== undefined ? Math.max(0, parseFloat(returnAmount) || 0) : existing.returnAmount,
        returnItem: returnItem !== undefined ? (returnItem ? String(returnItem).trim() : null) : existing.returnItem,
        returnDate: returnDate !== undefined ? (returnDate ? String(returnDate).trim() : null) : existing.returnDate,
        isReturned: isReturned !== undefined ? (isReturned === true || isReturned === 1) : existing.isReturned,
        notes: notes !== undefined ? (notes ? String(notes).trim() : null) : existing.notes,
        updatedAt: new Date().toISOString(),
      },
      include: { person: true, family: true },
    });

    res.json(success(updated, '记录更新成功'));
  })
);

// DELETE /api/admin/gift/records/:id? - 统一单删与批量删除
router.delete(
  ['/gift/records', '/gift/records/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = [parseInt(req.params.id)];
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map((i: any) => parseInt(i)).filter((i: number) => !isNaN(i));
    }
    if (ids.length === 0) throw new AppError(422, '未指定待删除记录');

    const result = await prisma.giftRecord.deleteMany({
      where: { id: { in: ids } },
    });

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'gift_ledger',
      action: 'delete',
      description: `管理员删除了 ${result.count} 条人情礼薄记录`,
      ip: req.ip || null,
      status: 1,
    });

    res.json(success({ deletedCount: result.count }));
  })
);

// GET /api/admin/gift/persons - 亲友列表
router.get(
  '/gift/persons',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const keyword = (req.query.keyword as string)?.trim() || '';

    const where: any = {};
    if (familyId) where.familyId = familyId;
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { relationship: { contains: keyword } },
        { phone: { contains: keyword } },
      ];
    }

    const persons = await prisma.giftPerson.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        family: { select: { id: true, name: true } },
        records: { select: { id: true, direction: true, amount: true } },
      },
    });

    const list = persons.map((p) => {
      let giveAmount = 0;
      let receiveAmount = 0;
      for (const r of p.records) {
        if (r.direction === 'give') giveAmount += r.amount;
        else receiveAmount += r.amount;
      }
      return {
        id: p.id,
        familyId: p.familyId,
        familyName: p.family?.name || '',
        name: p.name,
        relationship: p.relationship,
        phone: p.phone,
        wechat: p.wechat,
        notes: p.notes,
        giveAmount,
        receiveAmount,
        balance: receiveAmount - giveAmount,
        recordCount: p.records.length,
      };
    });

    res.json(success({ list }));
  })
);

// POST /api/admin/gift/persons - 新增亲友
router.post(
  '/gift/persons',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, name, relationship, phone, wechat, notes } = req.body;
    if (!familyId) throw new AppError(422, '请选择家庭');
    if (!name || !String(name).trim()) throw new AppError(422, '亲友姓名不能为空');

    const person = await prisma.giftPerson.create({
      data: {
        familyId: parseInt(familyId),
        name: String(name).trim(),
        relationship: (relationship || '亲友').trim(),
        phone: phone ? String(phone).trim() : null,
        wechat: wechat ? String(wechat).trim() : null,
        notes: notes ? String(notes).trim() : null,
      },
    });

    res.json(success(person, '亲友档案创建成功'));
  })
);

// PUT /api/admin/gift/persons/:id - 修改亲友
router.put(
  '/gift/persons/:id',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const id = parseInt(req.params.id);
    const existing = await prisma.giftPerson.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, '亲友不存在');

    const { name, relationship, phone, wechat, notes } = req.body;
    const updated = await prisma.giftPerson.update({
      where: { id },
      data: {
        name: name !== undefined ? String(name).trim() : existing.name,
        relationship: relationship !== undefined ? String(relationship).trim() : existing.relationship,
        phone: phone !== undefined ? (phone ? String(phone).trim() : null) : existing.phone,
        wechat: wechat !== undefined ? (wechat ? String(wechat).trim() : null) : existing.wechat,
        notes: notes !== undefined ? (notes ? String(notes).trim() : null) : existing.notes,
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success(updated, '亲友档案更新成功'));
  })
);

// DELETE /api/admin/gift/persons/:id? - 删除亲友（级联删除记录）
router.delete(
  ['/gift/persons', '/gift/persons/:id'],
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    let ids: number[] = [];
    if (req.params.id) {
      ids = [parseInt(req.params.id)];
    } else if (Array.isArray(req.body?.ids)) {
      ids = req.body.ids.map((i: any) => parseInt(i)).filter((i: number) => !isNaN(i));
    }
    if (ids.length === 0) throw new AppError(422, '未指定待删除亲友');

    const result = await prisma.giftPerson.deleteMany({
      where: { id: { in: ids } },
    });

    res.json(success({ deletedCount: result.count }));
  })
);

// GET /api/admin/gift/stats - 管理员全盘人情统计
router.get(
  '/gift/stats',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.query.familyId ? parseInt(req.query.familyId as string) : undefined;
    const where = familyId ? { familyId } : {};

    const records = await prisma.giftRecord.findMany({ where });

    let totalGive = 0;
    let totalReceive = 0;
    let giveCount = 0;
    let receiveCount = 0;

    for (const r of records) {
      if (r.direction === 'give') {
        totalGive += r.amount;
        giveCount++;
      } else {
        totalReceive += r.amount;
        receiveCount++;
      }
    }

    res.json(
      success({
        totalGive,
        totalReceive,
        netBalance: totalReceive - totalGive,
        giveCount,
        receiveCount,
        totalRecords: records.length,
      })
    );
  })
);

// ============================================================
// 向量数据库管理 (Vector DB / Zvec Admin API)
// ============================================================

// GET /api/admin/vector/status - 获取向量数据库运行状态
router.get(
  '/vector/status',
  adminAuthMiddleware,
  asyncHandler(async (_req: AdminAuthRequest, res) => {
    const stats = getVectorStats();
    res.json(success(stats));
  })
);

// POST /api/admin/vector/sync - 管理员一键全量同步家庭向量数据库
router.post(
  '/vector/sync',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const familyId = req.body.familyId ? parseInt(req.body.familyId) : undefined;
    let targetFamilyIds: number[] = [];

    if (familyId) {
      targetFamilyIds = [familyId];
    } else {
      const families = await prisma.familyGroup.findMany({ select: { id: true } });
      targetFamilyIds = families.map((f) => f.id);
    }

    let totalIndexed = 0;
    const aggregatedTypes: Record<string, number> = { logs: 0, notes: 0, recipes: 0, gifts: 0, assets: 0 };

    for (const fid of targetFamilyIds) {
      const result = await syncFamilyKnowledge(fid);
      totalIndexed += result.indexedCount;
      for (const [k, v] of Object.entries(result.types)) {
        aggregatedTypes[k] = (aggregatedTypes[k] || 0) + v;
      }
    }

    await recordOperationLog({
      operatorType: 'admin',
      operatorId: req.admin?.id,
      operatorName: req.admin?.username,
      module: 'vector_db',
      action: 'sync',
      description: `管理员触发了向量数据库全量索引同步，已索引 ${totalIndexed} 条家庭知识记录`,
      ip: req.ip || null,
      status: 1,
    });

    res.json(
      success({
        totalIndexed,
        familiesCount: targetFamilyIds.length,
        types: aggregatedTypes,
      }, `全量同步完成，共计构建 ${totalIndexed} 条向量索引`)
    );
  })
);

// POST /api/admin/vector/search - 管理员语义向量检索试验台
router.post(
  '/vector/search',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, query, docType, topK } = req.body;
    if (!familyId) throw new AppError(422, '请选择目标家庭');
    if (!query || !String(query).trim()) throw new AppError(422, '搜索内容不能为空');

    const result = await searchKnowledge({
      familyId: parseInt(familyId),
      query: String(query).trim(),
      docType: docType || undefined,
      topK: Math.max(1, Math.min(20, parseInt(topK) || 5)),
    });

    res.json(success(result));
  })
);

// POST /api/admin/vector/ask - 管理员 RAG 智能问答试验台
router.post(
  '/vector/ask',
  adminAuthMiddleware,
  asyncHandler(async (req: AdminAuthRequest, res) => {
    const { familyId, question } = req.body;
    if (!familyId) throw new AppError(422, '请选择目标家庭');
    if (!question || !String(question).trim()) throw new AppError(422, '提问内容不能为空');

    const retrieval = await searchKnowledge({
      familyId: parseInt(familyId),
      query: String(question).trim(),
      topK: 5,
    });

    const contextChunks = retrieval.items
      .filter((item) => item.score > 0.05)
      .map(
        (item, index) =>
          `[知识片段 ${index + 1}] (${item.docType} | 来源日期: ${item.date || '未知'})\n标题: ${item.title}\n内容: ${item.content}`
      );

    const contextText =
      contextChunks.length > 0
        ? contextChunks.join('\n\n')
        : '未检索到与该问题高度相关的家庭档案或记录。';

    const systemPrompt = `你是一站式家庭综合管理系统「觅途家 (meteroa)」的智能AI管家。
你拥有基于阿里向量数据库 Zvec 构建的家庭本地知识库。
以下是通过向量检索为您召回的与用户问题最相关的家庭真实记录：
--------------------
${contextText}
--------------------
请严格基于上述召回的真实家庭数据回答管理员或用户的问题。
要求：
1. 语言自然亲切、准确客观，若召回数据明确有答案，请直接给出关键信息；
2. 若召回数据中没有提到该事项，请礼貌告知家庭记录中暂无相关登记，切勿胡编乱造；
3. 可以适当引用召回信息的标题和时间说明出处。`;

    let answer = '';
    const aiConfig = await getAiConfig();

    if (aiConfig.apiKey) {
      try {
        answer = await callChatCompletion({
          system: systemPrompt,
          user: String(question).trim(),
          temperature: 0.3,
        });
      } catch (err: any) {
        answer = `【本地语义召回成功】为您检索到 ${contextChunks.length} 条关联家庭记录：\n\n` +
          contextChunks.slice(0, 3).join('\n---\n') +
          `\n\n(提示: AI 模型请求暂不可用: ${err.message || '网络连接异常'})`;
      }
    } else {
      if (contextChunks.length > 0) {
        answer = `【家庭知识库语义检索结果 (Zvec 本地召回)】\n为您精准匹配到以下 ${contextChunks.length} 条相关家庭记录：\n\n` +
          contextChunks.join('\n\n--------------------\n\n') +
          `\n\n💡 提示：在【管理后台 - 大模型配置】中配置 API Key 后，AI 管家可为您进行智能总结与多轮对话。`;
      } else {
        answer = `未在家庭日志、备忘笔记、灵感菜谱或人情礼簿中检索到与「${question}」相关的记录。建议录入相关信息后再试。`;
      }
    }

    res.json(
      success({
        question: String(question).trim(),
        answer,
        retrievedChunks: retrieval.items,
        provider: retrieval.provider,
      })
    );
  })
);

export default router;
