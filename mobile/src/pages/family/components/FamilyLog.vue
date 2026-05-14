<template>
  <view class="log-module">
    <!-- 筛选栏 -->
    <view class="filter-bar">
      <view class="filter-item" :class="{ active: currentType === '' }" @click="currentType = ''">全部</view>
      <view class="filter-item" :class="{ active: currentType === 'milestone' }" @click="currentType = 'milestone'">里程碑</view>
      <view class="filter-item" :class="{ active: currentType === 'event' }" @click="currentType = 'event'">事件</view>
      <view class="filter-item" :class="{ active: currentType === 'memory' }" @click="currentType = 'memory'">回忆</view>
    </view>

    <!-- 时间线列表 -->
    <view v-for="log in logs" :key="log.id" class="log-card" @longpress="handleDelete(log.id)">
      <view class="log-date-badge">{{ log.logDate }}</view>
      <view class="log-type-tag" :class="'log-type--' + log.logType">{{ typeLabels[log.logType] || log.logType }}</view>
      <view class="log-title">{{ log.title }}</view>
      <view class="log-content" v-if="log.content">{{ log.content }}</view>
      <view class="log-footer">
        <text class="log-creator">{{ log.creator?.nickname }}</text>
        <text class="log-entity" v-if="log.entity">{{ log.entity.name }}</text>
      </view>
    </view>

    <view v-if="logs.length === 0" class="empty-state">
      <text>暂无家庭日志</text>
    </view>

    <!-- 添加按钮 -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff" />
    </view>

    <!-- 添加/编辑弹窗 -->
    <uni-popup ref="popup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">记录家庭日志</text>
          <uni-icons type="closeempty" size="24" @click="closeDialog" />
        </view>

        <view class="form-item">
          <text class="label">标题</text>
          <input class="input" v-model="form.title" placeholder="发生了什么？" />
        </view>

        <view class="form-item">
          <text class="label">详细内容</text>
          <textarea class="textarea" v-model="form.content" placeholder="补充描述（可选）" />
        </view>

        <view class="form-item">
          <text class="label">日期</text>
          <picker mode="date" @change="onDateChange">
            <view class="uni-input">{{ form.logDate || '请选择日期' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">类型</text>
          <picker @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
            <view class="uni-input">{{ typeOptions[typeIndex]?.label }}</view>
          </picker>
        </view>

        <button class="submit-btn" @click="submitForm">保存</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { api } from '../../../utils/api.js';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

const emit = defineEmits(['refresh']);

const logs = ref([]);
const currentType = ref('');
const popup = ref(null);

const typeLabels = { general: '日常', milestone: '里程碑', event: '事件', memory: '回忆' };
const typeOptions = [
  { value: 'general', label: '日常' },
  { value: 'milestone', label: '里程碑' },
  { value: 'event', label: '事件' },
  { value: 'memory', label: '回忆' },
];
const typeIndex = ref(0);

const form = ref({ title: '', content: '', logDate: '', logType: 'general' });

async function loadLogs() {
  try {
    const res = await api.getFamilyLogs(currentType.value);
    if (res.code === 200 && res.data) {
      logs.value = res.data.items || res.data;
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
}

watch(currentType, () => loadLogs());

function openAddDialog() {
  form.value = { title: '', content: '', logDate: '', logType: 'general' };
  typeIndex.value = 0;
  popup.value.open();
}

function closeDialog() {
  popup.value.close();
}

function onDateChange(e) {
  form.value.logDate = e.detail.value;
}

function onTypeChange(e) {
  typeIndex.value = e.detail.value;
  form.value.logType = typeOptions[typeIndex.value].value;
}

async function submitForm() {
  if (!form.value.title) return uni.showToast({ title: '请输入标题', icon: 'none' });
  if (!form.value.logDate) return uni.showToast({ title: '请选择日期', icon: 'none' });

  try {
    const res = await api.createFamilyLog(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '记录成功', icon: 'success' });
      closeDialog();
      loadLogs();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

function handleDelete(id) {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除这条日志吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyLog(id);
          if (r.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadLogs();
          }
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

onMounted(() => loadLogs());
</script>

<style scoped>
.filter-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.filter-item {
  font-size: 26rpx;
  padding: 8rpx 20rpx;
  border-radius: 30rpx;
  background: #fff;
  color: #666;
}

.filter-item.active {
  background: var(--fh-green-soft);
  color: var(--fh-green);
  font-weight: 500;
}

.log-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.log-date-badge {
  font-size: 22rpx;
  color: #999;
  margin-bottom: 8rpx;
}

.log-type-tag {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  display: inline-block;
  margin-bottom: 8rpx;
}

.log-type--milestone { background: #fff3e0; color: #f57c00; }
.log-type--event { background: #e3f2fd; color: #1976d2; }
.log-type--memory { background: #fce4ec; color: #c62828; }
.log-type--general { background: #e8f5e9; color: #2e7d32; }

.log-title {
  font-size: 30rpx;
  font-weight: 500;
  color: #333;
  margin-bottom: 8rpx;
}

.log-content {
  font-size: 26rpx;
  color: #666;
  line-height: 1.5;
  margin-bottom: 12rpx;
}

.log-footer {
  display: flex;
  gap: 16rpx;
  font-size: 22rpx;
  color: #999;
}

.log-entity {
  color: var(--fh-green);
}

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 60rpx;
  width: 100rpx;
  height: 100rpx;
  background: var(--fh-green);
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.4);
}

.popup-content { padding: 40rpx; }
.popup-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40rpx; }
.popup-title { font-size: 32rpx; font-weight: bold; }
.form-item { margin-bottom: 30rpx; }
.form-item .label { display: block; font-size: 28rpx; color: #666; margin-bottom: 10rpx; }
.form-item .input, .uni-input {
  width: 100%; height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx;
  font-size: 28rpx; box-sizing: border-box;
}
.textarea {
  width: 100%; min-height: 120rpx; background: #f5f7f6; border-radius: 12rpx; padding: 20rpx;
  font-size: 28rpx; box-sizing: border-box;
}
.submit-btn { background: var(--fh-green); color: white; border-radius: 40rpx; margin-top: 40rpx; font-size: 32rpx; }
.empty-state { text-align: center; padding: 80rpx 0; color: #999; font-size: 28rpx; }
</style>