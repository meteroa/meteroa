import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, '请先创建或加入家庭');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, '无权访问当前家庭数据');
  }
  return currentFamilyId;
}

function computeExpireDate(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    const today = new Date();
    today.setDate(today.getDate() + days);
    return today.toISOString().slice(0, 10);
  }
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ── 保存小票及明细 ───────────────────────────────────────────
router.post(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { storeName, purchaseDate, totalAmount, imageUrl, rawText, remark, items } = req.body;

    if (!storeName || typeof storeName !== 'string') {
      throw new AppError(422, '商店名称不能为空');
    }
    const date = purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)
      ? purchaseDate
      : new Date().toISOString().slice(0, 10);

    const safeTotal = String(totalAmount || '0');
    const safeItems = Array.isArray(items) ? items : [];

    const result = await prisma.$transaction(async (tx) => {
      const receipt = await tx.receipt.create({
        data: {
          familyId,
          userId: user.id,
          storeName: storeName.trim(),
          purchaseDate: date,
          totalAmount: safeTotal,
          imageUrl: imageUrl || null,
          rawText: rawText || null,
          remark: remark || null,
        },
      });

      const createdItems = [];
      for (const item of safeItems) {
        if (!item.name) continue;
        const name = String(item.name).trim();
        const standardName = String(item.standardName || item.name).trim();
        const spec = item.spec ? String(item.spec).trim() : null;
        const quantity = String(item.quantity || '1');
        const unitPrice = item.unitPrice !== undefined ? String(item.unitPrice) : null;
        const discountType = item.discountType ? String(item.discountType).trim() : '无';
        const actualPrice = String(item.actualPrice || item.unitPrice || '0');
        const unitCost = item.unitCost ? String(item.unitCost).trim() : null;
        const isSynced = item.syncToPantry ? 1 : 0;

        const receiptItem = await tx.receiptItem.create({
          data: {
            receiptId: receipt.id,
            familyId,
            name,
            standardName,
            spec,
            quantity,
            unitPrice,
            discountType,
            actualPrice,
            unitCost,
            storeName: storeName.trim(),
            purchaseDate: date,
            remark: item.remark || null,
            isSyncedToPantry: isSynced,
          },
        });
        createdItems.push(receiptItem);

        // 如果勾选同步到食材库，一并创建食材记录
        if (item.syncToPantry) {
          const shelfLife = Number(item.shelfLifeDays) > 0 ? Number(item.shelfLifeDays) : 3;
          const expire = computeExpireDate(date, shelfLife);
          await tx.pantryIngredient.create({
            data: {
              familyId,
              userId: user.id,
              receiptItemId: receiptItem.id,
              name: standardName || name,
              category: String(item.pantryCategory || 'vegetable'),
              quantity,
              unit: String(item.unit || '个'),
              purchaseDate: date,
              shelfLifeDays: shelfLife,
              expireDate: expire,
              storageType: String(item.storageType || 'refrigerated'),
              status: 0,
            },
          });
        }
      }

      return { receipt, items: createdItems };
    });

    res.json(success(result));
  })
);

