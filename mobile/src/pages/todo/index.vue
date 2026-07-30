<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" :show-back="true" @add="openAddDialog" />

    <scroll-view scroll-y class="content-scroll">
      <view class="filter-bar">
        <view v-for="(tab, idx) in filterTabs" :key="tab" class="filter-item" :class="{ active: currentTab === idx }" @click="currentTab = idx">{{ tab }}</view>
      </view>

      <view class="list-wrap">
        <view v-for="item in filteredTodos" :key="item.id" class="record-card-wrap">
          <view class="swipe-actions" v-if="canModify(item)">
            <view class="swipe-btn edit" @click="onSwipeEdit(item)">
              <tm-icon name="edit-line" size="20" color="#fff"></tm-icon>
              <text>编辑</text>
            </view>
            <view class="swipe-btn delete" @click="onSwipeDelete(item)">
              <tm-icon name="delete-2-line" size="20" color="#fff"></tm-icon>
              <text>删除</text>
            </view>
          </view>
          <view class="todo-item" :style="{ transform: 'translateX(' + (item._swipeX || 0) + 'rpx)' }" @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)">
            <view class="todo-check" :class="{ checked: item.status === 1 }" @click.stop="toggleStatus(item)">
              <tm-icon v-if="item.status === 1" name="check-line" size="14" color="white"></tm-icon>
            </view>
            <view class="todo-body">
              <view class="todo-top">
                <text class="priority-badge" :class="'pri-' + item.priority" v-if="item.status === 0">{{ getPriorityLabel(item.priority) }}</text>
                <text class="todo-title" :class="{ done: item.status === 1 }">{{ item.title }}</text>
              </view>
              <text v-if="item.description" class="todo-desc">{{ item.description }}</text>
              <view class="todo-meta">
                <text class="todo-due" v-if="item.dueDate">截止: {{ formatDueDate(item.dueDate) }}</text>
                <view v-if="item.assignee" class="assignee-chip">{{ item.assignee.nickname || item.assignee.name }}</view>
              </view>
            </view>
          </view>
        </view>
        <view v-if="filteredTodos.length === 0" class="empty-state">暂无待办事项</view>
      </view>
    </scroll-view>

    <!-- Unified Input Modal -->
    <FHInputModal
      v-model:visible="showEditor"
      :title="editId ? '编辑待办' : '新建待办'"
      :confirm-text="editId ? '保存修改' : '创建任务'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">任务标题</text>
        <input class="form-input" v-model="form.title" placeholder="任务标题" />
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">任务描述</text>
        <FHMentionTextarea v-model="form.description" placeholder="任务描述（可选，输入 @ 关联实体）" />
      </view>
      <view class="form-group">
        <text class="form-label">优先级</text>
        <FHPickerGrid
          :options="[
            { value: 2, label: '紧急', emoji: '🔴' },
            { value: 1, label: '高', emoji: '🟠' },
            { value: 0, label: '中', emoji: '🟢' },
            { value: -1, label: '低', emoji: '⚪' }
          ]"
          v-model="form.priority"
          :cols="2"
        />
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">负责人</text>
          <picker @change="onAssigneeChange" :value="assigneeIndex" :range="memberOptions" range-key="label">
            <view class="form-picker">{{ memberOptions[assigneeIndex]?.label || '不分配' }}</view>
          </picker>
        </view>
        <view class="form-group">
          <text class="form-label">截止日期</text>
          <FHWheelDatePicker v-model="form.dueDate" placeholder="请选择截止日期" />
        </view>
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      title="确定要删除这条待办吗？"
      sub-title="删除后无法恢复"
      @confirm="confirmDelete"
    />

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { api } from "../../utils/api";
import config from "../../config";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHPickerGrid from "../../components/FHPickerGrid.vue";
import FHDeleteModal from "../../components/FHDeleteModal.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHEntitySelector from "../../components/FHEntitySelector.vue";

const currentTab = ref(0);
const filterTabs = ["全部", "进行中", "已完成"];
const todos = ref<any[]>([]);
const members = ref<any[]>([]);
const showEditor = ref(false);
const editId = ref<number | null>(null);
const currentUserId = ref<number | null>(null);
const assigneeIndex = ref(0);
const form = ref({ title: "", description: "", assigneeId: null as number | null, dueDate: "", priority: 0, entityIds: [] as number[] });
const priorityOptions = [{ label: "紧急", value: 2 }, { label: "高", value: 1 }, { label: "中", value: 0 }, { label: "低", value: -1 }];

