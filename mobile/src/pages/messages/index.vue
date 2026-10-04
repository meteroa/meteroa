<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <!-- Type tabs -->
    <view class="type-nav">
      <view
        v-for="t in tabs"
        :key="t.value"
        :class="['type-tab', { active: currentType === t.value }]"
        @click="switchTab(t.value)"
      >
        {{ t.label }}
        <view v-if="t.value === 'private' && privateTotalUnread > 0" class="private-unread-pill">{{ privateTotalUnread > 99 ? '99+' : privateTotalUnread }}</view>
      </view>
    </view>

    <!-- 私信会话列表 -->
    <scroll-view v-if="currentType === 'private'" scroll-y class="content-scroll">
      <view v-if="threads.length === 0" class="empty-card">
        <text class="empty-text">还没有私信，点下方会话或留言板发起</text>
      </view>

      <view
        v-for="t in threads"
        :key="t.partner.id + t.partner.role"
        class="thread-item"
        @click="openThread(t)"
      >
        <view class="thread-avatar" :class="{ admin: t.partner.role === 'admin' }">
          <text>{{ t.partner.role === 'admin' ? '管' : (t.partner.nickname || '?').charAt(0).toUpperCase() }}</text>
        </view>
        <view class="thread-main">
          <view class="thread-head">
            <text class="thread-name">{{ t.partner.nickname }}</text>
            <text class="thread-time" v-if="t.last">{{ formatTime(t.last.createdAt) }}</text>
          </view>
          <text class="thread-preview">{{ t.last ? t.last.content : '暂无消息，点击发起私信' }}</text>
        </view>
        <view v-if="t.unread > 0" class="thread-badge">{{ t.unread > 99 ? '99+' : t.unread }}</view>
      </view>
      <view style="height: calc(200rpx + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- 留言板 feed -->
    <scroll-view v-else scroll-y class="content-scroll">
      <view v-if="messages.length === 0" class="empty-card">
        <text class="empty-text">{{ currentType === 'photo' ? '还没有照片，点右下角相机上传' : '还没有消息，来留个言吧' }}</text>
      </view>

      <view class="msg-item" v-for="m in messages" :key="m.id" @longpress="onLongPress(m)">
        <view class="msg-avatar">{{ avatarOf(m) }}</view>
        <view class="msg-main">
          <view class="msg-meta">
            <text class="msg-creator">{{ m.creator }}</text>
            <text class="msg-type" v-if="m.type !== 'message'">{{ m.typeLabel }}</text>
            <text class="msg-time">{{ formatTime(m.createdAt) }}</text>
          </view>
          <view class="msg-content" v-if="m.content && m.type !== 'photo'"><FHMentionText :text="m.content" /></view>
          <view class="msg-pics" v-if="m.pics?.length">
            <image v-for="(p, i) in m.pics" :key="i" :src="fullUrl(p)" mode="aspectFill" class="msg-pic" @click="previewPic(m.pics, i)" />
          </view>
        </view>
      </view>

      <view style="height: calc(200rpx + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Composer (私信模式隐藏，私信在会话页内发送) -->
    <view class="composer" v-if="currentType !== 'private'">
      <view class="composer-type-row">
        <view v-for="t in composeTypes" :key="t.value" :class="['compose-type', { active: composeType === t.value }]" @click="composeType = t.value">{{ t.label }}</view>
        <view class="camera-btn" @click="pickImage">
          <tm-icon name="camera-line" size="18" color="#5f6368"></tm-icon>
        </view>
      </view>
      <view class="composer-row">
        <view class="composer-textarea-wrap">
          <FHMentionTextarea
            v-model="composeText"
            :placeholder="composeType === 'mood' ? '今天心情怎么样？' : composeType === 'announcement' ? '发布公告...' : '说点什么，输入 @ 关联实体'"
            height="80rpx"
            :show-tip="false"
          />
        </view>
        <view class="composer-send" @click="sendMessage">
          <text class="send-text">发送</text>
        </view>
      </view>
    </view>

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import { api } from "../../utils/api";

