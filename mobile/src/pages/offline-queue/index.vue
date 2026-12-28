<template>
  <view class="page-wrap">
    <FHHeader title="离线暂存与同步" fallback-url="/pages/tabbar/my/index" />

    <scroll-view scroll-y class="content-scroll">
      <!-- 状态总览卡 -->
      <view class="hero-card">
        <view class="hero-top">
          <view class="hero-badges">
            <text class="engine-pill">{{ offlineStore.engineLabel }}</text>
            <text :class="['net-pill', offlineStore.isOffline ? 'is-off' : 'is-on']">
              {{ offlineStore.isOffline ? '离线' : '在线' }}
            </text>
          </view>
          <text v-if="offlineStore.lastSyncAt" class="sync-time">上次同步 {{ offlineStore.lastSyncAt }}</text>
        </view>

        <view class="hero-metrics">
          <view class="metric-item">
            <text class="metric-val mt-num">{{ offlineStore.pendingCount }}</text>
            <text class="metric-label">待同步队列</text>
          </view>
          <view class="metric-divider"></view>
          <view class="metric-item">
            <text class="metric-val mt-num" :class="{ 'is-danger': offlineStore.failedCount > 0 }">
              {{ offlineStore.failedCount }}
            </text>
            <text class="metric-label">失败需处理</text>
          </view>
        </view>

        <view class="hero-actions">
          <button
            class="sync-btn"
            :disabled="offlineStore.syncing || offlineStore.pendingCount === 0"
            @click="handleSyncAll"
          >
            {{ offlineStore.syncing ? '正在同步中...' : '立即同步全部' }}
          </button>
          <button class="ghost-btn" @click="handleClearCache">清空读缓存</button>
        </view>

        <text class="hero-tip">
          断网录入的记账、加油/充电、车辆费用、待办、事件、笔记与附件会自动暂存本地，恢复连接或切回前台时按序幂等补传，不会重复入账。
        </text>
      </view>

      <!-- 队列列表 -->
      <view class="section-head">
        <text class="section-title">本地暂存队列</text>
        <text
          v-if="offlineStore.failedCount > 0"
          class="clear-failed-btn"
          @click="handleClearFailed"
        >
          清理失败项
        </text>
      </view>

      <view v-if="offlineStore.queue.length === 0" class="empty-card">
        <text class="empty-title">当前没有待同步记录</text>
        <text class="empty-sub">所有离线录入均已同步至服务器</text>
      </view>

      <view v-else class="queue-list">
        <view v-for="item in offlineStore.queue" :key="item.id" class="queue-card">
          <view class="queue-head">
            <view class="queue-title-row">
              <text class="module-tag">{{ item.moduleLabel }}</text>
              <text :class="['status-tag', `st-${item.status}`]">{{ statusText(item.status) }}</text>
            </view>
            <text class="queue-time mt-num">{{ formatTime(item.createdAt) }}</text>
          </view>

          <text class="queue-summary">{{ item.summary || item.url }}</text>

          <view v-if="item.lastError" class="queue-error">
            <text class="queue-error-text">{{ item.lastError }}</text>
          </view>

          <view class="queue-foot">
            <text class="queue-meta mt-num">重试 {{ item.retryCount }} 次</text>
            <view class="queue-btns">
              <text class="q-btn retry" @click="handleRetry(item.id)">重试</text>
              <text class="q-btn del" @click="handleDelete(item)">删除</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: calc(48rpx + env(safe-area-inset-bottom));"></view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import { useOfflineStore } from "../../stores/offline";

const offlineStore = useOfflineStore();

onMounted(async () => {
  await offlineStore.init();
  await offlineStore.refreshQueue();
});

function statusText(status: string) {
  if (status === "syncing") return "同步中";
  if (status === "failed") return "同步失败";
  return "待同步";
}

function formatTime(iso: string) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return iso.slice(0, 16);
  }
}

async function handleSyncAll() {
  await offlineStore.syncAll({ silent: false, includeFailed: true });
}

async function handleRetry(id: string) {
  await offlineStore.retryItem(id);
}

function handleDelete(item: any) {
  uni.showModal({
    title: "删除暂存记录",
    content: `确定丢弃本地暂存的「${item.moduleLabel}：${item.summary}」吗？删除后无法找回。`,
    confirmColor: "#e5484d",
    success: async (res) => {
      if (res.confirm) {
        await offlineStore.removeItem(item.id);
        uni.showToast({ title: "已移除", icon: "none" });
      }
    },
  });
}

function handleClearFailed() {
  uni.showModal({
    title: "清理失败项",
    content: "确定删除所有同步失败的暂存记录吗？",
    confirmColor: "#e5484d",
    success: async (res) => {
      if (res.confirm) {
        await offlineStore.clearFailed();
        uni.showToast({ title: "已清理", icon: "none" });
      }
    },
  });
}

