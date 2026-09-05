<template>
  <view class="page-wrap">
    <FHHeader :title="editId ? '编辑事件' : '添加事件'" fallback-url="/pages/events/index" :show-back="true" />

    <scroll-view scroll-y class="content-scroll">
      <view class="form-container">
        <!-- Title input -->
        <view class="form-item">
          <text class="form-label">标题 *</text>
          <tm-input v-model="form.title" placeholder="发生了什么？" height="100"></tm-input>
        </view>

        <!-- Content input -->
        <view class="form-item">
          <text class="form-label">描述说明</text>
          <FHMentionTextarea v-model="form.content" placeholder="输入@符号可以插入实体" :show-border="false" />
        </view>

        <!-- Date picker -->
        <view class="form-item">
          <text class="form-label">事件日期 *</text>
          <FHWheelDatePicker v-model="form.logDate" placeholder="请选择事件日期" />
        </view>

        <!-- Image upload -->
        <view class="form-item">
          <text class="form-label">🖼️ 图片（可选）</text>
          <view class="image-uploader">
            <view v-for="(img, idx) in images" :key="idx" class="uploaded-img-box">
              <image :src="fullUrl(img)" class="uploaded-img" mode="aspectFill"></image>
              <view class="del-img-btn" @click.stop="deleteImage(idx)">×</view>
            </view>
            <view v-if="images.length < 5" class="upload-btn" @click="chooseImage">+</view>
          </view>
        </view>

        <!-- Multi-Select Entities Picker (可选) -->
        <view class="form-item">
          <text class="form-label">🏷️ 关联实体（可选，可多选）</text>
          <FHEntitySelector v-model="selectedEntityIds" />
          <text class="form-tip">不选择关联实体也可以保存事件</text>
        </view>

        <view class="submit-btn" @click="submitForm">{{ editId ? '保存修改' : '保存事件' }}</view>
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
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHEntitySelector from "../../components/FHEntitySelector.vue";
import config from '../../config/index';

const form = ref({
  title: '',
  content: '',
  logDate: new Date().toISOString().substring(0, 10),
});

const editId = ref<number | null>(null);
const selectedEntityIds = ref<number[]>([]);
const images = ref<string[]>([]);

function fullUrl(p: string) {
  if (!p) return '';
  if (p.startsWith('http') || p.startsWith('data:')) return p;
  return `${config.baseUrl.replace(/\/api$/, '')}${p.startsWith('/') ? '' : '/'}${p}`;
}

function chooseImage() {
  uni.chooseImage({
    count: 5 - images.value.length,
    success: async (res) => {
      uni.showLoading({ title: '上传中...' });
      let ok = 0;
      for (const path of res.tempFilePaths) {
        try {
          const uploadRes: any = await api.upload(path);
          const url = uploadRes?.data?.url || uploadRes?.url || uploadRes?.path;
          if (url) { images.value.push(url); ok++; }
        } catch (e) {}
      }
      uni.hideLoading();
      if (ok > 0) uni.showToast({ title: '上传成功', icon: 'success' });
      else uni.showToast({ title: '上传失败', icon: 'none' });
    }
  });
}

function deleteImage(idx: number) {
  images.value.splice(idx, 1);
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/events/index" });
  }
}

async function submitForm() {
  if (!form.value.title.trim()) {
    uni.showToast({ title: '请输入标题', icon: 'none' });
    return;
  }
  if (!form.value.logDate) {
    uni.showToast({ title: '请选择日期', icon: 'none' });
    return;
  }

  uni.showLoading({ title: '保存中...' });
  try {
    const payload: any = {
      title: form.value.title.trim(),
      content: form.value.content.trim(),
      logDate: form.value.logDate,
      pics: images.value.join(','),
      relatedIds: selectedEntityIds.value,
    };
    const res = editId.value
      ? await api.updateFamilyLog(editId.value, payload)
      : await api.createFamilyLog(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? '保存成功' : '保存成功', icon: 'success' });
      setTimeout(() => {
        goBack();
      }, 800);
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

async function loadEdit(id: number) {
  try {
    const res = await api.getFamilyLogDetail(id);
    if (res.code === 200 && res.data) {
      const d = res.data;
      form.value = {
        title: d.title || '',
        content: d.content || '',
        logDate: d.logDate || new Date().toISOString().substring(0, 10),
      };
      selectedEntityIds.value = (d.relatedEntities || []).map((e: any) => e.id);
      images.value = d.pics ? String(d.pics).split(',').filter(Boolean) : [];
    }
  } catch {}
}

onLoad((options: any) => {
  if (options?.id) {
    editId.value = Number(options.id);
    loadEdit(editId.value);
  }
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; }
.form-container { padding: 32rpx; }
.form-item { margin-bottom: 32rpx; display: flex; flex-direction: column; }
.form-label { font-size: 24rpx; color: #9ca3af; display: block; margin-bottom: 12rpx; font-weight: 600; }
.form-tip { margin-top: 10rpx; font-size: 22rpx; color: #9ca3af; }

.image-uploader { display: flex; flex-wrap: wrap; gap: 16rpx; margin-top: 10rpx; }
.uploaded-img-box { position: relative; width: 160rpx; height: 160rpx; border-radius: 16rpx; border: 1rpx solid #e5e5e5; overflow: hidden; }
.uploaded-img { width: 100%; height: 100%; }
.del-img-btn { position: absolute; top: 4rpx; right: 4rpx; width: 40rpx; height: 40rpx; background: rgba(0,0,0,0.5); color: #fff; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; z-index: 10; }
.upload-btn { width: 160rpx; height: 160rpx; border-radius: 16rpx; background: #f6f7f8; display: flex; align-items: center; justify-content: center; font-size: 56rpx; color: #8f9499; border: 1rpx dashed #d1d5db; }

.submit-btn { width: 100%; height: 96rpx; background: #1fbe6b; color: #fff; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 30rpx; font-weight: 700; margin-top: 48rpx; box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.3); }
.submit-btn:active { background-color: #16a34a; }
</style>
