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
      <text class="header-done" @click="handleSave">保存</text>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Income/Expense Toggle -->
      <view class="type-toggle">
        <view class="type-btn" :class="{ active: activeTab === 0 }" @click="activeTab = 0">支出</view>
        <view class="type-btn" :class="{ active: activeTab === 1 }" @click="activeTab = 1">收入</view>
      </view>

      <!-- Amount Display -->
      <view class="amount-area">
        <view class="amount-input">
          <text class="symbol" :style="{ color: activeTab === 0 ? '#ea5b5b' : '#1fbe6b' }">{{ activeTab === 0 ? '−' : '+' }}</text>
          <text class="amount-num">{{ amount || '0.00' }}</text>
        </view>
      </view>

      <!-- Category Grid -->
      <view class="category-section">
        <text class="section-label">选择分类</text>
        <view class="category-grid">
          <view v-for="item in categories" :key="item.id" class="cat-item" @click="selectedCategoryId = item.id">
            <view class="cat-icon" :class="{ selected: selectedCategoryId === item.id }" :style="{ background: getCategoryBg(item.name) }">
              <text v-if="categoryStyles[item.name]" class="cat-emoji">{{ categoryStyles[item.name].emoji }}</text>
              <tm-icon v-else :name="getIcon(item.name)" size="22" :color="selectedCategoryId === item.id ? '#1fbe6b' : '#6b7280'"></tm-icon>
            </view>
            <text class="cat-name" :class="{ activeText: selectedCategoryId === item.id }">{{ item.name }}</text>
          </view>
        </view>
      </view>

      <!-- Extra Info -->
      <view class="extra-section">
        <picker mode="date" @change="onDateChange" :value="recordDate" style="flex: 1;">
          <view class="extra-item">
            <tm-icon name="calendar-event-line" size="18" color="#9ca3af" _style="margin-right: 16rpx;"></tm-icon>
            <text class="extra-label">📅 日期</text>
            <text class="extra-value">{{ recordDate || '选择日期' }}</text>
          </view>
        </picker>
        <view class="extra-item">
          <tm-icon name="edit-line" size="18" color="#9ca3af" _style="margin-right: 16rpx;"></tm-icon>
          <text class="extra-label">📝 备注</text>
          <input class="extra-input" v-model="remark" placeholder="添加备注..." />
        </view>

        <!-- Entity Picker Row -->
        <picker @change="onEntityChange" :range="entityOptions" range-key="name" style="flex: 1;">
          <view class="extra-item">
            <tm-icon name="price-tag-3-line" size="18" color="#9ca3af" _style="margin-right: 16rpx;"></tm-icon>
            <text class="extra-label">🏷️ 关联</text>
            <view class="entity-tag">
              <text class="entity-tag-text">{{ selectedEntityName }}</text>
              <text class="entity-tag-arrow">›</text>
            </view>
          </view>
        </picker>

        <!-- Image Upload -->
        <view class="extra-item-col">
          <view class="image-label-row">
            <tm-icon name="image-line" size="18" color="#9ca3af" _style="margin-right: 16rpx;"></tm-icon>
            <text class="extra-label">📷 图片</text>
          </view>
          <view class="image-upload">
            <view v-for="(url, idx) in images" :key="idx" class="image-preview">
              <image :src="getAbsoluteUrl(url)" mode="aspectFill" class="image-preview-img" />
              <view class="image-remove" @click="deleteImage(idx)">×</view>
            </view>
            <view v-if="images.length < 3" class="image-add" @click="chooseImage">
              <text class="image-add-icon">📷</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: 40rpx;"></view>
    </scroll-view>

    <!-- Custom Numeric Keyboard -->
    <view class="keyboard-grid">
      <view class="key-btn" @click="handleKeyPress('1')">1</view>
      <view class="key-btn" @click="handleKeyPress('2')">2</view>
      <view class="key-btn" @click="handleKeyPress('3')">3</view>
      <view class="key-btn key-action delete-btn" @click="handleKeyPress('delete')">删除</view>
      <view class="key-btn" @click="handleKeyPress('4')">4</view>
      <view class="key-btn" @click="handleKeyPress('5')">5</view>
      <view class="key-btn" @click="handleKeyPress('6')">6</view>
      <view class="key-btn" @click="handleKeyPress('7')">7</view>
      <view class="key-btn" @click="handleKeyPress('8')">8</view>
      <view class="key-btn" @click="handleKeyPress('9')">9</view>
      <view class="key-btn key-action confirm-btn" @click="handleKeyPress('confirm')">确定</view>
      <view class="key-btn" @click="handleKeyPress('.')">.</view>
      <view class="key-btn" @click="handleKeyPress('0')">0</view>
      <view class="key-btn" @click="toggleKeyboard">
        <tm-icon name="keyboard-line" size="20" color="#6b7280"></tm-icon>
      </view>
    </view>
  </view>
