<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/messages/index" />

    <view class="chat-title-bar">
      <text class="chat-title">{{ partnerName }}</text>
      <text class="chat-sub">{{ withRole === 'admin' ? '管理员' : '家庭成员' }}</text>
    </view>

    <scroll-view scroll-y class="chat-scroll" :scroll-into-view="scrollTarget" :scroll-with-animation="true">
      <view class="chat-hint" v-if="messages.length === 0">还没有聊天记录，说点什么吧</view>
      <view
        v-for="(m, idx) in messages"
        :key="m.id"
        :id="'msg-' + idx"
        class="bubble-row"
        :class="{ mine: isMine(m) }"
      >
        <view class="bubble-avatar" v-if="!isMine(m)">{{ (m.senderName || '?').charAt(0) }}</view>
        <view class="bubble-body">
          <text class="bubble-sender" v-if="!isMine(m)">{{ m.senderName }}</text>
          <view class="bubble" :class="{ mine: isMine(m) }">
            <text class="bubble-text">{{ m.content }}</text>
          </view>
          <text class="bubble-time">{{ formatTime(m.createdAt) }}</text>
        </view>
      </view>
      <view style="height: 40rpx;"></view>
    </scroll-view>

    <view class="chat-composer">
      <input
        class="chat-input"
        v-model="draft"
        :placeholder="`发送给 ${partnerName}`"
        confirm-type="send"
        @confirm="send"
      />
      <view class="chat-send" :class="{ disabled: !draft.trim() }" @click="send">发送</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, nextTick } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import { api } from "../../utils/api";

const withRole = ref<"member" | "admin">("member");
const withId = ref<number | null>(null);
const partnerName = ref("会话");
const messages = ref<any[]>([]);
const draft = ref("");
const scrollTarget = ref("");
const myId = ref<number | null>(null);

onLoad((query: any) => {
  withRole.value = query?.withRole === "admin" ? "admin" : "member";
  withId.value = query?.withId ? Number(query.withId) : null;
  partnerName.value = query?.name ? decodeURIComponent(query.name) : (withRole.value === "admin" ? "管理员" : "会话");
  try {
    const u = JSON.parse(uni.getStorageSync("familyhub_user") || "{}");
    myId.value = u?.id ?? null;
  } catch { myId.value = null; }
});

function isMine(m: any) {
  return myId.value !== null && m.senderId === myId.value && m.senderRole !== "admin";
}

function formatTime(t: string) {
  if (!t) return "";
  const d = new Date(String(t).replace(" ", "T"));
  if (isNaN(d.getTime())) return String(t).slice(5, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function scrollToBottom() {
  nextTick(() => {
    if (messages.value.length) scrollTarget.value = "msg-" + (messages.value.length - 1);
  });
}

async function load() {
  try {
    const res = await api.getPrivateMessages(withRole.value, withId.value);
    if (res.code === 200 && res.data) {
      messages.value = res.data.items || [];
      scrollToBottom();
      // 打开会话即标记已读
      api.readPrivateMessages(withRole.value, withId.value).catch(() => {});
    }
  } catch { /* ignore */ }
}

async function send() {
  const content = draft.value.trim();
  if (!content) return;
  const payload: any = { content, type: "text" };
  if (withRole.value === "admin") payload.recipientRole = "admin";
  else payload.recipientId = withId.value;
  draft.value = "";
  try {
    const res = await api.sendPrivateMessage(payload);
    if (res.code === 200) {
      await load();
    } else {
      uni.showToast({ title: res.msg || "发送失败", icon: "none" });
      draft.value = content;
    }
  } catch {
    uni.showToast({ title: "发送失败", icon: "none" });
    draft.value = content;
  }
}

onShow(() => { load(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }

.chat-title-bar { background: #ffffff; padding: 16rpx 32rpx 20rpx; display: flex; align-items: baseline; gap: 12rpx; border-bottom: 1rpx solid #ececec; }
.chat-title { font-size: 32rpx; font-weight: 700; color: #1a1a1a; }
.chat-sub { font-size: 22rpx; color: #9ca3af; }

.chat-scroll { flex: 1; height: 0; padding: 24rpx; box-sizing: border-box; }
.chat-hint { text-align: center; font-size: 24rpx; color: #9ca3af; padding: 40rpx 0; }

.bubble-row { display: flex; gap: 14rpx; margin-bottom: 24rpx; align-items: flex-start; }
.bubble-row.mine { flex-direction: row-reverse; }
.bubble-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; background: #1e3a8a; color: #fff; font-size: 28rpx; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.bubble-body { display: flex; flex-direction: column; max-width: 76%; }
.bubble-row.mine .bubble-body { align-items: flex-end; }
.bubble-sender { font-size: 22rpx; color: #9ca3af; margin-bottom: 6rpx; }
.bubble { background: #ffffff; border-radius: 20rpx; padding: 18rpx 22rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.04); }
.bubble.mine { background: #07c160; }
.bubble-text { font-size: 28rpx; color: #1a1a1a; line-height: 1.5; word-break: break-all; }
.bubble.mine .bubble-text { color: #ffffff; }
.bubble-time { font-size: 20rpx; color: #b0b4b8; margin-top: 6rpx; }

.chat-composer { flex-shrink: 0; display: flex; align-items: center; gap: 16rpx; padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); background: #ffffff; border-top: 1rpx solid #e5e5e5; }
.chat-input { flex: 1; height: 76rpx; background: #f3f4f6; border-radius: 38rpx; padding: 0 24rpx; font-size: 28rpx; color: #1a1a1a; box-sizing: border-box; }
.chat-send { height: 76rpx; padding: 0 36rpx; background: #07c160; color: #fff; font-size: 26rpx; font-weight: 600; border-radius: 38rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.chat-send.disabled { opacity: 0.5; }
</style>