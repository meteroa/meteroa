<template>
  <view class="fh-page">
    <FHHeader :meta="monthLabel + '记账'" title="记一笔" :action-text="tabLabels[activeTab]" />

    <view class="fh-card">
      <view class="fh-tabs">
        <view
          class="fh-tabs__item"
          :class="{ 'fh-tabs__item--active': activeTab === 0 }"
          @click="switchTab(0)"
        >支出</view>
        <view
          class="fh-tabs__item"
          :class="{ 'fh-tabs__item--active': activeTab === 1 }"
          @click="switchTab(1)"
        >收入</view>
      </view>

      <view class="amount-block">
        <text class="fh-label">金额</text>
        <view class="amount-input-row">
          <text class="amount-prefix">¥</text>
          <input
            class="amount-input"
            type="digit"
            v-model="amount"
            placeholder="0.00"
            :adjust-position="true"
          />
        </view>
      </view>

      <view class="fh-section-title">分类</view>
      <view class="category-grid">
        <view
          v-for="item in categories"
          :key="item.id"
          class="category-grid__item"
          :class="{ 'category-grid__item--active': selectedCategoryId === item.id }"
          @click="selectedCategoryId = item.id"
        >{{ item.name }}</view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-list-item">
        <text>日期</text>
        <DatePicker v-model="recordDate" />
      </view>
      <view class="fh-list-item">
        <text>备注</text>
        <input class="remark-input" v-model="remark" placeholder="添加备注" />
      </view>
      <view class="fh-list-item upload-item">
        <text>图片(选填)</text>
        <view class="image-list">
          <view class="image-preview" v-for="(url, idx) in images" :key="idx">
            <image :src="config.baseUrl + url" mode="aspectFill"></image>
            <view class="delete-icon" @click="deleteImage(idx)">×</view>
          </view>
          <view class="image-add" @click="chooseImage" v-if="images.length < 3">
            <text class="add-plus">+</text>
          </view>
        </view>
      </view>
    </view>

    <view
      class="fh-button fh-button--primary"
      :class="{ 'fh-button--loading': saving }"
      @click="handleSave"
    >{{ saving ? '保存中...' : '保存记录' }}</view>
  </view>
</template>

<script setup>
import { ref, onMounted, watch } from "vue";
import FHHeader from "../../../components/FHHeader.vue";
import DatePicker from "../../../components/DatePicker.vue";
import { api } from "../../../utils/api.js";

const activeTab = ref(0); // 0 = expense (type 2), 1 = income (type 1)
const tabLabels = ["支出", "收入"];
const categories = ref([]);
const selectedCategoryId = ref(null);
const amount = ref("");
const remark = ref("");
const images = ref([]);
const saving = ref(false);

import config from "../../../config/index.js";

function chooseImage() {
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      const tempFilePaths = res.tempFilePaths;
      uni.showLoading({ title: '上传中...' });
      try {
        for (let i = 0; i < tempFilePaths.length; i++) {
          const uploadRes = await api.upload(tempFilePaths[i]);
          if (uploadRes.code === 200 && uploadRes.data.url) {
            images.value.push(uploadRes.data.url);
          } else {
            uni.showToast({ title: '单张图片上传失败', icon: 'none' });
          }
        }
      } catch (e) {
        uni.showToast({ title: '上传出现异常', icon: 'none' });
      } finally {
        uni.hideLoading();
      }
    }
  });
}

function deleteImage(idx) {
  images.value.splice(idx, 1);
}

const now = new Date();
const recordDate = ref(
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
);

const monthLabel = `${now.getMonth() + 1}月`;

function getApiType() {
  return activeTab.value === 0 ? 2 : 1;
}

async function loadCategories() {
  try {
    const res = await api.getAccountingCategories(getApiType());
    if (res.code === 200 && res.data) {
      categories.value = res.data;
      if (res.data.length > 0 && !selectedCategoryId.value) {
        selectedCategoryId.value = res.data[0].id;
      }
    }
  } catch (e) {
    console.error("Failed to fetch categories", e);
  }
}

function switchTab(idx) {
  activeTab.value = idx;
  selectedCategoryId.value = null;
  loadCategories();
}

function pickDate() {
  uni.showDatePicker && uni.showDatePicker({
    value: recordDate.value,
    success: (res) => { recordDate.value = res.value; },
  });
}

async function handleSave() {
  if (!amount.value || Number(amount.value) <= 0) {
    uni.showToast({ title: "请输入金额", icon: "none" });
    return;
  }
  if (!selectedCategoryId.value) {
    uni.showToast({ title: "请选择分类", icon: "none" });
    return;
  }
  if (saving.value) return;
  saving.value = true;

  try {
    const res = await api.createRecord({
      type: getApiType(),
      categoryId: selectedCategoryId.value,
      amount: amount.value,
      remark: remark.value || null,
      recordDate: recordDate.value,
      pics: images.value,
    });
    if (res.code === 200) {
      uni.showToast({ title: "保存成功", icon: "success" });
      amount.value = "";
      remark.value = "";
      images.value = [];
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadCategories();
});
</script>

<style scoped>
.amount-block {
  padding: 36rpx 0;
  text-align: center;
}

.amount-input-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin-top: 12rpx;
}

.amount-prefix {
  font-size: 56rpx;
  font-weight: 700;
  color: var(--fh-text-primary);
}

.amount-input {
  font-size: 72rpx;
  font-weight: 700;
  color: var(--fh-text-primary);
  text-align: center;
  width: 400rpx;
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18rpx;
}

.category-grid__item {
  height: 92rpx;
  border-radius: 24rpx;
  background: var(--fh-bg-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  color: var(--fh-text-primary);
  transition: all 0.15s ease;
}

.category-grid__item--active {
  background: var(--fh-green);
  color: #ffffff;
  font-weight: 600;
}

.remark-input {
  text-align: right;
  font-size: 28rpx;
  color: var(--fh-text-secondary);
  flex: 1;
}

.upload-item {
  flex-direction: column;
  align-items: flex-start;
}

.image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-top: 20rpx;
  width: 100%;
}

.image-preview {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  border-radius: 12rpx;
  overflow: hidden;
}

.image-preview image {
  width: 100%;
  height: 100%;
}

.delete-icon {
  position: absolute;
  top: 0;
  right: 0;
  width: 40rpx;
  height: 40rpx;
  background-color: rgba(0,0,0,0.5);
  color: white;
  display: flex;
  justify-content: center;
  align-items: center;
  border-bottom-left-radius: 12rpx;
  font-size: 28rpx;
  z-index: 10;
}

.image-add {
  width: 160rpx;
  height: 160rpx;
  background-color: #f5f7f6;
  border-radius: 12rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  border: 2rpx dashed #ccc;
}

.add-plus {
  font-size: 60rpx;
  color: #ccc;
}

.fh-button--loading {
  opacity: 0.7;
}
</style>
