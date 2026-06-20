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
      <view class="header-actions">
        <button class="add-btn" @click="openAddDialog">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <text>添加</text>
        </button>
      </view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Total Assets Overview -->
      <view class="total-card">
        <text class="total-label">家庭总资产预估</text>
        <view class="total-row">
          <text class="total-value">¥ {{ formatMoney(totalBalance) }}</text>
          <text class="total-change">+2.4%</text>
        </view>
      </view>

      <!-- Asset List -->
      <view class="asset-list">
        <view v-for="item in assets" :key="item.id" class="asset-item" @click="openDetail(item)">
          <view class="asset-icon" :style="{ background: getIconBg(item.type) }">
            <tm-icon :name="getIconByType(item.type)" size="20" :color="getIconColor(item.type)"></tm-icon>
          </view>
          <view class="asset-info">
            <text class="asset-name">{{ item.name }}</text>
            <text class="asset-type">{{ getTypeLabel(item.type) }}</text>
          </view>
          <view class="asset-amount">
            <text class="asset-value">¥ {{ formatMoney(item.balance) }}</text>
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
      <view class="detail-field">
        <text class="field-label">当前价值（元）</text>
        <input class="field-input" v-model="detailBalance" type="digit" />
      </view>
      <view class="detail-section">
        <text class="field-label-history">变更历史</text>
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
          </view>
          <view v-if="changes.length === 0" class="history-empty">暂无变更记录</view>
        </view>
      </view>
      <view class="sheet-btn" @click="saveDetail">保存修改</view>
    </view>

    <!-- Add Modal -->
    <tm-modal v-model:show="showAdd" title="添加资产" :show-cancel="false" confirm-text="保存" @confirm="submitForm" :height="750">
      <tm-input v-model="form.name" placeholder="资产名称" :margin="[0,0,0,30]"></tm-input>
      <view style="margin-bottom:30rpx;">
        <picker @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
          <view style="width:100%;height:80rpx;background:#f5f7f6;border-radius:12rpx;padding:0 20rpx;display:flex;align-items:center;font-size:28rpx;">{{ typeOptions[typeIndex]?.label || '请选择类型' }}</view>
        </picker>
      </view>
      <tm-input v-model="form.balance" type="digit" placeholder="当前余额" :margin="[0,0,0,30]"></tm-input>
    </tm-modal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import FHTabbar from "../../components/FHTabbar.vue";

const assets = ref<any[]>([]);
const showAdd = ref(false);
const showDetail = ref(false);
const detailItem = ref<any>(null);
const detailBalance = ref("");
const changes = ref<any[]>([]);

const typeOptions = [
  { value: "bank_card", label: "储蓄卡" }, { value: "credit_card", label: "信用卡" },
  { value: "stock", label: "股票/基金" }, { value: "real_estate", label: "房产" },
  { value: "investment", label: "理财" }, { value: "cash", label: "现金" },
  { value: "alipay", label: "支付宝" }, { value: "wechat", label: "微信" }, { value: "other", label: "其他" }
];
const typeIndex = ref(0);
const form = ref({ name: "", type: "bank_card", balance: "0" });

const totalBalance = computed(() => assets.value.reduce((sum: number, item: any) => sum + (parseFloat(item.balance) || 0), 0));

function getIconByType(type: string): string {
  const icons: Record<string, string> = { cash: "wallet-line", bank_card: "bank-card-line", credit_card: "bank-card-line", alipay: "alipay-line", wechat: "wechat-line", real_estate: "home-line", stock: "stock-line", investment: "stock-line", other: "folder-line" };
  return icons[type] || "wallet-line";
}

function getIconBg(type: string): string {
  const bgs: Record<string, string> = { bank_card: "#fee2e2", credit_card: "#fee2e2", cash: "#fef3c7", alipay: "#dbeafe", wechat: "#dcfce7", real_estate: "#fed7aa", stock: "#dbeafe", investment: "#e0e7ff", other: "#f3f4f6" };
  return bgs[type] || "#f3f4f6";
}

function getIconColor(type: string): string {
  const colors: Record<string, string> = { bank_card: "#ef4444", credit_card: "#ef4444", cash: "#f59e0b", alipay: "#3b82f6", wechat: "#22c55e", real_estate: "#f97316", stock: "#3b82f6", investment: "#6366f1", other: "#6b7280" };
  return colors[type] || "#6b7280";
}

function getTypeLabel(type: string): string {
  const labels: Record<string, string> = { bank_card: "储蓄卡", credit_card: "信用卡", cash: "现金", alipay: "支付宝", wechat: "微信零钱", real_estate: "房产", stock: "股票/基金", investment: "理财", other: "其他" };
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
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const date = String(d.getDate()).padStart(2, "0");
    return `${month}-${date}`;
  } catch {
    return dateStr.substring(5, 10);
  }
}

function getChangeLabel(h: any): string {
  if (h.changeType === 'value_change') return '价值更新';
  if (h.changeType === 'type_change') return '类型变更';
  if (h.changeType === 'location_change') return '位置变更';
  if (h.changeType === 'date_change') return '购置日期变更';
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
    const diff = Number(h.newValue) - Number(h.oldValue);
    const sign = diff > 0 ? '+' : '';
    return `${sign}¥${diff.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}`;
  }
  return '';
}

async function loadAssets() {
  try { const res = await api.getAssets(); if (res.code === 200) assets.value = res.data; } catch { /* ignore */ }
}