// ── 修改现有小票及商品明细 ───────────────────────────────────
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const existing = await prisma.receipt.findFirst({ where: { id, familyId } });
    if (!existing) throw new AppError(404, '小票不存在');

    const { storeName, purchaseDate, totalAmount, imageUrl, rawText, remark, items } = req.body;

    const date = purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)
      ? purchaseDate
      : existing.purchaseDate;
    const safeTotal = totalAmount !== undefined ? String(totalAmount) : existing.totalAmount;
    const safeStore = storeName ? String(storeName).trim() : existing.storeName;

    const result = await prisma.$transaction(async (tx) => {
      // 1. 更新主表
      const updatedReceipt = await tx.receipt.update({
        where: { id },
        data: {
          storeName: safeStore,
          purchaseDate: date,
          totalAmount: safeTotal,
          imageUrl: imageUrl !== undefined ? imageUrl : existing.imageUrl,
          rawText: rawText !== undefined ? rawText : existing.rawText,
          remark: remark !== undefined ? remark : existing.remark,
          updatedAt: new Date().toISOString(),
        },
      });

      // 2. 如果传了 items 数组，全量更新明细
      if (Array.isArray(items)) {
        await tx.receiptItem.deleteMany({ where: { receiptId: id } });

        const createdItems = [];
        for (const item of items) {
          if (!item.name) continue;
          const name = String(item.name).trim();
          const standardName = String(item.standardName || item.name).trim();
          const spec = item.spec ? String(item.spec).trim() : null;
          const quantity = String(item.quantity || '1');
          const unitPrice = item.unitPrice !== undefined ? String(item.unitPrice) : null;
          const discountType = item.discountType ? String(item.discountType).trim() : '无';
          const actualPrice = String(item.actualPrice || item.unitPrice || '0');
          const unitCost = item.unitCost ? String(item.unitCost).trim() : null;
          const isSynced = item.syncToPantry ? 1 : 0;

          const receiptItem = await tx.receiptItem.create({
            data: {
              receiptId: id,
              familyId,
              name,
              standardName,
              spec,
              quantity,
              unitPrice,
              discountType,
              actualPrice,
              unitCost,
              storeName: safeStore,
              purchaseDate: date,
              remark: item.remark || null,
              isSyncedToPantry: isSynced,
            },
          });
          createdItems.push(receiptItem);

          if (item.syncToPantry) {
            const shelfLife = Number(item.shelfLifeDays) > 0 ? Number(item.shelfLifeDays) : 3;
            const expire = computeExpireDate(date, shelfLife);
            await tx.pantryIngredient.create({
              data: {
                familyId,
                userId: user.id,
                receiptItemId: receiptItem.id,
                name: standardName || name,
                category: String(item.pantryCategory || 'vegetable'),
                quantity,
                unit: String(item.unit || '个'),
                purchaseDate: date,
                shelfLifeDays: shelfLife,
                expireDate: expire,
                storageType: String(item.storageType || 'refrigerated'),
                status: 0,
              },
            });
          }
        }
        return { receipt: updatedReceipt, items: createdItems };
      }

      return { receipt: updatedReceipt };
    });

    res.json(success(result));
  })
);

// ── 分页查询小票列表 ─────────────────────────────────────────
router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const pageSize = Math.max(1, Math.min(50, parseInt(String(req.query.pageSize || '20'), 10)));
    const storeName = req.query.storeName ? String(req.query.storeName).trim() : undefined;

    const where: any = { familyId };
    if (storeName) {
      where.storeName = { contains: storeName };
    }

    const [total, receipts] = await Promise.all([
      prisma.receipt.count({ where }),
      prisma.receipt.findMany({
        where,
        include: {
          items: {
            include: {
              pantryItems: true,
            },
          },
          user: { select: { id: true, nickname: true, avatar: true } },
        },
        orderBy: [{ purchaseDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json(
      success({
        list: receipts,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      })
    );
  })
);

// ── 查询单张小票详情 ─────────────────────────────────────────
router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const receipt = await prisma.receipt.findFirst({
      where: { id, familyId },
      include: {
        items: {
          include: {
            pantryItems: true,
          },
        },
        user: { select: { id: true, nickname: true } },
      },
    });
    if (!receipt) throw new AppError(404, '小票不存在');

    res.json(success(receipt));
  })
);

// ── 删除小票 ─────────────────────────────────────────────────
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const receipt = await prisma.receipt.findFirst({ where: { id, familyId } });
    if (!receipt) throw new AppError(404, '小票不存在');

    await prisma.receipt.delete({ where: { id } });
    res.json(success({ deletedId: id }));
  })
);

