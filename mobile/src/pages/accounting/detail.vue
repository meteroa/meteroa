<template>
  <tm-sheet :padding="[32, 32]" color="transparent">
    <tm-sheet :padding="[28, 28]" :round="24" :shadow="2" :margin="[0, 0, 0, 24]">
      <tm-text label="基本信息" font-size="28" color="#000" _style="font-weight: 600; margin-bottom: 20rpx; display: block;"></tm-text>

      <view style="display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.08);">
        <tm-text label="类型" font-size="28" color="#000"></tm-text>
        <view style="display: flex; gap: 16rpx;">
          <tm-button :color="record.type === 2 ? 'green' : 'grey-lighten-5'" :font-color="record.type === 2 ? 'white' : '#5f6368'" @click="record.type = 2; record.categoryId = null" font-size="24" _style="padding: 8rpx 24rpx; height: auto; border-radius: 16rpx;">支出</tm-button>
          <tm-button :color="record.type === 1 ? 'green' : 'grey-lighten-5'" :font-color="record.type === 1 ? 'white' : '#5f6368'" @click="record.type = 1; record.categoryId = null" font-size="24" _style="padding: 8rpx 24rpx; height: auto; border-radius: 16rpx;">收入</tm-button>
        </view>
      </view>

      <view style="display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.08);">
        <tm-text label="金额" font-size="28" color="#000"></tm-text>
        <input class="amount-input" type="digit" v-model="record.amount" placeholder="0.00" />
      </view>

      <view style="display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.08);">
        <tm-text label="分类" font-size="28" color="#000"></tm-text>
        <view @click="showCategoryPicker" style="display: flex; align-items: center; gap: 8rpx; color: #5f6368;">
          <tm-text :label="categoryName || '选择分类'" font-size="28" color="#5f6368"></tm-text>
          <tm-text label="›" font-size="28" color="#8f9499"></tm-text>
        </view>
      </view>

      <view style="display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.08);">
        <tm-text label="日期" font-size="28" color="#000"></tm-text>
        <DatePicker v-model="record.recordDate" />
      </view>

      <view style="display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.08);">
        <tm-text label="备注" font-size="28" color="#000"></tm-text>
        <input class="remark-input" v-model="record.remark" placeholder="添加备注" />
      </view>

      <view style="padding: 24rpx 0; display: flex; flex-direction: column;">
        <tm-text label="图片" font-size="28" color="#000"></tm-text>
        <view style="display: flex; flex-wrap: wrap; gap: 20rpx; margin-top: 20rpx;">
          <view v-for="(url, idx) in record.pics" :key="idx" style="position: relative; width: 160rpx; height: 160rpx; border-radius: 12rpx; overflow: hidden;">
            <image :src="config.baseUrl + url" mode="aspectFill" style="width: 100%; height: 100%;"></image>
            <view @click="deleteImage(idx)" style="position: absolute; top: 0; right: 0; width: 40rpx; height: 40rpx; background: rgba(0,0,0,0.5); color: white; display: flex; justify-content: center; align-items: center; border-bottom-left-radius: 12rpx; z-index: 10;">×</view>
          </view>
          <view v-if="record.pics.length < 3" @click="chooseImage" style="width: 160rpx; height: 160rpx; background: #f5f7f6; border-radius: 12rpx; display: flex; justify-content: center; align-items: center; border: 2rpx dashed #ccc;">
            <tm-text label="+" font-size="60" color="#ccc"></tm-text>
          </view>
        </view>
      </view>
    </tm-sheet>

    <tm-button color="green" :block="true" :loading="saving" @click="handleSave" :margin="[0,0,0,24]" :round="24" :height="88">
      <tm-icon name="check-line" size="22" color="white" v-if="!saving"></tm-icon>
      <tm-text :label="saving ? '保存中...' : '保存修改'" color="white" font-size="30" _style="margin-left: 8rpx;"></tm-text>
    </tm-button>
    <tm-button color="red" :block="true" :loading="deleting" @click="handleDelete" :round="24" :height="88">
      <tm-icon name="delete-bin-line" size="22" color="white" v-if="!deleting"></tm-icon>
      <tm-text :label="deleting ? '删除中...' : '删除记录'" color="white" font-size="30" _style="margin-left: 8rpx;"></tm-text>
    </tm-button>
  </tm-sheet>
