<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/my/index" />

    <view v-if="notifications.length > 0" class="toolbar">
      <text class="toolbar-text">未读消息: {{ unreadCount }}</text>
      <view v-if="unreadCount > 0" class="toolbar-readall" @click="handleReadAll">全部标为已读</view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <view
        v-for="item in notifications"
        :key="item.id"
        class="notify-card"
        :class="{ read: item.isRead === 1 }"
        @click="openDetail(item)"
      >
        <view class="notify-head">
          <view class="notify-title-wrap">
            <view v-if="item.isRead === 0" class="unread-dot"></view>
            <text class="notify-title">{{ item.title }}</text>
          </view>
          <text class="notify-time">{{ formatDate(item.createdAt) }}</text>
        </view>
        <text class="notify-sender">{{ senderLabel(item) }}</text>
        <text class="notify-content" v-if="item.content">{{ item.content }}</text>
      </view>

      <view v-if="notifications.length === 0" class="empty">
        <tm-icon name="mail-open-line" size="60" color="#ddd"></tm-icon>
        <text class="empty-text">暂无系统通知</text>
      </view>
      <view style="height: 200rpx;"></view>
    </scroll-view>

    <!-- 通知详情底部弹层 -->
    <view v-if="detail" class="detail-overlay" @click="closeDetail"></view>
    <view v-if="detail" class="detail-sheet">
      <view class="sheet-handle"></view>
      <view class="detail-title">{{ detail.title }}</view>
      <view class="detail-meta">
        <text class="detail-label">发送人：</text>
        <text class="detail-value">{{ senderLabel(detail) }}</text>
      </view>
      <view class="detail-meta">
        <text class="detail-label">发送时间：</text>
        <text class="detail-value">{{ formatDateTime(detail.createdAt) }}</text>
      </view>
      <scroll-view scroll-y class="detail-content-scroll">
        <text class="detail-content">{{ detail.content || "（无正文）" }}</text>
      </scroll-view>
      <view class="detail-ok" @click="closeDetail">知道了</view>
    </view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import { api } from "../../utils/api";
import { useNotificationStore } from "../../stores/notification";

const notifications = ref<any[]>([]);
const detail = ref<any>(null);
const notifyStore = useNotificationStore();

const unreadCount = computed(() => notifications.value.filter((n: any) => n.isRead === 0).length);

const ROLE_LABEL: Record<string, string> = {
  admin: "管理员",
  member: "家庭成员",
  system: "系统",
};

function senderLabel(n: any) {
  const role = ROLE_LABEL[n.senderRole] || "";
  const name = n.senderName || n.title || "系统";
  return role ? `${name}（${role}）` : name;
}

async function loadNotifications() {
  try {
    const res = await api.getNotifications();
    if (res.code === 200) notifications.value = res.data;
    notifyStore.load();
  } catch {
    uni.showToast({ title: "加载失败", icon: "none" });
  }
}

function openDetail(item: any) {
  detail.value = item;
  if (item.isRead === 1) return;
  // 本地角标即时递减 + 服务端标记已读
  notifyStore.markRead();
  item.isRead = 1;
  api.readNotification(item.id).catch(() => {
    // 失败则回滚，避免角标与实态不一致
    item.isRead = 0;
    notifyStore.load();
  });
}

function closeDetail() {
  detail.value = null;
}

async function handleReadAll() {
  uni.showLoading({ title: "处理中" });
  try {
    const res = await api.readAllNotifications();
    if (res.code === 200) {
      notifications.value.forEach((n: any) => (n.isRead = 1));
      notifyStore.markAllRead();
      uni.showToast({ title: "已全部标为已读", icon: "success" });
    }
  } catch {
    uni.showToast({ title: "操作失败", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatDateTime(dateStr: string) {
  return formatDate(dateStr);
}

onShow(() => {
  loadNotifications();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }

.toolbar { display: flex; justify-content: space-between; align-items: center; padding: 24rpx 30rpx; background: #ffffff; }
.toolbar-text { font-size: 26rpx; color: #666; }
.toolbar-readall { padding: 8rpx 24rpx; border-radius: 30rpx; background: rgba(31, 190, 107, 0.1); font-size: 26rpx; color: #1fbe6b; }

.content-scroll { flex: 1; height: 0; padding: 20rpx; box-sizing: border-box; }

.notify-card { background: #ffffff; border-radius: 24rpx; padding: 24rpx; margin-bottom: 20rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.notify-card.read { opacity: 0.7; }
.notify-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10rpx; }
.notify-title-wrap { display: flex; align-items: center; gap: 12rpx; flex: 1; }
.unread-dot { width: 16rpx; height: 16rpx; background: #ff4d4f; border-radius: 50%; flex-shrink: 0; }
.notify-title { font-size: 30rpx; font-weight: 700; color: #333; }
.notify-time { font-size: 24rpx; color: #999; flex-shrink: 0; }
.notify-sender { font-size: 22rpx; color: #7c7c7c; display: inline-block; background: #f5f6f7; border-radius: 8rpx; padding: 2rpx 12rpx; margin-bottom: 10rpx; }
.notify-content { font-size: 28rpx; color: #555; line-height: 1.5; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }

.empty { display: flex; flex-direction: column; align-items: center; padding-top: 240rpx; color: #999; gap: 20rpx; }
.empty-text { font-size: 28rpx; color: #999; }

.detail-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 200; }
.detail-sheet { position: fixed; left: 0; right: 0; bottom: 0; background: #ffffff; border-radius: 32rpx 32rpx 0 0; z-index: 201; padding: 16rpx 32rpx calc(32rpx + env(safe-area-inset-bottom)); display: flex; flex-direction: column; box-sizing: border-box; max-height: 75vh; animation: sheetUp 0.28s ease; }
.sheet-handle { width: 64rpx; height: 6rpx; background: #d1d5db; border-radius: 999rpx; margin: 8rpx auto 24rpx; }
.detail-title { font-size: 34rpx; font-weight: 700; color: #1f2937; margin-bottom: 20rpx; }
.detail-meta { display: flex; align-items: baseline; margin-bottom: 12rpx; }
.detail-label { font-size: 26rpx; color: #9ca3af; width: 160rpx; flex-shrink: 0; }
.detail-value { font-size: 28rpx; color: #1f2937; word-break: break-all; }
.detail-content-scroll { flex: 1; height: 0; margin-top: 8rpx; max-height: 300rpx; }
.detail-content { font-size: 28rpx; color: #333; line-height: 1.6; word-break: break-all; }
.detail-ok { margin-top: 24rpx; height: 88rpx; background: #1fbe6b; color: #fff; font-size: 30rpx; font-weight: 700; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }
@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
</style>