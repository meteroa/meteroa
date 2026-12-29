/**
 * 底部主 Tab 跨页切换动效协调器：
 * - 在调用 uni.switchTab 前记录来源索引与目标索引
 * - 目标页 onShow 时：
 *   1) 为 FHTabbar 提供「从旧 Tab 滑向当前 Tab」的真实滑块起止坐标
 *   2) 为页面主体提供带方向感的轻量 GPU 滑入动画（左→右 / 右→左）
 */
import { ref } from "vue";
import { onShow } from "@dcloudio/uni-app";

const STORAGE_KEY = "fh_tab_transition_meta";
const MAX_AGE_MS = 2000;

export interface TabTransitionMeta {
  from: number;
  to: number;
  ts: number;
}

export function recordTabTransition(from: number, to: number) {
  try {
    const meta: TabTransitionMeta = { from, to, ts: Date.now() };
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

export function peekTabTransition(expectedTo: number): TabTransitionMeta | null {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY);
    if (!raw) return null;
    const meta = (typeof raw === "string" ? JSON.parse(raw) : raw) as TabTransitionMeta;
    if (!meta || typeof meta.from !== "number" || typeof meta.to !== "number") return null;
    if (Date.now() - (meta.ts || 0) > MAX_AGE_MS) return null;
    if (meta.to !== expectedTo || meta.from === expectedTo) return null;
    return meta;
  } catch {
    return null;
  }
}

export function clearTabTransition() {
  try {
    uni.removeStorageSync(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * 4 个主 Tab 页面专用：根据切换方向在 onShow 时播放细腻的 60fps GPU 滑入动效
 */
export function useTabPageMotion(pageIndex: number) {
  const motionClass = ref("");
  let timer: any = null;

  onShow(() => {
    const meta = peekTabTransition(pageIndex);
    if (!meta) return;
    const cls = meta.to > meta.from ? "mt-tab-enter-right" : "mt-tab-enter-left";
    motionClass.value = "";
    clearTimeout(timer);
    setTimeout(() => {
      motionClass.value = cls;
      timer = setTimeout(() => {
        motionClass.value = "";
      }, 320);
    }, 10);
  });

  return { motionClass };
}
