<template>
  <view class="page-wrap">
    <FHHeader title="记账分类管理" fallback-url="/pages/tabbar/my/index" :show-add="true" add-label="新增大类" @add="openAddMajorModal" />

    <scroll-view scroll-y class="content-scroll">
      <!-- Type Toggle -->
      <view class="type-toggle">
        <view class="type-btn" :class="{ active: activeType === 2 }" @click="activeType = 2">支出分类</view>
        <view class="type-btn" :class="{ active: activeType === 1 }" @click="activeType = 1">收入分类</view>
      </view>

      <!-- Category List -->
      <view v-if="categories.length === 0" class="empty-card">
        <text class="empty-text">暂无数据，点击右上角添加分类</text>
      </view>

      <view v-for="major in categories" :key="major.id" class="major-card">
        <view class="major-header">
          <view class="major-title-group">
            <text class="major-icon">{{ major.icon || '📦' }}</text>
            <text class="major-name">{{ major.name }}</text>
            <text v-if="major.familyId === null" class="system-tag">系统默认</text>
          </view>
          <view class="major-actions">
            <view class="action-btn add" @click="openAddSubModal(major)">+ 子类</view>
            <view v-if="major.familyId !== null" class="action-btn edit" @click="openEditModal(major)">编辑</view>
            <view v-if="major.familyId !== null" class="action-btn del" @click="confirmDeleteCategory(major)">删除</view>
          </view>
        </view>

        <!-- Subcategories Grid -->
        <view class="sub-grid">
          <view v-if="!major.children || major.children.length === 0" class="no-sub">
            暂无小类，点击右上角“+ 子类”添加
          </view>
          <view v-for="sub in major.children" :key="sub.id" class="sub-chip">
            <text class="sub-chip-icon">{{ sub.icon || '📦' }}</text>
            <text class="sub-chip-name">{{ sub.name }}</text>
            <view class="sub-chip-actions" v-if="sub.familyId !== null">
              <text class="sub-action-btn" @click.stop="openEditModal(sub)">✏️</text>
              <text class="sub-action-btn" @click.stop="confirmDeleteCategory(sub)">✕</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- Modal Form (Add/Edit Category) -->
    <FHInputModal
      v-model:visible="showModal"
      :title="modalTitle"
      @confirm="submitCategoryForm"
    >
      <view class="form-group">
        <text class="form-label">分类名称</text>
        <input class="form-input" v-model="form.name" placeholder="请输入分类名称" />
      </view>

      <view class="form-group">
        <text class="form-label">选择图标 (Icon/Emoji)</text>
        <view class="icon-picker-grid">
          <view
            v-for="ic in presetIcons"
            :key="ic"
            :class="['icon-tile', { selected: form.icon === ic }]"
            @click="form.icon = ic"
          >
            {{ ic }}
          </view>
        </view>
      </view>
    </FHInputModal>

    <!-- Delete Confirm Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      :title="`确认删除分类「${deletingCat?.name}」吗？`"
      sub-title="关联的子分类也将一并删除"
      @confirm="executeDelete"
    />

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { api } from '../../utils/api';
import FHHeader from '../../components/FHHeader.vue';
import FHTabbar from '../../components/FHTabbar.vue';
import FHInputModal from '../../components/FHInputModal.vue';
import FHDeleteModal from '../../components/FHDeleteModal.vue';

const activeType = ref(2); // 2: 支出, 1: 收入
const categories = ref<any[]>([]);

const showModal = ref(false);
const editingId = ref<number | null>(null);
const parentIdForSub = ref<number | null>(null);

const form = ref({
  name: '',
  icon: '📦',
});

const showDeleteModal = ref(false);
const deletingCat = ref<any>(null);

const presetIcons = [
  '🍜', '🥟', '🍱', '🧋', '🍕', '🚌', '🚇', '🚕', '⛽', '🅿️',
  '🏠', '🏢', '💡', '🔧', '🛋️', '🛒', '🥦', '🧻', '👔', '💄',
  '🎮', '🎬', '🕹️', '⚽', '✈️', '🏥', '💊', '🩺', '💼', '💵',
  '🏆', '💻', '📈', '📊', '🪙', '💰', '🎁', '📦'
];

const modalTitle = computed(() => {
  if (editingId.value) return '编辑分类';
  if (parentIdForSub.value) return '新增子分类';
  return activeType.value === 2 ? '新增支出大类' : '新增收入大类';
});

