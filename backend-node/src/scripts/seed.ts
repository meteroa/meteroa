import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  { name: '餐饮', type: 2, icon: 'food', sort: 1 },
  { name: '交通', type: 2, icon: 'car', sort: 2 },
  { name: '购物', type: 2, icon: 'shopping', sort: 3 },
  { name: '居住', type: 2, icon: 'home', sort: 4 },
  { name: '医疗', type: 2, icon: 'medical', sort: 5 },
  { name: '加油', type: 2, icon: 'fuel', sort: 6 },
  { name: '工资', type: 1, icon: 'salary', sort: 1 },
  { name: '奖金', type: 1, icon: 'bonus', sort: 2 },
  { name: '兼职', type: 1, icon: 'parttime', sort: 3 },
];

export async function seedDefaultCategories(): Promise<void> {
  const existing = await prisma.accountingCategory.count({
    where: { familyId: null },
  });

  if (existing > 0) {
    console.log('Default categories already exist, skipping seed.');
    return;
  }

  await prisma.accountingCategory.createMany({
    data: DEFAULT_CATEGORIES.map((cat) => ({
      ...cat,
      familyId: null,
    })),
  });

  console.log('Default categories seeded successfully.');
}