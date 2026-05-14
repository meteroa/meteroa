<template>
  <view class="container">
    <!-- Tabs for Pending / Completed -->
    <view class="tabs">
      <view 
        class="tab-item" 
        :class="{ active: currentTab === 0 }" 
        @click="currentTab = 0">待处理</view>
      <view 
        class="tab-item" 
        :class="{ active: currentTab === 1 }" 
        @click="currentTab = 1">已完成</view>
    </view>

    <!-- Todo List -->
    <scroll-view scroll-y class="todo-list">
      <view v-for="item in filteredTodos" :key="item.id" class="todo-card" @longpress="handleDelete(item.id)">
        <view class="todo-header">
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
            <text class="tag assignee" v-if="item.assignee">负责人: {{ item.assignee.nickname }}</text>
            <text class="tag creator" v-else>创建人: {{ item.creator?.nickname }}</text>
          </view>
          <view class="due-date" v-if="item.dueDate">
            <uni-icons type="calendar" size="14" color="#999"></uni-icons>
            <text>{{ item.dueDate }}</text>
          </view>
        </view>
      </view>

      <view v-if="filteredTodos.length === 0" class="empty-state">
        <text>暂无待办事项</text>
      </view>
    </scroll-view>

    <!-- Add Button -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff"></uni-icons>
    </view>

    <!-- Add Todo Popup -->
    <uni-popup ref="popup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">新建待办事项</text>
          <uni-icons type="closeempty" size="24" @click="closeDialog"></uni-icons>
        </view>

        <view class="form-item">
          <text class="label">任务名称</text>
          <input class="input" v-model="form.title" placeholder="要做什么？" />
        </view>

        <view class="form-item">
          <text class="label">详细说明</text>
          <input class="input" v-model="form.description" placeholder="选填，补充说明" />
        </view>

        <view class="form-item">
          <text class="label">负责人</text>
          <picker class="picker" @change="onMemberChange" :value="memberIndex" :range="memberOptions" range-key="label">
            <view class="uni-input">{{ memberOptions[memberIndex]?.label || '请选择负责人' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">截止日期</text>
          <picker mode="date" class="picker" @change="onDateChange">
            <view class="uni-input">{{ form.dueDate || '无期限' }}</view>
          </picker>
        </view>

        <button class="submit-btn" @click="submitForm">保存</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/utils/api';

const currentTab = ref(0);
const todos = ref([]);
const members = ref([]);
const popup = ref(null);

const memberOptions = computed(() => {
  const opts = [{ label: '无 (自己负责)', value: null }];
  members.value.forEach(m => {
    opts.push({ label: m.nickname, value: m.userId });
  });
  return opts;
});
const memberIndex = ref(0);

const form = ref({
  title: '',
  description: '',
  assigneeId: null,
  dueDate: ''
});

const filteredTodos = computed(() => {
  return todos.value.filter(t => t.status === currentTab.value);
});

const loadTodos = async () => {
  try {
    const res = await api.getTodos();
    if (res.code === 200) {
      todos.value = res.data;
    }
  } catch (error) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
};

const loadMembers = async () => {
  try {
    const res = await api.getFamilyMembers();
    if (res.code === 200) {
      members.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
};

const openAddDialog = () => {
  form.value = { title: '', description: '', assigneeId: null, dueDate: '' };
  memberIndex.value = 0;
  popup.value.open();
};

const closeDialog = () => {
  popup.value.close();
};

const onMemberChange = (e) => {
  memberIndex.value = e.detail.value;
  form.value.assigneeId = memberOptions.value[memberIndex.value].value;
};

const onDateChange = (e) => {
  form.value.dueDate = e.detail.value;
};

const submitForm = async () => {
  if (!form.value.title) {
    return uni.showToast({ title: '请输入任务名称', icon: 'none' });
  }
  
  try {
    const res = await api.createTodo(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      closeDialog();
      loadTodos();
    }
  } catch (error) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
};

const toggleStatus = async (item) => {
  const newStatus = item.status === 0 ? 1 : 0;
  try {
    const res = await api.updateTodo(item.id, { status: newStatus });
    if (res.code === 200) {
      item.status = newStatus;
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
};

const handleDelete = (id) => {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除此待办吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const res2 = await api.deleteTodo(id);
          if (res2.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadTodos();
          }
        } catch (error) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
};

onMounted(() => {
  loadTodos();
  loadMembers();
});
</script>

<style scoped>
.container {
  min-height: 100vh;
  background-color: #f5f7f6;
  display: flex;
  flex-direction: column;
}

.tabs {
  display: flex;
  background-color: #fff;
  padding: 0 40rpx;
  height: 88rpx;
  align-items: center;
  border-bottom: 1rpx solid #eee;
}

.tab-item {
  flex: 1;
  text-align: center;
  font-size: 28rpx;
  color: #666;
  position: relative;
  height: 88rpx;
  line-height: 88rpx;
}

.tab-item.active {
  color: #1fbe6b;
  font-weight: bold;
}

.tab-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 40rpx;
  height: 6rpx;
  background-color: #1fbe6b;
  border-radius: 4rpx;
}

.todo-list {
  flex: 1;
  padding: 20rpx;
  box-sizing: border-box;
}

.todo-card {
  background-color: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.todo-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.title {
  font-size: 32rpx;
  color: #333;
  font-weight: 500;
  flex: 1;
  margin-right: 20rpx;
}

.title.completed {
  text-decoration: line-through;
  color: #999;
}

.todo-body {
  margin-top: 12rpx;
}

.desc {
  font-size: 26rpx;
  color: #666;
  line-height: 1.5;
}

.todo-footer {
  margin-top: 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tags {
  display: flex;
  gap: 12rpx;
}

.tag {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  background-color: #f0f0f0;
  color: #666;
}

.tag.assignee {
  background-color: rgba(31, 190, 107, 0.1);
  color: #1fbe6b;
}

.due-date {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 24rpx;
  color: #999;
}

.empty-state {
  text-align: center;
  padding: 80rpx 0;
  color: #999;
  font-size: 28rpx;
}

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 60rpx;
  width: 100rpx;
  height: 100rpx;
  background-color: #1fbe6b;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.4);
}

.popup-content {
  padding: 40rpx;
  border-radius: 24rpx 24rpx 0 0;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 40rpx;
}

.popup-title {
  font-size: 32rpx;
  font-weight: bold;
}

.form-item {
  margin-bottom: 30rpx;
}

.form-item .label {
  display: block;
  font-size: 28rpx;
  color: #666;
  margin-bottom: 10rpx;
}

.form-item .input, .picker {
  width: 100%;
  height: 80rpx;
  background-color: #f5f7f6;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.picker {
  display: flex;
  align-items: center;
}

.submit-btn {
  background-color: #1fbe6b;
  color: white;
  border-radius: 40rpx;
  margin-top: 50rpx;
  font-size: 32rpx;
}
</style>