const tabs = [
  { label: "全部", value: "all" },
  { label: "留言", value: "message" },
  { label: "心情", value: "mood" },
  { label: "照片", value: "photo" },
  { label: "公告", value: "announcement" },
  { label: "私信", value: "private" },
];
const composeTypes = [
  { label: "留言", value: "message" },
  { label: "心情", value: "mood" },
  { label: "公告", value: "announcement" },
];
const currentType = ref("all");
const messages = ref<any[]>([]);
const composeType = ref("message");
const composeText = ref("");

const threads = ref<any[]>([]);
const privateTotalUnread = ref(0);

function switchTab(v: string) {
  currentType.value = v;
  if (v === "private") {
    loadThreads();
  } else {
    loadMessages();
  }
}

async function loadThreads() {
  try {
    const res = await api.getPrivateThreads();
    if (res.code === 200 && res.data) {
      threads.value = res.data.items || [];
      privateTotalUnread.value = res.data.totalUnread || 0;
    }
  } catch { /* ignore */ }
}

function openThread(t: any) {
  const role = t.partner.role === "admin" ? "admin" : "member";
  const id = role === "member" ? t.partner.id : "";
  uni.navigateTo({
    url: `/pages/messages/chat?withRole=${role}&withId=${id}&name=${encodeURIComponent(t.partner.nickname || "会话")}`,
  });
}

function avatarOf(m: any) {
  if (m.avatar) return "🖼️";
  return "👤";
}

