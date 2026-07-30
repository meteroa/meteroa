<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" :show-back="true" @add="openAddDialog" />

    <scroll-view scroll-y class="content-scroll">
      <!-- Total Assets Overview -->
      <view class="total-card">
        <text class="total-label">家庭总资产预估</text>
        <view class="total-row">
          <text class="total-value">¥ {{ formatMoney(totalBalance) }}</text>
        </view>
      </view>

      <!-- Asset List -->
      <view class="asset-list">
        <view v-for="item in assets" :key="item.id" class="record-card-wrap">
          <view class="swipe-actions">
            <view class="swipe-btn delete" @click="onSwipeDelete(item)">
              <tm-icon name="delete-bin-line" size="18" color="#fff"></tm-icon>
              <text>删除</text>
            </view>
          </view>
          <view class="asset-item"
            :style="{ transform: `translateX(${item._swipeX || 0}rpx)` }"
            @touchstart="onTouchStart($event, item)"
            @touchmove="onTouchMove($event, item)"
            @touchend="onTouchEnd(item)"
            @click="openDetail(item)">
            <view class="asset-icon" :style="{ background: getIconBg(item.assetType) }">
              <tm-icon :name="getIconByType(item.assetType)" size="20" :color="getIconColor(item.assetType)"></tm-icon>
            </view>
            <view class="asset-info">
              <text class="asset-name">{{ item.name }}</text>
              <text class="asset-type">{{ getTypeLabel(item.assetType) }}</text>
            </view>
            <view class="asset-amount">
              <text class="asset-value">¥ {{ formatMoney(item.value) }}</text>
            </view>
          </view>
        </view>
        <view v-if="assets.length === 0" class="empty-state">暂无资产数据</view>
      </view>

      <view style="height: 40rpx;"></view>
    </scroll-view>

    <!-- Detail Bottom Sheet -->
    <view class="modal-overlay" v-if="showDetail" @click="showDetail = false"></view>
    <view class="bottom-sheet" v-if="showDetail">
      <view class="sheet-handle"></view>
      <view class="sheet-header">
        <text class="sheet-title">{{ detailItem?.name || '资产详情' }}</text>
        <view class="sheet-close" @click="showDetail = false"><tm-icon name="close-line" size="18" color="#9ca3af"></tm-icon></view>
      </view>
      
      <!-- Detail form -->
      <view class="detail-field">
        <text class="field-label">资产名称</text>
        <input class="field-input-text" v-model="detailItem.name" />
      </view>
      <view class="detail-field">
        <text class="field-label">当前价值（元） - 由最新变更记录决定</text>
        <text class="field-value-text">¥ {{ formatMoney(detailItem.value) }}</text>
      </view>
      <view class="detail-field">
        <text class="field-label">成本（元）</text>
        <input class="field-input-text" v-model="detailItem.cost" type="digit" />
      </view>
      <view class="detail-field">
        <text class="field-label">登记时间</text>
        <picker mode="date" @change="(e) => detailItem.purchaseDate = e.detail.value" :value="detailItem.purchaseDate">
          <view class="field-input-text">{{ detailItem.purchaseDate || '未设置' }}</view>
        </picker>
      </view>
      <view class="detail-field">
        <text class="field-label">所属人</text>
        <picker @change="(e) => detailItem.ownerId = memberOptions[e.detail.value]?.value" :value="getDetailMemberIndex()" :range="memberOptions" range-key="label">
          <view class="field-input-text">{{ getDetailMemberLabel() || '未设置' }}</view>
        </picker>
      </view>
      <view class="detail-field">
        <text class="field-label">更新日期</text>
        <text class="field-value-text">{{ formatHistoryDate(detailItem.updatedAt) }}</text>
      </view>
      <view class="detail-field">
        <text class="field-label">图片链接</text>
        <input class="field-input-text" v-model="detailItem.pics" placeholder="暂无图片链接" />
      </view>
      <view class="detail-field">
        <text class="field-label">备注</text>
        <input class="field-input-text" v-model="detailItem.description" placeholder="暂无备注" />
      </view>
      
      <view class="sheet-btn" @click="saveDetailInfo" style="margin-bottom: 24rpx;">保存基本信息</view>

      <!-- History -->
      <view class="detail-section">
        <view class="history-header">
          <text class="field-label-history">变更历史</text>
          <view class="add-history-btn" @click="openAddChange">添加变更</view>
        </view>
        
        <view class="history-list">
          <view class="history-item" v-for="h in changes" :key="h.id">
            <view class="history-dot" :class="{ green: h.changeType === 'value_change' }"></view>
            <view class="history-body">
              <view class="history-top">
                <text class="history-title">{{ getChangeLabel(h) }}</text>
                <text class="history-amount" :class="getChangeAmountClass(h)">{{ formatChangeAmount(h) }}</text>
              </view>
              <text class="history-date">{{ formatHistoryDate(h.createdAt) }}</text>
            </view>
            <view class="history-delete" @click="deleteChange(h.id)" v-if="h.changeType === 'value_change'">
              <tm-icon name="delete-bin-line" size="16" color="#ea5b5b"></tm-icon>
            </view>
          </view>
          <view v-if="changes.length === 0" class="history-empty">暂无变更记录</view>
        </view>
      </view>
      <view class="sheet-btn-delete" @click="handleDelete" v-if="detailItem">删除资产</view>
    </view>

    <!-- Add Change Modal -->
    <FHInputModal
      v-model:visible="showAddChange"
      title="添加价值变更"
      @confirm="submitAddChange"
    >
      <view class="form-group">
        <text class="form-label">当前价值 (元)</text>
        <input class="form-input" v-model="newChangeValue" type="digit" placeholder="请输入最新的资产价值" />
      </view>
      <view class="form-group">
        <text class="form-label">备注 (可选)</text>
        <input class="form-input" v-model="newChangeRemark" placeholder="请输入备注" />
      </view>
    </FHInputModal>

    <!-- Add Asset Bottom Sheet -->
    <FHInputModal
      v-model:visible="showAdd"
      title="添加资产"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">资产名称</text>
        <input class="form-input" v-model="form.name" placeholder="请输入资产名称" />
      </view>
      <view class="form-group">
        <text class="form-label">资产类型</text>
        <FHPickerGrid
          :options="[
            { value: 'financial', label: '金融资产', emoji: '💰' },
            { value: 'real_estate', label: '不动产', emoji: '🏠' },
            { value: 'physical', label: '实物资产', emoji: '🚗' },
            { value: 'other', label: '其它', emoji: '📦' }
          ]"
          v-model="form.assetType"
          :cols="2"
        />
      </view>
      <view class="form-group">
        <text class="form-label">当前市值 (元)</text>
        <input class="form-input" v-model="form.value" type="digit" placeholder="请输入当前市值" />
      </view>
      <view class="form-group">
        <text class="form-label">成本 (元)</text>
        <input class="form-input" v-model="form.cost" type="digit" placeholder="请输入成本(可选)" />
      </view>
      <view class="form-group">
        <text class="form-label">所属人</text>
        <picker @change="onMemberChange" :value="memberIndex" :range="memberOptions" range-key="label">
          <view class="form-picker">{{ memberOptions[memberIndex]?.label }}</view>
        </picker>
      </view>
      <view class="form-group">
        <text class="form-label">登记时间</text>
        <picker mode="date" @change="onDateChange" :value="form.purchaseDate">
          <view class="form-picker">{{ form.purchaseDate || '未设置' }}</view>
        </picker>
      </view>
      <view class="form-group">
        <text class="form-label">图片链接 (可选)</text>
        <input class="form-input" v-model="form.pics" placeholder="请输入网络图片URL" />
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <input class="form-input" v-model="form.description" placeholder="请输入备注" />
      </view>
    </FHInputModal>

    <FHDeleteModal
      v-model:visible="showDeleteModal"
      :title="deleteConfirmTitle"
      sub-title="删除后无法恢复"
      @confirm="confirmDelete"
    />

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHPickerGrid from "../../components/FHPickerGrid.vue";
import FHDeleteModal from "../../components/FHDeleteModal.vue";

