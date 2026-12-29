// 功能模块注册表 —— 首页宫格 / 更多服务页 / 拖拽排序 / AI 的单一事实源
// key 与 server/src/routes/module.routes.ts 的 VALID_MODULE_KEYS 保持一致
export const MODULES = [
  { key: 'accounting', label: '账目',    icon: '💰', tmIcon: 'wallet-line', bg: 'linear-gradient(145deg, #0ea76b, #059669)', url: '/pages/statistics/index', category: 'switchable' },
  { key: 'events',     label: '事件',    icon: '🎉', tmIcon: 'calendar-event-line', bg: 'linear-gradient(145deg, #f59e0b, #d97706)', url: '/pages/events/index', category: 'switchable' },
  { key: 'purchase',   label: '采购',    icon: '🛒', tmIcon: 'shopping-cart-line', bg: 'linear-gradient(145deg, #3b82f6, #2563eb)', url: '/pages/purchase/index', category: 'shared' },
  { key: 'notes',      label: '笔记',    icon: '📒', tmIcon: 'file-text-line', bg: 'linear-gradient(145deg, #fbbf24, #d97706)', url: '/pages/note/index', category: 'switchable' },
  { key: 'todo',       label: '待办',    icon: '📋', tmIcon: 'todo-line', bg: 'linear-gradient(145deg, #f26b70, #e5484d)', url: '/pages/todo/index', category: 'switchable' },
  { key: 'dates',      label: '日期',    icon: '📅', tmIcon: 'calendar-check-line', bg: 'linear-gradient(145deg, #fb923c, #ea580c)', url: '/pages/dates/index', category: 'switchable' },
  { key: 'health',     label: '健康',    icon: '❤️', tmIcon: 'heart-pulse-line', bg: 'linear-gradient(145deg, #14b8a6, #0d9488)', url: '/pages/health/index', category: 'private' },
  { key: 'genealogy',  label: '家谱',    icon: '🌳', tmIcon: 'seedling-line', bg: 'linear-gradient(145deg, #6366f1, #4f46e5)', url: '/pages/genealogy/index', category: 'shared' },
  { key: 'vault',      label: '保险箱',  icon: '🔐', tmIcon: 'lock-password-line', bg: 'linear-gradient(145deg, #465851, #1e2e28)', url: '/pages/vault/index', category: 'private' },
  { key: 'files',      label: '证件库',  icon: '📁', tmIcon: 'id-card-line', bg: 'linear-gradient(145deg, #0ea5e9, #0284c7)', url: '/pages/files/index', category: 'private' },
  { key: 'messages',    label: '留言板',    icon: '💬', tmIcon: 'chat-smile-line', bg: 'linear-gradient(145deg, #ec4899, #db2777)', url: '/pages/messages/index', category: 'shared' },
  { key: 'rewards',     label: '积分',      icon: '⭐', tmIcon: 'trophy-line', bg: 'linear-gradient(145deg, #f59e0b, #b45309)', url: '/pages/rewards/index', category: 'shared' },
  { key: 'price_saver', label: '智惠采买',  icon: '🧾', tmIcon: 'price-tag-line', bg: 'linear-gradient(145deg, #f43f5e, #e11d48)', url: '/pages/price-saver/index', category: 'shared' },
  { key: 'recipes',     label: '灵感厨房',  icon: '🍳', tmIcon: 'bowl-line', bg: 'linear-gradient(145deg, #f97316, #c2410c)', url: '/pages/recipes/index', category: 'shared' },
  { key: 'gift_book',   label: '人情礼薄',  icon: '🧧', tmIcon: 'red-packet-line', bg: 'linear-gradient(145deg, #e5484d, #c62d33)', url: '/pages/gift-book/index', category: 'switchable' },
  { key: 'ai',          label: 'AI助手',    icon: '🧠', logo: 'ai', bg: 'transparent', url: '/pages/ai/index', category: 'switchable' },
];

// 模块分类元信息：可切换(个人/家庭视图) / 家庭共享 / 个人隐私
export const MODULE_CATEGORIES = {
  switchable: { label: '可切换', color: '#4c8df6', desc: '支持个人/家庭视图切换' },
  shared:     { label: '共享',   color: '#1fbe6b', desc: '家庭共享，全员可见' },
  private:    { label: '隐私',   color: '#ea5b5b', desc: '个人隐私，仅本人可见' },
};

// 注册表默认顺序（无服务端排序时回退）
export const DEFAULT_MODULE_ORDER = MODULES.map(m => m.key);

// 按给定 key 顺序重排模块列表
export function orderModules(order) {
  if (!Array.isArray(order) || order.length === 0) return MODULES;
  const byKey = new Map(MODULES.map(m => [m.key, m]));
  const ordered = order
    .map(k => byKey.get(k))
    .filter(m => !!m);
  // 补充注册表里有但排序里缺失的模块（保证全量展示）
  const seen = new Set(ordered.map(m => m.key));
  for (const m of MODULES) {
    if (!seen.has(m.key)) ordered.push(m);
  }
  return ordered;
}

// 跳转模块页（tabBar 页走 switchTab 保持常驻不卡顿，familyTab 通过临时存储传递）
export function openModule(m) {
  if (m.url && m.url.startsWith('/pages/family/index')) {
    if (m.familyTab !== undefined) {
      uni.setStorageSync('family_pending_tab', String(m.familyTab));
    }
    uni.switchTab({ url: '/pages/family/index' });
    return;
  }
  uni.navigateTo({ url: m.url });
}
