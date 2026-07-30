<template>
  <view style="display: flex; flex-direction: column;">
    <!-- Todo Horizontal Filters -->
    <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx;">
      <view class="todo-filter" style="margin: 0; display: flex; gap: 12rpx; border: none;">
        <button :class="{ active: currentTab === 0 }" @click="currentTab = 0" class="filter-pill-btn">全部</button>
        <button :class="{ active: currentTab === 1 }" @click="currentTab = 1" class="filter-pill-btn">待处理</button>
        <button :class="{ active: currentTab === 2 }" @click="currentTab = 2" class="filter-pill-btn">已完成</button>
        <button :class="{ active: currentTab === 3 }" @click="currentTab = 3" class="filter-pill-btn">紧急</button>
      </view>
    </view>

    <scroll-view scroll-y style="flex: 1;">
      <view class="todo-list">
        <view v-for="item in filteredTodos" :key="item.id" class="record-card-wrap">
          <!-- Swipe Actions (behind the card) -->
          <view class="swipe-actions">
            <view class="swipe-btn edit" @click="openEditDialog(item)">
              <tm-icon name="pencil-line" size="18" color="#fff"></tm-icon>
              <text>编辑</text>
            </view>
            <view class="swipe-btn delete" @click="handleDelete(item.id)">
              <tm-icon name="delete-line" size="18" color="#fff"></tm-icon>
              <text>删除</text>
            </view>
          </view>
          <!-- Card content (swipeable) -->
          <view class="todo-item"
            :style="{ transform: `translateX(${item._swipeX || 0}rpx)`, transition: 'transform 0.2s ease' }"
            @touchstart="onTouchStart($event, item)"
            @touchmove="onTouchMove($event, item)"
            @touchend="onTouchEnd($event, item)">
            <view class="checkbox" :class="{ done: item.status === 1 }" @click="toggleStatus(item)">
              <tm-icon v-if="item.status === 1" name="check-line" size="14" color="white"></tm-icon>
            </view>
            <view class="info">
              <view class="title" :class="{ done: item.status === 1 }">{{ item.title }}</view>
              <view v-if="item.description" class="desc">{{ item.description }}</view>
              <view class="meta-row">
                <text :class="['priority', getPriorityClass(item.priority)]">
                  {{ getPriorityLabel(item.priority) }}
                </text>
                <text v-if="item.dueDate" class="date">{{ item.dueDate }} 截止</text>
                <text v-if="item.reminderTime" class="reminder-date">⏰ {{ formatReminder(item.reminderTime) }}</text>
                <text v-if="item.assignee" class="assignee">👤 {{ item.assignee.nickname }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="filteredTodos.length === 0" style="text-align: center; padding: 80rpx 0; background: #fff; border-radius: 24rpx; border: 1rpx solid #e5e5e5; font-size: 26rpx; color: #8f9499;">
          暂无待办事项
        </view>
      </view>
    </scroll-view>

    <!-- Bottom-sheet modal -->
    <FHInputModal
      v-model:visible="showAddDialog"
      :title="editingId ? '编辑待办事项' : '新建待办事项'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">任务名称</text>
        <input class="form-input" v-model="form.title" placeholder="要做什么？" />
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">详细说明</text>
        <FHMentionTextarea v-model="form.description" placeholder="选填，输入 @ 关联实体" />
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
          <picker @change="onMemberChange" :value="memberIndex" :range="memberOptions" range-key="label">
            <view class="form-picker">{{ memberOptions[memberIndex]?.label || '请选择' }}</view>
          </picker>
        </view>
        <view class="form-group">
          <text class="form-label">截止日期</text>
          <FHWheelDatePicker v-model="form.dueDate" placeholder="无期限" />
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">提醒日期</text>
        <FHWheelDatePicker v-model="reminderDate" placeholder="选择提醒日期" />
        <picker v-if="reminderDate" mode="time" @change="onReminderTimeChange">
          <view class="form-picker" style="margin-top: 12rpx;">{{ reminderTime || '选择时间' }}</view>
        </picker>
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      title="确定要删除此待办吗？"
      sub-title="删除后无法恢复"
      @confirm="confirmDelete"
    />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../../../utils/api';
import FHInputModal from '../../../components/FHInputModal.vue';
import FHPickerGrid from '../../../components/FHPickerGrid.vue';
import FHDeleteModal from '../../../components/FHDeleteModal.vue';
import FHWheelDatePicker from '../../../components/FHWheelDatePicker.vue';
import FHMentionTextarea from '../../../components/FHMentionTextarea.vue';
import FHEntitySelector from '../../../components/FHEntitySelector.vue';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

defineExpose({ openAddDialog });

const currentTab = ref(0);
const todos = ref<any[]>([]);
const reminders = ref<any[]>([]);
const showAddDialog = ref(false);
const editingId = ref<number | null>(null);

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const memberOptions = computed(() => {
  const opts: any[] = [{ label: '无 (自己负责)', value: null }];
  (props.members as any[]).forEach((m: any) => {
    opts.push({ label: m.user?.nickname || '未知用户', value: m.userId });
  });
  return opts;
});
const memberIndex = ref(0);

const priorityOptions = [
  { value: 0, label: '普通' },
  { value: 1, label: '重要' },
  { value: 2, label: '紧急' },
];
const priorityIndex = ref(0);

const reminderDate = ref('');
const reminderTime = ref('');

const form = ref({
  title: '',
  description: '',
  assigneeId: null as number | null,
  dueDate: '',
  reminderTime: '',
  priority: 0,
  entityIds: [] as number[],
});

const filteredTodos = computed(() => {
  if (currentTab.value === 0) return todos.value;
  if (currentTab.value === 1) return todos.value.filter((t: any) => t.status === 0);
  if (currentTab.value === 2) return todos.value.filter((t: any) => t.status === 1);
  if (currentTab.value === 3) return todos.value.filter((t: any) => t.priority === 2 && t.status === 0);
  return todos.value;
});

function getPriorityLabel(priority: number) {
  if (priority === 2) return '紧急';
  if (priority === 1) return '重要';
  return '普通';
}

function getPriorityClass(priority: number) {
  if (priority === 2) return 'urgent';
  if (priority === 1) return 'high';
  return 'normal';
}

function formatReminder(time: string) {
  if (!time) return '';
  return time.replace('T', ' ').substring(0, 16);
}

async function loadTodos() {
  try {
    const res = await api.getTodos();
    if (res.code === 200) {
      todos.value = res.data.map((t: any) => ({ ...t, _swipeX: 0 }));
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
}

async function loadReminders() {
  try {
    const res = await api.getTodoReminders();
    if (res.code === 200) {
      reminders.value = res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

function openAddDialog() {
  editingId.value = null;
  form.value = { 
    title: '', 
    description: '', 
    assigneeId: null, 
    dueDate: '', 
    reminderTime: '', 
    priority: 0,
    entityIds: [] 
  };
  memberIndex.value = 0;
  priorityIndex.value = 0;
  reminderDate.value = '';
  reminderTime.value = '';
  showAddDialog.value = true;
}

function openEditDialog(item: any) {
  // Reset swipe state
  item._swipeX = 0;
  swipedItem = null;

  editingId.value = item.id;
  form.value = {
    title: item.title || '',
    description: item.description || '',
    assigneeId: item.assigneeId || null,
    dueDate: item.dueDate || '',
    reminderTime: item.reminderTime || '',
    priority: item.priority || 0,
    entityIds: item.entityIds || []
  };

  // Set member picker index
  const mIdx = memberOptions.value.findIndex((m: any) => m.value === item.assigneeId);
  memberIndex.value = mIdx >= 0 ? mIdx : 0;

  // Set priority picker index
  const pIdx = priorityOptions.findIndex((p: any) => p.value === (item.priority || 0));
  priorityIndex.value = pIdx >= 0 ? pIdx : 0;

  // Parse reminder time into date + time parts
  if (item.reminderTime) {
    const parts = item.reminderTime.replace('T', ' ').split(' ');
    reminderDate.value = parts[0] || '';
    reminderTime.value = parts[1] || '';
  } else {
    reminderDate.value = '';
    reminderTime.value = '';
  }

  showAddDialog.value = true;
}

function onMemberChange(e: any) {
  memberIndex.value = e.detail.value;
  form.value.assigneeId = memberOptions.value[memberIndex.value].value;
}

function onDateChange(e: any) { form.value.dueDate = e.detail.value; }
function onPriorityChange(e: any) {
  priorityIndex.value = e.detail.value;
  form.value.priority = priorityOptions[priorityIndex.value].value;
}

function onReminderDateChange(e: any) { reminderDate.value = e.detail.value; }
function onReminderTimeChange(e: any) { reminderTime.value = e.detail.value; }

function onOverlayClick(e: any) {
  if (e.target === e.currentTarget) {
    showAddDialog.value = false;
  }
}

async function submitForm() {
  if (!form.value.title) return uni.showToast({ title: '请输入任务名称', icon: 'none' });

  if (reminderDate.value && reminderTime.value) {
    form.value.reminderTime = `${reminderDate.value} ${reminderTime.value}`;
  }

  try {
    let res: any;
    if (editingId.value) {
      res = await api.updateTodo(editingId.value, form.value);
    } else {
      res = await api.createTodo(form.value);
    }
    if (res.code === 200) {
      uni.showToast({ title: editingId.value ? '保存成功' : '添加成功', icon: 'success' });
      showAddDialog.value = false;
      editingId.value = null;
      loadTodos();
      loadReminders();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

async function toggleStatus(item: any) {
  const newStatus = item.status === 0 ? 1 : 0;
  try {
    const res = await api.updateTodo(item.id, { status: newStatus });
    if (res.code === 200) {
      item.status = newStatus;
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
}

const showDeleteModal = ref(false);
const deletingTodoId = ref<number | null>(null);

function handleDelete(id: number) {
  const item = todos.value.find((t: any) => t.id === id);
  if (item) item._swipeX = 0;
  swipedItem = null;
  deletingTodoId.value = id;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingTodoId.value) return;
  try {
    const r = await api.deleteTodo(deletingTodoId.value);
    if (r.code === 200) {
      uni.showToast({ title: '删除成功', icon: 'success' });
      showDeleteModal.value = false;
      loadTodos();
    }
  } catch (e) {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

// Swipe handlers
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
  } else if (dx > 30) {
    item._swipeX = 0;
  }
}

function onTouchEnd(e: any, item: any) {
  if (item._swipeX > -80) {
    item._swipeX = 0;
    swipedItem = null;
  } else {
    swipedItem = item;
  }
}

onMounted(() => {
  loadTodos();
  loadReminders();
});
</script>

<style scoped>
.todo-filter { display: flex; gap: 16rpx; margin-bottom: 24rpx; overflow-x: auto; white-space: nowrap; padding-bottom: 4rpx; }
.filter-pill-btn { padding: 12rpx 32rpx; border-radius: 32rpx; border: 2rpx solid #e5e5e5; background: #ffffff; font-size: 26rpx; color: #5f6368; cursor: pointer; flex-shrink: 0; outline: none; line-height: 1.2; }
.filter-pill-btn:active { background: rgba(31, 190, 107, 0.05); }
.filter-pill-btn.active { background: #1fbe6b; color: #ffffff; border-color: #1fbe6b; font-weight: 600; }

.todo-list { display: flex; flex-direction: column; gap: 16rpx; }

/* Swipe card wrapper */
.record-card-wrap { position: relative; overflow: hidden; border-radius: 24rpx; }
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.edit { background: #4c8df6; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }

.todo-item { position: relative; z-index: 1; display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; box-sizing: border-box; }
.todo-item:active { background: #f9fafb; }
.todo-item .checkbox { width: 44rpx; height: 44rpx; border-radius: 50%; border: 4rpx solid #e5e5e5; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-sizing: border-box; transition: background-color 0.2s, border-color 0.2s; }
.todo-item .checkbox.done { background: #1fbe6b; border-color: #1fbe6b; }
.todo-item .info { flex: 1; min-width: 0; }
.todo-item .info .title { font-size: 28rpx; font-weight: 600; color: #000000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.todo-item .info .title.done { text-decoration: line-through; color: #8f9499; }
.todo-item .info .desc { font-size: 24rpx; color: #5f6368; margin-top: 4rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.todo-item .info .meta-row { display: flex; flex-wrap: wrap; gap: 12rpx; align-items: center; margin-top: 12rpx; }

.priority { font-size: 20rpx; padding: 2rpx 16rpx; border-radius: 16rpx; font-weight: 500; line-height: 1.2; }
.priority.urgent { background: #fce4ec; color: #c62828; }
.priority.high { background: #fff3e0; color: #e65100; }
.priority.normal { background: #e8f5e9; color: #2e7d32; }

.date, .reminder-date, .assignee { font-size: 22rpx; color: #8f9499; }

/* Bottom-sheet modal */
.modal-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 101; }
.modal-overlay.show { display: flex; align-items: flex-end; }
.modal-sheet { background: #fff; border-radius: 40rpx 40rpx 0 0; width: 100%; max-height: 85vh; animation: sheetUp .25s ease; display: flex; flex-direction: column; }
.modal-handle { width: 64rpx; height: 8rpx; background: #e0e0e0; border-radius: 4rpx; margin: 16rpx auto 0; }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 32rpx 16rpx; }
.modal-title { font-size: 32rpx; font-weight: 600; color: #000; }
.modal-close { width: 56rpx; height: 56rpx; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #f5f5f5; }
.modal-body { flex: 1; padding: 0 32rpx; overflow-y: auto; }
.modal-footer { display: flex; gap: 16rpx; padding: 20rpx 32rpx; padding-bottom: calc(20rpx + env(safe-area-inset-bottom)); }
.modal-btn { flex: 1; padding: 24rpx 0; border-radius: 20rpx; text-align: center; font-size: 28rpx; font-weight: 600; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }

/* Form fields */
.form-group { margin-bottom: 30rpx; }
.form-label { font-size: 28rpx; color: #666; margin-bottom: 10rpx; display: block; }
.form-picker { height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333; }

@keyframes sheetUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>
