/**
 * 离线暂存队列白名单路由、可读摘要生成与离线图片占位符解析工具
 */

export const OFFLINE_FILE_PREFIX = 'offline-file://';

const OFFLINE_CREATE_RULES = [
  {
    pattern: /^\/accounting\/records(?:\?.*)?$/,
    label: '记账流水',
    summarize: (d) => {
      const dir = Number(d?.type) === 1 ? '收入' : '支出';
      const amt = d?.amount ? `¥${d.amount}` : '';
      const remark = d?.remark ? ` · ${String(d.remark).slice(0, 18)}` : '';
      return `${dir} ${amt}${remark}`.trim();
    },
  },
  {
    pattern: /^\/vehicles\/\d+\/fuel(?:\?.*)?$/,
    label: '加油/充电',
    summarize: (d) => {
      const amt = d?.actualAmount ? `¥${d.actualAmount}` : '';
      const vol = d?.volume ? `${d.volume}` : '';
      const mi = d?.mileage ? `${d.mileage}km` : '';
      return [amt, vol, mi].filter(Boolean).join(' · ') || '车辆能源记录';
    },
  },
  {
    pattern: /^\/vehicles\/\d+\/expenses(?:\?.*)?$/,
    label: '车辆费用',
    summarize: (d) => {
      const title = d?.title || d?.expenseType || '维保费用';
      const amt = d?.amount ? ` ¥${d.amount}` : '';
      return `${title}${amt}`;
    },
  },
  {
    pattern: /^\/vehicles\/\d+\/logs(?:\?.*)?$/,
    label: '车辆日志',
    summarize: (d) => d?.title || '行车记录',
  },
  {
    pattern: /^\/todos(?:\?.*)?$/,
    label: '家庭待办',
    summarize: (d) => d?.title || '新建待办',
  },
  {
    pattern: /^\/family\/logs(?:\?.*)?$/,
    label: '家庭事件',
    summarize: (d) => d?.title || '新建家庭事件',
  },
  {
    pattern: /^\/family\/notes(?:\?.*)?$/,
    label: '家庭笔记',
    summarize: (d) => d?.title || '新建笔记',
  },
  {
    pattern: /^\/messages(?:\?.*)?$/,
    label: '家庭留言',
    summarize: (d) => (d?.content ? String(d.content).slice(0, 24) : '发送留言'),
  },
  {
    pattern: /^\/health\/metrics(?:\?.*)?$/,
    label: '健康指标',
    summarize: (d) => `${d?.metricType || '指标'} ${d?.value ?? ''}${d?.unit || ''}`.trim(),
  },
  {
    pattern: /^\/purchase-plans(?:\?.*)?$/,
    label: '采购清单',
    summarize: (d) => d?.title || '新建采购计划',
  },
  {
    pattern: /^\/dates(?:\?.*)?$/,
    label: '重要日期',
    summarize: (d) => [d?.title, d?.date].filter(Boolean).join(' · ') || '新建纪念日',
  },
  {
    pattern: /^\/gift\/records(?:\?.*)?$/,
    label: '人情礼薄',
    summarize: (d) => {
      const dir = d?.direction === 'receive' ? '收礼' : '随礼';
      const evt = d?.eventType || '';
      const amt = d?.amount ? `¥${d.amount}` : '';
      return `${dir} ${evt} ${amt}`.trim();
    },
  },
];

export function matchOfflineCreatableRoute(url, method) {
  if (String(method || 'GET').toUpperCase() !== 'POST') return null;
  if (!url || typeof url !== 'string') return null;
  for (const rule of OFFLINE_CREATE_RULES) {
    if (rule.pattern.test(url)) return rule;
  }
  return null;
}

export function isCacheableGetRoute(url, method) {
  if (String(method || 'GET').toUpperCase() !== 'GET') return false;
  if (!url || typeof url !== 'string') return false;
  if (/^\/(auth|admin|ai|data\/export|upload)/.test(url)) return false;
  return true;
}

export function buildScopedCacheKey(url, userKey = 'familyhub_user') {
  let userScope = 'anon';
  try {
    const raw = uni.getStorageSync(userKey) || uni.getStorageSync('familyhub_user');
    const user = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (user && user.id) {
      userScope = `u${user.id}_f${user.currentFamilyId || 0}`;
    }
  } catch {
    /* ignore */
  }
  return `${userScope}:${url}`;
}

export function generateClientId() {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 6);
  return `off_${ts}_${rand}${rand2}`;
}

/**
 * 递归提取并替换 payload 中的 offline-file:// 本地图片占位路径
 * 同时支持普通字符串字段、数组、以及 JSON 序列化字符串（如 pics: '["offline-file://..."]'）
 */
export async function resolveOfflineFilesInPayload(payload, uploadFn) {
  const uploadedLocalPaths = [];

  async function walk(val) {
    if (typeof val === 'string') {
      if (val.startsWith(OFFLINE_FILE_PREFIX)) {
        const localPath = val.slice(OFFLINE_FILE_PREFIX.length);
        const res = await uploadFn(localPath);
        if (!res || res.code !== 200 || !res.data?.url) {
          throw new Error(res?.msg || '离线图片补传失败');
        }
        uploadedLocalPaths.push(localPath);
        return res.data.url;
      }
      // 兼容 JSON 字符串化的图片数组（如 pics: '["offline-file://..."]'）
      if (val.includes(OFFLINE_FILE_PREFIX) && (val.startsWith('[') || val.startsWith('{'))) {
        try {
          const parsed = JSON.parse(val);
          const resolved = await walk(parsed);
          return JSON.stringify(resolved);
        } catch {
          return val;
        }
      }
      return val;
    }
    if (Array.isArray(val)) {
      const next = [];
      for (const item of val) {
        next.push(await walk(item));
      }
      return next;
    }
    if (val && typeof val === 'object') {
      const next = {};
      for (const [k, v] of Object.entries(val)) {
        next[k] = await walk(v);
      }
      return next;
    }
    return val;
  }

  const resolvedPayload = await walk(payload);
  return { resolvedPayload, uploadedLocalPaths };
}
