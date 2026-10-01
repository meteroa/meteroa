// 功能模块注册表 —— 首页宫格 / 更多服务页 / 拖拽排序 / AI 的单一事实源
// key 与 server/src/routes/module.routes.ts 的 VALID_MODULE_KEYS 保持一致
export const MODULES = [
  { key: 'accounting', label: '账目',    icon: '💰', bg: '#07c160', url: '/pages/statistics/index', category: 'switchable' },
  { key: 'events',     label: '事件',    icon: '🎉', bg: '#f97316', url: '/pages/events/index', category: 'switchable' },
  { key: 'purchase',   label: '采购',    icon: '🛒', bg: '#576b95', url: '/pages/purchase/index', category: 'shared' },
  { key: 'notes',      label: '笔记',    icon: '📒', bg: '#fab702', url: '/pages/note/index', category: 'switchable' },
  { key: 'todo',       label: '待办',    icon: '📋', bg: '#ef4444', url: '/pages/todo/index', category: 'switchable' },
  { key: 'dates',      label: '日期',    icon: '📅', bg: '#f97316', url: '/pages/dates/index', category: 'switchable' },
  { key: 'health',     label: '健康',    icon: '❤️', bg: '#10b981', url: '/pages/health/index', category: 'private' },
  { key: 'genealogy',  label: '家谱',    icon: '🌳', bg: '#6366f1', url: '/pages/genealogy/index', category: 'shared' },
  { key: 'vault',      label: '保险箱',  icon: '🔐', bg: '#64748b', url: '/pages/vault/index', category: 'private' },
  { key: 'files',      label: '证件库',  icon: '📁', bg: '#0ea5e9', url: '/pages/files/index', category: 'private' },
  { key: 'messages',    label: '留言板',    icon: '💬', bg: '#ec4899', url: '/pages/messages/index', category: 'shared' },
  { key: 'rewards',     label: '积分',      icon: '⭐', bg: '#f59e0b', url: '/pages/rewards/index', category: 'shared' },
  { key: 'price_saver', label: '智惠采买',  icon: '🧾', bg: '#e11d48', url: '/pages/price-saver/index', category: 'shared' },
  { key: 'recipes',     label: '灵感厨房',  icon: '🍳', bg: '#d97706', url: '/pages/recipes/index', category: 'shared' },
  { key: 'gift_book',   label: '人情礼薄',  icon: '🧧', bg: '#e11d48', url: '/pages/gift-book/index', category: 'switchable' },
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

// 跳转模块页（familyTab 特殊处理）
export function openModule(m) {
  const url = m.familyTab !== undefined && m.url.startsWith('/pages/family/index')
    ? `${m.url}?tab=${m.familyTab}`
    : m.url;
  uni.navigateTo({ url });
}
