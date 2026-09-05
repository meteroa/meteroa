<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" />

    <!-- Filters & Sorters -->
    <view class="filter-bar">
      <!-- Type Filter Tabs -->
      <view class="tabs">
        <view v-for="t in typeTabs" :key="t.value" class="tab-item" :class="{ active: currentType === t.value }" @click="selectType(t.value)">
          {{ t.label }}
        </view>
      </view>
      
      <!-- Sort selection -->
      <view class="sorter" @click="toggleSort">
        <text class="sort-label">排序: {{ currentSort === 'time' ? '时间最新' : '金额最大' }}</text>
        <tm-icon :name="currentSort === 'time' ? 'time-line' : 'exchange-dollar-line'" size="16" color="#6b7280" _style="margin-left: 6rpx;"></tm-icon>
      </view>
    </view>

    <!-- Content scroll -->
    <scroll-view scroll-y class="content-scroll" @scrolltolower="loadMore">
      <view class="list-container">
        <view v-if="items.length === 0 && !loading" class="empty-state">暂无相关操作记录</view>

        <view v-for="item in items" :key="item.id" class="operation-card" @click="handleRecordClick(item)">
          <view class="op-icon-wrap" :class="'bg-' + getOpColor(item.type)">
            <tm-icon :name="getOpIcon(item.type)" size="36" color="white"></tm-icon>
          </view>
          
          <view class="op-content">
            <view class="op-row-top">
              <text class="op-title">{{ item.title }}</text>
              <text class="op-amount" :class="item.amount > 0 ? 'text-red' : 'text-gray'">
                {{ item.amount > 0 ? '-¥' + item.amount : '--' }}
              </text>
            </view>
            <view class="op-row-bottom">
              <text class="op-meta">{{ item.date }} | {{ getOpTypeLabel(item.type) }} <text v-if="item.mileage">| {{ item.mileage }}公里</text></text>
              <view class="op-desc" v-if="item.description"><FHMentionText :text="item.description" /></view>
            </view>
          </view>
        </view>

        <view v-if="loading" class="loading-state">加载中...</view>
        <view v-if="noMore && items.length > 0" class="no-more-state">已加载全部记录</view>
      </view>
    </scroll-view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { api } from '../../utils/api';
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHMentionText from "../../components/FHMentionText.vue";

const vehicleId = ref<number | null>(null);
const currentType = ref('all');
const currentSort = ref('time'); // 'time' or 'cost'
const page = ref(1);
const size = ref(20);
const items = ref<any[]>([]);
const loading = ref(false);
const noMore = ref(false);

const typeTabs = [
  { label: '全部', value: 'all' },
  { label: '加油充电', value: 'fuel' },
  { label: '费用支出', value: 'expense' },
  { label: '日志更新', value: 'log' },
];

onLoad((options: any) => {
  if (options && options.vehicleId) {
    vehicleId.value = parseInt(options.vehicleId);
  }
});

function getOpIcon(type: string): string {
  if (type === 'fuel') return 'dashboard-3-line';
  if (type === 'expense') return 'tools-line';
  return 'book-3-line';
}

function getOpColor(type: string): string {
  if (type === 'fuel') return 'blue';
  if (type === 'expense') return 'yellow';
  return 'purple';
}

function getOpTypeLabel(type: string): string {
  if (type === 'fuel') return '加油充电';
  if (type === 'expense') return '费用支出';
  return '日志更新';
}

async function loadData(reset = false) {
  if (!vehicleId.value) return;
  if (reset) {
    page.value = 1;
    items.value = [];
    noMore.value = false;
  }
  if (loading.value || noMore.value) return;
  loading.value = true;
  
  try {
    const res = await api.getVehicleOperations(vehicleId.value, {
      type: currentType.value,
      sortBy: currentSort.value,
      page: page.value,
      size: size.value
    });

    if (res.code === 200 && res.data) {
      const newItems = res.data.items || [];
      if (newItems.length < size.value) {
        noMore.value = true;
      }
      items.value = [...items.value, ...newItems];
      page.value += 1;
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
}

function selectType(type: string) {
  currentType.value = type;
  loadData(true);
}

function toggleSort() {
  currentSort.value = currentSort.value === 'time' ? 'cost' : 'time';
  loadData(true);
}

function loadMore() {
  loadData();
}

function handleRecordClick(item: any) {
  // We can show details or navigate, but listing is the main goal.
  if (item.description) {
    uni.showModal({
      title: item.title,
      content: `${item.date} | 里程: ${item.mileage || '--'}KM\n\n${item.description}`,
      showCancel: false
    });
  }
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/vehicle/index" });
  }
}

onMounted(() => {
  if (!vehicleId.value) {
    // Fallback: try to get vehicles first
    api.getVehicles().then(res => {
      if (res.code === 200 && res.data && res.data.length > 0) {
        vehicleId.value = res.data[0].id;
        loadData();
      }
    });
  } else {
    loadData();
  }
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; }

.filter-bar { background: #fff; padding: 16rpx 24rpx; border-bottom: 1rpx solid #f3f4f6; display: flex; justify-content: space-between; align-items: center; }
.tabs { display: flex; gap: 12rpx; flex: 1; margin-right: 16rpx; }
.tab-item { flex: 1; font-size: 22rpx; padding: 8rpx 0; border-radius: 30rpx; background: #f3f4f6; color: #6b7280; font-weight: 500; text-align: center; white-space: nowrap; }
.tab-item.active { background: #1fbe6b; color: #fff; font-weight: 700; }

.sorter { display: flex; align-items: center; background: #f9fafb; padding: 8rpx 16rpx; border-radius: 12rpx; border: 1rpx solid #e5e7eb; }
.sort-label { font-size: 20rpx; color: #374151; font-weight: 600; }

.list-container { padding: 24rpx; }
.operation-card { background: #fff; border-radius: 24rpx; padding: 24rpx; display: flex; gap: 20rpx; align-items: flex-start; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.op-icon-wrap { width: 80rpx; height: 80rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.op-content { flex: 1; min-width: 0; }
.op-row-top { display: flex; justify-content: space-between; align-items: center; }
.op-title { font-size: 26rpx; font-weight: 700; color: #1f2937; }
.op-amount { font-size: 26rpx; font-weight: 700; }
.text-red { color: #ea5b5b; }
.text-gray { color: #9ca3af; }
.op-row-bottom { display: flex; flex-direction: column; font-size: 20rpx; color: #9ca3af; gap: 4rpx; margin-top: 6rpx; }
.op-meta { font-weight: 500; }
.op-desc { color: #6b7280; font-size: 22rpx; margin-top: 4rpx; }

.bg-blue { background-color: #4c8df6; }
.bg-yellow { background-color: #f5b942; }
.bg-purple { background-color: #8b5cf6; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }
.loading-state, .no-more-state { text-align: center; font-size: 22rpx; color: #9ca3af; padding: 16rpx 0; }
</style>
