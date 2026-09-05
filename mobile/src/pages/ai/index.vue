<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <!-- Chat Messages -->
    <scroll-view scroll-y class="chat-scroll" :scroll-into-view="scrollAnchor">
      <view class="chat-list">
        <view class="msg-row ai">
          <view class="msg-avatar ai"><FHAiLogo :size="38" /></view>
          <view class="msg-bubble ai">
            <text class="msg-text">你好，我是觅途家 AI 助手。可以帮你记账、创建任务、记录事件或查询家庭数据，例如「记一笔奶茶钱 25 元」「上月交通花了多少？」</text>
          </view>
        </view>

        <view v-for="(m, idx) in messages" :key="idx" class="msg-row" :class="m.role">
          <view class="msg-avatar" :class="m.role"><text v-if="m.role === 'user'">👤</text><FHAiLogo v-else :size="38" /></view>
          <view class="msg-content">
            <view class="msg-bubble" :class="m.role">
              <text class="msg-text">{{ m.text }}</text>
            </view>
            <view v-if="m.executed" class="executed-card">
              <text class="executed-icon">✅</text>
              <text class="executed-text">{{ m.executed.detail }}</text>
            </view>
          </view>
        </view>

        <view v-if="loading" class="msg-row ai">
          <view class="msg-avatar ai"><FHAiLogo :size="38" /></view>
          <view class="msg-bubble ai">
            <text class="msg-text">正在思考...</text>
          </view>
        </view>

        <view id="chat-end" style="height: 20rpx;"></view>
      </view>
    </scroll-view>

    <!-- Quick Chips -->
    <scroll-view scroll-x class="chips-bar" v-if="messages.length === 0">
      <view class="chip" @click="send(chip)" v-for="chip in quickChips" :key="chip">{{ chip }}</view>
    </scroll-view>

    <!-- Input Bar -->
    <view class="input-bar">
      <input
        class="chat-input"
        v-model="inputText"
        placeholder="说点什么，比如「记一笔水电费 200」"
        confirm-type="send"
        @confirm="send(inputText)"
        :disabled="loading"
      />
      <view class="send-btn" :class="{ disabled: loading || !inputText.trim() }" @click="send(inputText)">
        <text class="send-text">发送</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, nextTick } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHAiLogo from "../../components/FHAiLogo.vue";
import { api } from "../../utils/api";

interface Msg {
  role: "user" | "ai";
  text: string;
  executed: { action: string; detail: string } | null;
}

const messages = ref<Msg[]>([]);
const inputText = ref("");
const loading = ref(false);
const scrollAnchor = ref("");

const quickChips = [
  "记一笔奶茶钱 25 元",
  "上月交通花了多少？",
  "创建任务：周六全家大扫除",
  "记录：宝宝今天会走路了",
  "这月结余多少？",
];

function scrollToEnd() {
  nextTick(() => {
    scrollAnchor.value = "chat-end";
  });
}

async function send(text: string) {
  const content = (text || "").trim();
  if (!content || loading.value) return;
  messages.value.push({ role: "user", text: content, executed: null });
  inputText.value = "";
  loading.value = true;
  scrollToEnd();
  try {
    const res = await api.aiChat(content);
    if (res.code === 200 && res.data) {
      messages.value.push({
        role: "ai",
        text: res.data.reply || "已处理",
        executed: res.data.executed || null,
      });
    } else {
      messages.value.push({ role: "ai", text: res.msg || "出错了，请稍后再试", executed: null });
    }
  } catch {
    messages.value.push({ role: "ai", text: "网络异常，请检查连接", executed: null });
  } finally {
    loading.value = false;
    scrollToEnd();
  }
}
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f6f7f8;
  overflow: hidden;
  box-sizing: border-box;
}

.chat-scroll {
  flex: 1;
  height: 0;
  overflow-y: auto;
  padding: 24rpx;
  box-sizing: border-box;
}

.chat-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.msg-row {
  display: flex;
  gap: 16rpx;
  align-items: flex-start;
}

.msg-row.user {
  flex-direction: row-reverse;
}

.msg-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  flex-shrink: 0;
  background: #eef2f7;
}

.msg-avatar.user {
  background: #dcfce7;
}

.msg-content {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  max-width: 76%;
  align-items: flex-start;
}

.msg-row.user .msg-content {
  align-items: flex-end;
}

.msg-bubble {
  padding: 20rpx 28rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  line-height: 1.5;
  background: #ffffff;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
}

.msg-bubble.ai {
  border-top-left-radius: 6rpx;
}

.msg-bubble.user {
  background: #07c160;
  color: #ffffff;
  border-top-right-radius: 6rpx;
}

.msg-text {
  word-break: break-all;
}

.executed-card {
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #fff7ed;
  border: 1rpx solid #fed7aa;
  border-radius: 16rpx;
  padding: 14rpx 20rpx;
}

.executed-icon {
  font-size: 26rpx;
}

.executed-text {
  font-size: 24rpx;
  color: #c2410c;
  font-weight: 500;
}

.chips-bar {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 12rpx 24rpx 20rpx;
  box-sizing: border-box;
}

.chip {
  display: inline-block;
  padding: 12rpx 28rpx;
  margin-right: 16rpx;
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 32rpx;
  font-size: 24rpx;
  color: #4b5563;
  cursor: pointer;
}

.chip:active {
  background: #f3f4f6;
}

.input-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  border-top: 1rpx solid #e5e5e5;
}

.chat-input {
  flex: 1;
  height: 80rpx;
  background: #f3f4f6;
  border-radius: 40rpx;
  padding: 0 32rpx;
  font-size: 28rpx;
  color: #1a1a1a;
}

.send-btn {
  height: 80rpx;
  padding: 0 36rpx;
  border-radius: 40rpx;
  background: #07c160;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.send-btn.disabled {
  opacity: 0.5;
}

.send-text {
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
}
</style>
