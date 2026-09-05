import { api } from './api';

// 从标题中提取「关联到 X」的关联者名称（「家庭」为旧版默认兜底，视为未设置，返回空）
export function extractAssocName(title) {
  if (!title) return '';
  const m = /关联到\s*([^\s，,。！？]+)/.exec(title);
  if (!m) return '';
  const name = m[1].replace(/【|】/g, '').trim();
  return name === '家庭' ? '' : name;
}

// 从标题中去除「，关联到 X」片段（保留其余内容）
export function stripAssoc(title) {
  if (!title) return title;
  return title
    .replace(/(?:，|,)\s*关联到\s*[^\s，,。！？]+/g, '')
    .replace(/[，,]\s*$/, '')
    .trim();
}

// 按名称跳转：优先命中实体详情，否则跳转事件列表并按该关键词搜索
export async function navigateToName(name) {
  if (!name) return;
  const clean = String(name).split('（')[0].split('(')[0].replace(/【|】/g, '').trim();
  if (!clean) return;
  try {
    const res = await api.getEntities();
    const list = res?.data?.items || res?.data || [];
    const found = list.find((e) => e.name === clean);
    if (found) {
      uni.navigateTo({ url: `/pages/entity/detail?id=${found.id}` });
      return;
    }
  } catch (e) { /* 实体查询失败则回退事件搜索 */ }
  uni.navigateTo({ url: `/pages/events/index?keyword=${encodeURIComponent(clean)}` });
}
