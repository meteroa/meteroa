<template>
  <view class="todo-list-root">
    <!-- Filter -->
    <view class="filter-bar">
      <view v-for="(tab, idx) in filterTabs" :key="tab" class="filter-item" :class="{ active: currentTab === idx }" @click="currentTab = idx">{{ tab }}</view>
    </view>

    <view class="list-wrap">
      <view v-for="item in filteredTodos" :key="item.id" class="todo-card">
        <view class="todo-header">
          <view class="todo-check" :class="{ checked: item.status === 1 }" @click.stop="toggleStatus(item)">
            <tm-icon v-if="item.status === 1" name="check-line" size="14" color="white"></tm-icon>
          </view>
          <view class="todo-head-info" @click="toggleExpand(item)">
            <view class="todo-title-row">
              <text class="priority-badge" :class="'pri-' + item.priority" v-if="item.status === 0">{{ getPriorityLabel(item.priority) }}</text>
              <text class="todo-title" :class="{ done: item.status === 1 }">{{ item.title }}</text>
              <tm-icon :name="item._expanded ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="18" color="#9ca3af"></tm-icon>
            </view>
            <text class="todo-due" v-if="item.dueDate">截止: {{ formatDueDate(item.dueDate) }}</text>
          </view>
          <view class="operation-bar" v-if="canModify(item)">
            <view class="circle-btn btn-edit" @click.stop="openEditDialog(item)">
              <text class="btn-emoji">✏️</text>
            </view>
            <view class="circle-btn btn-delete" @click.stop="handleDelete(item)">
              <text class="btn-emoji">🗑️</text>
            </view>
          </view>
        </view>

        <view v-if="item._expanded" class="todo-detail">
          <view class="detail-row" v-if="item.description">
            <text class="detail-label">描述</text>
            <view class="detail-value"><FHMentionText :text="item.description" /></view>
          </view>
          <view class="detail-row" v-if="item.dueDate">
            <text class="detail-label">截止日期</text>
            <text class="detail-value">{{ formatDueDate(item.dueDate) }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-label">优先级</text>
            <text class="detail-value">{{ getPriorityLabel(item.priority) }}</text>
          </view>
          <view class="detail-row" v-if="item.assignee">
            <text class="detail-label">负责人</text>
            <text class="detail-value">{{ item.assignee.nickname || item.assignee.name || '未分配' }}</text>
          </view>
          <view class="detail-row" v-if="item.reminderTime">
            <text class="detail-label">提醒</text>
            <text class="detail-value">{{ reminderLabel(item.reminderTime) }}</text>
          </view>
          <view class="detail-row" v-if="entityChips(item).length">
            <text class="detail-label">关联</text>
            <view class="entity-chips">
              <text class="entity-chip" v-for="e in entityChips(item)" :key="e.id" @click="goEntity(e)">{{ e.emoji }} {{ e.name }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="filteredTodos.length === 0" class="empty-state">{{ scope === 'mine' ? '暂无我的待办' : '暂无待办事项' }}</view>
      <view style="height: 40rpx;"></view>
    </view>

    <!-- 新增/编辑待办弹窗（复用底部 + 按钮弹窗） -->
    <GlobalTodoModal v-model:visible="showTodoModal" :edit-data="editData" @success="loadTodos" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { api } from "../utils/api";
import config from "../config";
import GlobalTodoModal from "./GlobalAddModals/GlobalTodoModal.vue";
import FHMentionText from "./FHMentionText.vue";

const props = withDefaults(defineProps<{
  scope?: "mine" | "family";
}>(), { scope: "mine" });

defineExpose({ refresh: loadTodos, openAdd });

const currentTab = ref(0);
const filterTabs = ["全部", "进行中", "已完成"];
const todos = ref<any[]>([]);
const currentUserId = ref<number | null>(null);
const showTodoModal = ref(false);
const editData = ref<any>(null);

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

function reminderLabel(reminderTime: string): string {
  const s = String(reminderTime || "");
  if (s.startsWith("daily_")) return `每天一次 · ${s.split("_")[1] || ""} 提醒`;
  if (s.startsWith("weekly_")) return `每周一次 · ${s.split("_")[1] || ""} 提醒`;
  if (s === "before_6h") return "截止前 6 小时提醒一次";
  if (s === "before_24h") return "截止前 24 小时提醒一次";
  return s;
}

function formatDueDate(dueDateStr: string): string {
  if (!dueDateStr) return "";
  return dueDateStr.replace("T", " ").substring(0, 16);
}

function entityChips(item: any) {
  const emojiMap: Record<string, string> = { person: "👨", vehicle: "🚗", house: "🏠", pet: "🐾", account: "💰", device: "📱" };
  if (item.entity) return [{ id: item.entity.id, name: item.entity.name, emoji: emojiMap[item.entity.type] || "📦" }];
  const list = item.entities || item.relatedEntities || [];
  if (Array.isArray(list)) return list.map((e: any) => ({ id: e.id, name: e.name, emoji: emojiMap[e.type] || "📦" }));
  return [];
}

function goEntity(e: any) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${e.id}` });
}

function toggleExpand(item: any) {
  item._expanded = !item._expanded;
}

async function loadTodos() {
  try {
    const params: any = {};
    if (props.scope === "mine" && currentUserId.value) params.assigneeId = currentUserId.value;
    const res = await api.getTodos(params);
    if (res.code === 200) {
      todos.value = (res.data || []).map((t: any) => ({ ...t, _expanded: false }));
    }
  } catch { /* ignore */ }
}

function openAdd() {
  editData.value = null;
  showTodoModal.value = true;
}

function openEditDialog(item: any) {
  if (!canModify(item)) return;
  editData.value = item;
  showTodoModal.value = true;
}

async function toggleStatus(item: any) {
  const ns = item.status === 0 ? 1 : 0;
  try { const res = await api.updateTodo(item.id, { status: ns }); if (res.code === 200) item.status = ns; } catch { /* ignore */ }
}

function handleDelete(item: any) {
  uni.showModal({
    title: "确认删除",
    content: `确定要删除待办「${item.title}」吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteTodo(item.id);
          if (r.code === 200) { uni.showToast({ title: "删除成功", icon: "success" }); await loadTodos(); }
        } catch { uni.showToast({ title: "删除失败", icon: "none" }); }
      }
    },
  });
}

