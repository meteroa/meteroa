<template>
  <view class="page-wrap">
    <view class="header">
      <view class="header-back" @click="goBack"><tm-icon name="arrow-left-s-line" size="25" color="#4b5563"></tm-icon></view>
      <view class="header-logo" style="display: flex; align-items: center; gap: 10rpx; text-decoration: none;">
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
        </svg>
        <text style="font-size: 40rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view style="width: 40rpx;"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Month Switcher -->
      <view class="month-switcher">
        <view class="month-arrow" @click="prevMonth"><tm-icon name="arrow-left-s-line" size="18" color="#9ca3af"></tm-icon></view>
        <text class="month-label">{{ displayMonth }}</text>
        <view class="month-arrow" @click="nextMonth"><tm-icon name="arrow-right-s-line" size="18" color="#9ca3af"></tm-icon></view>
      </view>

      <!-- Metric Grid -->
      <view class="metric-grid">
        <view class="metric-card" style="border-left-color: #1fbe6b;">
          <text class="metric-label">本月收入</text>
          <text class="metric-value">¥ {{ formatNum(summary[0]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #ea5b5b;">
          <text class="metric-label">本月支出</text>
          <text class="metric-value">¥ {{ formatNum(summary[1]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #4c8df6;">
          <text class="metric-label">结余</text>
          <text class="metric-value">¥ {{ formatNum(summary[2]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #f5b942;">
          <text class="metric-label">日均支出</text>
          <text class="metric-value">¥ {{ formatNum(summary[3]?.value) }}</text>
        </view>
      </view>

      <!-- Pie Chart -->
      <view class="chart-section">
        <text class="chart-title">支出分类占比</text>
        <view class="chart-area" v-if="categories.length > 0">
          <FHChart type="ring" :categories="categoryNames" :series="categorySeries" :height="220" />
        </view>
        <view v-else class="chart-empty">暂无数据</view>
      </view>

      <!-- Bar Chart (Dual-Series for Expense and Income) -->
      <view class="chart-section">
        <text class="chart-title">每日收支趋势</text>
        <view class="chart-area" v-if="dailyTrend.length > 0">
          <FHChart type="column" :categories="dailyDays" :series="dailySeries" :height="220" :colors="['#ea5b5b', '#1fbe6b']" />
        </view>
        <view v-else class="chart-empty">暂无数据</view>
      </view>

      <!-- Analysis Toggle (Dynamic selection) -->
      <view class="analysis-toggle">
        <view class="toggle-item" :class="{ activeExpense: analysisTab === 'expense' }" @click="analysisTab = 'expense'">支出分析</view>
        <view class="toggle-item" :class="{ activeIncome: analysisTab === 'income' }" @click="analysisTab = 'income'">收入分析</view>
      </view>

      <view style="height: 40rpx;"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import FHChart from "../../components/FHChart.vue";
import { api } from "../../utils/api";
import FHTabbar from "../../components/FHTabbar.vue";

const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth() + 1);
const analysisTab = ref("expense");

const yearMonth = computed(() => `${currentYear.value}-${String(currentMonth.value).padStart(2, "0")}`);
const displayMonth = computed(() => `${currentYear.value}年${currentMonth.value}月`);

const statsData = ref<any>({});
const categories = ref<any[]>([]);
const dailyTrend = ref<any[]>([]);

const summary = computed(() => [
  { value: String(statsData.value.income || 0) },
  { value: String(statsData.value.expense || 0) },
  { value: String(statsData.value.balance || 0) },
  { value: statsData.value.expense ? String(Math.round(Number(statsData.value.expense) / new Date(currentYear.value, currentMonth.value, 0).getDate())) : "0" },
]);

const categoryNames = computed(() => categories.value.map((c: any) => c.categoryName));
const categorySeries = computed(() => [{ name: "支出", data: categories.value.map((c: any) => Number(c.amount) || 0) }]);

const dailyDays = computed(() => dailyTrend.value.map((d: any) => d.day + "日"));
const dailySeries = computed(() => [
  { name: "支出", data: dailyTrend.value.map((d: any) => Number(d.expense) || 0) },
  { name: "收入", data: dailyTrend.value.map((d: any) => Number(d.income) || 0) },
]);

function formatNum(val: any) { return Number(val || 0).toLocaleString("zh-CN"); }

function prevMonth() { if (currentMonth.value === 1) { currentYear.value -= 1; currentMonth.value = 12; } else { currentMonth.value -= 1; } }
function nextMonth() { if (currentMonth.value === 12) { currentYear.value += 1; currentMonth.value = 1; } else { currentMonth.value += 1; } }
function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
}

async function loadStats() {
  try {
    const res = await api.getMonthlyStats(yearMonth.value);
    if (res.code === 200 && res.data) {
      statsData.value = res.data;
      categories.value = res.data.byCategory || [];
      dailyTrend.value = (res.data.dailyTrend || []).map((d: any) => ({ day: d.day, expense: d.expense || 0, income: d.income || 0 }));
    }
  } catch { /* ignore */ }
}

watch(yearMonth, () => { loadStats(); });
onMounted(() => { loadStats(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.month-switcher { background: #fff; border-radius: 24rpx; padding: 24rpx; display: flex; align-items: center; justify-content: center; gap: 32rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.month-arrow { width: 56rpx; height: 56rpx; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.month-arrow:active { background-color: #f9fafb; }
.month-label { font-size: 28rpx; font-weight: 700; color: #374151; }

.metric-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16rpx; margin-top: 24rpx; }
.metric-card { background: #fff; border-radius: 24rpx; padding: 28rpx; border-left: 8rpx solid; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.metric-label { font-size: 20rpx; color: #9ca3af; display: block; margin-bottom: 8rpx; }
.metric-value { font-size: 32rpx; font-weight: 700; color: #1f2937; display: block; }

.chart-section { background: #fff; border-radius: 24rpx; padding: 28rpx; margin-top: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.04); }
.chart-title { font-size: 26rpx; font-weight: 700; color: #1f2937; display: block; margin-bottom: 16rpx; }
.chart-area { height: 320rpx; }
.chart-empty { text-align: center; padding: 80rpx 0; font-size: 24rpx; color: #9ca3af; }

.analysis-toggle { display: flex; background: #e5e7eb; border-radius: 16rpx; padding: 4rpx; margin-top: 24rpx; }
.toggle-item { flex: 1; text-align: center; padding: 16rpx; font-size: 22rpx; font-weight: 600; border-radius: 12rpx; color: #6b7280; transition: all 0.2s ease; }
.toggle-item.activeExpense { background: #fff; color: #ea5b5b; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.06); font-weight: 700; }
.toggle-item.activeIncome { background: #fff; color: #1fbe6b; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.06); font-weight: 700; }
</style>