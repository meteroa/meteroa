import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, '请先创建或加入一个家庭');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, '无权访问当前家庭');
  }
  return currentFamilyId;
}

// ============================================================
// 1. 亲友档案 (Gift Persons)
// ============================================================

/**
 * GET /api/gift/persons - 亲友列表及收发礼汇总统计
 */
router.get(
  '/persons',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const keyword = (req.query.keyword as string)?.trim() || '';

    const where: any = { familyId };
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { relationship: { contains: keyword } },
        { phone: { contains: keyword } },
        { notes: { contains: keyword } },
      ];
    }

    const persons = await prisma.giftPerson.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        records: {
          select: {
            id: true,
            direction: true,
            amount: true,
            date: true,
            isReturned: true,
            returnAmount: true,
          },
        },
      },
    });

    // 计算每个人的统计指标
    const list = persons.map((p) => {
      let giveAmount = 0;
      let receiveAmount = 0;
      let giveCount = 0;
      let receiveCount = 0;
      let lastDate = '';

      for (const r of p.records) {
        if (r.direction === 'give') {
          giveAmount += r.amount;
          giveCount++;
        } else if (r.direction === 'receive') {
          receiveAmount += r.amount;
          receiveCount++;
        }
        if (!lastDate || r.date > lastDate) {
          lastDate = r.date;
        }
      }

      return {
        id: p.id,
        familyId: p.familyId,
        name: p.name,
        relationship: p.relationship,
        phone: p.phone,
        wechat: p.wechat,
        notes: p.notes,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        giveAmount,
        receiveAmount,
        balance: receiveAmount - giveAmount, // 结余（正数表示我方收礼多于随礼）
        giveCount,
        receiveCount,
        totalCount: p.records.length,
        lastDate,
      };
    });

    res.json(success({ list, total: list.length }));
  })
);

/**
 * POST /api/gift/persons - 新增亲友档案
 */
router.post(
  '/persons',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { name, relationship, phone, wechat, notes } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError(422, '亲友姓名不能为空');
    }

    const person = await prisma.giftPerson.create({
      data: {
        familyId,
        name: name.trim(),
        relationship: (relationship || '亲友').trim(),
        phone: phone ? String(phone).trim() : null,
        wechat: wechat ? String(wechat).trim() : null,
        notes: notes ? String(notes).trim() : null,
      },
    });

    res.json(success(person, '创建亲友档案成功'));
  })
);

/**
 * PUT /api/gift/persons/:id - 修改亲友档案
 */
router.put(
  '/persons/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.giftPerson.findFirst({
      where: { id, familyId },
    });
    if (!existing) {
      throw new AppError(404, '亲友档案不存在');
    }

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

    res.json(success(updated, '更新亲友档案成功'));
  })
);

/**
 * DELETE /api/gift/persons/:id - 删除亲友档案（级联删除礼薄记录）
 */
router.delete(
  '/persons/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.giftPerson.findFirst({
      where: { id, familyId },
    });
    if (!existing) {
      throw new AppError(404, '亲友档案不存在');
    }

    await prisma.giftPerson.delete({ where: { id } });
    res.json(success({ id }, '删除亲友档案成功'));
  })
);

// ============================================================
// 2. 礼薄记录 (Gift Records)
// ============================================================

/**
 * GET /api/gift/records - 礼薄记录列表（分页 + 筛选）
 */
router.get(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const size = Math.min(100, Math.max(1, parseInt(req.query.size as string) || 20));
    const personId = req.query.personId ? parseInt(req.query.personId as string) : undefined;
    const direction = req.query.direction as string | undefined; // 'give' | 'receive'
    const eventType = req.query.eventType as string | undefined;
    const isReturned = req.query.isReturned !== undefined ? req.query.isReturned === 'true' || req.query.isReturned === '1' : undefined;
    const keyword = (req.query.keyword as string)?.trim() || '';
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;

    const where: any = { familyId };
    if (personId) where.personId = personId;
    if (direction && ['give', 'receive'].includes(direction)) where.direction = direction;
    if (eventType) where.eventType = eventType;
    if (isReturned !== undefined) where.isReturned = isReturned;

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = startDate;
      if (endDate) where.date.lte = endDate;
    }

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
          person: {
            select: {
              id: true,
              name: true,
              relationship: true,
              phone: true,
              wechat: true,
            },
          },
        },
      }),
    ]);

    res.json(success({ items, total, page, size }));
  })
);

