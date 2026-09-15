<template>
  <view class="page-wrap">
    <FHHeader title="AI 智能助手" fallback-url="/pages/tabbar/home/index" />

    <!-- Chat Messages -->
    <scroll-view scroll-y class="chat-scroll" :scroll-into-view="scrollAnchor">
      <view class="chat-list">
        <view class="msg-row ai">
          <view class="msg-avatar ai"><FHAiLogo :size="38" /></view>
          <view class="msg-bubble ai">
            <text class="msg-text">你好，我是觅途家 AI 智能生活管家。我可以自主查询家庭数据、帮你记账、省钱比价或推荐临期菜谱，例如：</text>
            <view class="welcome-hints">
              <text class="hint-item" @click="send('昨天买的最贵的东西是什么？')">👉 昨天买的最贵的东西是什么？</text>
              <text class="hint-item" @click="send('这个月车辆加了多少油，开了多少公里？')">👉 这个月车辆加了多少油，开了多少公里？</text>
              <text class="hint-item" @click="send('纯牛奶哪家超市最便宜？')">👉 纯牛奶哪家超市最便宜？</text>
              <text class="hint-item" @click="send('家里有哪些快过期的食材？')">👉 家里有哪些快过期的食材？</text>
            </view>
          </view>
        </view>

        <view v-for="(m, idx) in messages" :key="idx" class="msg-row" :class="m.role">
          <view class="msg-avatar" :class="m.role"><text v-if="m.role === 'user'">👤</text><FHAiLogo v-else :size="38" /></view>
          <view class="msg-content">
            <!-- Optional image attachment -->
            <image v-if="m.imageUrl" :src="m.imageUrl" mode="aspectFill" class="msg-attached-img" />
            <view class="msg-bubble" :class="m.role">
              <text class="msg-text">{{ m.text }}</text>
            </view>
            <view v-if="m.executed" class="executed-card">
              <text class="executed-icon">✅</text>
              <text class="executed-text">{{ m.executed.detail }}</text>
            </view>
            <!-- Multimodal Universal Vision Intake Result Card -->
            <view v-if="m.visionResult" class="vision-result-card" :class="m.visionResult.detectedType" @click="handleVisionCardClick(m.visionResult)">
              <view class="vr-head">
                <view class="vr-badge">
                  <text class="vr-type-icon">{{ getVisionTypeIcon(m.visionResult.detectedType) }}</text>
                  <text class="vr-type-name">{{ getVisionTypeName(m.visionResult.detectedType) }}</text>
                </view>
                <text class="vr-status-pill done" v-if="m.visionResult.autoSaved">已自动入库</text>
                <text class="vr-status-pill action" v-else>待核对确认</text>
              </view>

              <!-- Specific Content Preview -->
              <view class="vr-body">
                <!-- Receipt -->
                <view v-if="m.visionResult.detectedType === 'receipt'" class="vr-info-block">
                  <view class="vr-main-title">{{ m.visionResult.data.storeName || '商超购物小票' }}</view>
                  <view class="vr-metric">消费金额：<text class="vr-highlight">¥{{ m.visionResult.data.totalAmount }}</text></view>
                  <view class="vr-sub-desc">已提取 {{ (m.visionResult.data.items || []).length }} 项商品明细与单价</view>
                </view>

                <!-- Vehicle Dashboard -->
                <view v-else-if="m.visionResult.detectedType === 'vehicle_dashboard'" class="vr-info-block">
                  <view class="vr-main-title">当前里程：{{ m.visionResult.data.currentMileage }} km</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.fuelLevel">剩余油量/电量：{{ m.visionResult.data.fuelLevel }}</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.remark">{{ m.visionResult.data.remark }}</view>
                </view>

                <!-- Fuel Record -->
                <view v-else-if="m.visionResult.detectedType === 'fuel_record'" class="vr-info-block">
<<<<<<< HEAD
                  <view class="vr-main-title">{{ m.visionResult.data.station || '加油记录' }}</view>
                  <view class="vr-metric">加油金额：<text class="vr-highlight">¥{{ m.visionResult.data.actualAmount }}</text></view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.volume">加油升数：{{ m.visionResult.data.volume }} L</view>
                </view>

                <!-- Food Ingredients -->
                <view v-else-if="m.visionResult.detectedType === 'food_ingredients'" class="vr-info-block">
                  <view class="vr-main-title">识别到 {{ (m.visionResult.data.ingredients || []).length }} 种生鲜食材</view>
                  <view class="vr-sub-desc">
                    {{ (m.visionResult.data.ingredients || []).map((i: any) => i.name).join('、') }}
                  </view>
