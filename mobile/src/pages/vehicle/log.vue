<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" :show-add="true" @add="goAdd" />

    <!-- Content Scroll -->
    <scroll-view scroll-y class="content-scroll">
      <!-- 车辆选择器 -->
      <view class="vehicle-select-card" v-if="vehicleOptions.length > 0">
        <picker @change="onVehicleChange" :value="vehicleIndex" :range="vehicleOptions" range-key="label">
          <view class="picker-value">
            <text class="v-label">当前车辆：</text>
            <text class="v-name">{{ vehicleOptions[vehicleIndex]?.label }}</text>
            <tm-icon name="arrow-down-s-line" size="16" color="#666"></tm-icon>
          </view>
        </picker>
      </view>

      <view v-if="vehicleId">
        <!-- 记录列表 -->
        <view class="section-card">
          <view class="section-title-row">
            <text class="section-title">日志历史</text>
          </view>
          <view v-if="records.length === 0" class="empty-state">暂无日志记录</view>
          
          <view v-for="item in records" :key="item.id" class="record-item">
            <view class="record-info">
              <view class="record-top">
                <text class="record-title">{{ item.title || '车辆日志项目' }}</text>
                <view class="tag-type">{{ getLogTypeLabel(item.logType) }}</view>
              </view>
              <view class="record-bottom">
                <text class="record-meta">{{ item.logDate }} <text v-if="item.mileage">| {{ item.mileage }}公里</text> | 记录人: {{ item.createdBy }}</text>
                <text class="record-desc" v-if="item.content">{{ item.content }}</text>
              </view>
            </view>
            <view class="record-actions" v-if="item.userId === currentUserId">
              <button class="action-btn" @click.stop="editItem(item)" title="编辑">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
              <button class="action-btn delete" @click.stop="deleteItem(item)" title="删除">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </view>
          </view>
        </view>
      </view>

      <view style="height: 140rpx;"></view>
    </scroll-view>


    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import config from "../../config";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";

const vehicleId = ref<number | null>(null);
const currentUserId = ref<number | null>(null);

try {
  const userData = JSON.parse(uni.getStorageSync(config.userKey) || '{}');
  currentUserId.value = userData.id || null;
} catch (e) {
  currentUserId.value = null;
}
const vehicles = ref<any[]>([]);
const vehicleIndex = ref(0);
const records = ref<any[]>([]);

const typeLabels: Record<string, string> = {
  mileage_update: '里程更新',
  maintenance_detail: '保养细节',
  violation: '违章记录',
  inspection: '年检记录',
  custom: '自定义日志'
};

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

function getLogTypeLabel(type: string): string {
  return typeLabels[type] || '日志';
}

async function loadData() {
  if (!vehicleId.value) return;
  uni.showLoading({ title: "加载中..." });
  try {
    const res = await api.getVehicleLogs(vehicleId.value);
    if (res.code === 200 && res.data) {
      records.value = res.data.items || res.data;
    }
  } catch (e) {
    uni.showToast({ title: "加载失败", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

async function loadVehicles() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicles.value = res.data;
      vehicleIndex.value = 0;
      vehicleId.value = res.data[0].id;
      await loadData();
    }
  } catch (e) {
    console.error(e);
  }
}

async function onVehicleChange(e: any) {
  vehicleIndex.value = e.detail.value;
  vehicleId.value = vehicles.value[vehicleIndex.value].id;
  await loadData();
}

function goAdd() {
  uni.navigateTo({ url: `/pages/vehicle/log-add` });
}

function editItem(item: any) {
  const data = encodeURIComponent(JSON.stringify(item));
  uni.navigateTo({ url: `/pages/vehicle/log-add?id=${item.id}&vehicleId=${vehicleId.value}&data=${data}` });
}

async function deleteItem(item: any) {
  uni.showModal({
    title: '确认删除',
    content: `确定删除 ${item.logDate} 的日志记录「${item.title}」？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteVehicleLog(vehicleId.value, item.id);
          uni.showToast({ title: '删除成功', icon: 'success' });
          await loadData();
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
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
  loadVehicles();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; --accent: #1fbe6b; --accent-hover: #19a85a; }

.record-item { display: flex; padding: 20rpx 0; border-bottom: 1rpx solid #f3f4f6; align-items: stretch; }
.record-item:last-child { border-bottom: none; }
.record-info { flex: 1; display: flex; flex-direction: column; gap: 8rpx; min-width: 0; }
.record-actions { display: flex; flex-direction: column; gap: 8rpx; justify-content: center; padding-left: 16rpx; flex-shrink: 0; }
.record-actions .action-btn {
  width: 64rpx; height: 64rpx;
  border-radius: 14rpx;
  background: transparent;
  border: 1rpx solid #e5e7eb;
  color: #9ca3af;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: all .15s;
  padding: 0;
  line-height: 1;
}
.record-actions .action-btn:active { border-color: var(--accent); color: var(--accent); background: #f0fdf4; }
.record-actions .action-btn.delete:active { border-color: var(--danger, #ea5b5b); color: var(--danger, #ea5b5b); background: rgba(239,68,68,0.08); }
.record-top { display: flex; justify-content: space-between; align-items: center; }
.record-title { font-size: 26rpx; font-weight: 700; color: #1f2937; }
.tag-type { font-size: 18rpx; padding: 4rpx 12rpx; border-radius: 8rpx; background: #eff6ff; color: #4c8df6; font-weight: 600; }
.record-bottom { display: flex; justify-content: space-between; align-items: flex-start; flex-direction: column; font-size: 20rpx; color: #9ca3af; gap: 4rpx; }
.record-meta { font-weight: 500; }
.record-desc { color: #6b7280; font-size: 22rpx; margin-top: 4rpx; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }
</style>
