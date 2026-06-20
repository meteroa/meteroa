<template>
  <view class="page-wrap">
    <view class="header">
      <view class="header-back" @click="goBack">
        <tm-icon name="arrow-left-s-line" size="22" color="#4b5563"></tm-icon>
      </view>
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
      <view style="width: 40rpx;"></view>
    </view>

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
          <textarea v-model="form.content" placeholder="补充详细描述（可选）" class="form-textarea"></textarea>
        </view>

        <!-- Date picker -->
        <view class="form-item">
          <text class="form-label">事件日期 *</text>
          <picker mode="date" @change="onDateChange" :value="form.logDate">
            <view class="picker-box">
              <text>{{ form.logDate || '请选择日期' }}</text>
              <tm-icon name="calendar-2-line" size="16" color="#9ca3af"></tm-icon>
            </view>
          </picker>
        </view>

        <!-- Type picker -->
        <view class="form-item">
          <text class="form-label">事件类型</text>
          <picker @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
            <view class="picker-box">
              <text>{{ typeOptions[typeIndex]?.label }}</text>
              <tm-icon name="arrow-down-s-line" size="16" color="#9ca3af"></tm-icon>
            </view>
          </picker>
          <!-- Type Description Card -->
          <view class="type-explanation">
            💡 {{ typeExplanations[form.logType] }}
          </view>
        </view>

        <!-- Multi-Select Entities Picker -->
        <view class="form-item" style="margin-top: 32rpx;">
          <text class="form-label">关联实体（可多选）</text>
          <view v-if="loadingEntities" class="loading-entities">加载中...</view>
          <view v-else class="entities-selector">
            <view v-for="grp in groupedEntities" :key="grp.type" class="entity-group">
              <text class="group-title">{{ grp.label }}</text>
              <view class="entity-chips">
                <view v-for="ent in grp.items" :key="ent.id" 
                  class="entity-chip" 
                  :class="{ active: selectedEntityIds.includes(ent.id) }" 
                  @click="toggleEntity(ent.id)">
                  {{ getEntityIconEmoji(ent.type) }} {{ ent.name }}
                </view>
              </view>
            </view>
          </view>
        </view>

        <view class="submit-btn" @click="submitForm">保存事件</view>
      </view>
    </scroll-view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../../utils/api';
import FHTabbar from "../../components/FHTabbar.vue";

const form = ref({
  title: '',
  content: '',
  logDate: new Date().toISOString().substring(0, 10),
  logType: 'general'
});

const typeOptions = [
  { value: 'general', label: '日常' },
  { value: 'milestone', label: '里程碑' },
  { value: 'event', label: '事件' },
  { value: 'memory', label: '回忆' },
];
const typeIndex = ref(0);

const typeExplanations: Record<string, string> = {
  general: '日常：记录日常生活中的小细节、随笔或备忘。',
  milestone: '里程碑：重大生活转折点，如毕业、结婚、新生儿出生、买车买房等。',
  event: '事件：家庭集体活动、出游旅行、纪念日等重要经历。',
  memory: '回忆：感人或怀旧的生活片段，如翻看老照片、老故事记录等。'
};

const selectedEntityIds = ref<number[]>([]);
const entities = ref<any[]>([]);
const loadingEntities = ref(false);

const typeIcons: Record<string, string> = { person: '👤', vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📋' };
const typeLabels: Record<string, string> = { person: '家庭成员', vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他' };

function getEntityIconEmoji(type: string) {
  return typeIcons[type] || '📋';
}

const groupedEntities = computed(() => {
  const map: Record<string, any[]> = {};
  entities.value.forEach((e: any) => {
    if (!map[e.type]) map[e.type] = [];
    map[e.type].push(e);
  });
  return Object.entries(map).map(([type, items]) => ({
    type,
    label: typeLabels[type] || type,
    items
  }));
});

function toggleEntity(id: number) {
  const idx = selectedEntityIds.value.indexOf(id);
  if (idx >= 0) {
    selectedEntityIds.value.splice(idx, 1);
  } else {
    selectedEntityIds.value.push(id);
  }
}

async function loadEntities() {
  loadingEntities.value = true;
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      entities.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  } finally {
    loadingEntities.value = false;
  }
}

function onDateChange(e: any) {
  form.value.logDate = e.detail.value;
}

function onTypeChange(e: any) {
  typeIndex.value = e.detail.value;
  form.value.logType = typeOptions[typeIndex.value].value;
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/family/index" });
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
    const res = await api.createFamilyLog({
      title: form.value.title.trim(),
      content: form.value.content.trim(),
      logDate: form.value.logDate,
      logType: form.value.logType,
      relatedIds: selectedEntityIds.value,
    });
    if (res.code === 200) {
      uni.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        goBack();
      }, 1000);
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

onMounted(() => {
  loadEntities();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; }
.form-container { padding: 32rpx; }
.form-item { margin-bottom: 32rpx; display: flex; flex-direction: column; }
.form-label { font-size: 24rpx; color: #9ca3af; display: block; margin-bottom: 12rpx; font-weight: 600; }
.form-textarea { width: 100%; min-height: 240rpx; border: 2rpx solid #e5e7eb; border-radius: 20rpx; padding: 20rpx; font-size: 28rpx; color: #374151; background: #fff; box-sizing: border-box; }
.picker-box { height: 100rpx; border: 2rpx solid #e5e7eb; border-radius: 20rpx; padding: 0 24rpx; display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; color: #374151; background: #fff; box-sizing: border-box; }

.type-explanation { margin-top: 14rpx; font-size: 22rpx; color: #8f9499; background: #fff; border: 1rpx solid #e5e5e5; padding: 14rpx 20rpx; border-radius: 16rpx; line-height: 1.4; }

.loading-entities { font-size: 24rpx; color: #8f9499; text-align: center; padding: 20rpx 0; }
.entities-selector { display: flex; flex-direction: column; gap: 20rpx; }
.entity-group { display: flex; flex-direction: column; gap: 10rpx; }
.group-title { font-size: 22rpx; color: #8f9499; font-weight: 700; }
.entity-chips { display: flex; flex-wrap: wrap; gap: 12rpx; }
.entity-chip { padding: 12rpx 28rpx; border: 2rpx solid #e5e7eb; border-radius: 24rpx; background: #fff; font-size: 24rpx; color: #4b5563; font-weight: 500; cursor: pointer; transition: all 0.2s; }
.entity-chip.active { background: #1fbe6b; border-color: #1fbe6b; color: #fff; font-weight: 600; box-shadow: 0 4rpx 12rpx rgba(31, 190, 107, 0.2); }

.submit-btn { width: 100%; height: 96rpx; background: #1fbe6b; color: #fff; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 30rpx; font-weight: 700; margin-top: 48rpx; box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.3); }
.submit-btn:active { background-color: #16a34a; }
</style>
