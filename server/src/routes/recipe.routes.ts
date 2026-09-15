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

// ── 获取菜谱列表 ─────────────────────────────────────────────
router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const keyword = req.query.keyword ? String(req.query.keyword).trim() : undefined;
    const tag = req.query.tag ? String(req.query.tag).trim() : undefined;

    const where: any = { familyId };
    if (keyword) {
      where.title = { contains: keyword };
    }
    if (tag) {
      where.tags = { contains: tag };
    }

    const recipes = await prisma.familyRecipe.findMany({
      where,
      include: {
        creator: { select: { id: true, nickname: true, avatar: true } },
      },
      orderBy: { id: 'desc' },
    });

    const parsed = recipes.map((r) => ({
      ...r,
      tags: r.tags ? JSON.parse(r.tags) : [],
      ingredients: r.ingredients ? JSON.parse(r.ingredients) : [],
      steps: r.steps ? JSON.parse(r.steps) : [],
    }));

    res.json(success(parsed));
  })
);

// ── 获取单个菜谱详情 ─────────────────────────────────────────
router.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const recipe = await prisma.familyRecipe.findFirst({
      where: { id, familyId },
      include: {
        creator: { select: { id: true, nickname: true, avatar: true } },
      },
    });
    if (!recipe) throw new AppError(404, '菜谱不存在');

    res.json(
      success({
        ...recipe,
        tags: recipe.tags ? JSON.parse(recipe.tags) : [],
        ingredients: recipe.ingredients ? JSON.parse(recipe.ingredients) : [],
        steps: recipe.steps ? JSON.parse(recipe.steps) : [],
      })
    );
  })
);

// ── 保存菜谱（手工录入或将 AI 建议存为菜谱） ─────────────────
router.post(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { title, coverImage, cookingTime, difficulty, tags, ingredients, steps, tips, source } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      throw new AppError(422, '菜谱名称不能为空');
    }

    const recipe = await prisma.familyRecipe.create({
      data: {
        familyId,
        creatorId: user.id,
        title: title.trim(),
        coverImage: coverImage || null,
        cookingTime: cookingTime || null,
        difficulty: difficulty || '简单',
        tags: tags ? JSON.stringify(tags) : JSON.stringify([]),
        ingredients: ingredients ? JSON.stringify(ingredients) : JSON.stringify([]),
        steps: steps ? JSON.stringify(steps) : JSON.stringify([]),
        tips: tips || null,
        source: source || 'ai',
      },
    });

    res.json(
      success({
        ...recipe,
        tags: recipe.tags ? JSON.parse(recipe.tags) : [],
        ingredients: recipe.ingredients ? JSON.parse(recipe.ingredients) : [],
        steps: recipe.steps ? JSON.parse(recipe.steps) : [],
      })
    );
  })
);

<<<<<<< HEAD
// ── 批量保存菜谱（如将今日食谱套餐一键全部存为菜谱） ─────────
router.post(
  '/batch',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { recipes = [] } = req.body;

    if (!Array.isArray(recipes) || recipes.length === 0) {
      throw new AppError(422, '保存的菜谱列表不能为空');
    }

    const createdList = [];
    for (const r of recipes) {
      const title = (r.title || r.name || '').trim();
      if (!title) continue;

      const created = await prisma.familyRecipe.create({
        data: {
          familyId,
          creatorId: user.id,
          title,
          coverImage: r.coverImage || null,
          cookingTime: r.cookingTime || null,
          difficulty: r.difficulty || '简单',
          tags: JSON.stringify(Array.isArray(r.tags) ? r.tags : (r.dishType ? [r.dishType] : [])),
          ingredients: JSON.stringify(Array.isArray(r.ingredients) ? r.ingredients : []),
          steps: JSON.stringify(Array.isArray(r.steps) ? r.steps : []),
          tips: r.tips || null,
          source: r.source || 'ai',
        },
      });
      createdList.push(created);
    }

    res.json(success({ count: createdList.length, recipes: createdList }));
  })
);

=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
// ── 删除菜谱 ─────────────────────────────────────────────────
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const recipe = await prisma.familyRecipe.findFirst({ where: { id, familyId } });
    if (!recipe) throw new AppError(404, '菜谱不存在');

    await prisma.familyRecipe.delete({ where: { id } });
    res.json(success({ deletedId: id }));
  })
);

export default router;
