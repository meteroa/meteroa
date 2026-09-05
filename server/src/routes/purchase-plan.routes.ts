import { Router } from "express";
import { prisma } from "../lib/prisma";
import { AuthRequest, authMiddleware } from "../middleware/auth";
import { success, error } from "../utils/response";
import { asyncHandler, AppError } from "../middleware/error";
import { createSystemLog } from "../utils/timeline";

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) throw new AppError(400, "Create or join a family first");
  const member = await prisma.familyMember.findFirst({ where: { familyId: currentFamilyId, userId } });
  if (!member) throw new AppError(403, "No access to current family");
  return currentFamilyId;
}

// 获取全部采购计划 (未完成 / 已完成)
router.get(
  "",
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const plans = await prisma.purchasePlan.findMany({
      where: { familyId },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }]
    });
    res.json(success(plans));
  })
);

// 创建采购计划
router.post(
  "",
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, items } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const plan = await prisma.purchasePlan.create({
      data: {
        familyId,
        userId: user.id,
        title: title || "日常采购",
        items: items ? JSON.stringify(items) : "[]",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    });

    res.json(success(plan));
  })
);

// 更新采购计划 (比如增减物品、更新价格)
router.put(
  "/:id",
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const planId = parseInt(req.params.id);
    const { title, items, status } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.purchasePlan.findUnique({ where: { id: planId } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, "Plan not found");

    const updated = await prisma.purchasePlan.update({
      where: { id: planId },
      data: {
        ...(title !== undefined && { title }),
        ...(items !== undefined && { items: JSON.stringify(items) }),
        ...(status !== undefined && { status }),
        updatedAt: new Date().toISOString(),
      }
    });

    res.json(success(updated));
  })
);

// 完成采购计划 (生成记账和事件记录)
router.post(
  "/:id/complete",
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const planId = parseInt(req.params.id);
    const { totalAmount, accountId, items } = req.body;
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const plan = await prisma.purchasePlan.findUnique({ where: { id: planId } });
    if (!plan || plan.familyId !== familyId) throw new AppError(404, "Plan not found");
    if (plan.status === 1) throw new AppError(400, "Plan already completed");

    const newItemsStr = items ? JSON.stringify(items) : plan.items;

    // 1. 标记为完成
    await prisma.purchasePlan.update({
      where: { id: planId },
      data: {
        status: 1,
        totalAmount: String(totalAmount || 0),
        items: newItemsStr,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    });

    // 2. 记账记录
    let itemsStrForLog = "";
    try {
      const parsedItems = JSON.parse(newItemsStr || "[]");
      itemsStrForLog = parsedItems.map((i: any) => `${i.name}x${i.quantity}`).join(", ");
    } catch (e) {
      itemsStrForLog = "若干物品";
    }

    const today = new Date().toISOString().split("T")[0];
    
    // Find or create an expense category
    let category = await prisma.accountingCategory.findFirst({
      where: { familyId, type: 0 }
    });
    if (!category) {
      category = await prisma.accountingCategory.create({
        data: { familyId, name: "日常购物", type: 0, icon: "shopping-bag-line" }
      });
    }

    await prisma.accountingRecord.create({
      data: {
        familyId,
        userId: user.id,
        type: 0,
        categoryId: category.id,
        amount: String(totalAmount || 0),
        recordDate: today,
        remark: `采购计划: ${plan.title} (${itemsStrForLog})`
      }
    });

    // 3. 事件记录
    await createSystemLog({
      userId: user.id,
      familyId,
      action: `完成了采购计划「${plan.title}」`,
      entityId: null, // PurchasePlan is not an Entity
      logType: "consumption",
      content: `共消费 ${totalAmount || 0} 元。包含：${itemsStrForLog}`
    });

    res.json(success(null));
  })
);

// 删除采购计划
router.delete(
  "/:id",
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const planId = parseInt(req.params.id);
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const existing = await prisma.purchasePlan.findUnique({ where: { id: planId } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, "Plan not found");

    await prisma.purchasePlan.delete({ where: { id: planId } });

    res.json(success(null));
  })
);

export default router;
