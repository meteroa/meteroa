import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

// 一级类目
const DEFAULT_CATEGORIES = [
  { name: '餐饮', type: 2, icon: 'food', sort: 1 },
  { name: '交通', type: 2, icon: 'car', sort: 2 },
  { name: '购物', type: 2, icon: 'shopping', sort: 3 },
  { name: '居住', type: 2, icon: 'home', sort: 4 },
  { name: '医疗', type: 2, icon: 'medical', sort: 5 },
  { name: '教育', type: 2, icon: 'education', sort: 6 },
  { name: '娱乐', type: 2, icon: 'entertainment', sort: 7 },
  { name: '工资', type: 1, icon: 'salary', sort: 1 },
  { name: '奖金', type: 1, icon: 'bonus', sort: 2 },
  { name: '兼职', type: 1, icon: 'parttime', sort: 3 },
];

// 交通子类目（与 VehicleExpense.expenseType 映射）
const TRANSPORT_SUBCATEGORIES = [
  { name: '油费', icon: 'fuel', sort: 1 },
  { name: '保养维修', icon: 'maintenance', sort: 2 },
  { name: '保险', icon: 'insurance', sort: 3 },
  { name: '税费', icon: 'tax', sort: 4 },
  { name: '停车费', icon: 'parking', sort: 5 },
  { name: '过路费', icon: 'toll', sort: 6 },
  { name: '洗车', icon: 'wash', sort: 7 },
  { name: '违章罚款', icon: 'fine', sort: 8 },
  { name: '其他杂项', icon: 'other', sort: 9 },
];

export async function seedDefaultCategories(): Promise<void> {
  const existing = await prisma.accountingCategory.count({
    where: { familyId: null },
  });

  if (existing > 0) {
    logger.debug('Default categories already exist, skipping seed');
    return;
  }

  // 创建一级类目
  await prisma.accountingCategory.createMany({
    data: DEFAULT_CATEGORIES.map((cat) => ({
      ...cat,
      familyId: null,
      parentId: null,
    })),
  });

  // 查找"交通"类目 ID，创建子分类
  const transport = await prisma.accountingCategory.findFirst({
    where: { name: '交通', familyId: null },
  });

  if (transport) {
    await prisma.accountingCategory.createMany({
      data: TRANSPORT_SUBCATEGORIES.map((sub) => ({
        ...sub,
        type: 2, // 支出
        familyId: null,
        parentId: transport.id,
      })),
    });
  }

  logger.info('Default categories seeded successfully (with subcategories)');
}

/**
 * 车辆费用类型 → 记账子分类名 映射
 * 用于 VehicleExpense / FuelRecord 自动同步记账时查找对应分类
 */
export const EXPENSE_TYPE_CATEGORY_MAP: Record<string, string> = {
  fuel: '油费',
  maintenance: '保养维修',
  insurance: '保险',
  tax: '税费',
  parking: '停车费',
  toll: '过路费',
  wash: '洗车',
  fine: '违章罚款',
  other: '其他杂项',
};