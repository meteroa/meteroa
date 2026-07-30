<template>
  <FHInputModal
    v-model:visible="showEditor"
    title="新建待办"
    confirm-text="创建任务"
    @confirm="submitForm"
    @close="onClose"
    @cancel="onClose"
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
      <FHMentionTextarea v-model="form.description" placeholder="💡 提示：输入 @ 符号可以插入实体" />
    </view>
    
    <!-- Priority: 4 columns, smaller -->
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
        :cols="4"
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
        <FHWheelDatePicker v-model="form.dueDate" placeholder="选择截止日期" />
      </view>
    </view>
    
    <!-- Reminder Frequency -->
    <view class="form-row">
      <view class="form-group" style="flex: 2;">
        <text class="form-label">⏰ 提醒频次</text>
        <picker @change="onReminderChange" :value="reminderIndex" :range="reminderOptions" range-key="label">
          <view class="form-picker">{{ reminderOptions[reminderIndex]?.label }}</view>
        </picker>
      </view>
      <view class="form-group" style="flex: 1;" v-if="needsTimeNode">
        <text class="form-label">具体时间</text>
        <picker mode="time" @change="onReminderTimeNodeChange" :value="reminderTimeNode">
          <view class="form-picker">{{ reminderTimeNode || '选择时间' }}</view>
        </picker>
      </view>
    </view>
    
  </FHInputModal>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import FHInputModal from "../FHInputModal.vue";
import FHPickerGrid from "../FHPickerGrid.vue";
import FHWheelDatePicker from "../FHWheelDatePicker.vue";
import FHMentionTextarea from "../FHMentionTextarea.vue";
import FHEntitySelector from "../FHEntitySelector.vue";

const props = defineProps({
  visible: { type: Boolean, default: false }
});

const emit = defineEmits(['update:visible', 'success']);

const showEditor = ref(props.visible);

const assigneeIndex = ref(0);
const members = ref<any[]>([]);

const form = ref({
  title: "",
  description: "",
  assigneeId: null as number | null,
  dueDate: "",
  priority: 0,
  entityIds: [] as number[],
  reminderTime: null as string | null
});

const reminderOptions = [
  { value: null, label: '不提醒' },
  { value: 'daily', label: '每天一次' },
  { value: 'weekly', label: '每周一次' },
  { value: 'before_6h', label: '截止前6小时一次' },
  { value: 'before_24h', label: '截止前24小时一次' }
];
const reminderIndex = ref(0);
const reminderTimeNode = ref('09:00'); // 默认上午9点

const needsTimeNode = computed(() => {
  const val = reminderOptions[reminderIndex.value].value;
  return val === 'daily' || val === 'weekly';
});

const memberOptions = computed(() => {
  const opts: any[] = [{ value: null, label: "不分配 (自己负责)" }];
  members.value.forEach((m: any) => {
    const user = m.user || m;
    if (user?.id || m.userId) opts.push({ value: user.id || m.userId, label: user.nickname || m.nickname || "家庭成员" });
  });
  return opts;
});

watch(() => props.visible, (val) => {
  showEditor.value = val;
  if (val) {
    resetForm();
    if (members.value.length === 0) {
      loadMembers();
    }
  }
});

watch(showEditor, (val) => {
  emit('update:visible', val);
});

function onClose() {
  showEditor.value = false;
}

function resetForm() {
  assigneeIndex.value = 0;
  reminderIndex.value = 0;
  form.value = { title: "", description: "", assigneeId: null, dueDate: "", priority: 0, entityIds: [], reminderTime: null };
}

async function loadMembers() {
  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) {
      members.value = res.data.members || [];
    }
  } catch { /* ignore */ }
}

function onAssigneeChange(e: any) {
  assigneeIndex.value = e.detail.value;
  form.value.assigneeId = memberOptions.value[assigneeIndex.value].value;
}

function onReminderChange(e: any) {
  reminderIndex.value = e.detail.value;
  updateReminderPayload();
}

function onReminderTimeNodeChange(e: any) {
  reminderTimeNode.value = e.detail.value;
  updateReminderPayload();
}

function updateReminderPayload() {
  const val = reminderOptions[reminderIndex.value].value;
  if (!val) {
    form.value.reminderTime = null;
  } else if (val === 'daily' || val === 'weekly') {
    form.value.reminderTime = `${val}_${reminderTimeNode.value}`;
  } else {
    form.value.reminderTime = val;
  }
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入标题", icon: "none" }); return; }
  
  try {
    uni.showLoading({ title: '保存中' });
    const payload = {
      ...form.value,
      title: form.value.title.trim(),
      dueDate: form.value.dueDate || null,
      reminderTime: form.value.reminderTime
    };
    
    const res = await api.createTodo(payload);
    uni.hideLoading();
    if (res.code === 200) {
      uni.showToast({ title: "创建成功", icon: "success" });
      emit('success');
      showEditor.value = false;
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch { 
    uni.hideLoading();
    uni.showToast({ title: "网络异常", icon: "none" }); 
  }
}

onMounted(() => {
  loadMembers();
});
</script>

<style scoped>
:deep(.picker-grid) {
  gap: 12rpx !important;
}
:deep(.picker-option) {
  padding: 12rpx 8rpx !important;
  min-height: 64rpx !important;
  border-radius: 16rpx !important;
}
:deep(.picker-emoji) {
  font-size: 28rpx !important;
}
:deep(.picker-label) {
  font-size: 24rpx !important;
}
</style>