=======
                  <view class="vr-main-title">加油实付：¥{{ m.visionResult.data.actualAmount }}</view>
                  <view class="vr-sub-desc">加油量：{{ m.visionResult.data.volume }} L | 单价：¥{{ m.visionResult.data.unitPrice }}/L</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.station">加油站：{{ m.visionResult.data.station }}</view>
                </view>

                <!-- Family Moment -->
                <view v-else-if="m.visionResult.detectedType === 'family_moment'" class="vr-info-block">
                  <view class="vr-main-title">{{ m.visionResult.data.title || '家庭温馨瞬间' }}</view>
                  <view class="vr-sub-desc">{{ m.visionResult.data.content }}</view>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
                </view>

                <!-- Todo Note -->
                <view v-else-if="m.visionResult.detectedType === 'todo_note'" class="vr-info-block">
<<<<<<< HEAD
                  <view class="vr-main-title">{{ m.visionResult.data.title || '便签任务' }}</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.description">{{ m.visionResult.data.description }}</view>
                </view>

                <!-- Family Moment -->
                <view v-else class="vr-info-block">
                  <view class="vr-main-title">{{ m.visionResult.data.title || '家庭生活日常' }}</view>
                  <view class="vr-sub-desc">{{ m.visionResult.data.content || m.visionResult.summary }}</view>
                </view>
              </view>

              <!-- Footer Guide -->
              <view class="vr-footer">
                <text class="vr-cta-text">{{ getVisionCtaText(m.visionResult.detectedType) }}</text>
                <text class="vr-arrow">→</text>
              </view>
            </view>

            <!-- Backwards compatible Receipt Intake Card -->
            <view v-if="m.receiptData" class="receipt-chat-card" @click="goToPriceSaver">
              <view class="rc-chat-head">
                <text class="rc-chat-store">🏪 {{ m.receiptData.storeName || '购物小票' }}</text>
                <text class="rc-chat-amount">¥{{ m.receiptData.totalAmount }}</text>
              </view>
              <text class="rc-chat-sub">已提取 {{ (m.receiptData.items || []).length }} 项商品，点此前往核对与比价 →</text>
=======
                  <view class="vr-main-title">待办任务：{{ m.visionResult.data.title }}</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.dueDate">截止时间：{{ m.visionResult.data.dueDate }}</view>
                  <view class="vr-sub-desc" v-if="m.visionResult.data.description">{{ m.visionResult.data.description }}</view>
                </view>

                <!-- Food Ingredients -->
                <view v-else-if="m.visionResult.detectedType === 'food_ingredients'" class="vr-info-block">
                  <view class="vr-main-title">识别并录入 {{ (m.visionResult.data.ingredients || []).length }} 种厨房食材</view>
                  <view class="vr-sub-desc">包含：{{ (m.visionResult.data.ingredients || []).map((i: any) => i.name).join('、') }}</view>
                </view>
              </view>

              <!-- Footer Action -->
              <view class="vr-footer">
                <text class="vr-cta-text">{{ getVisionCtaText(m.visionResult.detectedType) }}</text>
                <text class="vr-arrow">➔</text>
              </view>
            </view>

            <!-- Backward compatibility: Receipt Quick Link Card -->
            <view v-if="m.receiptData && !m.visionResult" class="receipt-chat-card" @click="goToPriceSaver">
              <view class="rc-chat-head">
                <text class="rc-chat-store">🧾 {{ m.receiptData.storeName }}</text>
                <text class="rc-chat-amount">¥{{ m.receiptData.totalAmount }}</text>
              </view>
              <text class="rc-chat-sub">已提取 {{ m.receiptData.items ? m.receiptData.items.length : 0 }} 件商品，点击前往「智惠采买」核对入库与比价 ➔</text>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
            </view>
          </view>
        </view>

        <view v-if="loading" class="msg-row ai">
          <view class="msg-avatar ai"><FHAiLogo :size="38" /></view>
<<<<<<< HEAD
          <view class="msg-bubble ai"><text class="msg-text">正在分析处理中...</text></view>
=======
          <view class="msg-bubble ai">
            <text class="msg-text">正在深度思考并查询系统数据...</text>
          </view>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
        </view>

        <!-- Anchor for auto scroll -->
        <view id="chat-end" style="height: 1rpx;"></view>
      </view>
    </scroll-view>

    <!-- Quick Chips Bar -->
    <scroll-view scroll-x class="chips-bar">
      <view class="chip" v-for="(c, i) in quickChips" :key="i" @click="send(c)">{{ c }}</view>
    </scroll-view>

    <!-- Input Bar -->
    <view class="input-bar">
      <!-- Camera Button -->
      <view class="camera-btn" @click="handleCameraCapture" title="拍照识别小票/记账">
        <text class="camera-icon">📷</text>
      </view>

      <input
        class="chat-input"
        v-model="inputText"
        placeholder="提问家庭数据，或点击左侧相机拍照录入"
        confirm-type="send"
        @confirm="send(inputText)"
        :disabled="loading"
      />
      <view class="send-btn" :class="{ disabled: loading || !inputText.trim() }" @click="send(inputText)">
        <text class="send-text">发送</text>
      </view>
    </view>

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, nextTick } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHAiLogo from "../../components/FHAiLogo.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import { api } from "../../utils/api";