/**
 * POST /api/gift/records - 新增礼薄记录（支持联动赴宴待办提醒）
 */
router.post(
  '/records',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const {
      personId: rawPersonId,
      personName,
      relationship,
      direction, // 'give' (随礼) | 'receive' (收礼)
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
      createTodo, // 是否自动创建待办提醒 (通常对方办事随礼时)
      todoReminderTime,
    } = req.body;

    if (!direction || !['give', 'receive'].includes(direction)) {
      throw new AppError(422, '办事方必须为随礼(give)或收礼(receive)');
    }
    if (!eventType || !String(eventType).trim()) {
      throw new AppError(422, '事由不能为空');
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError(422, '日期格式无效，须为 YYYY-MM-DD');
    }

    // 处理人员：若没有 personId 但传入了 personName，则查找或创建
    let personId = rawPersonId ? parseInt(rawPersonId) : 0;
    let personRecord: any = null;

    if (personId) {
      personRecord = await prisma.giftPerson.findFirst({
        where: { id: personId, familyId },
      });
      if (!personRecord) throw new AppError(404, '指定亲友档案不存在');
    } else if (personName && String(personName).trim()) {
      const trimmedName = String(personName).trim();
      personRecord = await prisma.giftPerson.findFirst({
        where: { familyId, name: trimmedName },
      });
      if (!personRecord) {
        personRecord = await prisma.giftPerson.create({
          data: {
            familyId,
            name: trimmedName,
            relationship: (relationship || '亲友').trim(),
          },
        });
      }
      personId = personRecord.id;
    } else {
      throw new AppError(422, '请选择或输入亲友姓名');
    }

    const numAmount = Math.max(0, parseFloat(amount) || 0);
    const numReturnAmount = Math.max(0, parseFloat(returnAmount) || 0);

    // 如果指定了联动创建待办提醒
    let linkedTodoId: number | null = null;
    if (createTodo && direction === 'give') {
      const todoTitle = `赴宴：${personRecord.name} · ${eventType}`;
      const todoDesc = `人情随礼：${numAmount}元${giftItem ? '，礼物：' + giftItem : ''}${notes ? '。备注：' + notes : ''}`;
      const reminderTime = todoReminderTime || `${date} 09:00`;

      const newTodo = await prisma.familyTodo.create({
        data: {
          familyId,
          creatorId: user.id,
          title: todoTitle,
          description: todoDesc,
          dueDate: date,
          reminderTime,
          priority: 1, // high
          status: 0,
        },
      });
      linkedTodoId = newTodo.id;
    }

    const record = await prisma.giftRecord.create({
      data: {
        familyId,
        personId,
        direction,
        eventType: String(eventType).trim(),
        date,
        lunarDate: lunarDate ? String(lunarDate).trim() : null,
        amount: numAmount,
        giftItem: giftItem ? String(giftItem).trim() : null,
        returnAmount: numReturnAmount,
        returnItem: returnItem ? String(returnItem).trim() : null,
        returnDate: returnDate ? String(returnDate).trim() : null,
        isReturned: isReturned === true || isReturned === 1,
        todoId: linkedTodoId,
        notes: notes ? String(notes).trim() : null,
      },
      include: {
        person: true,
      },
    });

    res.json(success(record, '记录添加成功'));
  })
);

/**
 * PUT /api/gift/records/:id - 修改礼薄记录
 */
router.put(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.giftRecord.findFirst({
      where: { id, familyId },
    });
    if (!existing) {
      throw new AppError(404, '礼薄记录不存在');
    }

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

    const data: any = {
      updatedAt: new Date().toISOString(),
    };

    if (personId !== undefined) {
      const p = await prisma.giftPerson.findFirst({ where: { id: parseInt(personId), familyId } });
      if (!p) throw new AppError(404, '亲友档案不存在');
      data.personId = p.id;
    }
    if (direction && ['give', 'receive'].includes(direction)) data.direction = direction;
    if (eventType !== undefined) data.eventType = String(eventType).trim();
    if (date !== undefined) data.date = String(date).trim();
    if (lunarDate !== undefined) data.lunarDate = lunarDate ? String(lunarDate).trim() : null;
    if (amount !== undefined) data.amount = Math.max(0, parseFloat(amount) || 0);
    if (giftItem !== undefined) data.giftItem = giftItem ? String(giftItem).trim() : null;
    if (returnAmount !== undefined) data.returnAmount = Math.max(0, parseFloat(returnAmount) || 0);
    if (returnItem !== undefined) data.returnItem = returnItem ? String(returnItem).trim() : null;
    if (returnDate !== undefined) data.returnDate = returnDate ? String(returnDate).trim() : null;
    if (isReturned !== undefined) data.isReturned = isReturned === true || isReturned === 1;
    if (notes !== undefined) data.notes = notes ? String(notes).trim() : null;

    const updated = await prisma.giftRecord.update({
      where: { id },
      data,
      include: { person: true },
    });

    res.json(success(updated, '记录修改成功'));
  })
);