function formatTime(t: string) {
  if (!t || t === "CURRENT_TIMESTAMP") return "";
  const d = new Date(String(t).replace(" ", "T"));
  if (isNaN(d.getTime())) return String(t).slice(0, 16);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fullUrl(p: string) {
  if (p.startsWith("http") || p.startsWith("data:")) return p;
  return "http://127.0.0.1:8001" + p;
}

async function loadMessages() {
  try {
    const res = await api.getMessages(currentType.value, 1, 50);
    if (res.code === 200) messages.value = res.data?.items || [];
  } catch {}
}

function sendMessage() {
  const content = (composeText.value || "").trim();
  if (!content && composeType.value !== "photo") { uni.showToast({ title: "请输入内容", icon: "none" }); return; }
  uni.showLoading({ title: "发送中..." });
  api.createMessage({ type: composeType.value, content, pics: pickedImages.value })
    .then(async (res: any) => {
      uni.hideLoading();
      if (res.code === 200) {
        composeText.value = "";
        pickedImages.value = [];
        await loadMessages();
      } else {
        uni.showToast({ title: res.msg || "发送失败", icon: "none" });
      }
    })
    .catch(() => { uni.hideLoading(); uni.showToast({ title: "发送失败", icon: "none" }); });
}

const pickedImages = ref<string[]>([]);

function pickImage() {
  uni.chooseImage({
    count: 3,
    success: async (r) => {
      uni.showLoading({ title: "上传中..." });
      const urls: string[] = [];
      for (const path of r.tempFilePaths) {
        try {
          const res = await api.upload(path);
          if (res.code === 200 && res.data?.url) urls.push(res.data.url);
        } catch {}
      }
      uni.hideLoading();
      if (urls.length) {
        pickedImages.value = urls;
        await api.createMessage({ type: "photo", content: "", pics: urls });
        await loadMessages();
        uni.showToast({ title: "照片已发布", icon: "success" });
      } else {
        uni.showToast({ title: "上传失败", icon: "none" });
      }
    },
  });
}

function previewPic(pics: string[], idx: number) {
  uni.previewImage({ urls: pics.map(fullUrl), current: fullUrl(pics[idx]) });
}

function onLongPress(m: any) {
  const userStr = uni.getStorageSync("familyhub_user");
  let isMine = false;
  try { isMine = JSON.parse(userStr)?.id === m.userId; } catch {}
  if (!isMine) {
    uni.showToast({ title: "仅可删除自己发布的内容", icon: "none" });
    return;
  }
  uni.showModal({
    title: "删除这条内容",
    content: "确定删除？",
    success: async (r) => {
      if (r.confirm) {
        try { await api.deleteMessage(m.id); await loadMessages(); } catch {}
      }
    },
  });
}

onShow(() => {
  // 从私信会话页返回时同步刷新会话列表与未读
  if (currentType.value === "private") loadThreads();
  else loadMessages();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }

.type-nav { display: flex; background: #ffffff; padding: 8rpx 16rpx; gap: 8rpx; position: relative; }
.type-tab { flex: 1; text-align: center; padding: 14rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; position: relative; }
.type-tab.active { background: #ec4899; color: #fff; }
.private-unread-pill { position: absolute; top: 4rpx; right: 6rpx; min-width: 30rpx; height: 30rpx; line-height: 30rpx; padding: 0 8rpx; border-radius: 16rpx; background: #fa5151; color: #fff; font-size: 18rpx; font-weight: 700; box-sizing: border-box; }

.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

/* 私信会话列表 */
.thread-item { display: flex; align-items: center; gap: 16rpx; background: #ffffff; border-radius: 20rpx; padding: 20rpx 24rpx; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); position: relative; }
.thread-avatar { width: 88rpx; height: 88rpx; border-radius: 50%; background: #ec4899; color: #fff; font-size: 34rpx; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.thread-avatar.admin { background: #1e3a8a; }
.thread-main { flex: 1; min-width: 0; }
.thread-head { display: flex; align-items: center; justify-content: space-between; }
.thread-name { font-size: 30rpx; font-weight: 600; color: #1a1a1a; }
.thread-time { font-size: 22rpx; color: #9ca3af; }
.thread-preview { display: block; margin-top: 6rpx; font-size: 26rpx; color: #8f9499; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.thread-badge { position: absolute; top: 16rpx; right: 16rpx; min-width: 36rpx; height: 36rpx; line-height: 36rpx; padding: 0 10rpx; border-radius: 20rpx; background: #fa5151; color: #fff; font-size: 22rpx; font-weight: 700; text-align: center; box-sizing: border-box; }

.msg-item { display: flex; gap: 16rpx; margin-bottom: 24rpx; }
.msg-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; background: #eef2f7; display: flex; align-items: center; justify-content: center; font-size: 30rpx; flex-shrink: 0; }
.msg-main { flex: 1; background: #ffffff; border-radius: 20rpx; padding: 20rpx 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.msg-meta { display: flex; align-items: center; gap: 12rpx; margin-bottom: 8rpx; }
.msg-creator { font-size: 26rpx; font-weight: 600; color: #1a1a1a; }
.msg-type { font-size: 20rpx; color: #ec4899; background: #fdf2f8; padding: 2rpx 12rpx; border-radius: 10rpx; }
.msg-time { margin-left: auto; font-size: 20rpx; color: #9ca3af; }
.msg-content { font-size: 28rpx; color: #374151; line-height: 1.5; word-break: break-all; }
.msg-pics { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 12rpx; }
.msg-pic { width: 200rpx; height: 200rpx; border-radius: 16rpx; }

.composer { flex-shrink: 0; background: #ffffff; border-top: 1rpx solid #e5e5e5; padding: 12rpx 24rpx; }
.composer-type-row { display: flex; align-items: center; gap: 12rpx; margin-bottom: 12rpx; }
.compose-type { padding: 8rpx 24rpx; border-radius: 24rpx; font-size: 24rpx; color: #5f6368; background: #f3f4f6; }
.compose-type.active { background: #ec4899; color: #fff; }
.camera-btn { margin-left: auto; width: 64rpx; height: 64rpx; border-radius: 50%; background: #f3f4f6; display: flex; align-items: center; justify-content: center; }
.composer-row { display: flex; gap: 16rpx; align-items: center; }
.composer-textarea-wrap { flex: 1; }
.composer-textarea-wrap :deep(.textarea-box) { background: #f3f4f6; border-radius: 38rpx; padding: 0 20rpx; }
.composer-textarea-wrap :deep(.mention-textarea) { font-size: 28rpx; color: #1a1a1a; }
.composer-send { height: 76rpx; padding: 0 32rpx; background: #ec4899; border-radius: 38rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.send-text { color: #fff; font-size: 26rpx; font-weight: 600; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }
</style>