interface Msg {
  role: "user" | "ai";
  text: string;
  imageUrl?: string;
  visionResult?: any;
  receiptData?: any;
  executed: { action: string; detail: string } | null;
}

const messages = ref<Msg[]>([]);
const inputText = ref("");
const loading = ref(false);
const scrollAnchor = ref("");

const quickChips = [
  "昨天买的最贵的东西是什么？",
  "这个月车辆加了多少油，开了多少公里？",
  "纯牛奶哪家超市最便宜？",
  "家里有哪些快过期的食材？",
  "记一笔奶茶钱 25 元",
  "这月结余多少？",
];

function scrollToEnd() {
  nextTick(() => {
    scrollAnchor.value = "chat-end";
  });
}

function getVisionTypeIcon(type: string): string {
  switch (type) {
    case 'receipt': return '🧾';
    case 'vehicle_dashboard': return '🚗';
    case 'fuel_record': return '⛽';
    case 'family_moment': return '📸';
    case 'todo_note': return '📝';
    case 'food_ingredients': return '🥬';
    default: return '📷';
  }
}

function getVisionTypeName(type: string): string {
  switch (type) {
    case 'receipt': return '购物小票';
    case 'vehicle_dashboard': return '车辆仪表盘';
    case 'fuel_record': return '加油记录';
    case 'family_moment': return '家庭生活瞬间';
    case 'todo_note': return '便签待办';
    case 'food_ingredients': return '厨房食材入库';
    default: return '视觉识别';
  }
}

function getVisionCtaText(type: string): string {
  switch (type) {
    case 'receipt': return '前往「智惠采买」核对入库与比价';
    case 'vehicle_dashboard': return '前往「车辆中心」查看里程记录';
    case 'fuel_record': return '前往「车辆加油」查看明细';
    case 'family_moment': return '前往「家庭大事件」查看动态';
    case 'todo_note': return '前往「待办清单」查看任务';
    case 'food_ingredients': return '前往「灵感厨房·食材库」查看';
    default: return '查看详情';
  }
}

function handleVisionCardClick(vr: any) {
  if (!vr) return;
  switch (vr.detectedType) {
    case 'receipt':
      uni.navigateTo({ url: '/pages/price-saver/index' });
      break;
    case 'vehicle_dashboard':
      uni.navigateTo({ url: '/pages/vehicle/list' });
      break;
    case 'fuel_record':
      uni.navigateTo({ url: '/pages/vehicle/refuel' });
      break;
    case 'family_moment':
      uni.navigateTo({ url: '/pages/events/index' });
      break;
    case 'todo_note':
      uni.navigateTo({ url: '/pages/todo/index' });
      break;
    case 'food_ingredients':
      uni.navigateTo({ url: '/pages/recipes/index' });
      break;
    default:
      break;
  }
}

