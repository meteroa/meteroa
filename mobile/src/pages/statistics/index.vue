<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="month-switcher">
        <view class="month-switcher__btn" @click="prevMonth">◀</view>
        <text class="fh-section-title">{{ displayMonth }}</text>
        <view class="month-switcher__btn" @click="nextMonth">▶</view>
      </view>
      <FHMetricGrid :items="summary" />
    </view>

    <view class="fh-card">
      <view class="fh-section-title">分类占比</view>
      <view v-if="categories.length === 0" class="empty-hint">
        <text class="fh-label">暂无数据</text>
      </view>
      <view class="pie-list">
        <view class="pie-list__item" v-for="(item, idx) in categories" :key="item.categoryName">
          <view class="pie-list__dot" :style="{ background: dotColors[idx % dotColors.length] }"></view>
          <text>{{ item.categoryName }}</text>
          <text class="pie-list__percent">{{ item.percent }}%</text>
          <text class="pie-list__amount">¥{{ item.amount }}</text>
        </view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">每日趋势</view>
      <view v-if="dailyTrend.length === 0" class="empty-hint">
        <text class="fh-label">暂无数据</text>
      </view>
      <view v-else class="daily-chart">
        <view v-for="item in dailyTrend" :key="item.day" class="daily-chart__bar-wrap">
          <view class="daily-chart__bar" :style="{ height: `${item.barHeight}%` }"></view>
          <text class="daily-chart__label">{{ item.day }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import FHMetricGrid from "../../components/FHMetricGrid.vue";
import { api } from "../../utils/api.js";

const dotColors = ["#1fbe6b", "#4c8df6", "#f5b942", "#ea5b5b", "#8b5cf6", "#06b6d4"];
const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth() + 1);

const yearMonth = computed(() =>
  `${currentYear.value}-${String(currentMonth.value).padStart(2, "0")}`
);
const displayMonth = computed(() => `${currentYear.value}年${currentMonth.value}月`);

const statsData = ref({});
const categories = ref([]);
const dailyTrend = ref([]);

const summary = computed(() => [
  { label: "收入", value: String(statsData.value.income || 0), highlightClass: "green" },
  { label: "支出", value: String(statsData.value.expense || 0), highlightClass: "red" },
  { label: "结余", value: String(statsData.value.balance || 0) },
  {
    label: "日均支出",
    value: statsData.value.expense
      ? String(Math.round(Number(statsData.value.expense) / new Date(currentYear.value, currentMonth.value, 0).getDate()))
      : "0",
  },
]);

function prevMonth() {
  if (currentMonth.value === 1) {
    currentYear.value -= 1;
    currentMonth.value = 12;
  } else {
    currentMonth.value -= 1;
  }
}

function nextMonth() {
  if (currentMonth.value === 12) {
    currentYear.value += 1;
    currentMonth.value = 1;
  } else {
    currentMonth.value += 1;
  }
}

async function loadStats() {
  try {
    const res = await api.getMonthlyStats(yearMonth.value);
    if (res.code === 200 && res.data) {
      statsData.value = res.data;
      categories.value = res.data.byCategory || [];

      // Process daily trend
      const raw = res.data.dailyTrend || [];
      if (raw.length > 0) {
        const maxExpense = Math.max(...raw.map((d) => Number(d.expense || 0)));
        dailyTrend.value = raw.map((d) => ({
          day: d.day,
          expense: d.expense,
          barHeight: maxExpense > 0 ? Math.round((Number(d.expense || 0) / maxExpense) * 100) : 0,
        }));
      } else {
        dailyTrend.value = [];
      }
    }
  } catch (e) {
    console.error(e);
  }
}

watch(yearMonth, () => {
  loadStats();
});

onMounted(() => {
  loadStats();
});
</script>

<style scoped>
.month-switcher {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.month-switcher__btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: var(--fh-bg-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  color: var(--fh-text-primary);
}

.pie-list__item {
  display: grid;
  grid-template-columns: 20rpx 1fr auto auto;
  gap: 16rpx;
  align-items: center;
  padding: 18rpx 0;
  border-bottom: 1px solid var(--fh-line);
}

.pie-list__item:last-child {
  border-bottom: none;
}

.pie-list__dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
}

.pie-list__percent {
  font-size: 24rpx;
  color: var(--fh-text-muted);
}

.pie-list__amount {
  font-weight: 600;
  color: var(--fh-text-primary);
}

.daily-chart {
  height: 200rpx;
  display: flex;
  align-items: flex-end;
  gap: 8rpx;
  padding-top: 20rpx;
}

.daily-chart__bar-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  justify-content: flex-end;
}

.daily-chart__bar {
  width: 100%;
  min-height: 4rpx;
  border-radius: 999rpx;
  background: linear-gradient(180deg, #ea5b5b 0%, #f5b942 100%);
}

.daily-chart__label {
  margin-top: 8rpx;
  font-size: 18rpx;
  color: var(--fh-text-muted);
}

.empty-hint {
  padding: 40rpx 0;
  text-align: center;
}
</style>