const assets = ref<any[]>([]);
const showAdd = ref(false);
const showDetail = ref(false);
const showAddChange = ref(false);
const detailItem = ref<any>(null);
const changes = ref<any[]>([]);

const familyMembers = ref<any[]>([]);
const memberOptions = computed(() => {
  return [{ value: null, label: "不指定" }, ...familyMembers.value.map((m: any) => ({
    value: m.user?.id,
    label: m.user?.nickname || '未知成员'
  }))];
});
const memberIndex = ref(0);

const typeOptions = [
  { value: "financial", label: "金融资产" },
  { value: "real_estate", label: "不动产" },
  { value: "physical", label: "实物资产" },
  { value: "other", label: "其它" }
];

const form = ref({
  name: "", assetType: "financial", value: "0", cost: "", purchaseDate: "", ownerId: null as number|null, description: "", pics: ""
});

function getDetailMemberIndex() {
  if (!detailItem.value) return 0;
  const idx = memberOptions.value.findIndex(m => m.value === detailItem.value.ownerId);
  return idx >= 0 ? idx : 0;
}
function getDetailMemberLabel() {
  const idx = getDetailMemberIndex();
  return memberOptions.value[idx]?.label;
}

const newChangeValue = ref("");
const newChangeRemark = ref("");

const totalBalance = computed(() => assets.value.reduce((sum: number, item: any) => sum + (parseFloat(item.value) || 0), 0));

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

