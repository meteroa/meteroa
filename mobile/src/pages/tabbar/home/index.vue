<template>
  <view class="page-wrap">
    <FHHeader />

    <!-- Family Switcher Strip -->
    <view class="family-switch" @click="openSwitchModal" v-if="hasFamilyId">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5f6368" stroke-width="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
      <text class="family-switch-text">{{ familyName || '幸福之家' }} · {{ members.length }} 位成员</text>
      <svg class="arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8f9499" stroke-width="2">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
    </view>

    <!-- Content Scroll -->
    <scroll-view scroll-y class="content-scroll" :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresherrefresh">
      
      <!-- Hero Card -->
      <view class="hero-card" @click="goToStatistics">
        <view class="hero-circle-1"></view>
        <view class="hero-circle-2"></view>
        <view class="hero-info">
          <text class="hero-month">{{ monthLabel }}</text>
          <view class="hero-balance-row">
            <text class="hero-balance">¥{{ formatNum(stats.balance) }}</text>
            <text class="hero-sub">结余</text>
          </view>
          <view class="hero-row">
            <view class="hero-item">
              <text class="hero-label">收入</text>
              <text class="hero-amount income">¥{{ formatNum(stats.income) }}</text>
            </view>
            <view class="hero-item">
              <text class="hero-label">支出</text>
              <text class="hero-amount expense">¥{{ formatNum(stats.expense) }}</text>
            </view>
          </view>
        </view>
        
        <!-- Ring Chart -->
        <view class="hero-chart-wrap" v-if="stats.income > 0 || stats.expense > 0">
          <svg class="mini-ring" viewBox="0 0 56 56">
            <circle cx="28" cy="28" r="23" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="5"/>
            <circle cx="28" cy="28" r="23" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="5"
              :stroke-dasharray="`${ringOffset} ${144.5 - ringOffset}`"
              stroke-linecap="round"
              transform="rotate(-90 28 28)"/>
          </svg>
        </view>
      </view>

      <!-- Quick Actions Grid -->
      <view class="quick-actions-container">
        <view class="quick-actions">
          <view class="quick-action" @click="goToStatistics">
            <view class="quick-icon icon-acc">💰</view>
            <text class="quick-label">账目</text>
          </view>
          <view class="quick-action" @click="goToRefuel">
            <view class="quick-icon icon-ref">⛽</view>
            <text class="quick-label">加油充电</text>
          </view>
          <view class="quick-action" @click="goToTodo">
            <view class="quick-icon icon-tod">📋</view>
            <text class="quick-label">待办</text>
          </view>
          <view class="quick-action" @click="goToAsset">
            <view class="quick-icon icon-ast">🏠</view>
            <text class="quick-label">资产</text>
          </view>
          <view class="quick-action" @click="goToFamily">
            <view class="quick-icon icon-log">📝</view>
            <text class="quick-label">事件</text>
          </view>
          <view class="quick-action" @click="goToFamilyMembers">
            <view class="quick-icon icon-rel">🔗</view>
            <text class="quick-label">关系</text>
          </view>
        </view>
      </view>

      <!-- Recent Transactions Section -->
      <view class="section-header">
        <text class="section-title">最近收支</text>
        <text class="section-more" @click="goToStatistics">查看全部</text>
      </view>
      
      <view class="empty-state-card" v-if="records.length === 0">
        <text class="empty-text">暂无收支记录</text>
      </view>
      
      <view class="record-groups-list" v-else>
        <view class="record-group" v-for="group in groupedRecords" :key="group.dateStr">
          <view class="record-date">
            <text class="record-date-text">{{ group.dateStr }}</text>
            <view class="record-date-total">
              <text v-if="group.income > 0">收入 ¥{{ formatSimpleAmount(group.income) }}</text>
              <text v-if="group.income > 0 && group.expense > 0"> · </text>
              <text v-if="group.expense > 0">支出 ¥{{ formatSimpleAmount(group.expense) }}</text>
            </view>
          </view>
          
          <view class="record-item" v-for="item in group.items" :key="item.id" @click="goToDetail(item)">
            <view class="record-left">
              <view class="record-icon-bg" :style="{ background: categoryConfig[item.categoryName]?.bg || '#f3f4f6' }">
                <text class="record-emoji" v-if="categoryConfig[item.categoryName]">{{ categoryConfig[item.categoryName].emoji }}</text>
                <tm-icon :name="getCategoryIcon(item.categoryName)" size="20" color="#5f6368" v-else></tm-icon>
              </view>
              <view class="record-info">
                <text class="record-name">{{ item.categoryName }}</text>
                <text class="record-note" v-if="item.remark">{{ item.remark }}</text>
              </view>
            </view>
            <text :class="['record-amount', item.type === 1 ? 'amount-income' : 'amount-expense']">
              {{ item.type === 1 ? '+' : '-' }}¥{{ formatSimpleAmount(item.amount) }}
            </text>
          </view>
        </view>
      </view>

      <!-- Activity Feed Section -->
      <view class="section-header" v-if="activityFeed.length > 0">
        <text class="section-title">最近动态</text>
        <text class="section-more" @click="goToFamily">更多</text>
      </view>
      
      <view class="activity-card" v-if="activityFeed.length > 0">
        <view class="activity-feed">
          <view class="activity-item" v-for="item in activityFeed" :key="item.id">
            <view :class="['dot', { consumption: 'green', task_created: 'blue', task_completed: 'orange', log: 'purple' }[item.type] || 'gray']"></view>
            <view class="activity-body">
              <view class="activity-text">
                <text class="normal-text">{{ item.title }}</text>
              </view>
              <text class="activity-time">{{ formatRelativeTime(item.createdAt || item.date) }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- Recent Todos Section -->
      <view class="section-header" v-if="todos.length > 0">
        <text class="section-title">最近待办</text>
        <text class="section-more" @click="goToTodo">全部</text>
      </view>
      
      <view class="todo-card" v-if="todos.length > 0">
        <view class="home-todo-item" v-for="item in todos" :key="item.id" @click="goToTodo">
          <view :class="['home-todo-check', { done: item.status === 1 }]">
            <text style="font-size: 16rpx; color: #fff;" v-if="item.status === 1">✓</text>
          </view>
          <view class="home-todo-body">
            <text :class="['home-todo-title', { done: item.status === 1 }]">{{ item.title }}</text>
            <text class="home-todo-meta" v-if="item.dueDate">截止: {{ item.dueDate }}</text>
          </view>
          <text class="home-todo-pri urgent" v-if="item.priority === 2 && item.status === 0">紧急</text>
          <text class="home-todo-pri high" v-if="item.priority === 1 && item.status === 0">高</text>
        </view>
      </view>

      <!-- Family Prompt -->
      <view class="family-prompt" v-if="!loading && !hasFamilyId">
        <text class="prompt-title">还没有家庭</text>
        <text class="prompt-desc">创建或加入一个家庭后，就可以开始记账啦</text>
        <view class="prompt-actions">
          <view class="btn-primary" @click="showCreateFamily = true">创建家庭</view>
          <view class="btn-outlined" @click="showJoinFamily = true">加入家庭</view>
        </view>
      </view>

      <!-- Bottom Spacer -->
      <view style="height: calc(100rpx + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Create Family Modal -->
    <tm-modal v-model:show="showCreateFamily" title="创建家庭" :show-cancel="false" confirm-text="创建" @confirm="handleCreateFamily">
      <tm-input v-model="newFamilyName" placeholder="输入家庭名称"></tm-input>
    </tm-modal>

    <!-- Join Family Modal -->
    <tm-modal v-model:show="showJoinFamily" title="加入家庭" :show-cancel="false" confirm-text="加入" @confirm="handleJoinFamily">
      <tm-input v-model="inviteCode" placeholder="输入邀请码"></tm-input>
    </tm-modal>

    <!-- Select Family Modal -->
    <tm-modal v-model:show="showSelectFamily" title="选择家庭" :show-cancel="false" confirm-text="关闭" :height="550">
      <view v-for="item in families" :key="item.id" @click="handleSwitchFamily(item.id)" class="switch-family-row">
        <text class="switch-family-name">{{ item.name }}</text>
        <text class="switch-family-current" v-if="item.isCurrent">当前</text>
      </view>
    </tm-modal>

    <FHTabbar :current="0" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../../components/FHHeader.vue";
import FHTabbar from "../../../components/FHTabbar.vue";
import { api } from "../../../utils/api";

const familyName = ref("");
const hasFamilyId = ref(false);
const stats = ref({ income: 0, expense: 0, balance: 0 });
const records = ref<any[]>([]);
const activityFeed = ref<any[]>([]);
const todos = ref<any[]>([]);
const members = ref<any[]>([]);
const families = ref<any[]>([]);
const loading = ref(false);
const refreshing = ref(false);

const showCreateFamily = ref(false);
const showJoinFamily = ref(false);
const showSelectFamily = ref(false);
const newFamilyName = ref("");
const inviteCode = ref("");

const now = new Date();
const yearMonth = ref(
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
);
const monthLabel = ref(`${now.getFullYear()} 年 ${now.getMonth() + 1} 月`);

const categoryConfig: Record<string, { emoji: string; bg: string; color: string }> = {
  "餐饮": { emoji: "🍜", bg: "#fff3e0", color: "#e65100" },
  "交通": { emoji: "🚇", bg: "#e3f2fd", color: "#1565c0" },
  "购物": { emoji: "🛒", bg: "#fce4ec", color: "#c2185b" },
  "娱乐": { emoji: "🎬", bg: "#e8f5e9", color: "#2e7d32" },
  "住房": { emoji: "🏠", bg: "#f3e5f5", color: "#6a1b9a" },
  "医疗": { emoji: "🏥", bg: "#e0f7fa", color: "#00838f" },
  "教育": { emoji: "📚", bg: "#fff8e1", color: "#f57f17" },
  "工资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "薪资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "其他": { emoji: "📦", bg: "#f5f5f5", color: "#616161" },
  "理财": { emoji: "📈", bg: "#fff3e0", color: "#e65100" },
  "红包": { emoji: "🧧", bg: "#fce4ec", color: "#c2185b" },
  "兼职": { emoji: "💻", bg: "#e3f2fd", color: "#1565c0" },
  "租金": { emoji: "🏘️", bg: "#f3e5f5", color: "#6a1b9a" }
};

const ringOffset = computed(() => {
  const income = Number(stats.value.income) || 0;
  const expense = Number(stats.value.expense) || 0;
  if (income <= 0) return 0;
  return 144.5 * Math.min(expense / income, 1);
});

const groupedRecords = computed(() => {
  const groups: Record<string, { dateStr: string; income: number; expense: number; items: any[] }> = {};
  records.value.forEach(record => {
    const date = record.recordDate;
    const dateStr = formatGroupDate(date);
    const amount = Number(record.amount) || 0;
    if (!groups[date]) {
      groups[date] = { dateStr, income: 0, expense: 0, items: [] };
    }
    if (record.type === 1) {
      groups[date].income += amount;
    } else {
      groups[date].expense += amount;
    }
    groups[date].items.push(record);
  });
  return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map(k => groups[k]);
});

function formatNum(val: any) {
  return (Number(val) || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatSimpleAmount(val: any) {
  const a = Number(val) || 0;
  return a % 1 === 0 ? a.toFixed(0) : a.toFixed(2);
}

function getCategoryIcon(cat: string) {
  return {
    "餐饮": "bowl-line",
    "购物": "shopping-cart-line",
    "交通": "car-line",
    "娱乐": "headphone-line",
    "住房": "home-line",
    "医疗": "heart-pulse-line",
    "教育": "book-3-line",
    "薪资": "bank-card-line",
    "其他": "more-line"
  }[cat] || "wallet-line";
}

function formatRelativeTime(timeStr: string) {
  if (!timeStr) return "刚刚";
  try {
    const d = new Date(timeStr.replace(/-/g, "/"));
    const diff = (new Date()).getTime() - d.getTime();
    if (diff < 0) return "刚刚";
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "昨天";
    if (days === 2) return "前天";
    if (days < 7) return `${days}天前`;
    return timeStr.substring(5, 16);
  } catch {
    return timeStr;
  }
}

function formatGroupDate(date: string) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const formatDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (date === formatDateStr(today)) return "今天";
  if (date === formatDateStr(yesterday)) return "昨天";
  try {
    const parts = date.split("-");
    if (parts.length === 3) {
      return `${parseInt(parts[1])}月${parseInt(parts[2])}日`;
    }
  } catch {}
  return date;
}

function getMemberInfo(userId: number) {
  return members.value.find(m => m.userId === userId)?.user || null;
}

const goBack = () => {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
};

function goToRefuel() { uni.navigateTo({ url: "/pages/vehicle/refuel" }); }
function goToTodo() { uni.navigateTo({ url: "/pages/todo/index" }); }
function goToAsset() { uni.navigateTo({ url: "/pages/asset/index" }); }
function goToFamily() { uni.navigateTo({ url: "/pages/family/index" }); }
function goToStatistics() { uni.navigateTo({ url: "/pages/statistics/index" }); }
function goToFamilyMembers() { uni.navigateTo({ url: "/pages/family/index" }); }
function goToFamilyLogs() { uni.navigateTo({ url: "/pages/family/index?tab=1" }); }
function goToDetail(record: any) {
  uni.navigateTo({
    url: `/pages/accounting/detail?recordData=${encodeURIComponent(JSON.stringify(record))}`
  });
}

async function openSwitchModal() {
  try {
    const res = await api.getFamilies();
    if (res.code === 200 && res.data) {
      families.value = res.data;
    }
  } catch {}
  showSelectFamily.value = true;
}

async function handleSwitchFamily(familyId: number) {
  try {
    const res = await api.switchFamily(familyId);
    if (res.code === 200) {
      uni.showToast({ title: "已切换家庭", icon: "success" });
      showSelectFamily.value = false;
      await loadData();
    } else {
      uni.showToast({ title: "切换失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "切换失败", icon: "none" });
  }
}

async function handleCreateFamily() {
  if (!newFamilyName.value) {
    uni.showToast({ title: "请输入家庭名称", icon: "none" });
    return;
  }
  try {
    const res = await api.createFamily({ name: newFamilyName.value });
    if (res.code === 200) {
      uni.showToast({ title: "创建成功", icon: "success" });
      showCreateFamily.value = false;
      newFamilyName.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "创建失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

async function handleJoinFamily() {
  if (!inviteCode.value) {
    uni.showToast({ title: "请输入邀请码", icon: "none" });
    return;
  }
  try {
    const res = await api.joinFamily(inviteCode.value);
    if (res.code === 200) {
      uni.showToast({ title: "加入成功", icon: "success" });
      showJoinFamily.value = false;
      inviteCode.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "加入失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

async function onRefresherrefresh() {
  refreshing.value = true;
  await loadData();
  refreshing.value = false;
}

async function loadData() {
  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
    return;
  }
  
  loading.value = true;
  try {
    const userRes = await api.getUserInfo();
    if (userRes.code === 200 && userRes.data) {
      hasFamilyId.value = !!userRes.data.currentFamilyId;
      uni.setStorageSync("familyhub_user", JSON.stringify(userRes.data));
    }
  } catch {} finally {
    loading.value = false;
  }
  
  if (!hasFamilyId.value) return;
  
  loading.value = true;
  try {
    const [familyRes, statsRes, recordsRes, timelineRes, todosRes] = await Promise.allSettled([
      api.getCurrentFamily(),
      api.getMonthlyStats(yearMonth.value),
      api.getRecords(yearMonth.value, 1, 15),
      api.getEventTimeline({ page: 1, size: 5 }),
      api.getTodos()
    ]);
    
    if (familyRes.status === "fulfilled" && familyRes.value.code === 200 && familyRes.value.data) {
      familyName.value = familyRes.value.data.name;
      members.value = familyRes.value.data.members || [];
    }
    
    if (statsRes.status === "fulfilled" && statsRes.value.code === 200 && statsRes.value.data) {
      stats.value = {
        income: statsRes.value.data.income || 0,
        expense: statsRes.value.data.expense || 0,
        balance: statsRes.value.data.balance || 0
      };
    }
    
    if (recordsRes.status === "fulfilled" && recordsRes.value.code === 200 && recordsRes.value.data) {
      records.value = recordsRes.value.data.items || [];
    }
    
    if (timelineRes.status === "fulfilled" && timelineRes.value.code === 200 && timelineRes.value.data) {
      activityFeed.value = timelineRes.value.data.items || [];
    }
    
    if (todosRes.status === "fulfilled" && todosRes.value.code === 200 && todosRes.value.data) {
      todos.value = (todosRes.value.data || []).slice(0, 5);
    }
  } catch {} finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f6f7f8;
  padding-bottom: 0;
  box-sizing: border-box;
}

.family-switch {
  background: #fff;
  padding: 16rpx 32rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 26rpx;
  color: #5f6368;
  border-bottom: 1rpx solid #e5e5e5;
  cursor: pointer;
}

.family-switch-text {
  font-weight: 500;
}

.arrow {
  margin-left: auto;
}

.content-scroll {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
}

.hero-card {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #1fbe6b, #16a75a);
  border-radius: 32rpx;
  padding: 40rpx;
  color: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 8rpx 24rpx rgba(31, 190, 107, 0.15);
  animation: fadeIn 0.35s ease;
}

.hero-circle-1 {
  position: absolute;
  top: -80rpx;
  right: -40rpx;
  width: 400rpx;
  height: 400rpx;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 50%;
  pointer-events: none;
}

.hero-circle-2 {
  position: absolute;
  bottom: -60rpx;
  right: -20rpx;
  width: 280rpx;
  height: 280rpx;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 50%;
  pointer-events: none;
}

.hero-info {
  flex: 1;
  position: relative;
  z-index: 1;
}

.hero-month {
  font-size: 26rpx;
  font-weight: 500;
  opacity: 0.85;
  display: block;
  margin-bottom: 4rpx;
}

.hero-balance-row {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.hero-balance {
  font-size: 64rpx;
  font-weight: 700;
  letter-spacing: -2rpx;
}

.hero-sub {
  font-size: 28rpx;
  font-weight: 400;
  opacity: 0.7;
}

.hero-row {
  display: flex;
  gap: 48rpx;
  margin-top: 24rpx;
}

.hero-item {
  display: flex;
  flex-direction: column;
}

.hero-label {
  font-size: 24rpx;
  opacity: 0.7;
}

.hero-amount {
  font-size: 36rpx;
  font-weight: 600;
  margin-top: 4rpx;
}

.hero-amount.income {
  color: rgba(255, 255, 255, 0.95);
}

.hero-amount.expense {
  color: rgba(255, 220, 220, 0.9);
}

.hero-chart-wrap {
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  position: relative;
  z-index: 1;
}

.mini-ring {
  width: 100%;
  height: 100%;
}

.quick-actions-container {
  width: 100%;
  margin-top: 32rpx;
  animation: fadeIn 0.35s ease 0.08s both;
}

.quick-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 0 4rpx;
}

.quick-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  flex: 1;
  cursor: pointer;
}

.quick-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
  transition: transform 0.2s;
}

.quick-action:active .quick-icon {
  transform: scale(0.9);
}

.quick-label {
  font-size: 22rpx;
  color: #5f6368;
  font-weight: 500;
  text-align: center;
  white-space: nowrap;
}

.icon-acc { background: #1fbe6b; }
.icon-ref { background: #4c8df6; }
.icon-tod { background: #f5b942; }
.icon-ast { background: #8b5cf6; }
.icon-log { background: #06b6d4; }
.icon-rel { background: #ec4899; }

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 40rpx 0 20rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #000;
}

.section-more {
  font-size: 26rpx;
  color: #1fbe6b;
  font-weight: 500;
}

.record-groups-list {
  animation: fadeIn 0.35s ease 0.15s both;
}

.record-group {
  background: #fff;
  border-radius: 24rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
}

.record-date {
  font-size: 24rpx;
  color: #8f9499;
  font-weight: 500;
  margin-bottom: 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.record-date-total {
  color: #5f6368;
  font-weight: 400;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #e5e5e5;
}

.record-item:last-child {
  border-bottom: none;
}

.record-left {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.record-icon-bg {
  width: 80rpx;
  height: 80rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.record-emoji {
  font-size: 36rpx;
  line-height: 1;
}

.record-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.record-name {
  font-size: 28rpx;
  font-weight: 500;
  color: #000;
}

.record-note {
  font-size: 22rpx;
  color: #8f9499;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320rpx;
}

.record-amount {
  font-size: 30rpx;
  font-weight: 600;
  white-space: nowrap;
}

.amount-expense {
  color: #ea5b5b;
}

.amount-income {
  color: #1fbe6b;
}

.empty-state-card {
  background: #fff;
  border-radius: 24rpx;
  padding: 60rpx 0;
  text-align: center;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
}

.empty-text {
  font-size: 26rpx;
  color: #8f9499;
}

.activity-card {
  background: #fff;
  border-radius: 24rpx;
  padding: 12rpx 28rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
  animation: fadeIn 0.35s ease 0.22s both;
}

.activity-feed {
  display: flex;
  flex-direction: column;
}

.activity-item {
  display: flex;
  gap: 16rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #e5e5e5;
  align-items: flex-start;
}

.activity-item:last-child {
  border-bottom: none;
}

.dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-top: 12rpx;
  flex-shrink: 0;
}

.dot.green { background: #1fbe6b; }
.dot.blue { background: #4c8df6; }
.dot.orange { background: #f5b942; }
.dot.purple { background: #8b5cf6; }
.dot.gray { background: #8f9499; }

.activity-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.activity-text {
  font-size: 26rpx;
  line-height: 1.4;
  color: #333;
}

.normal-text {
  color: #5f6368;
}

.activity-time {
  font-size: 22rpx;
  color: #8f9499;
}

.family-prompt {
  background: #fff;
  border-radius: 24rpx;
  padding: 32rpx;
  margin-top: 24rpx;
  text-align: center;
}

.prompt-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2937;
  display: block;
  margin-bottom: 8rpx;
}

.prompt-desc {
  font-size: 22rpx;
  color: #9ca3af;
  display: block;
  margin-bottom: 24rpx;
}

.prompt-actions {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.btn-primary {
  height: 72rpx;
  background: #1fbe6b;
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-outlined {
  height: 72rpx;
  border: 2rpx solid #1fbe6b;
  color: #1fbe6b;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.switch-family-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 20rpx;
  border-bottom: 1rpx solid #f3f4f6;
}

.switch-family-row:active {
  background: #f9fafb;
}

.switch-family-name {
  font-size: 28rpx;
  color: #374151;
  font-weight: 500;
}

.switch-family-current {
  font-size: 22rpx;
  color: #1fbe6b;
  font-weight: 600;
}

@keyframes fadeIn {
  0% { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.todo-card {
  background: #fff;
  border-radius: 24rpx;
  padding: 12rpx 28rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
  animation: fadeIn 0.35s ease 0.28s both;
}

.home-todo-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #e5e5e5;
}

.home-todo-item:last-child {
  border-bottom: none;
}

.home-todo-check {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 3rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.home-todo-check.done {
  background: #1fbe6b;
  border-color: #1fbe6b;
}

.home-todo-body {
  flex: 1;
}

.home-todo-title {
  font-size: 26rpx;
  font-weight: 500;
  color: #1f2937;
}

.home-todo-title.done {
  text-decoration: line-through;
  color: #9ca3af;
}

.home-todo-meta {
  font-size: 18rpx;
  color: #9ca3af;
  display: block;
  margin-top: 4rpx;
}

.home-todo-pri {
  font-size: 14rpx;
  font-weight: 600;
  padding: 4rpx 10rpx;
  border-radius: 8rpx;
}

.home-todo-pri.urgent {
  background: #fef2f2;
  color: #ef4444;
}

.home-todo-pri.high {
  background: #dbeafe;
  color: #3b82f6;
}
</style>