async function loadCategoryTree() {
  try {
    const res = await api.getCategoryTree(activeType.value);
    if (res.code === 200 && res.data) {
      categories.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
}

function openAddMajorModal() {
  editingId.value = null;
  parentIdForSub.value = null;
  form.value = { name: '', icon: '📦' };
  showModal.value = true;
}

function openAddSubModal(major: any) {
  editingId.value = null;
  parentIdForSub.value = major.id;
  form.value = { name: '', icon: major.icon || '📦' };
  showModal.value = true;
}

function openEditModal(cat: any) {
  editingId.value = cat.id;
  parentIdForSub.value = cat.parentId;
  form.value = { name: cat.name, icon: cat.icon || '📦' };
  showModal.value = true;
}

async function submitCategoryForm() {
  if (!form.value.name.trim()) {
    return uni.showToast({ title: '请输入分类名称', icon: 'none' });
  }

  try {
    if (editingId.value) {
      const res = await api.updateCategory(editingId.value, {
        name: form.value.name.trim(),
        icon: form.value.icon
      });
      if (res.code === 200) {
        uni.showToast({ title: '修改成功', icon: 'success' });
        showModal.value = false;
        loadCategoryTree();
      }
    } else {
      const res = await api.createCategory({
        name: form.value.name.trim(),
        type: activeType.value,
        icon: form.value.icon,
        parentId: parentIdForSub.value
      });
      if (res.code === 200) {
        uni.showToast({ title: '添加成功', icon: 'success' });
        showModal.value = false;
        loadCategoryTree();
      }
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
}

function confirmDeleteCategory(cat: any) {
  deletingCat.value = cat;
  showDeleteModal.value = true;
}

async function executeDelete() {
  if (!deletingCat.value) return;
  try {
    const res = await api.deleteCategory(deletingCat.value.id);
    if (res.code === 200) {
      uni.showToast({ title: '删除成功', icon: 'success' });
      showDeleteModal.value = false;
      loadCategoryTree();
    }
  } catch (e) {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

watch(activeType, () => {
  loadCategoryTree();
});

onMounted(() => {
  loadCategoryTree();
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f6f7f8;
  overflow: hidden;
  box-sizing: border-box;
}

.content-scroll {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
}

/* Type Toggle */
.type-toggle {
  display: flex;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 8rpx;
  margin-bottom: 24rpx;
  border: 1rpx solid #e5e5e5;
}

.type-btn {
  flex: 1;
  text-align: center;
  padding: 16rpx 0;
  font-size: 28rpx;
  font-weight: 600;
  color: #5f6368;
  border-radius: 20rpx;
  cursor: pointer;
}

.type-btn.active {
  background: #1fbe6b;
  color: #ffffff;
}

.empty-card {
  background: #ffffff;
  border-radius: 32rpx;
  border: 1rpx solid #e5e5e5;
  padding: 60rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 26rpx;
  color: #8f9499;
}

/* Major Card */
.major-card {
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 32rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
}

.major-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 20rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.major-title-group {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.major-icon {
  font-size: 36rpx;
}

.major-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #000000;
}

.system-tag {
  font-size: 20rpx;
  color: #8f9499;
  background: #f6f7f8;
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
}

.major-actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.action-btn {
  font-size: 22rpx;
  padding: 8rpx 16rpx;
  border-radius: 16rpx;
  cursor: pointer;
}

.action-btn.add {
  background: #f0faf4;
  color: #1fbe6b;
  border: 1rpx solid #1fbe6b;
  font-weight: 600;
}

.action-btn.edit {
  background: #f6f7f8;
  color: #5f6368;
}

.action-btn.del {
  background: #fef2f2;
  color: #ea5b5b;
}

/* Sub Grid */
.sub-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  padding-top: 20rpx;
}

.no-sub {
  font-size: 24rpx;
  color: #8f9499;
  padding: 12rpx 0;
}

.sub-chip {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 20rpx;
  background: #f6f7f8;
  border: 1rpx solid #e5e5e5;
  border-radius: 24rpx;
}

.sub-chip-icon {
  font-size: 28rpx;
}

.sub-chip-name {
  font-size: 24rpx;
  color: #000000;
  font-weight: 500;
}

.sub-chip-actions {
  display: flex;
  gap: 8rpx;
  margin-left: 8rpx;
}

.sub-action-btn {
  font-size: 20rpx;
  color: #8f9499;
  cursor: pointer;
  padding: 4rpx;
}

/* Icon Grid in Modal */
.icon-picker-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 16rpx;
  max-height: 300rpx;
  overflow-y: auto;
  padding: 8rpx 0;
}

.icon-tile {
  font-size: 40rpx;
  height: 80rpx;
  border-radius: 20rpx;
  background: #f6f7f8;
  border: 1rpx solid #e5e5e5;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.icon-tile.selected {
  background: #f0faf4;
  border-color: #1fbe6b;
  transform: scale(1.08);
}
</style>