function onTouchStart(e: any, item: any) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  if (swipedItem && swipedItem !== item) swipedItem._swipeX = 0;
}
function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.abs(dx) < Math.abs(dy)) return;
  if (dx < -30) { item._swipeX = -160; swipedItem = item; }
  else if (dx > 30) { item._swipeX = 0; if (swipedItem === item) swipedItem = null; }
}
function onTouchEnd(item: any) {
  if ((item._swipeX || 0) > -80) item._swipeX = 0;
  else item._swipeX = -160;
}

const showDeleteModal = ref(false);
const deletingAsset = ref<any>(null);
const deleteConfirmTitle = computed(() => {
  if (!deletingAsset.value) return '确定要删除这条资产吗？';
  return `确定要删除资产「${deletingAsset.value.name}」吗？`;
});

function onSwipeDelete(item: any) {
  item._swipeX = 0;
  if (swipedItem === item) swipedItem = null;
  deletingAsset.value = item;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingAsset.value) return;
  try {
    await api.deleteFamilyAsset(deletingAsset.value.id);
    uni.showToast({ title: '删除成功', icon: 'success' });
    showDeleteModal.value = false;
    loadAssets();
  } catch {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

function getIconByType(type: string): string {
  const icons: Record<string, string> = { financial: "wallet-line", real_estate: "home-line", physical: "car-line", other: "folder-line" };
  return icons[type] || "wallet-line";
}
function getIconBg(type: string): string {
  const bgs: Record<string, string> = { financial: "#dbeafe", real_estate: "#fed7aa", physical: "#e0e7ff", other: "#f3f4f6" };
  return bgs[type] || "#f3f4f6";
}
function getIconColor(type: string): string {
  const colors: Record<string, string> = { financial: "#3b82f6", real_estate: "#f97316", physical: "#6366f1", other: "#6b7280" };
  return colors[type] || "#6b7280";
}
function getTypeLabel(type: string): string {
  const labels: Record<string, string> = { financial: "金融资产", real_estate: "不动产", physical: "实物资产", other: "其它" };
  return labels[type] || type;
}

function formatMoney(val: any): string {
  return Number(val || 0).toLocaleString("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatHistoryDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr.replace(/-/g, '/'));
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return "今天";
    return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  } catch { return dateStr.substring(5, 10); }
}

function getChangeLabel(h: any): string {
  if (h.changeType === 'value_change') return '价值更新';
  if (h.changeType === 'type_change') return '类型变更';
  if (h.changeType === 'cost_change') return '成本变更';
  if (h.changeType === 'ownership_change') return '所属人变更';
  return '资产更新';
}

function getChangeAmountClass(h: any): string {
  if (h.changeType === 'value_change') {
    const diff = Number(h.newValue) - Number(h.oldValue);
    return diff > 0 ? 'history-positive' : 'history-negative';
  }
  return 'history-neutral';
}

function formatChangeAmount(h: any): string {
  if (h.changeType === 'value_change') {
    return h.newValue; // For value change, show the new value explicitly
  }
  return '';
}

async function loadAssets() {
  try {
    const res = await api.getFamilyAssets();
    if (res.code === 200) assets.value = (res.data || []).map((item: any) => ({ ...item, _swipeX: 0 }));
  } catch { /* ignore */ }
}

async function loadMembers() {
  try {
    const res = await api.getFamilyPersons();
    if (res.code === 200) familyMembers.value = res.data || [];
  } catch { /* ignore */ }
}

function openAddDialog() {
  const date = new Date();
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  form.value = { name: "", assetType: "financial", value: "0", cost: "", purchaseDate: today, ownerId: null, description: "" };
  memberIndex.value = 0;
  showAdd.value = true;
}

function onMemberChange(e: any) {
  memberIndex.value = e.detail.value;
  form.value.ownerId = memberOptions.value[memberIndex.value].value;
}

function onDateChange(e: any) {
  form.value.purchaseDate = e.detail.value;
}

async function submitForm() {
  if (!form.value.name) { uni.showToast({ title: "请输入资产名称", icon: "none" }); return; }
  try {
    const res = await api.createFamilyAsset(form.value);
    if (res.code === 200) { uni.showToast({ title: "添加成功", icon: "success" }); showAdd.value = false; loadAssets(); }
  } catch { uni.showToast({ title: "保存失败", icon: "none" }); }
}

async function loadChanges(assetId: number) {
  try {
    const res = await api.getAssetChanges(assetId);
    if (res.code === 200) changes.value = res.data || [];
    else changes.value = [];
  } catch { changes.value = []; }
}

async function openDetail(item: any) {
  detailItem.value = { ...item };
  showDetail.value = true;
  await loadChanges(item.id);
}

async function saveDetailInfo() {
  if (!detailItem.value) return;
  try {
    await api.updateFamilyAsset(detailItem.value.id, {
      name: detailItem.value.name,
      cost: detailItem.value.cost,
      purchaseDate: detailItem.value.purchaseDate,
    });
    uni.showToast({ title: "保存成功", icon: "success" });
    loadAssets();
  } catch { uni.showToast({ title: "保存失败", icon: "none" }); }
}

function openAddChange() {
  newChangeValue.value = detailItem.value.value;
  newChangeRemark.value = "";
  showAddChange.value = true;
}

async function submitAddChange() {
  if (!newChangeValue.value) return;
  try {
    await uni.request({
      url: `${getApp().globalData.baseUrl}/family/assets/${detailItem.value.id}/changes`,
      method: 'POST',
      header: { 'Authorization': `Bearer ${uni.getStorageSync('token')}` },
      data: {
        changeType: 'value_change',
        oldValue: detailItem.value.value,
        newValue: newChangeValue.value,
        remark: newChangeRemark.value
      }
    });
    uni.showToast({ title: "添加成功", icon: "success" });
    showAddChange.value = false;
    
    // Refresh
    const res = await api.getFamilyAssets();
    if (res.code === 200) {
      assets.value = res.data;
      const updated = res.data.find((a: any) => a.id === detailItem.value.id);
      if (updated) {
        detailItem.value = { ...updated };
      }
    }
    await loadChanges(detailItem.value.id);
  } catch { uni.showToast({ title: "添加失败", icon: "none" }); }
}

async function deleteChange(changeId: number) {
  uni.showModal({
    title: '删除记录',
    content: '确定要删除这条价值记录吗？',
    success: async (res) => {
      if (res.confirm) {
        await uni.request({
          url: `${getApp().globalData.baseUrl}/family/assets/${detailItem.value.id}/changes/${changeId}`,
          method: 'DELETE',
          header: { 'Authorization': `Bearer ${uni.getStorageSync('token')}` }
        });
        const resList = await api.getFamilyAssets();
        if (resList.code === 200) {
          assets.value = resList.data;
          const updated = resList.data.find((a: any) => a.id === detailItem.value.id);
          if (updated) detailItem.value = { ...updated };
        }
        await loadChanges(detailItem.value.id);
      }
    }
  });
}

async function handleDelete() {
  if (!detailItem.value) return;
  uni.showModal({
    title: '确认删除',
    content: `确定要删除资产「${detailItem.value.name}」吗？此操作不可撤销。`,
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteFamilyAsset(detailItem.value.id);
          uni.showToast({ title: '删除成功', icon: 'success' });
          showDetail.value = false;
          detailItem.value = null;
          loadAssets();
        } catch { uni.showToast({ title: '删除失败', icon: 'none' }); }
      }
    }
  });
}