/**
 * DELETE /api/gift/records/:id - 删除单条记录
 */
router.delete(
  '/records/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);

    const existing = await prisma.giftRecord.findFirst({
      where: { id, familyId },
    });
    if (!existing) {
      throw new AppError(404, '礼薄记录不存在');
    }

    await prisma.giftRecord.delete({ where: { id } });
    res.json(success({ id }, '记录删除成功'));
  })
);

/**
 * POST /api/gift/records/batch-delete - 批量删除记录
 */
router.post(
  '/records/batch-delete',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError(422, '请选择要删除的记录');
    }

    const numIds = ids.map((i) => parseInt(i)).filter((i) => !isNaN(i));
    const result = await prisma.giftRecord.deleteMany({
      where: {
        id: { in: numIds },
        familyId,
      },
    });

    res.json(success({ count: result.count }, `成功删除 ${result.count} 条记录`));
  })
);

// ============================================================
// 3. 统计汇总 (Gift Statistics)
// ============================================================

/**
 * GET /api/gift/stats - 人情礼薄综合统计指标
 */
router.get(
  '/stats',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const records = await prisma.giftRecord.findMany({
      where: { familyId },
      include: { person: { select: { id: true, name: true, relationship: true } } },
    });

    let totalGiveAmount = 0;
    let totalReceiveAmount = 0;
    let totalGiveCount = 0;
    let totalReceiveCount = 0;
    let unreturnedGiveCount = 0; // 对方办了事随了礼但还没回礼
    let unreturnedReceiveCount = 0; // 我方办了事收了礼但还没回礼给人家

    const eventMap = new Map<string, { count: number; giveAmount: number; receiveAmount: number }>();
    const personMap = new Map<number, { name: string; relationship: string; count: number; giveAmount: number; receiveAmount: number }>();

    for (const r of records) {
      if (r.direction === 'give') {
        totalGiveAmount += r.amount;
        totalGiveCount++;
        if (!r.isReturned) unreturnedGiveCount++;
      } else {
        totalReceiveAmount += r.amount;
        totalReceiveCount++;
        if (!r.isReturned) unreturnedReceiveCount++;
      }

      // 事由分布
      const e = eventMap.get(r.eventType) || { count: 0, giveAmount: 0, receiveAmount: 0 };
      e.count++;
      if (r.direction === 'give') e.giveAmount += r.amount;
      else e.receiveAmount += r.amount;
      eventMap.set(r.eventType, e);

      // 人员往来排行
      if (r.person) {
        const p = personMap.get(r.person.id) || {
          name: r.person.name,
          relationship: r.person.relationship,
          count: 0,
          giveAmount: 0,
          receiveAmount: 0,
        };
        p.count++;
        if (r.direction === 'give') p.giveAmount += r.amount;
        else p.receiveAmount += r.amount;
        personMap.set(r.person.id, p);
      }
    }

    const eventDistribution = Array.from(eventMap.entries())
      .map(([eventType, data]) => ({
        eventType,
        count: data.count,
        giveAmount: data.giveAmount,
        receiveAmount: data.receiveAmount,
        totalAmount: data.giveAmount + data.receiveAmount,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    const topPersons = Array.from(personMap.entries())
      .map(([id, data]) => ({
        id,
        name: data.name,
        relationship: data.relationship,
        count: data.count,
        giveAmount: data.giveAmount,
        receiveAmount: data.receiveAmount,
        netBalance: data.receiveAmount - data.giveAmount,
      }))
      .sort((a, b) => (b.giveAmount + b.receiveAmount) - (a.giveAmount + a.receiveAmount))
      .slice(0, 10);

    res.json(
      success({
        totalGiveAmount,
        totalReceiveAmount,
        netBalance: totalReceiveAmount - totalGiveAmount,
        totalGiveCount,
        totalReceiveCount,
        totalCount: records.length,
        unreturnedGiveCount,
        unreturnedReceiveCount,
        eventDistribution,
        topPersons,
      })
    );
  })
);

export default router;