function openAddDialog() { form.value = { name: "", type: "bank_card", balance: "0" }; typeIndex.value = 0; showAdd.value = true; }

function onTypeChange(e: any) { typeIndex.value = e.detail.value; form.value.type = typeOptions[typeIndex.value].value; }

async function submitForm() {
  if (!form.value.name) { uni.showToast({ title: "请输入资产名称", icon: "none" }); return; }
  try {
    const res = await api.createAsset({ ...form.value, balance: form.value.balance || "0" });
    if (res.code === 200) { uni.showToast({ title: "添加成功", icon: "success" }); showAdd.value = false; loadAssets(); }
  } catch { uni.showToast({ title: "保存失败", icon: "none" }); }
}

async function openDetail(item: any) {
  detailItem.value = item;
  detailBalance.value = item.balance || "0";
  showDetail.value = true;
  try {
    const res = await api.getAssetChanges(item.id);
    if (res.code === 200) changes.value = res.data || [];
    else changes.value = [];
  } catch { changes.value = []; }
}

async function saveDetail() {
  if (!detailItem.value) return;
  try {
    await api.updateAsset(detailItem.value.id, { balance: detailBalance.value });
    uni.showToast({ title: "保存成功", icon: "success" });
    showDetail.value = false;
    loadAssets();
  } catch { uni.showToast({ title: "保存失败", icon: "none" }); }
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
}
onMounted(() => { loadAssets(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; --accent: #1fbe6b; --accent-hover: #19a85a; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.header-actions { position: absolute; right: 16rpx; display: flex; align-items: center; }
.add-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  padding: 12rpx 24rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8rpx;
  transition: background .15s;
  line-height: 1;
}
.add-btn:active { background: var(--accent-hover); }
.add-btn svg { flex-shrink: 0; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.total-card { background: #fff; border-radius: 24rpx; padding: 32rpx; margin-bottom: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.total-label { font-size: 20rpx; color: #9ca3af; display: block; margin-bottom: 8rpx; }
.total-row { display: flex; align-items: baseline; gap: 12rpx; }
.total-value { font-size: 48rpx; font-weight: 700; color: #1f2937; }
.total-change { font-size: 20rpx; font-weight: 700; color: #1fbe6b; }

.asset-list { }
.asset-item { background: #fff; border-radius: 24rpx; padding: 28rpx; display: flex; align-items: center; gap: 20rpx; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.asset-item:active { background-color: #f9fafb; }
.asset-icon { width: 80rpx; height: 80rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.asset-info { flex: 1; min-width: 0; }
.asset-name { font-size: 28rpx; font-weight: 700; color: #1f2937; display: block; }
.asset-type { font-size: 20rpx; color: #9ca3af; display: block; margin-top: 4rpx; }
.asset-amount { text-align: right; }
.asset-value { font-size: 28rpx; font-weight: 700; color: #1f2937; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }

/* Bottom Sheet */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 60; backdrop-filter: blur(2px); }
.bottom-sheet { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-radius: 32rpx 32rpx 0 0; padding: 32rpx; z-index: 61; max-height: 75vh; overflow-y: auto; box-shadow: 0 -4rpx 20rpx rgba(0,0,0,0.08); padding-bottom: env(safe-area-inset-bottom); }
.sheet-handle { width: 64rpx; height: 6rpx; background: #d1d5db; border-radius: 999rpx; margin: 0 auto 24rpx; }
.sheet-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; }
.sheet-title { font-size: 32rpx; font-weight: 700; color: #1f2937; }
.sheet-close { width: 48rpx; height: 48rpx; border-radius: 50%; background: #f3f4f6; display: flex; align-items: center; justify-content: center; }
.detail-field { margin-bottom: 32rpx; }
.field-label { font-size: 20rpx; color: #9ca3af; display: block; margin-bottom: 12rpx; }
.field-label-history { font-size: 24rpx; font-weight: 700; color: #1f2937; display: block; margin-bottom: 24rpx; }
.field-input { width: 100%; font-size: 40rpx; font-weight: 700; color: #1fbe6b; border-bottom: 2rpx solid #f3f4f6; padding: 8rpx 0; outline: none; }

.detail-section { margin-bottom: 32rpx; }
.history-list { position: relative; padding-left: 24rpx; }
.history-list::before { content: ''; position: absolute; left: 8rpx; top: 12rpx; bottom: 12rpx; width: 2rpx; background: #f3f4f6; }
.history-item { display: flex; gap: 20rpx; margin-bottom: 24rpx; position: relative; }
.history-dot { width: 18rpx; height: 18rpx; border-radius: 50%; border: 4rpx solid #d1d5db; background: #fff; flex-shrink: 0; margin-top: 6rpx; z-index: 1; box-sizing: border-box; }
.history-dot.green { border-color: #1fbe6b; }
.history-body { flex: 1; }
.history-top { display: flex; justify-content: space-between; align-items: center; }
.history-title { font-size: 24rpx; color: #374151; font-weight: 500; }
.history-amount { font-size: 24rpx; font-weight: 700; }
.history-positive { color: #1fbe6b; }
.history-negative { color: #ea5b5b; }
.history-neutral { color: #9ca3af; }
.history-date { font-size: 18rpx; color: #9ca3af; display: block; margin-top: 4rpx; }
.history-empty { font-size: 22rpx; color: #9ca3af; text-align: center; padding: 24rpx; }

.sheet-btn { width: 100%; height: 88rpx; background: #1fbe6b; color: #fff; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 700; }
.sheet-btn:active { background-color: #16a34a; }
</style>