<FHTabbar :current="-1" />
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from "vue";
import { api } from "../../../utils/api";
import config from "../../../config/index";
import FHTabbar from "../../../components/FHTabbar.vue";

const activeTab = ref(0);
const categories = ref<any[]>([]);
const selectedCategoryId = ref<any>(null);
const amount = ref("");
const remark = ref("");
const images = ref<string[]>([]);
const saving = ref(false);
const now = new Date();
const recordDate = ref(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);

// Entities refs
const entities = ref<any[]>([]);
const selectedEntityId = ref<number | null>(null);

const categoryStyles: Record<string, { emoji: string, bg: string, color: string }> = {
  // 支出
  "餐饮": { emoji: "🍜", bg: "#fff3e0", color: "#e65100" },
  "交通": { emoji: "🚇", bg: "#e3f2fd", color: "#1565c0" },
  "购物": { emoji: "🛒", bg: "#fce4ec", color: "#c2185b" },
  "娱乐": { emoji: "🎬", bg: "#e8f5e9", color: "#2e7d32" },
  "住房": { emoji: "🏠", bg: "#f3e5f5", color: "#6a1b9a" },
  "医疗": { emoji: "🏥", bg: "#e0f7fa", color: "#00838f" },
  "教育": { emoji: "📚", bg: "#fff8e1", color: "#f57f17" },
  "其他": { emoji: "📦", bg: "#f5f5f5", color: "#616161" },
  // 收入
  "工资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "薪资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "理财": { emoji: "📈", bg: "#fff3e0", color: "#e65100" },
  "红包": { emoji: "🧧", bg: "#fce4ec", color: "#c2185b" },
  "兼职": { emoji: "💻", bg: "#e3f2fd", color: "#1565c0" },
  "租金": { emoji: "🏘️", bg: "#f3e5f5", color: "#6a1b9a" },
};

const entityOptions = computed(() => {
  return [{ id: null, name: "选择实体" }, ...entities.value];
});

const selectedEntityName = computed(() => {
  const found = entityOptions.value.find(e => e.id === selectedEntityId.value);
  return found ? found.name : "选择实体";
});

function getCategoryBg(name: string): string {
  return categoryStyles[name]?.bg || "#f3f4f6";
}

function getIcon(name: string): string {
  const map: Record<string, string> = {
    "餐饮": "bowl-line",
    "购物": "shopping-cart-line",
    "交通": "car-line",
    "娱乐": "headphone-line",
    "住房": "home-line",
    "医疗": "heart-pulse-line",
    "教育": "book-3-line",
    "薪资": "bank-card-line",
    "其他": "more-line"
  };
  return map[name] || "wallet-line";
}

function getApiType() { return activeTab.value === 0 ? 2 : 1; }

function getAbsoluteUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('wxfile') || url.startsWith('blob')) return url;
  return config.baseUrl + url;
}

