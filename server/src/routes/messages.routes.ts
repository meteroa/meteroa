import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, 'No access to current family');
  }
  return currentFamilyId;
}

const TYPE_LABELS: Record<string, string> = {
  message: '留言',
  announcement: '公告',
  mood: '心情',
  photo: '照片',
};

// GET /api/messages?type=&page=&size=
router.get(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { type, page = '1', size = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const sizeNum = Math.min(50, Math.max(1, parseInt(size as string) || 20));
    const skip = (pageNum - 1) * sizeNum;

    const where: any = { familyId };
    if (type && type !== 'all') where.type = type;

    const total = await prisma.familyMessage.count({ where });
    const messages = await prisma.familyMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: sizeNum,
      include: { user: { select: { id: true, nickname: true, avatar: true } } },
    });

    res.json(success({
      items: messages.map((m) => {
        let pics: string[] = [];
        try { pics = m.pics ? JSON.parse(m.pics) : []; } catch { pics = []; }
        return {
          id: m.id,
          type: m.type,
          typeLabel: TYPE_LABELS[m.type] || m.type,
          content: m.content,
          pics,
          userId: m.userId,
          creator: m.user?.nickname || '家庭成员',
          avatar: m.user?.avatar || null,
          createdAt: m.createdAt,
        };
      }),
      total,
      page: pageNum,
      size: sizeNum,
    }));
  })
);

// POST /api/messages
router.post(
  '',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { type, content, pics } = req.body;

    const msgType = type && ['message', 'announcement', 'mood', 'photo'].includes(type) ? type : 'message';
    if (!content || !String(content).trim()) {
      if (msgType !== 'photo') throw new AppError(422, 'Content is required');
    }
    const picsArr = Array.isArray(pics) ? pics.filter((p) => typeof p === 'string') : [];

    const message = await prisma.familyMessage.create({
      data: {
        familyId,
        userId: user.id,
        type: msgType,
        content: String(content || '').trim(),
        pics: picsArr.length ? JSON.stringify(picsArr) : null,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success(message));
  })
);

// DELETE /api/messages/:id
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id);
    const existing = await prisma.familyMessage.findUnique({ where: { id } });
    if (!existing || existing.familyId !== familyId) throw new AppError(404, 'Message not found');
    if (existing.userId !== user.id) throw new AppError(403, 'Only the creator can delete this message');
    await prisma.familyMessage.delete({ where: { id } });
    res.json(success(null));
  })
);

// ═══ 私信：成员↔成员 / 成员↔管理员 ═══════════════════════════
// 约定：
//   recipientRole='member' 时 recipientId 为收件成员；
//   recipientRole='admin'  时 recipientId=null，表示发给管理员；
//   senderRole='admin'     表示该条为管理员回复（senderId 记为家庭 owner，便于满足标记）。
const ADMIN_NAME = '管理员';

async function familyMemberUsers(familyId: number) {
  const members = await prisma.familyMember.findMany({
    where: { familyId },
    include: { user: { select: { id: true, nickname: true, avatar: true } } },
  });
  return members.map((m) => m.user);
}

function presentPrivate(m: any, nameOf: (id: number, role: string) => string) {
  const senderRole = m.senderRole || 'member';
  return {
    id: m.id,
    familyId: m.familyId,
    senderId: m.senderId,
    senderRole,
    senderName: nameOf(m.senderId, senderRole),
    recipientId: m.recipientId ?? null,
    recipientRole: m.recipientRole,
    content: m.content,
    type: m.type,
    isRead: m.isRead,
    createdAt: m.createdAt,
  };
}

// POST /api/messages/private - 发送私信
router.post(
  '/private',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { recipientId, recipientRole, content, type } = req.body;

    const role = recipientRole === 'admin' ? 'admin' : 'member';
    const text = String(content ?? '').trim();
    if (!text) throw new AppError(422, 'Content is required');

    let rid: number | null = null;
    if (role === 'member') {
      rid = parseInt(recipientId);
      if (!rid || isNaN(rid)) throw new AppError(422, 'recipientId is required');
      if (rid === user.id) throw new AppError(422, '不能给自己发送私信');
      const isMember = await prisma.familyMember.findFirst({ where: { familyId, userId: rid } });
      if (!isMember) throw new AppError(404, '收件人不在当前家庭');
    }

    const msg = await prisma.privateMessage.create({
      data: {
        familyId,
        senderId: user.id,
        senderRole: 'member',
        recipientId: rid,
        recipientRole: role,
        content: text,
        type: typeof type === 'string' && type ? type : 'text',
        isRead: 0,
        createdAt: new Date().toISOString(),
      },
    });
    res.json(success({ id: msg.id, createdAt: msg.createdAt }));
  })
);

