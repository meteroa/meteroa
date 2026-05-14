<template>
  <view class="container">
    <view class="header-actions" v-if="notifications.length > 0">
      <view class="unread-count">未读消息: {{ unreadCount }}</view>
      <view class="read-all-btn" @click="handleReadAll" v-if="unreadCount > 0">全部标为已读</view>
    </view>

    <scroll-view scroll-y class="notification-list">
      <view 
        v-for="item in notifications" 
        :key="item.id" 
        class="notification-card" 
        :class="{ unread: item.isRead === 0 }"
        @click="handleRead(item)"
      >
        <view class="card-header">
          <view class="title">
            <view class="dot" v-if="item.isRead === 0"></view>
            <text>{{ item.title }}</text>
          </view>
          <view class="time">{{ formatDate(item.createdAt) }}</view>
        </view>
        <view class="card-body">
          <text class="content">{{ item.content }}</text>
        </view>
      </view>

      <view v-if="notifications.length === 0" class="empty-state">
        <uni-icons type="mail-open" size="60" color="#ddd"></uni-icons>
        <text>暂无系统通知</text>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/utils/api';

const notifications = ref([]);

const unreadCount = computed(() => {
  return notifications.value.filter(n => n.isRead === 0).length;
});

const loadNotifications = async () => {
  try {
    const res = await api.getNotifications();
    if (res.code === 200) {
      notifications.value = res.data;
    }
  } catch (error) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
};

const handleRead = async (item) => {
  if (item.isRead === 1) return;
  
  try {
    const res = await api.readNotification(item.id);
    if (res.code === 200) {
      item.isRead = 1;
    }
  } catch (error) {
    // Ignore error
  }
};

const handleReadAll = async () => {
  try {
    uni.showLoading({ title: '处理中' });
    const res = await api.readAllNotifications();
    if (res.code === 200) {
      notifications.value.forEach(n => { n.isRead = 1; });
      uni.showToast({ title: '已全部标为已读', icon: 'success' });
    }
  } catch (error) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${m}-${d} ${hh}:${mm}`;
};

onMounted(() => {
  loadNotifications();
});
</script>

<style scoped>
.container {
  min-height: 100vh;
  background-color: #f5f7f6;
  display: flex;
  flex-direction: column;
}

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30rpx;
  background-color: #fff;
  border-bottom: 1rpx solid #eee;
}

.unread-count {
  font-size: 28rpx;
  color: #666;
  font-weight: 500;
}

.read-all-btn {
  font-size: 26rpx;
  color: #1fbe6b;
  padding: 8rpx 20rpx;
  border-radius: 30rpx;
  background-color: rgba(31, 190, 107, 0.1);
}

.notification-list {
  flex: 1;
  padding: 20rpx;
  box-sizing: border-box;
}

.notification-card {
  background-color: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
  opacity: 0.7; /* read state */
  transition: all 0.2s;
}

.notification-card.unread {
  opacity: 1;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.title {
  display: flex;
  align-items: center;
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
}

.dot {
  width: 16rpx;
  height: 16rpx;
  background-color: #ff4d4f;
  border-radius: 50%;
  margin-right: 12rpx;
}

.time {
  font-size: 24rpx;
  color: #999;
}

.card-body {
  font-size: 28rpx;
  color: #666;
  line-height: 1.5;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 160rpx;
  color: #999;
  font-size: 28rpx;
  gap: 20rpx;
}
</style>