// ── 跨店商品比价搜索 ─────────────────────────────────────────
router.get(
  '/compare/search',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const keyword = String(req.query.keyword || '').trim();

    if (!keyword) {
      // 默认返回最近比价热搜/常买商品推荐
      const recentItems = await prisma.receiptItem.findMany({
        where: { familyId },
        select: { standardName: true, storeName: true, actualPrice: true, purchaseDate: true },
        orderBy: { purchaseDate: 'desc' },
        take: 30,
      });
      const uniqueNames = Array.from(new Set(recentItems.map((i) => i.standardName))).slice(0, 10);
      res.json(success({ keyword: '', items: [], storeStats: [], popularKeywords: uniqueNames }));
      return;
    }

    const items = await prisma.receiptItem.findMany({
      where: {
        familyId,
        OR: [
          { standardName: { contains: keyword } },
          { name: { contains: keyword } },
        ],
      },
      orderBy: { purchaseDate: 'desc' },
      take: 100,
    });

    if (items.length === 0) {
      res.json(success({ keyword, items: [], storeStats: [], bestStore: null, minPrice: null }));
      return;
    }

    // 按商超聚合统计
    const storeMap = new Map<string, {
      storeName: string;
      count: number;
      minPrice: number;
      maxPrice: number;
      avgPrice: number;
      latestPrice: number;
      latestDate: string;
      latestSpec: string | null;
      records: typeof items;
    }>();

    let globalMinPrice = Infinity;
    let globalBestStore = '';

    for (const item of items) {
      const price = parseFloat(item.actualPrice) || 0;
      if (price <= 0) continue;

      if (price < globalMinPrice) {
        globalMinPrice = price;
        globalBestStore = item.storeName;
      }

      const existing = storeMap.get(item.storeName);
      if (!existing) {
        storeMap.set(item.storeName, {
          storeName: item.storeName,
          count: 1,
          minPrice: price,
          maxPrice: price,
          avgPrice: price,
          latestPrice: price,
          latestDate: item.purchaseDate,
          latestSpec: item.spec,
          records: [item],
        });
      } else {
        existing.count += 1;
        existing.minPrice = Math.min(existing.minPrice, price);
        existing.maxPrice = Math.max(existing.maxPrice, price);
        existing.records.push(item);
      }
    }

    const storeStats = Array.from(storeMap.values()).map((s) => {
      const sum = s.records.reduce((acc, r) => acc + (parseFloat(r.actualPrice) || 0), 0);
      s.avgPrice = Math.round((sum / s.records.length) * 100) / 100;
      return s;
    }).sort((a, b) => a.minPrice - b.minPrice);

    res.json(
      success({
        keyword,
        totalRecords: items.length,
        bestStore: globalBestStore || null,
        minPrice: globalMinPrice === Infinity ? null : globalMinPrice,
        storeStats,
        items,
      })
    );
  })
);

// ── 从小票商品批量同步到食材库 ───────────────────────────────
router.post(
  '/sync-to-pantry',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError(422, '同步列表不能为空');
    }

    const today = new Date().toISOString().slice(0, 10);
    const createdPantryItems = [];

    for (const item of items) {
      const name = String(item.name || '').trim();
      if (!name) continue;

      const shelfLife = Number(item.shelfLifeDays) > 0 ? Number(item.shelfLifeDays) : 3;
      const purchaseDate = item.purchaseDate || today;
      const expire = computeExpireDate(purchaseDate, shelfLife);

      const pantryItem = await prisma.pantryIngredient.create({
        data: {
          familyId,
          userId: user.id,
          receiptItemId: item.receiptItemId ? Number(item.receiptItemId) : null,
          name,
          category: String(item.category || 'vegetable'),
          quantity: String(item.quantity || '1'),
          unit: String(item.unit || '个'),
          purchaseDate,
          shelfLifeDays: shelfLife,
          expireDate: expire,
          storageType: String(item.storageType || 'refrigerated'),
          status: 0,
        },
      });

      if (item.receiptItemId) {
        // 校验小票明细归属当前家庭，防止越权改写其他家庭的 isSyncedToPantry 标记
        const owned = await prisma.receiptItem.findFirst({
          where: { id: Number(item.receiptItemId), familyId },
        });
        if (owned) {
          await prisma.receiptItem.update({
            where: { id: owned.id },
            data: { isSyncedToPantry: 1 },
          }).catch(() => null);
        }
      }

      createdPantryItems.push(pantryItem);
    }

    res.json(success({ syncedCount: createdPantryItems.length, list: createdPantryItems }));
  })
);

export default router;