async function loadCategories() {
  try {
    const res = await api.getAccountingCategories(getApiType());
    if (res.code === 200 && res.data) {
      categories.value = res.data;
      if (res.data.length > 0 && !selectedCategoryId.value) selectedCategoryId.value = res.data[0].id;
    }
  } catch { /* ignore */ }
}

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      entities.value = res.data.filter((e: any) => e.status === 1) || [];
    }
  } catch { /* ignore */ }
}

watch(activeTab, () => { selectedCategoryId.value = null; loadCategories(); });

function chooseImage() {
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      uni.showLoading({ title: "上传中..." });
      try {
        for (const path of res.tempFilePaths) {
          const uploadRes = await api.upload(path);
          if (uploadRes.code === 200 && uploadRes.data?.url) images.value.push(uploadRes.data.url);
        }
      } catch { /* ignore */ } finally { uni.hideLoading(); }
    },
  });
}

function deleteImage(idx: number) { images.value.splice(idx, 1); }
function onDateChange(e: any) {
  recordDate.value = e.detail.value;
}

function onEntityChange(e: any) {
  const idx = e.detail.value;
  selectedEntityId.value = entityOptions.value[idx]?.id || null;
}

function handleKeyPress(key: string) {
  if (key === 'delete') {
    if (amount.value.length > 0) {
      amount.value = amount.value.slice(0, -1);
    }
  } else if (key === 'confirm') {
    handleSave();
  } else if (key === '.') {
    if (!amount.value.includes('.')) {
      amount.value = amount.value ? amount.value + '.' : '0.';
    }
  } else {
    const parts = amount.value.split('.');
    if (parts.length > 1 && parts[1].length >= 2) return;
    if (parts[0].length >= 7 && parts.length === 1) return;
    
    if (amount.value === '0' && key === '0') return;
    if (amount.value === '0' && key !== '.') {
      amount.value = key;
    } else {
      amount.value += key;
    }
  }
}

function toggleKeyboard() {
  goBack();
}

async function handleSave() {
  if (!amount.value || Number(amount.value) <= 0) { uni.showToast({ title: "请输入金额", icon: "none" }); return; }
  if (!selectedCategoryId.value) { uni.showToast({ title: "请选择分类", icon: "none" }); return; }
  saving.value = true;
  try {
    const res = await api.createRecord({ 
      type: getApiType(), 
      categoryId: selectedCategoryId.value, 
      amount: amount.value, 
      remark: remark.value || null, 
      recordDate: recordDate.value, 
      pics: images.value,
      entityId: selectedEntityId.value
    });
    if (res.code === 200) { 
      uni.showToast({ title: "保存成功", icon: "success" }); 
      amount.value = ""; 
      remark.value = ""; 
      images.value = []; 
      selectedEntityId.value = null;
      setTimeout(() => {
        goBack();
      }, 1000);
    }
    else { uni.showToast({ title: res.msg || "保存失败", icon: "none" }); }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); } finally { saving.value = false; }
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
}