<FHTabbar :current="-1" />
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import DatePicker from "../../components/DatePicker.vue";
import { api } from "../../utils/api";
import config from "../../config/index";
import { onLoad } from "@dcloudio/uni-app";
import FHTabbar from "../../components/FHTabbar.vue";

const record = ref<any>({ id: null, type: 2, categoryId: null, amount: "", remark: "", recordDate: "", pics: [] });
const categories = ref([]);
const saving = ref(false);
const deleting = ref(false);

const categoryName = computed(() => { const c = categories.value.find((c: any) => c.id === record.value.categoryId); return c ? c.name : ""; });

function loadRecordFromParams(data: string) {
  try {
    const d = JSON.parse(decodeURIComponent(data));
    record.value = { id: d.id, type: d.type, categoryId: d.categoryId, amount: String(d.amount), remark: d.remark || "", recordDate: d.recordDate, pics: d.pics ? d.pics.split(",") : [] };
  } catch { /* ignore */ }
}

async function loadCategories() {
  try { const res = await api.getAccountingCategories(); if (res.code === 200 && res.data) categories.value = res.data; }
  catch { /* ignore */ }
}

function showCategoryPicker() {
  const typeCategories = categories.value.filter((c: any) => c.type === record.value.type);
  uni.showActionSheet({ itemList: typeCategories.map((c: any) => c.name), success: (res) => { record.value.categoryId = typeCategories[res.tapIndex].id; } });
}

function chooseImage() {
  uni.chooseImage({ count: 3 - record.value.pics.length, success: async (res) => {
    uni.showLoading({ title: "上传中..." });
    try { for (const path of res.tempFilePaths) { const u = await api.upload(path); if (u.code === 200 && u.data.url) record.value.pics.push(u.data.url); } }
    catch { uni.showToast({ title: "上传异常", icon: "none" }); } finally { uni.hideLoading(); }
  }});
}

function deleteImage(idx: number) { record.value.pics.splice(idx, 1); }

async function handleSave() {
  if (!record.value.amount || Number(record.value.amount) <= 0) { uni.showToast({ title: "请输入金额", icon: "none" }); return; }
  if (!record.value.categoryId) { uni.showToast({ title: "请选择分类", icon: "none" }); return; }
  if (saving.value) return;
  saving.value = true;
  try {
    const res = await api.updateRecord(record.value.id, { type: record.value.type, categoryId: record.value.categoryId, amount: record.value.amount, remark: record.value.remark || null, recordDate: record.value.recordDate, pics: record.value.pics });
    if (res.code === 200) { uni.showToast({ title: "保存成功", icon: "success" }); setTimeout(() => uni.navigateBack(), 1500); }
    else { uni.showToast({ title: res.msg || "保存失败", icon: "none" }); }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); } finally { saving.value = false; }
}

async function handleDelete() {
  if (deleting.value) return;
  uni.showModal({ title: "确认删除", content: "删除后无法恢复，确定要删除这条记录吗？", success: async (res) => {
    if (res.confirm) {
      deleting.value = true;
      try { const r = await api.deleteRecord(record.value.id); if (r.code === 200) { uni.showToast({ title: "删除成功", icon: "success" }); setTimeout(() => uni.navigateBack(), 1500); } }
      catch { uni.showToast({ title: "网络异常", icon: "none" }); } finally { deleting.value = false; }
    }
  }});
}

watch(() => record.value.type, () => { record.value.categoryId = null; });

onLoad((options: any) => { if (options.recordData) loadRecordFromParams(options.recordData); loadCategories(); });
</script>

<style scoped>
.amount-input { text-align: right; font-size: 28rpx; color: #000; flex: 1; }
.remark-input { text-align: right; font-size: 28rpx; color: #5f6368; flex: 1; }
</style>