onMounted(() => { 
  loadAssets(); 
  loadMembers();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; --accent: #1fbe6b; --accent-hover: #19a85a; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.total-card { background: #fff; border-radius: 24rpx; padding: 32rpx; margin-bottom: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.total-label { font-size: 20rpx; color: #9ca3af; display: block; margin-bottom: 8rpx; }
.total-row { display: flex; align-items: baseline; gap: 12rpx; }
.total-value { font-size: 48rpx; font-weight: 700; color: #1f2937; }

.record-card-wrap { position: relative; overflow: hidden; border-radius: 24rpx; margin-bottom: 16rpx; }
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }
.asset-item { background: #fff; border-radius: 24rpx; padding: 28rpx; display: flex; align-items: center; gap: 20rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); position: relative; z-index: 1; transition: transform 0.15s ease; }
.asset-item:active { background-color: #f9fafb; }
.asset-icon { width: 80rpx; height: 80rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.asset-info { flex: 1; min-width: 0; }
.asset-name { font-size: 28rpx; font-weight: 700; color: #1f2937; display: block; }
.asset-type { font-size: 20rpx; color: #9ca3af; display: block; margin-top: 4rpx; }
.asset-amount { text-align: right; }
.asset-value { font-size: 28rpx; font-weight: 700; color: #1f2937; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }

/* Detail Bottom Sheet */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 101; backdrop-filter: blur(2px); }
.bottom-sheet { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-radius: 32rpx 32rpx 0 0; padding: 32rpx; z-index: 101; max-height: 85vh; overflow-y: auto; box-shadow: 0 -4rpx 20rpx rgba(0,0,0,0.08); padding-bottom: env(safe-area-inset-bottom); }
.sheet-handle { width: 64rpx; height: 6rpx; background: #d1d5db; border-radius: 999rpx; margin: 0 auto 24rpx; }
.sheet-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; }
.sheet-title { font-size: 32rpx; font-weight: 700; color: #1f2937; }
.sheet-close { width: 48rpx; height: 48rpx; border-radius: 50%; background: #f3f4f6; display: flex; align-items: center; justify-content: center; }

.detail-field { margin-bottom: 24rpx; }
.field-label { font-size: 22rpx; color: #9ca3af; display: block; margin-bottom: 8rpx; }
.field-input-text { width: 100%; font-size: 32rpx; color: #1f2937; border-bottom: 2rpx solid #f3f4f6; padding: 8rpx 0; outline: none; }
.field-value-text { font-size: 36rpx; font-weight: 700; color: #1fbe6b; }

.detail-section { margin-bottom: 32rpx; border-top: 1rpx solid #f3f4f6; padding-top: 24rpx; }
.history-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; }
.field-label-history { font-size: 28rpx; font-weight: 700; color: #1f2937; }
.add-history-btn { font-size: 24rpx; color: #1fbe6b; padding: 8rpx 16rpx; background: #ecfdf5; border-radius: 12rpx; font-weight: 600;}

.history-list { position: relative; padding-left: 24rpx; }
.history-list::before { content: ''; position: absolute; left: 8rpx; top: 12rpx; bottom: 12rpx; width: 2rpx; background: #f3f4f6; }
.history-item { display: flex; gap: 20rpx; margin-bottom: 24rpx; position: relative; align-items: center; }
.history-dot { width: 18rpx; height: 18rpx; border-radius: 50%; border: 4rpx solid #d1d5db; background: #fff; flex-shrink: 0; margin-top: 6rpx; z-index: 1; box-sizing: border-box; align-self: flex-start; }
.history-dot.green { border-color: #1fbe6b; }
.history-body { flex: 1; }
.history-top { display: flex; justify-content: space-between; align-items: center; }
.history-title { font-size: 26rpx; color: #374151; font-weight: 500; }
.history-amount { font-size: 28rpx; font-weight: 700; }
.history-positive { color: #1fbe6b; }
.history-negative { color: #ea5b5b; }
.history-neutral { color: #9ca3af; }
.history-date { font-size: 22rpx; color: #9ca3af; display: block; margin-top: 4rpx; }
.history-delete { padding: 8rpx; display: flex; align-items: center; justify-content: center; }
.history-empty { font-size: 22rpx; color: #9ca3af; text-align: center; padding: 24rpx; }

.sheet-btn { width: 100%; height: 88rpx; background: #1fbe6b; color: #fff; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 700; }
.sheet-btn:active { background-color: #16a34a; }
.sheet-btn-delete { width: 100%; height: 80rpx; background: #fff; color: #ea5b5b; border: 2rpx solid #ea5b5b; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; margin-top: 16rpx; }
.sheet-btn-delete:active { background: #fef2f2; }

/* Add Modal */
.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-picker { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
</style>