// GET /api/messages/private/threads - 我的会话列表（家庭成员 + 管理员）
router.get(
  '/private/threads',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const [members, msgs] = await Promise.all([
      familyMemberUsers(familyId),
      prisma.privateMessage.findMany({
        where: {
          familyId,
          OR: [
            // 我发给管理员
            { senderId: user.id, recipientRole: 'admin' },
            // 管理员回复给我
            { senderRole: 'admin', recipientId: user.id },
            // 成员发给我的
            { senderRole: 'member', recipientId: user.id },
            // 我发给成员
            { senderRole: 'member', senderId: user.id, recipientRole: 'member' },
          ],
        },
        orderBy: { id: 'asc' },
      }),
    ]);

    const nicknames = new Map<number, string>(members.map((m) => [m.id, m.nickname]));
    const nameOf = (id: number, role: string) => (role === 'admin' ? ADMIN_NAME : nicknames.get(id) || '家庭成员');

    const partnerKeyOf = (m: any): string => {
      if (m.recipientRole === 'admin' || m.senderRole === 'admin') return 'admin';
      const other = m.senderId === user.id ? m.recipientId : m.senderId;
      return `u:${other}`;
    };

    const lastByPartner = new Map<string, any>();
    const unreadByPartner = new Map<string, number>();
    for (const m of msgs) {
      const key = partnerKeyOf(m);
      lastByPartner.set(key, m);
      // 未读 = 非我（成员身份）发出 && 未读
      const mine = m.senderRole !== 'admin' && m.senderId === user.id;
      if (!mine && m.isRead === 0) {
        unreadByPartner.set(key, (unreadByPartner.get(key) || 0) + 1);
      }
    }

    const items: any[] = members
      .filter((m) => m.id !== user.id)
      .map((m) => {
        const key = `u:${m.id}`;
        const last = lastByPartner.get(key);
        return {
          partner: { id: m.id, nickname: m.nickname, avatar: m.avatar, role: 'member' },
          last: last ? presentPrivate(last, nameOf) : null,
          unread: unreadByPartner.get(key) || 0,
        };
      });

    const adminLast = lastByPartner.get('admin');
    items.unshift({
      partner: { id: 0, nickname: ADMIN_NAME, avatar: null, role: 'admin' },
      last: adminLast ? presentPrivate(adminLast, nameOf) : null,
      unread: unreadByPartner.get('admin') || 0,
    });

    items.sort((a, b) => {
      const ta = a.last ? String(a.last.createdAt) : '';
      const tb = b.last ? String(b.last.createdAt) : '';
      if (a.partner.role === 'admin' && !a.last) return -1;
      if (b.partner.role === 'admin' && !b.last) return 1;
      return tb.localeCompare(ta);
    });

    res.json(success({ items, totalUnread: [...unreadByPartner.values()].reduce((s, n) => s + n, 0) }));
  })
);

// GET /api/messages/private?withRole=admin|member&withId= - 会话消息（升序）
router.get(
  '/private',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const withRole = req.query.withRole === 'admin' ? 'admin' : 'member';

    let where: Record<string, unknown>;
    if (withRole === 'admin') {
      where = {
        familyId,
        OR: [
          { senderId: user.id, recipientRole: 'admin' },
          { senderRole: 'admin', recipientId: user.id },
        ],
      };
    } else {
      const pid = parseInt(req.query.withId as string);
      if (!pid || isNaN(pid)) throw new AppError(422, 'withId is required');
      where = {
        familyId,
        OR: [
          { senderId: user.id, recipientId: pid, recipientRole: 'member' },
          { senderId: pid, recipientId: user.id, recipientRole: 'member' },
        ],
      };
    }

    const msgs = await prisma.privateMessage.findMany({ where, orderBy: { id: 'asc' } });
    const members = await familyMemberUsers(familyId);
    const nicknames = new Map<number, string>(members.map((m) => [m.id, m.nickname]));
    const nameOf = (id: number, role: string) => (role === 'admin' ? ADMIN_NAME : nicknames.get(id) || '家庭成员');

    res.json(success({ items: msgs.map((m) => presentPrivate(m, nameOf)) }));
  })
);

// POST /api/messages/private/read-all - 标记某会话为已读
router.post(
  '/private/read-all',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { withRole, withId } = req.body;

    let where: Record<string, unknown>;
    if (withRole === 'admin') {
      where = { familyId, recipientId: user.id, senderRole: 'admin', isRead: 0 };
    } else {
      const pid = parseInt(withId);
      if (!pid || isNaN(pid)) throw new AppError(422, 'withId is required');
      where = { familyId, senderId: pid, recipientId: user.id, isRead: 0 };
    }

    const result = await prisma.privateMessage.updateMany({ where, data: { isRead: 1 } });
    res.json(success({ updated: result.count }));
  })
);

export default router;
