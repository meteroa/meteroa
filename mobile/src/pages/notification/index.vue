<template>
  <tm-sheet :padding="[0, 0]" color="transparent" class="container">
    <view v-if="notifications.length > 0" style="display: flex; justify-content: space-between; align-items: center; padding: 30rpx; background: white;">
      <tm-text :label="'未读消息: ' + unreadCount" font-size="28" color="#666"></tm-text>
      <tm-button v-if="unreadCount > 0" @click="handleReadAll" skin="text" font-size="26" color="green" _style="padding: 8rpx 20rpx; border-radius: 30rpx; background: rgba(31,190,107,0.1);">全部标为已读</tm-button>
    </view>

    <scroll-view scroll-y style="flex: 1; padding: 20rpx; box-sizing: border-box;">
      <tm-sheet v-for="item in notifications" :key="item.id" :padding="[24, 24]" :round="16" :margin="[0, 0, 0, 20]" :shadow="1" @click="handleRead(item)" :style="{ opacity: item.isRead === 1 ? 0.7 : 1 }">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx;">
          <view style="display: flex; align-items: center;">
            <view v-if="item.isRead === 0" style="width: 16rpx; height: 16rpx; background: #ff4d4f; border-radius: 50%; margin-right: 12rpx;"></view>
            <tm-text :label="item.title" font-size="30" color="#333" _style="font-weight: bold;"></tm-text>
          </view>
          <tm-text :label="formatDate(item.createdAt)" font-size="24" color="#999"></tm-text>
        </view>
        <tm-text :label="item.content" font-size="28" color="#666"></tm-text>
      </tm-sheet>

      <view v-if="notifications.length === 0" style="display: flex; flex-direction: column; align-items: center; padding-top: 160rpx; color: #999; gap: 20rpx;">
        <tm-icon name="mail-open-line" size="60" color="#ddd"></tm-icon>
        <tm-text label="暂无系统通知" font-size="28" color="#999"></tm-text>
      </view>
    </scroll-view>
  </tm-sheet>
<FHTabbar :current="-1" />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import FHTabbar from "../../components/FHTabbar.vue";

const notifications = ref([]);
const unreadCount = computed(() => notifications.value.filter((n: any) => n.isRead === 0).length);

async function loadNotifications() { try { const res = await api.getNotifications(); if (res.code === 200) notifications.value = res.data; } catch { uni.showToast({ title: "加载失败", icon: "none" }); } }

async function handleRead(item: any) {
  if (item.isRead === 1) return;
  try { const res = await api.readNotification(item.id); if (res.code === 200) item.isRead = 1; } catch { /* ignore */ }
}

async function handleReadAll() {
  uni.showLoading({ title: "处理中" });
  try { const res = await api.readAllNotifications(); if (res.code === 200) { notifications.value.forEach((n: any) => n.isRead = 1); uni.showToast({ title: "已全部标为已读", icon: "success" }); } }
  catch { uni.showToast({ title: "操作失败", icon: "none" }); } finally { uni.hideLoading(); }
}

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

onMounted(() => { loadNotifications(); });
</script>

<style scoped>
.container { min-height: 100vh; display: flex; flex-direction: column; }
</style>
