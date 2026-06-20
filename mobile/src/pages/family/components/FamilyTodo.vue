<template>
  <view style="display: flex; flex-direction: column;">
    <!-- Todo Horizontal Filters with Inline Add -->
    <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx;">
      <view class="todo-filter" style="margin: 0; display: flex; gap: 12rpx; border: none;">
        <button :class="{ active: currentTab === 0 }" @click="currentTab = 0" class="filter-pill-btn">全部</button>
        <button :class="{ active: currentTab === 1 }" @click="currentTab = 1" class="filter-pill-btn">待处理</button>
        <button :class="{ active: currentTab === 2 }" @click="currentTab = 2" class="filter-pill-btn">已完成</button>
        <button :class="{ active: currentTab === 3 }" @click="currentTab = 3" class="filter-pill-btn">紧急</button>
      </view>
      <view @click="openAddDialog" style="color: #1fbe6b; font-size: 26rpx; font-weight: 600; display: flex; align-items: center; gap: 4rpx; padding-right: 8rpx; white-space: nowrap; cursor: pointer;">
        <tm-icon name="add-line" size="14" color="#1fbe6b"></tm-icon>
        <text>添加待办</text>
      </view>
    </view>

    <scroll-view scroll-y style="flex: 1;">
      <view class="todo-list">
        <view v-for="item in filteredTodos" :key="item.id" class="todo-item" @longpress="handleDelete(item.id)">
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

        <view v-if="filteredTodos.length === 0" style="text-align: center; padding: 80rpx 0; background: #fff; border-radius: 24rpx; border: 1rpx solid #e5e5e5; font-size: 26rpx; color: #8f9499;">
          暂无待办事项
        </view>
      </view>
    </scroll-view>

    <tm-modal v-model:show="showAddDialog" title="新建待办事项" :height="750">
      <view style="margin-bottom: 30rpx;">
        <tm-text label="任务名称" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.title" placeholder="要做什么？"></tm-input>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="详细说明" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.description" placeholder="选填"></tm-input>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="负责人" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker @change="onMemberChange" :value="memberIndex" :range="memberOptions" range-key="label">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ memberOptions[memberIndex]?.label || '请选择' }}</view>
        </picker>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="截止日期" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker mode="date" @change="onDateChange">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ form.dueDate || '无期限' }}</view>
        </picker>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="提醒时间" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker mode="date" @change="onReminderDateChange">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ reminderDate || '选择日期' }}</view>
        </picker>
        <picker v-if="reminderDate" mode="time" @change="onReminderTimeChange">
          <view style="height: 80rpx; margin-top: 10rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ reminderTime || '选择时间' }}</view>
        </picker>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="优先级" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker @change="onPriorityChange" :value="priorityIndex" :range="priorityOptions" range-key="label">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ priorityOptions[priorityIndex]?.label }}</view>
        </picker>
      </view>
      <tm-button color="green" :block="true" @click="submitForm" :round="40">
        <tm-icon name="check-line" size="18" color="white"></tm-icon>
        <tm-text label="保存" color="white" font-size="28" _style="margin-left: 8rpx;"></tm-text>
      </tm-button>
    </tm-modal>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../../../utils/api';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

const currentTab = ref(0);
const todos = ref<any[]>([]);
const reminders = ref<any[]>([]);
const showAddDialog = ref(false);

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
      todos.value = res.data;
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
  form.value = { title: '', description: '', assigneeId: null, dueDate: '', reminderTime: '', priority: 0 };
  memberIndex.value = 0;
  priorityIndex.value = 0;
  reminderDate.value = '';
  reminderTime.value = '';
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

async function submitForm() {
  if (!form.value.title) return uni.showToast({ title: '请输入任务名称', icon: 'none' });

  if (reminderDate.value && reminderTime.value) {
    form.value.reminderTime = `${reminderDate.value} ${reminderTime.value}`;
  }

  try {
    const res = await api.createTodo(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      showAddDialog.value = false;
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

function handleDelete(id: number) {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除此待办吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteTodo(id);
          if (r.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadTodos();
          }
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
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
.todo-item { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; box-sizing: border-box; }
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
</style>

