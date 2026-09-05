import { prisma } from '../lib/prisma';

/**
 * Automatically creates a system log in the family logs table.
 * Follows the format: "Creator created/completed what, associated to whom"
 */
export async function createSystemLog({
  userId,
  familyId,
  action, // e.g. "创建了记账支出 [餐饮: 50.00元]", "完成了待办任务 [去超市]"
  entityId,
  logType, // e.g. "consumption", "task_created", "task_completed", "asset_change", "refuel", "expense", "log"
  content = null,
  relatedIds = null
}: {
  userId: number;
  familyId: number;
  action: string;
  entityId: number | null;
  logType: string;
  content?: string | null;
  relatedIds?: string | null;
}) {
  // 1. Get creator name (nickname)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { nickname: true }
  });
  const creatorName = user?.nickname || '家庭成员';

  // 2. Get associated entity name
  let target: string | null = null;
  if (entityId) {
    const entity = await prisma.entity.findUnique({
      where: { id: entityId },
      select: { name: true }
    });
    if (entity) {
      target = entity.name;
    }
  }

  // 3. Format title: "创建者 创建了什么，关联到谁"（无关联实体时不追加「关联到」）
  // Note: the action parameter should contain the verb (e.g. "创建了记账支出 [餐饮: 50元]")
  const title = target ? `${creatorName} ${action}，关联到 ${target}` : `${creatorName} ${action}`;

  // 4. Save to database
  const log = await prisma.familyLog.create({
    data: {
      familyId,
      userId,
      title,
      content: content || null,
      logDate: new Date().toISOString().substring(0, 10),
      logType,
      entityId: entityId || null,
      relatedIds: relatedIds || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  });

  return log;
}
