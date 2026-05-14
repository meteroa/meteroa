<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="fh-section-title">基本信息</view>

      <view class="fh-list-item">
        <text>类型</text>
        <view class="fh-tabs-mini">
          <view
            class="fh-tabs-mini__item"
            :class="{ 'fh-tabs-mini__item--active': record.type === 2 }"
            @click="record.type = 2"
          >支出</view>
          <view
            class="fh-tabs-mini__item"
            :class="{ 'fh-tabs-mini__item--active': record.type === 1 }"
            @click="record.type = 1"
          >收入</view>
        </view>
      </view>

      <view class="fh-list-item">
        <text>金额</text>
        <input
          class="amount-input-inline"
          type="digit"
          v-model="record.amount"
          placeholder="0.00"
        />
      </view>

      <view class="fh-list-item">
        <text>分类</text>
        <view class="category-select" @click="showCategoryPicker">
          <text>{{ categoryName || '选择分类' }}</text>
          <text class="select-icon">›</text>
        </view>
      </view>

      <view class="fh-list-item">
        <text>日期</text>
        <DatePicker v-model="record.recordDate" />
      </view>

      <view class="fh-list-item">
        <text>备注</text>
        <input
          class="remark-input-inline"
          v-model="record.remark"
          placeholder="添加备注"
        />
      </view>
    </view>

    <view class="fh-actions">
      <view
        class="fh-button fh-button--primary"
        :class="{ 'fh-button--loading': saving }"
        @click="handleSave"
      >{{ saving ? '保存中...' : '保存修改' }}</view>

      <view
        class="fh-button fh-button--danger"
        :class="{ 'fh-button--loading': deleting }"
        @click="handleDelete"
      >{{ deleting ? '删除中...' : '删除记录' }}</view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import DatePicker from '../../components/DatePicker.vue';
import { api } from '../../utils/api.js';

// 记录数据
const record = ref({
  id: null,
  type: 2,
  categoryId: null,
  amount: '',
  remark: '',
  recordDate: '',
});

const categories = ref([]);
const categoryName = computed(() => {
  const cat = categories.value.find(c => c.id === record.value.categoryId);
  return cat ? cat.name : '';
});

const saving = ref(false);
const deleting = ref(false);

// 加载记录详情 - 通过页面参数
function loadRecordFromParams(recordData) {
  if (!recordData) return;

  try {
    const data = JSON.parse(decodeURIComponent(recordData));
    record.value = {
      id: data.id,
      type: data.type,
      categoryId: data.categoryId,
      amount: String(data.amount),
      remark: data.remark || '',
      recordDate: data.recordDate,
    };
  } catch (e) {
    console.error('Failed to parse record data', e);
  }
}

// 加载分类列表
async function loadCategories() {
  try {
    const res = await api.getAccountingCategories();
    if (res.code === 200 && res.data) {
      categories.value = res.data;
    }
  } catch (e) {
    console.error('Failed to load categories', e);
  }
}

// 显示分类选择器
function showCategoryPicker() {
  const typeCategories = categories.value.filter(c => c.type === record.value.type);
  const items = typeCategories.map(c => c.name);

  uni.showActionSheet({
    itemList: items,
    success: (res) => {
      record.value.categoryId = typeCategories[res.tapIndex].id;
    },
  });
}

// 保存修改
async function handleSave() {
  if (!record.value.amount || Number(record.value.amount) <= 0) {
    uni.showToast({ title: '请输入金额', icon: 'none' });
    return;
  }
  if (!record.value.categoryId) {
    uni.showToast({ title: '请选择分类', icon: 'none' });
    return;
  }
  if (saving.value) return;
  saving.value = true;

  try {
    const res = await api.updateRecord(record.value.id, {
      type: record.value.type,
      categoryId: record.value.categoryId,
      amount: record.value.amount,
      remark: record.value.remark || null,
      recordDate: record.value.recordDate,
    });

    if (res.code === 200) {
      uni.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        uni.navigateBack();
      }, 1500);
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    saving.value = false;
  }
}

// 删除记录
function handleDelete() {
  if (deleting.value) return;

  uni.showModal({
    title: '确认删除',
    content: '删除后无法恢复，确定要删除这条记录吗？',
    success: async (res) => {
      if (res.confirm) {
        deleting.value = true;
        try {
          const result = await api.deleteRecord(record.value.id);
          if (result.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            setTimeout(() => {
              uni.navigateBack();
            }, 1500);
          } else {
            uni.showToast({ title: result.msg || '删除失败', icon: 'none' });
          }
        } catch (e) {
          uni.showToast({ title: '网络异常', icon: 'none' });
        } finally {
          deleting.value = false;
        }
      }
    },
  });
}

// 监听类型变化，清空分类选择
watch(() => record.value.type, () => {
  record.value.categoryId = null;
});

import { onLoad } from '@dcloudio/uni-app';

onLoad((options) => {
  if (options.recordData) {
    loadRecordFromParams(options.recordData);
  }
  loadCategories();
});
</script>

<style scoped>
.fh-tabs-mini {
  display: flex;
  gap: 16rpx;
}

.fh-tabs-mini__item {
  padding: 8rpx 24rpx;
  border-radius: 16rpx;
  font-size: 24rpx;
  background: var(--fh-bg-soft);
  color: var(--fh-text-secondary);
}

.fh-tabs-mini__item--active {
  background: var(--fh-green);
  color: #ffffff;
}

.amount-input-inline {
  text-align: right;
  font-size: 28rpx;
  color: var(--fh-text-primary);
  flex: 1;
}

.remark-input-inline {
  text-align: right;
  font-size: 28rpx;
  color: var(--fh-text-secondary);
  flex: 1;
}

.category-select {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--fh-text-secondary);
}

.select-icon {
  color: var(--fh-text-tertiary);
}

.fh-actions {
  padding: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.fh-button--danger {
  background: var(--fh-red);
  color: #ffffff;
}

.fh-button--loading {
  opacity: 0.7;
}
</style>