function handleClearCache() {
  uni.showModal({
    title: "清空只读缓存",
    content: "仅清理离线浏览用的页面快照，不影响待同步录入队列。",
    success: async (res) => {
      if (res.confirm) {
        await offlineStore.clearCache();
      }
    },
  });
}
</script>

<style scoped>
.content-scroll {
  flex: 1;
  min-height: 0;
  padding: 24rpx 28rpx;
  box-sizing: border-box;
}
.hero-card {
  background: linear-gradient(150deg, #13251f 0%, #1b342b 65%, #11201a 100%);
  border-radius: 32rpx;
  padding: 32rpx 28rpx;
  color: #f7faf8;
  box-shadow: 0 12rpx 32rpx -8rpx rgba(16, 30, 24, 0.24);
}
.hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.hero-badges {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.engine-pill {
  font-size: 21rpx;
  font-weight: 600;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(52, 211, 153, 0.16);
  color: #6ee7b7;
  border: 1rpx solid rgba(52, 211, 153, 0.28);
}
.net-pill {
  font-size: 21rpx;
  font-weight: 600;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
}
.net-pill.is-on {
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
}
.net-pill.is-off {
  background: rgba(245, 158, 11, 0.22);
  color: #fde68a;
}
.sync-time {
  font-size: 21rpx;
  color: #a8bfb6;
}
.hero-metrics {
  display: flex;
  align-items: center;
  margin: 30rpx 0 28rpx;
  background: rgba(255, 255, 255, 0.06);
  border: 1rpx solid rgba(255, 255, 255, 0.08);
  border-radius: 24rpx;
  padding: 24rpx 0;
}
.metric-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}
.metric-val {
  font-size: 46rpx;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.1;
}
.metric-val.is-danger {
  color: #fda4af;
}
.metric-label {
  font-size: 22rpx;
  color: #a8bfb6;
}
.metric-divider {
  width: 1rpx;
  height: 54rpx;
  background: rgba(255, 255, 255, 0.12);
}
.hero-actions {
  display: flex;
  gap: 18rpx;
}
.sync-btn {
  flex: 1.5;
  height: 78rpx;
  line-height: 78rpx;
  border-radius: 20rpx;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  font-size: 27rpx;
  font-weight: 700;
  border: none;
}
.sync-btn[disabled] {
  opacity: 0.45;
}
.sync-btn::after,
.ghost-btn::after {
  border: none;
}
.ghost-btn {
  flex: 1;
  height: 78rpx;
  line-height: 78rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.10);
  color: #e2f2ec;
  font-size: 25rpx;
  font-weight: 600;
  border: 1rpx solid rgba(255, 255, 255, 0.14);
}
.hero-tip {
  display: block;
  margin-top: 22rpx;
  font-size: 22rpx;
  line-height: 1.55;
  color: #9cb5ac;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 32rpx 4rpx 18rpx;
}
.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #14211c;
}
.clear-failed-btn {
  font-size: 24rpx;
  color: #e5484d;
  font-weight: 600;
}
.empty-card {
  background: #ffffff;
  border-radius: 28rpx;
  padding: 64rpx 32rpx;
  text-align: center;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
}
.empty-title {
  display: block;
  font-size: 29rpx;
  font-weight: 700;
  color: #14211c;
}
.empty-sub {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #63756e;
}
.queue-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}
.queue-card {
  background: #ffffff;
  border-radius: 26rpx;
  padding: 24rpx 26rpx;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 4rpx 14rpx rgba(16, 30, 24, 0.04);
}
.queue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.queue-title-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.module-tag {
  font-size: 22rpx;
  font-weight: 700;
  color: #047857;
  background: #eefaf4;
  padding: 4rpx 14rpx;
  border-radius: 12rpx;
}
.status-tag {
  font-size: 21rpx;
  font-weight: 600;
  padding: 4rpx 12rpx;
  border-radius: 10rpx;
}
.status-tag.st-pending {
  background: rgba(217, 119, 6, 0.12);
  color: #b45309;
}
.status-tag.st-syncing {
  background: rgba(37, 99, 235, 0.12);
  color: #2563eb;
}
.status-tag.st-failed {
  background: rgba(229, 72, 77, 0.12);
  color: #c62d33;
}
.queue-time {
  font-size: 22rpx;
  color: #63756e;
}
.queue-summary {
  display: block;
  margin-top: 16rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #14211c;
  line-height: 1.45;
}
.queue-error {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background: rgba(229, 72, 77, 0.08);
}
.queue-error-text {
  font-size: 22rpx;
  color: #c62d33;
}
.queue-foot {
  margin-top: 18rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid rgba(20, 33, 28, 0.06);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.queue-meta {
  font-size: 22rpx;
  color: #63756e;
}
.queue-btns {
  display: flex;
  align-items: center;
  gap: 24rpx;
}
.q-btn {
  font-size: 24rpx;
  font-weight: 600;
}
.q-btn.retry {
  color: #059669;
}
.q-btn.del {
  color: #e5484d;
}
</style>