let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const memberOptions = computed(() => {
  const opts: any[] = [{ value: null, label: "不分配 (自己负责)" }];
  members.value.forEach((m: any) => {
    const user = m.user || m;
    if (user?.id || m.userId) opts.push({ value: user.id || m.userId, label: user.nickname || m.nickname || "家庭成员" });
  });
  return opts;
});

const filteredTodos = computed(() => {
  if (currentTab.value === 0) return todos.value;
  const targetStatus = currentTab.value === 1 ? 0 : 1;
  return todos.value.filter((t: any) => t.status === targetStatus);
});

function canModify(item: any) {
  return item.creatorId === currentUserId.value || item.creator?.id === currentUserId.value;
}

function getPriorityLabel(val: number): string {
  if (val === 2) return "紧急";
  if (val === 1) return "高";
  if (val === -1) return "低";
  return "中";
}

function formatDueDate(dueDateStr: string): string {
  if (!dueDateStr) return "";
  return dueDateStr.replace("T", " ").substring(0, 16);
}

function onTouchStart(e: any, item: any) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  if (swipedItem && swipedItem !== item) {
    swipedItem._swipeX = 0;
  }
}

function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.abs(dx) < Math.abs(dy)) return;
  if (dx < -30) {
    item._swipeX = -160;
    swipedItem = item;
  } else if (dx > 30) {
    item._swipeX = 0;
    if (swipedItem === item) swipedItem = null;
  }
}

function onTouchEnd(item: any) {
  if ((item._swipeX || 0) > -80) {
    item._swipeX = 0;
  } else {
    item._swipeX = -160;
  }
}

function onSwipeEdit(item: any) {
  item._swipeX = 0;
  if (swipedItem === item) swipedItem = null;
  openEditDialog(item);
}

function onSwipeDelete(item: any) {
  item._swipeX = 0;
  if (swipedItem === item) swipedItem = null;
  handleDelete(item.id);
}

async function loadTodos() {
  try {
    const res = await api.getTodos();
    if (res.code === 200) {
      todos.value = (res.data || []).map((t: any) => ({ ...t, _swipeX: 0 }));
    }
  } catch { /* ignore */ }
}

async function loadMembers() {
  try { const res = await api.getCurrentFamily(); if (res.code === 200 && res.data) members.value = res.data.members || []; } catch { /* ignore */ }
}

function resetForm() {
  editId.value = null;
  assigneeIndex.value = 0;
  form.value = { title: "", description: "", assigneeId: null, dueDate: "", priority: 0, entityIds: [] };
}

function openAddDialog() {
  resetForm();
  showEditor.value = true;
}

function openEditDialog(item: any) {
  if (!canModify(item)) return;
  editId.value = item.id;
  form.value = {
    title: item.title || "",
    description: item.description || "",
    assigneeId: item.assigneeId ?? null,
    dueDate: item.dueDate || "",
    priority: item.priority ?? 0,
    entityIds: item.entityIds || []
  };
  const idx = memberOptions.value.findIndex((m: any) => m.value === form.value.assigneeId);
  assigneeIndex.value = idx >= 0 ? idx : 0;
  showEditor.value = true;
}

function closeEditor() {
  showEditor.value = false;
}

function onAssigneeChange(e: any) {
  assigneeIndex.value = e.detail.value;
  form.value.assigneeId = memberOptions.value[assigneeIndex.value].value;
}

function onDueDateChange(e: any) {
  form.value.dueDate = e.detail.value;
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入标题", icon: "none" }); return; }
  try {
    const payload = { ...form.value, title: form.value.title.trim(), dueDate: form.value.dueDate || null };
    const res = editId.value ? await api.updateTodo(editId.value, payload) : await api.createTodo(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "保存成功" : "创建成功", icon: "success" });
      closeEditor();
      resetForm();
      await loadTodos();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); }
}

async function toggleStatus(item: any) {
  const ns = item.status === 0 ? 1 : 0;
  try { const res = await api.updateTodo(item.id, { status: ns }); if (res.code === 200) item.status = ns; } catch { /* ignore */ }
}

const showDeleteModal = ref(false);
const deletingTodoId = ref<number | null>(null);

function handleDelete(id: number) {
  deletingTodoId.value = id;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingTodoId.value) return;
  try {
    const r = await api.deleteTodo(deletingTodoId.value);
    if (r.code === 200) {
      uni.showToast({ title: "删除成功", icon: "success" });
      showDeleteModal.value = false;
      loadTodos();
    }
  } catch {
    uni.showToast({ title: "删除失败", icon: "none" });
  }
}

onLoad((options: any) => {
  if (options?.add === "true") openAddDialog();
});