onMounted(() => { 
  loadCategories(); 
  loadEntities();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.header-done { position: absolute; right: 24rpx; font-size: 28rpx; font-weight: 600; color: #1fbe6b; }
.content-scroll { flex: 1; overflow-x: hidden; }

.type-toggle { display: flex; border: 1.5px solid #e5e5e5; border-radius: 40rpx; padding: 0; margin: 32rpx auto 24rpx; width: 320rpx; background: #fff; overflow: hidden; }
.type-btn { flex: 1; text-align: center; padding: 12rpx 0; font-size: 26rpx; font-weight: 600; color: #8f9499; transition: all 0.15s ease; }
.type-btn.active { background: #fff; z-index: 1; }
.type-btn:first-child.active { color: #ea5b5b; border-right: none; }
.type-btn:last-child.active { color: #1fbe6b; border-left: none; }

.amount-area { background: #fff; padding: 20rpx 32rpx 36rpx; display: flex; justify-content: center; align-items: center; }
.amount-input { display: flex; align-items: center; gap: 8rpx; }
.symbol { font-size: 48rpx; font-weight: 600; }
.amount-num { font-size: 72rpx; font-weight: 700; color: #000; }

.category-section { background: #fff; padding: 24rpx 32rpx; }
.section-label { font-size: 24rpx; color: #8f9499; font-weight: 500; display: block; margin-bottom: 24rpx; }
.category-grid { display: grid; grid-template-columns: repeat(4, 1fr); row-gap: 32rpx; column-gap: 20rpx; }
.cat-item { display: flex; flex-direction: column; align-items: center; gap: 8rpx; }
.cat-icon { width: 88rpx; height: 88rpx; border-radius: 28rpx; display: flex; align-items: center; justify-content: center; transition: all 0.15s ease; }
.cat-icon.selected { outline: 4rpx solid #1fbe6b; outline-offset: 4rpx; }
.cat-emoji { font-size: 44rpx; line-height: 1; }
.cat-name { font-size: 22rpx; color: #5f6368; font-weight: 500; }
.cat-name.activeText { color: #1fbe6b; font-weight: 700; }

.extra-section { background: #fff; margin-top: 16rpx; padding: 0 32rpx; border-radius: 24rpx 24rpx 0 0; }
.extra-item { display: flex; align-items: center; padding: 32rpx 0; border-bottom: 1rpx solid #e5e5e5; }
.extra-label { font-size: 28rpx; color: #000; font-weight: 500; min-width: 120rpx; }
.extra-value { font-size: 28rpx; color: #5f6368; margin-left: auto; }
.extra-input { flex: 1; font-size: 28rpx; color: #5f6368; text-align: right; background: transparent; border: none; outline: none; }

.entity-tag { display: inline-flex; align-items: center; gap: 8rpx; background: #e8f5e9; padding: 8rpx 20rpx; border-radius: 28rpx; font-size: 24rpx; color: #2e7d32; margin-left: auto; }
.entity-tag-text { font-weight: 500; }
.entity-tag-arrow { font-size: 28rpx; line-height: 1; }

.extra-item-col { display: flex; flex-direction: column; padding: 32rpx 0; border-bottom: 1rpx solid #e5e5e5; }
.extra-item-col:last-child { border-bottom: none; }
.image-label-row { display: flex; align-items: center; margin-bottom: 16rpx; }
.image-upload { display: flex; gap: 16rpx; flex-wrap: wrap; }
.image-preview { width: 112rpx; height: 112rpx; border-radius: 20rpx; overflow: hidden; position: relative; }
.image-preview-img { width: 100%; height: 100%; }
.image-remove { position: absolute; top: 0; right: 0; width: 36rpx; height: 36rpx; background: rgba(0,0,0,0.4); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 28rpx; border-bottom-left-radius: 12rpx; }
.image-add { width: 112rpx; height: 112rpx; border: 2rpx dashed #e5e5e5; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; background: #f6f7f8; }
.image-add-icon { font-size: 40rpx; color: #8f9499; }

/* Numeric Keyboard */
.keyboard-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(4, 104rpx);
  background: #ffffff;
  border-top: 1rpx solid #e5e5e5;
  padding-bottom: env(safe-area-inset-bottom);
}
.key-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  font-weight: 600;
  color: #1f2937;
  border-right: 1rpx solid #f3f4f6;
  border-bottom: 1rpx solid #f3f4f6;
}
.key-btn:active {
  background-color: #f3f4f6;
}
.key-action {
  font-size: 30rpx;
  font-weight: 700;
}
.delete-btn {
  grid-column: 4;
  grid-row: 1 / span 2;
  background: #f9fafb;
  color: #1fbe6b;
  border-right: none;
}
.confirm-btn {
  grid-column: 4;
  grid-row: 3 / span 2;
  background: #1fbe6b;
  color: #ffffff;
  border-right: none;
  border-bottom: none;
}
.confirm-btn:active {
  background-color: #16a34a;
}
</style>
