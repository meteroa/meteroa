<template>
  <view class="family-feed">
    <view v-if="items.length === 0" class="empty-card">
      <text class="empty-text">还没有动态，家庭成员记账、完成任务、发留言后会展示在这里</text>
    </view>

    <view class="feed-card" v-for="item in items" :key="item.source + item.id" @click="onTap(item)">
      <view class="feed-left">
        <view class="feed-icon" :style="{ background: typeBg(item.type) }">
          <text class="feed-emoji">{{ typeEmoji(item.type) }}</text>
        </view>
      </view>
      <view class="feed-body">
        <text class="feed-title"><FHBracketText :text="item.title" /></text>
        <text class="feed-content" v-if="item.content"><FHMentionText :text="item.content" /></text>
        <view class="feed-pics" v-if="item.pics?.length">
          <image v-for="(p, i) in item.pics" :key="i" :src="fullUrl(p)" mode="aspectFill" class="feed-pic" @click.stop="previewPic(item.pics, i)" />
        </view>
        <view class="feed-meta">
          <text class="feed-time">{{ formatTime(item.createdAt) }}</text>
          <text class="feed-assoc" v-if="feedAssoc(item)" @click.stop="navigateToName(feedAssoc(item))">{{ feedAssoc(item) }}</text>
        </view>
      </view>
    </view>

    <view class="feed-more" v-if="hasMore" @click="loadMore">加载更多</view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { api } from "../../../utils/api";
import config from "../../../config";
import FHMentionText from "../../../components/FHMentionText.vue";
import FHBracketText from "../../../components/FHBracketText.vue";
import { navigateToName, extractAssocName } from "../../../utils/navigate";

const items = ref<any[]>([]);
const page = ref(1);
const size = 20;
const hasMore = ref(false);

const SERVER_ORIGIN = (config.baseUrl || "").replace(/\/api$/, "");

function typeEmoji(type: string) {
  return {
    consumption: "💰", expense: "🧾", task_created: "📋", task_completed: "✅",
    asset_change: "🏠", refuel: "⛽", vehicle_log: "🚗",
    message: "💬", mood: "😄", announcement: "📢", photo: "📷",
    log: "📝", event: "🎉", milestone: "🏆", memory: "📖", general: "📝",
  }[type] || "✨";
}

function typeBg(type: string) {
  return {
    consumption: "#e6f8ef", expense: "#fff7ed", task_created: "#eff6ff", task_completed: "#f0fdf4",
    asset_change: "#fef3c7", refuel: "#eff6ff", vehicle_log: "#f3f4f6",
    message: "#fdf2f8", mood: "#fff7ed", announcement: "#eff6ff", photo: "#fdf2f8",
    log: "#eef2ff", event: "#fff7ed", milestone: "#fef9c3", memory: "#fdf2f8", general: "#eef2ff",
  }[type] || "#f3f4f6";
}

function fullUrl(p: string) {
  if (!p) return "";
  return p.startsWith("http") ? p : SERVER_ORIGIN + p;
}

function formatTime(t: string) {
  if (!t || t === "CURRENT_TIMESTAMP") return "刚刚";
  const d = new Date(String(t).replace(" ", "T"));
  if (isNaN(d.getTime())) return String(t).slice(0, 10);
  const diff = Date.now() - d.getTime();
  if (diff < 0) return "刚刚";
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "昨天";
  if (days < 7) return `${days}天前`;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function feedAssoc(item: any) {
  return item.entityName || extractAssocName(item.title) || '';
}

function onTap(item: any) {
  // 留言/心情/照片 → 留言板
  if (item.source === "message") {
    uni.navigateTo({ url: "/pages/messages/index" });
    return;
  }
  // 其余日志/事件消息 → 消息详情页
  if (item.id) {
    uni.navigateTo({ url: `/pages/events/detail?id=${item.id}` });
  }
}

function previewPic(pics: string[], idx: number) {
  uni.previewImage({ urls: pics.map(fullUrl), current: fullUrl(pics[idx]) });
}

async function loadMore() {
  page.value += 1;
  await loadFeed();
}

async function loadFeed() {
  try {
    const res = await api.getFeed({ type: "all", page: page.value, size });
    if (res.code === 200) {
      const list = res.data?.items || [];
      if (page.value === 1) items.value = list;
      else items.value = items.value.concat(list);
      hasMore.value = list.length >= size;
    }
  } catch {}
}

async function refresh() {
  page.value = 1;
  await loadFeed();
}

onMounted(() => { loadFeed(); });

defineExpose({ refresh });
</script>

<style scoped>
.family-feed { padding: 0 4rpx; }
.feed-card { display: flex; gap: 16rpx; background: #ffffff; border-radius: 20rpx; padding: 22rpx 24rpx; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); cursor: pointer; }
.feed-left { flex-shrink: 0; }
.feed-icon { width: 64rpx; height: 64rpx; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; }
.feed-emoji { font-size: 30rpx; }
.feed-body { flex: 1; min-width: 0; }
.feed-title { font-size: 26rpx; color: #1f2937; line-height: 1.45; word-break: break-all; }
.feed-content { display: block; font-size: 24rpx; color: #6b7280; margin-top: 6rpx; line-height: 1.5; }
.feed-pics { display: flex; gap: 10rpx; margin-top: 10rpx; }
.feed-pic { width: 140rpx; height: 140rpx; border-radius: 12rpx; }
.feed-meta { display: flex; align-items: center; gap: 8rpx; margin-top: 10rpx; }
.feed-time { font-size: 20rpx; color: #9ca3af; }
.feed-assoc { font-size: 20rpx; color: #7c3aed; background: #f5f3ff; border: 1rpx solid rgba(124,58,237,0.3); padding: 2rpx 12rpx; border-radius: 12rpx; font-weight: 600; }
.feed-more { text-align: center; padding: 20rpx 0; font-size: 24rpx; color: #576b95; }
.empty-card { background: #ffffff; border-radius: 20rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #9ca3af; line-height: 1.6; }
</style>