onMounted(() => {
  try { const userData = JSON.parse(uni.getStorageSync(config.userKey) || "{}"); currentUserId.value = userData.id || null; } catch { currentUserId.value = null; }
  loadTodos();
  loadMembers();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; }
.filter-bar { display: flex; background: #fff; padding: 8rpx 32rpx; border-bottom: 1rpx solid #f3f4f6; gap: 24rpx; }
.filter-item { padding: 16rpx 0; font-size: 24rpx; color: #9ca3af; border-bottom: 4rpx solid transparent; font-weight: 500; }
.filter-item.active { color: #1fbe6b; border-bottom-color: #1fbe6b; font-weight: 700; }
.list-wrap { padding: 24rpx; box-sizing: border-box; }
.record-card-wrap { position: relative; overflow: hidden; border-radius: 24rpx; margin-bottom: 16rpx; }
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.edit { background: #4c8df6; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }
.todo-item { background: #fff; border-radius: 24rpx; padding: 28rpx; display: flex; gap: 20rpx; align-items: flex-start; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); position: relative; z-index: 1; transition: transform 0.15s ease; }
.todo-check { width: 44rpx; height: 44rpx; border-radius: 50%; border: 3rpx solid #d1d5db; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 4rpx; }
.todo-check.checked { background: #1fbe6b; border-color: #1fbe6b; }
.todo-body { flex: 1; min-width: 0; }
.todo-top { display: flex; align-items: center; gap: 8rpx; }
.todo-title { font-size: 28rpx; font-weight: 600; color: #1f2937; }
.todo-title.done { text-decoration: line-through; color: #9ca3af; opacity: 0.7; }
.todo-desc { display: block; margin-top: 8rpx; font-size: 24rpx; color: #6b7280; line-height: 1.5; }
.todo-meta { display: flex; align-items: center; justify-content: space-between; margin-top: 10rpx; gap: 12rpx; }
.todo-due { font-size: 20rpx; color: #9ca3af; }
.assignee-chip { font-size: 20rpx; padding: 4rpx 12rpx; border-radius: 8rpx; background: rgba(31,190,107,0.1); color: #1fbe6b; font-weight: 600; }
.priority-badge { font-size: 16rpx; font-weight: 700; padding: 4rpx 12rpx; border-radius: 8rpx; flex-shrink: 0; }
.pri-2 { background: #fef2f2; color: #ef4444; }
.pri-1 { background: #fffbeb; color: #f5b942; }
.pri-0 { background: #eff6ff; color: #4c8df6; }
.pri--1 { background: #f3f4f6; color: #9ca3af; }
.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 101; backdrop-filter: blur(2px); }
.bottom-sheet { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-radius: 32rpx 32rpx 0 0; padding: 32rpx; z-index: 101; max-height: 75vh; overflow-y: auto; box-shadow: 0 -4rpx 20rpx rgba(0,0,0,0.08); padding-bottom: env(safe-area-inset-bottom); }
.sheet-handle { width: 64rpx; height: 6rpx; background: #d1d5db; border-radius: 999rpx; margin: 0 auto 24rpx; }
.sheet-title { font-size: 32rpx; font-weight: 700; color: #1f2937; margin-bottom: 24rpx; display: block; }
.sheet-input { width: 100%; height: 90rpx; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 0 20rpx; font-size: 28rpx; margin-bottom: 24rpx; color: #1f2937; background: #fff; box-sizing: border-box; }
.sheet-textarea { width: 100%; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 20rpx; font-size: 28rpx; min-height: 180rpx; margin-bottom: 24rpx; color: #1f2937; background: #fff; box-sizing: border-box; }
.field-block { margin-bottom: 28rpx; }
.field-label { font-size: 20rpx; color: #9ca3af; display: block; margin-bottom: 12rpx; }
.priority-options { display: flex; gap: 12rpx; }
.priority-option { flex: 1; text-align: center; padding: 16rpx; font-size: 22rpx; border-radius: 12rpx; border: 2rpx solid #e5e7eb; color: #6b7280; }
.priority-option.active { border-color: #1fbe6b; background: #eefcf3; color: #1fbe6b; font-weight: 700; }
.picker-box { height: 80rpx; border: 2rpx solid #f3f4f6; border-radius: 16rpx; padding: 0 20rpx; display: flex; align-items: center; justify-content: space-between; font-size: 26rpx; color: #374151; background: #fff; box-sizing: border-box; }
.sheet-btn { width: 100%; height: 88rpx; background: #1fbe6b; color: #fff; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 700; }
.sheet-btn:active { background-color: #16a34a; }
</style>