async function send(text: string) {
  const content = (text || "").trim();
  if (!content || loading.value) return;

  // 提取最近多轮历史上下文作为记忆
  const history = messages.value
    .slice(-6)
    .filter((m) => m.text && !m.text.includes('网络异常') && !m.text.includes('出错了'))
    .map((m) => ({
      role: m.role === 'ai' ? 'assistant' : 'user',
      content: m.text,
    }));

  messages.value.push({ role: "user", text: content, executed: null });
  inputText.value = "";
  loading.value = true;
  scrollToEnd();
  try {
    const res = await api.aiChat(content, history);
    if (res.code === 200 && res.data) {
      messages.value.push({
        role: "ai",
        text: res.data.reply || "已处理完毕",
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

function handleCameraCapture() {
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["camera", "album"],
    success: async (res) => {
      const tempPath = res.tempFilePaths[0];
      messages.value.push({
        role: "user",
        text: "上传了一张照片，请自动分析内容并识别录入",
        imageUrl: tempPath,
        executed: null,
      });
      loading.value = true;
      scrollToEnd();

      try {
        let finalImageUrl = tempPath;
        try {
          const uploadRes: any = await api.upload(tempPath);
          if (uploadRes && uploadRes.code === 200 && uploadRes.data && uploadRes.data.url) {
            finalImageUrl = uploadRes.data.url;
          }
        } catch {
          // ignore upload failure, fallback to tempPath
        }

        const intakeRes = await api.aiVisionIntake({ imageUrl: finalImageUrl });
        if (intakeRes.code === 200 && intakeRes.data) {
          const vr = intakeRes.data;
          messages.value.push({
            role: "ai",
            text: vr.summary || "已成功分析照片内容并处理。",
            visionResult: vr,
            receiptData: vr.detectedType === 'receipt' ? vr.data : undefined,
            executed: vr.autoSaved
              ? {
                  action: "vision_intake",
                  detail: `已自动完成【${getVisionTypeName(vr.detectedType)}】数据入库`,
                }
              : null,
          });
        } else {
          messages.value.push({
            role: "ai",
            text: intakeRes.msg || "未能成功识别图片内容，请换一张光线清晰的照片重试。",
            executed: null,
          });
        }
      } catch (err: any) {
        messages.value.push({
          role: "ai",
          text: `视觉识别异常: ${err.message || "网络异常"}`,
          executed: null,
        });
      } finally {
        loading.value = false;
        scrollToEnd();
      }
    },
  });
}

function goToPriceSaver() {
  uni.navigateTo({ url: "/pages/price-saver/index" });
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
  max-width: 80%;
  align-items: flex-start;
}

.msg-row.user .msg-content {
  align-items: flex-end;
}

.msg-attached-img {
  width: 280rpx;
  height: 360rpx;
  border-radius: 16rpx;
  margin-bottom: 8rpx;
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

.welcome-hints {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1px dashed #e2e8f0;
}

.hint-item {
  font-size: 24rpx;
  color: #059669;
  font-weight: 500;
  cursor: pointer;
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

.receipt-chat-card {
  background: #ffffff;
  border: 1px solid #10b981;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  box-shadow: 0 4rpx 12rpx rgba(16, 185, 129, 0.1);
  cursor: pointer;
}

.rc-chat-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8rpx;
}

.rc-chat-store {
  font-size: 26rpx;
  font-weight: 700;
  color: #064e3b;
}

.rc-chat-amount {
  font-size: 28rpx;
  font-weight: 800;
  color: #e11d48;
}

.rc-chat-sub {
  font-size: 22rpx;
  color: #059669;
  line-height: 1.4;
}

/* Multimodal Vision Result Cards */
.vision-result-card {
  width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20rpx;
  padding: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.05);
  cursor: pointer;
  transition: all 0.2s ease;
}

.vision-result-card.receipt {
  border-color: #10b981;
}

.vision-result-card.vehicle_dashboard {
  border-color: #3b82f6;
}

.vision-result-card.fuel_record {
  border-color: #f59e0b;
}

.vision-result-card.family_moment {
  border-color: #ec4899;
}

.vision-result-card.todo_note {
  border-color: #8b5cf6;
}

.vision-result-card.food_ingredients {
  border-color: #14b8a6;
}

.vr-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14rpx;
}

.vr-badge {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.vr-type-icon {
  font-size: 30rpx;
}

.vr-type-name {
  font-size: 26rpx;
  font-weight: 700;
  color: #1e293b;
}

.vr-status-pill {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 12rpx;
  font-weight: 600;
}

.vr-status-pill.done {
  background: #ecfdf5;
  color: #059669;
}

.vr-status-pill.action {
  background: #eff6ff;
  color: #2563eb;
}

.vr-body {
  margin-bottom: 16rpx;
}

.vr-info-block {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.vr-main-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}

.vr-metric {
  font-size: 24rpx;
  color: #475569;
}

.vr-highlight {
  font-size: 30rpx;
  font-weight: 800;
  color: #e11d48;
}

.vr-sub-desc {
  font-size: 22rpx;
  color: #64748b;
  line-height: 1.4;
}

.vr-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px dashed #e2e8f0;
  padding-top: 14rpx;
}

.vr-cta-text {
  font-size: 22rpx;
  color: #0284c7;
  font-weight: 600;
}

.vr-arrow {
  font-size: 22rpx;
  color: #0284c7;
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
  padding: 16rpx 24rpx;
  background: #ffffff;
  border-top: 1rpx solid #e5e5e5;
}

.camera-btn {
  width: 76rpx;
  height: 76rpx;
  background: #f1f5f9;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.camera-icon {
  font-size: 38rpx;
}

.chat-input {
  flex: 1;
  height: 80rpx;
  background: #f3f4f6;
  border-radius: 40rpx;
  padding: 0 32rpx;
  font-size: 26rpx;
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
