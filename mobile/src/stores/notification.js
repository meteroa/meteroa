// 通知中心全局状态：未读角标 + 消息推送开关 + 轮询
// 供 FHTabbar（"我的"角标）、我的页、系统消息页共享，保证跨页面实时一致。
import { defineStore } from "pinia";
import { api } from "../utils/api";
import config from "../config/index.js";

const POLL_INTERVAL = 30 * 1000; // 每 30 秒轮询一次
const STORE_KEY = "familyhub_notify_pref";

export const useNotificationStore = defineStore("notification", {
  state: () => ({
    unreadCount: 0,
    notifyEnabled: 1, // 消息推送开关：1 开 / 0 关（与后端 User.notifyEnabled 同步）
    initialized: false,
    // 轮询去重：仅单例计时器
    timer: null,
    prevUnread: -1, // 上次轮询到的未读数；-1 表示尚未首轮
  }),

  actions: {
    // 初始化：读偏好 → 首轮计数 → 启动轮询（幂等）
    async init() {
      await this.refreshPref();
      await this.load();
      this.startPolling();
    },

    // 从本地缓存 + 服务端读取用户推送开关
    async refreshPref() {
      try {
        const stored = uni.getStorageSync(STORE_KEY);
        if (stored !== "" && stored !== undefined && stored !== null) {
          this.notifyEnabled = Number(stored) === 0 ? 0 : 1;
        }
      } catch { /* ignore */ }
      try {
        const res = await api.getUserInfo();
        if (res.code === 200 && res.data) {
          const v = res.data.notifyEnabled;
          if (v === 0 || v === 1) {
            this.notifyEnabled = v;
            uni.setStorageSync(STORE_KEY, v);
          }
        }
      } catch { /* ignore */ }
    },

    // 拉取最新的未读通知数（开关关闭时强制隐藏角标）
    async load() {
      if (this.notifyEnabled === 0) {
        this.unreadCount = 0;
        this.initialized = true;
        return;
      }
      try {
        const res = await api.getNotifications();
        if (res.code === 200 && Array.isArray(res.data)) {
          const count = res.data.filter((n) => n.isRead === 0).length;
          // 新消息提示：仅在轮询场景（已初始化）且未读数增加时提醒，避免页面首次加载弹 toast
          if (
            this.initialized &&
            this.prevUnread >= 0 &&
            count > this.prevUnread &&
            count > 0
          ) {
            uni.showToast({ title: `收到 ${count - this.prevUnread} 条新系统消息`, icon: "none" });
          }
          this.prevUnread = count;
          this.unreadCount = count;
        }
      } catch { /* ignore */ }
      this.initialized = true;
    },

    // 切换推送开关（同步后端 + 本地缓存 + 立即隐藏角标）
    async setNotifyEnabled(v) {
      const val = v ? 1 : 0;
      const prev = this.notifyEnabled;
      this.notifyEnabled = val;
      uni.setStorageSync(STORE_KEY, val);
      if (val === 0) {
        this.unreadCount = 0;
        this.stopPolling();
      } else {
        await this.load();
        this.startPolling();
      }
      try {
        const res = await api.updateUser({ notifyEnabled: val });
        if (res.code === 200 && (res.data?.notifyEnabled === 0 || res.data?.notifyEnabled === 1)) {
          this.notifyEnabled = res.data.notifyEnabled;
          uni.setStorageSync(STORE_KEY, res.data.notifyEnabled);
          if (res.data.notifyEnabled === 0) this.unreadCount = 0;
        }
      } catch {
        // 后端同步失败时回滚本地状态，避免假状态
        this.notifyEnabled = prev;
        uni.setStorageSync(STORE_KEY, prev);
        if (prev === 1) this.startPolling();
      }
    },

    // 单条已读 → 本地即时递减角标
    markRead() {
      if (this.unreadCount > 0) {
        this.unreadCount -= 1;
        this.prevUnread = this.unreadCount;
      }
    },

    // 全部标为已读
    markAllRead() {
      this.unreadCount = 0;
      this.prevUnread = 0;
    },

    // 轮询：仅登录 & 开启推送时运行；幂等
    startPolling() {
      if (this.timer || !this.notifyEnabled) return;
      this.timer = setInterval(() => {
        const hasToken = uni.getStorageSync(config.tokenKey) || uni.getStorageSync("familyhub_token") || uni.getStorageSync(config.userKey);
        if (!hasToken) return;
        this.load();
      }, POLL_INTERVAL);
    },

    stopPolling() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    },
  },
});