watch(() => props.scope, () => loadTodos());

onMounted(() => {
  try { const userData = JSON.parse(uni.getStorageSync(config.userKey) || "{}"); currentUserId.value = userData.id || null; } catch { currentUserId.value = null; }
  loadTodos();
});
</script>

<style scoped>
.filter-bar { display: flex; background: #fff; padding: 8rpx 32rpx; border-bottom: 1rpx solid #f3f4f6; gap: 24rpx; }
.filter-item { padding: 16rpx 0; font-size: 24rpx; color: #9ca3af; border-bottom: 4rpx solid transparent; font-weight: 500; }
.filter-item.active { color: #1fbe6b; border-bottom-color: #1fbe6b; font-weight: 700; }
.list-wrap { padding: 24rpx; box-sizing: border-box; }

.todo-card { background: #fff; border-radius: 24rpx; padding: 28rpx; margin-bottom: 20rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.todo-header { display: flex; align-items: center; gap: 20rpx; }
.todo-check { width: 44rpx; height: 44rpx; border-radius: 50%; border: 3rpx solid #d1d5db; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.todo-check.checked { background: #1fbe6b; border-color: #1fbe6b; }
.todo-head-info { flex: 1; min-width: 0; cursor: pointer; }
.todo-title-row { display: flex; align-items: center; gap: 8rpx; }
.todo-title { font-size: 28rpx; font-weight: 600; color: #1f2937; }
.todo-title.done { text-decoration: line-through; color: #9ca3af; opacity: 0.7; }
.todo-due { font-size: 20rpx; color: #9ca3af; margin-top: 6rpx; display: block; }
.priority-badge { font-size: 16rpx; font-weight: 700; padding: 4rpx 12rpx; border-radius: 8rpx; flex-shrink: 0; }
.pri-2 { background: #fef2f2; color: #ef4444; }
.pri-1 { background: #fffbeb; color: #f5b942; }
.pri-0 { background: #eff6ff; color: #4c8df6; }
.pri--1 { background: #f3f4f6; color: #9ca3af; }

.operation-bar { display: flex; align-items: center; gap: 12rpx; flex-shrink: 0; }
.circle-btn { width: 56rpx; height: 56rpx; border-radius: 50%; border: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.circle-btn:active { transform: scale(0.94); }
.btn-edit { background: #dbeafe; }
.btn-delete { background: #fee2e2; }
.btn-emoji { font-size: 24rpx; }

.todo-detail { margin-top: 20rpx; padding-top: 20rpx; border-top: 2rpx dashed #f3f4f6; display: flex; flex-direction: column; gap: 12rpx; }
.detail-row { display: flex; gap: 16rpx; align-items: flex-start; }
.detail-label { width: 110rpx; font-size: 24rpx; color: #9ca3af; flex-shrink: 0; }
.detail-value { flex: 1; font-size: 26rpx; color: #374151; line-height: 1.5; word-break: break-all; }
.entity-chips { display: flex; flex-wrap: wrap; gap: 8rpx; }
.entity-chip { font-size: 22rpx; color: #1fbe6b; background: #f0faf4; border: 1rpx solid rgba(31,190,107,.3); padding: 2rpx 12rpx; border-radius: 12rpx; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }
</style>
