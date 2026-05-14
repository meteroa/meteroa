<template>
  <view class="todo-module">
    <!-- 状态筛选 -->
    <view class="fh-tabs todo-tabs">
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': currentTab === 0 }" @click="currentTab = 0">待处理</view>
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': currentTab === 1 }" @click="currentTab = 1">已完成</view>
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': currentTab === 2 }" @click="currentTab = 2">提醒</view>
    </view>

    <!-- 待办列表 -->
    <scroll-view scroll-y class="todo-list">
      <view v-if="currentTab < 2">
        <view v-for="item in filteredTodos" :key="item.id" class="todo-card" @longpress="handleDelete(item.id)">
          <view class="todo-header">
            <view class="priority-dot" :class="'priority--' + item.priority" v-if="item.priority > 0" />
            <view class="title" :class="{ completed: item.status === 1 }">{{ item.title }}</view>
            <checkbox-group @change="toggleStatus(item)">
              <checkbox :value="String(item.id)" :checked="item.status === 1" color="#1fbe6b" style="transform:scale(0.8)" />
            </checkbox-group>
          </view>
          <view class="todo-body" v-if="item.description">
            <text class="desc">{{ item.description }}</text>
          </view>
          <view class="todo-footer">
            <view class="tags">
              <text class="tag assignee" v-if="item.assignee">{{ item.assignee.nickname }}</text>
              <text class="tag creator" v-else>{{ item.creator?.nickname }}</text>
              <text class="tag reminder" v-if="item.reminderTime">{{ formatReminder(item.reminderTime) }}</text>
            </view>
            <view class="due-date" v-if="item.dueDate">
              <uni-icons type="calendar" size="14" color="#999" />
              <text>{{ item.dueDate }}</text>
            </view>
          </view>
        </view>

        <view v-if="filteredTodos.length === 0" class="empty-state">
          <text>暂无待办事项</text>
        </view>
      </view>

      <!-- 提醒列表 -->
      <view v-else>
        <view v-for="item in reminders" :key="item.id" class="todo-card reminder-card">
          <view class="todo-header">
            <uni-icons type="notification" size="20" color="#f57c00" />
            <view class="title">{{ item.title }}</view>
          </view>
          <view class="todo-footer">
            <text class="tag reminder">{{ formatReminder(item.reminderTime) }}</text>
            <text class="tag creator">{{ item.creator?.nickname }}</text>
          </view>
        </view>
        <view v-if="reminders.length === 0" class="empty-state"><text>暂无提醒</text></view>
      </view>
    </scroll-view>

    <!-- 添加按钮 -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff" />
    </view>

    <!-- 添加待办弹窗 -->
    <uni-popup ref="popup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">新建待办事项</text>
          <uni-icons type="closeempty" size="24" @click="closeDialog" />
        </view>

        <view class="form-item">
          <text class="label">任务名称</text>
          <input class="input" v-model="form.title" placeholder="要做什么？" />
        </view>

        <view class="form-item">
          <text class="label">详细说明</text>
          <input class="input" v-model="form.description" placeholder="选填" />
        </view>

        <view class="form-item">
          <text class="label">负责人</text>
          <picker @change="onMemberChange" :value="memberIndex" :range="memberOptions" range-key="label">
            <view class="uni-input">{{ memberOptions[memberIndex]?.label || '请选择' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">截止日期</text>
          <picker mode="date" @change="onDateChange">
            <view class="uni-input">{{ form.dueDate || '无期限' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">提醒时间</text>
          <picker mode="date" @change="onReminderDateChange">
            <view class="uni-input">{{ reminderDate || '选择日期' }}</view>
          </picker>
          <picker mode="time" @change="onReminderTimeChange" v-if="reminderDate">
            <view class="uni-input" style="margin-top: 10rpx;">{{ reminderTime || '选择时间' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">优先级</text>
          <picker @change="onPriorityChange" :value="priorityIndex" :range="priorityOptions" range-key="label">
            <view class="uni-input">{{ priorityOptions[priorityIndex]?.label }}</view>
          </picker>
        </view>

        <button class="submit-btn" @click="submitForm">保存</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../../../utils/api.js';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

const currentTab = ref(0);
const todos = ref([]);
const reminders = ref([]);
const popup = ref(null);

const memberOptions = computed(() => {
  const opts = [{ label: '无 (自己负责)', value: null }];
  props.members.forEach(m => {
    opts.push({ label: m.nickname, value: m.userId });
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
  assigneeId: null,
  dueDate: '',
  reminderTime: '',
  priority: 0,
});

const filteredTodos = computed(() => todos.value.filter(t => t.status === currentTab.value));

function formatReminder(time) {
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
  popup.value.open();
}

function closeDialog() {
  popup.value.close();
}

function onMemberChange(e) {
  memberIndex.value = e.detail.value;
  form.value.assigneeId = memberOptions.value[memberIndex.value].value;
}

function onDateChange(e) { form.value.dueDate = e.detail.value; }
function onPriorityChange(e) {
  priorityIndex.value = e.detail.value;
  form.value.priority = priorityOptions[priorityIndex.value].value;
}

function onReminderDateChange(e) { reminderDate.value = e.detail.value; }
function onReminderTimeChange(e) { reminderTime.value = e.detail.value; }

async function submitForm() {
  if (!form.value.title) return uni.showToast({ title: '请输入任务名称', icon: 'none' });

  // 组合提醒时间
  if (reminderDate.value && reminderTime.value) {
    form.value.reminderTime = `${reminderDate.value} ${reminderTime.value}`;
  }

  try {
    const res = await api.createTodo(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      closeDialog();
      loadTodos();
      loadReminders();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

async function toggleStatus(item) {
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

function handleDelete(id) {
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
.todo-module {
  display: flex;
  flex-direction: column;
}

.todo-tabs {
  margin-bottom: 16rpx;
}

.todo-list {
  flex: 1;
}

.todo-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 12rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.todo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
}

.priority-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}

.priority--1 { background: #f57c00; }
.priority--2 { background: #d32f2f; }

.title {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
  flex: 1;
}

.title.completed {
  text-decoration: line-through;
  color: #999;
}

.todo-body {
  margin-top: 8rpx;
}

.desc { font-size: 24rpx; color: #666; line-height: 1.4; }

.todo-footer {
  margin-top: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tags { display: flex; gap: 8rpx; }

.tag {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  background: #f0f0f0;
  color: #666;
}

.tag.assignee { background: rgba(31,190,107,0.1); color: #1fbe6b; }
.tag.reminder { background: rgba(245,124,0,0.1); color: #f57c00; }

.due-date {
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 22rpx;
  color: #999;
}

.reminder-card {
  border-left: 6rpx solid #f57c00;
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
  box-shadow: 0 4rpx 16rpx rgba(31,190,107,0.4);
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
.uni-input { display: flex; align-items: center; }
.submit-btn { background: var(--fh-green); color: white; border-radius: 40rpx; margin-top: 40rpx; font-size: 32rpx; }
.empty-state { text-align: center; padding: 60rpx 0; color: #999; font-size: 28rpx; }
</style>