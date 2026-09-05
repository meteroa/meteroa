<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <scroll-view scroll-y class="content-scroll">
      <!-- 统计模式：按月 / 自定义时间段 -->
      <view class="mode-toggle">
        <view :class="['mode-btn', { active: statMode === 'month' }]" @click="setMode('month')">按月</view>
        <view :class="['mode-btn', { active: statMode === 'range' }]" @click="setMode('range')">自定义</view>
      </view>

      <!-- Month Switcher -->
      <view class="month-switcher" v-if="statMode === 'month'">
        <view class="month-arrow" @click="prevMonth"><tm-icon name="arrow-left-s-line" size="18" color="#9ca3af"></tm-icon></view>
        <text class="month-label">{{ displayMonth }}</text>
        <view class="month-arrow" @click="nextMonth"><tm-icon name="arrow-right-s-line" size="18" color="#9ca3af"></tm-icon></view>
      </view>

      <!-- Range Switcher -->
      <view class="range-switcher" v-else>
        <view class="range-picker"><text class="range-label">起</text><FHWheelDatePicker v-model="rangeStart" placeholder="开始日期" /></view>
        <text class="range-sep">~</text>
        <view class="range-picker"><text class="range-label">止</text><FHWheelDatePicker v-model="rangeEnd" placeholder="结束日期" /></view>
      </view>

      <!-- 个人/家庭 账目切换 -->
      <view class="scope-toggle">
        <view class="scope-item" :class="{ activeFam: accountScope === 'family' }" @click="setScope('family')">家庭账目</view>
        <view class="scope-item" :class="{ activeMine: accountScope === 'mine' }" @click="setScope('mine')">我的账目</view>
      </view>

      <!-- Metric Grid -->
      <view class="metric-grid">
        <view class="metric-card" style="border-left-color: #1fbe6b;">
          <text class="metric-label">{{ metricLabels[0] }}</text>
          <text class="metric-value">¥ {{ formatNum(summary[0]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #ea5b5b;">
          <text class="metric-label">{{ metricLabels[1] }}</text>
          <text class="metric-value">¥ {{ formatNum(summary[1]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #4c8df6;">
          <text class="metric-label">{{ metricLabels[2] }}</text>
          <text class="metric-value">¥ {{ formatNum(summary[2]?.value) }}</text>
        </view>
        <view class="metric-card" style="border-left-color: #f5b942;">
          <text class="metric-label">{{ metricLabels[3] }}</text>
          <text class="metric-value">¥ {{ formatNum(summary[3]?.value) }}</text>
        </view>
      </view>

      <!-- Analysis Toggle + Chart (支出分析 / 收入分析) -->
      <view class="chart-section">
        <view class="analysis-toggle">
          <view class="toggle-item" :class="{ activeExpense: analysisTab === 'expense' }" @click="analysisTab = 'expense'">支出分析</view>
          <view class="toggle-item" :class="{ activeIncome: analysisTab === 'income' }" @click="analysisTab = 'income'">收入分析</view>
        </view>
        <text class="chart-title">{{ analysisTab === 'expense' ? '支出分类占比' : '收入分类占比' }}</text>
        <view class="chart-area" v-if="analysisData.length > 0">
          <FHChart type="ring" :categories="analysisNames" :series="analysisSeries" :height="220" />
        </view>
        <view v-else class="chart-empty">暂无{{ analysisTab === 'expense' ? '支出' : '收入' }}数据</view>
        <view class="analysis-legend">
          <view class="legend-row" v-for="c in analysisData.slice(0, 6)" :key="c.categoryName">
            <text class="legend-name">{{ c.categoryName }}</text>
            <text class="legend-amount">¥{{ formatNum(c.amount) }}</text>
            <text class="legend-percent">{{ c.percent }}%</text>
          </view>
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
        <text class="chart-title">{{ statMode === 'range' ? '每月收支趋势' : '每日收支趋势' }}</text>
        <view class="chart-area" v-if="trendHasData">
          <FHChart type="column" :categories="trendCategories" :series="trendSeries" :height="220" :colors="['#ea5b5b', '#1fbe6b']" />
        </view>
        <view v-else class="chart-empty">暂无数据</view>
      </view>

      <view style="height: 40rpx;"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHChart from "../../components/FHChart.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import { api } from "../../utils/api";
import FHTabbar from "../../components/FHTabbar.vue";

const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth() + 1);
const analysisTab = ref("expense");
const accountScope = ref<'family' | 'mine'>('family');
const statMode = ref<'month' | 'range'>('month');
const rangeStart = ref(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
const rangeEnd = ref(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);

const metricLabels = computed(() => {
  if (accountScope.value === 'mine') return ['我的收入', '我的支出', '我的结余', '我的日均支出'];
  return statMode.value === 'range'
    ? ['本期收入', '本期支出', '本期结余', '本期日均支出']
    : ['本月收入', '本月支出', '结余', '日均支出'];
});

function setScope(s: 'family' | 'mine') {
  accountScope.value = s;
}

function setMode(m: 'month' | 'range') {
  statMode.value = m;
}

const yearMonth = computed(() => `${currentYear.value}-${String(currentMonth.value).padStart(2, "0")}`);
const displayMonth = computed(() => `${currentYear.value}年${currentMonth.value}月`);

const statsData = ref<any>({});
const categories = ref<any[]>([]);
const incomeCategories = ref<any[]>([]);
const dailyTrend = ref<any[]>([]);
const monthlyTrend = ref<any[]>([]);

const analysisData = computed(() => (analysisTab.value === 'expense' ? categories.value : incomeCategories.value));
const analysisNames = computed(() => analysisData.value.map((c: any) => c.categoryName));
const analysisSeries = computed(() => analysisData.value.map((c: any) => ({ name: c.categoryName, data: [Number(c.amount) || 0] })));

const summary = computed(() => {
  const daysBase = statMode.value === 'range'
    ? (statsData.value.daysCount || 1)
    : new Date(currentYear.value, currentMonth.value, 0).getDate();
  return [
    { value: String(statsData.value.income || 0) },
    { value: String(statsData.value.expense || 0) },
    { value: String(statsData.value.balance || 0) },
    { value: statsData.value.expense ? String(Math.round(Number(statsData.value.expense) / daysBase)) : "0" },
  ];
});

const categoryNames = computed(() => categories.value.map((c: any) => c.categoryName));
const categorySeries = computed(() => {
  const data = categories.value.map((c: any) => Number(c.amount) || 0);
  if (data.length === 0) return [];
  // For ring/pie charts, uCharts expects series items with { name, data: [value] } format
  // where each item is a separate slice, not a single series with all values
  return categories.value.map((c: any) => ({
    name: c.categoryName,
    data: [Number(c.amount) || 0],
  }));
});

const trendCategories = computed(() =>
  statMode.value === 'range'
    ? monthlyTrend.value.map((m: any) => m.month)
    : dailyTrend.value.map((d: any) => d.day + "日")
);
const trendSeries = computed(() =>
  statMode.value === 'range'
    ? [
        { name: "支出", data: monthlyTrend.value.map((m: any) => Number(m.expense) || 0) },
        { name: "收入", data: monthlyTrend.value.map((m: any) => Number(m.income) || 0) },
      ]
    : [
        { name: "支出", data: dailyTrend.value.map((d: any) => Number(d.expense) || 0) },
        { name: "收入", data: dailyTrend.value.map((d: any) => Number(d.income) || 0) },
      ]
);
const trendHasData = computed(() => statMode.value === 'range' ? monthlyTrend.value.length > 0 : dailyTrend.value.length > 0);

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
    let res: any;
    if (statMode.value === 'range') {
      if (!rangeStart.value || !rangeEnd.value) return;
      res = await api.getRangeStats(rangeStart.value, rangeEnd.value, accountScope.value);
    } else {
      res = await api.getMonthlyStats(yearMonth.value, accountScope.value);
    }
    if (res.code === 200 && res.data) {
      statsData.value = res.data;
      categories.value = res.data.byCategory || [];
      incomeCategories.value = res.data.incomeByCategory || [];
      dailyTrend.value = (res.data.dailyTrend || []).map((d: any) => ({ day: d.day, expense: d.expense || 0, income: d.income || 0 }));
      monthlyTrend.value = (res.data.monthlyTrend || []).map((m: any) => ({ month: m.month, expense: m.expense || 0, income: m.income || 0 }));
    }
  } catch { /* ignore */ }
}

watch([yearMonth, accountScope, statMode, rangeStart, rangeEnd], () => { loadStats(); });
onMounted(() => { loadStats(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.month-switcher { background: #fff; border-radius: 24rpx; padding: 24rpx; display: flex; align-items: center; justify-content: center; gap: 32rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.month-arrow { width: 56rpx; height: 56rpx; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.month-arrow:active { background-color: #f9fafb; }
.month-label { font-size: 28rpx; font-weight: 700; color: #374151; }

.mode-toggle { display: flex; background: #e5e7eb; border-radius: 16rpx; padding: 4rpx; margin-bottom: 16rpx; }
.mode-btn { flex: 1; text-align: center; padding: 14rpx; font-size: 24rpx; font-weight: 600; border-radius: 12rpx; color: #6b7280; transition: all 0.2s ease; }
.mode-btn.active { background: #fff; color: #1f2937; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.06); font-weight: 700; }

.range-switcher { background: #fff; border-radius: 24rpx; padding: 20rpx 24rpx; display: flex; align-items: center; gap: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.range-picker { flex: 1; display: flex; align-items: center; gap: 12rpx; min-width: 0; }
.range-label { font-size: 24rpx; font-weight: 600; color: #6b7280; flex-shrink: 0; }
.range-sep { font-size: 26rpx; color: #9ca3af; flex-shrink: 0; }

.scope-toggle { display: flex; background: #e5e7eb; border-radius: 16rpx; padding: 4rpx; margin-top: 16rpx; }
.scope-item { flex: 1; text-align: center; padding: 14rpx; font-size: 24rpx; font-weight: 600; border-radius: 12rpx; color: #6b7280; transition: all 0.2s ease; }
.scope-item.activeFam { background: #fff; color: #4c8df6; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.06); }
.scope-item.activeMine { background: #fff; color: #1fbe6b; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.06); }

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

.analysis-legend { margin-top: 16rpx; display: flex; flex-direction: column; gap: 10rpx; }
.legend-row { display: flex; align-items: center; gap: 16rpx; font-size: 24rpx; }
.legend-name { flex: 1; color: #374151; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.legend-amount { color: #1f2937; font-weight: 600; }
.legend-percent { color: #9ca3af; width: 90rpx; text-align: right; }
</style>