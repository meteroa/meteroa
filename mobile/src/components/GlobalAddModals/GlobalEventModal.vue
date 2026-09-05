<template>
  <FHInputModal
    v-model:visible="showForm"
    title="新建事件"
    @confirm="submitForm"
    @close="onClose"
    @cancel="onClose"
  >
    <!-- Title input: use standard .form-input to match textarea width perfectly -->
    <view class="form-group">
      <text class="form-label">标题 *</text>
      <input class="form-input" v-model="form.title" placeholder="发生了什么？" />
    </view>

    <!-- Content input -->
    <view class="form-group">
      <text class="form-label">描述说明</text>
      <!-- We set :show-border="true" so it renders an outer box with border,
           and the textarea inside will have no-border !important, keeping exactly ONE border, matching Title width -->
      <FHMentionTextarea v-model="form.content" placeholder="输入@符号可以插入实体" :show-border="true" height="160rpx" />
    </view>

    <!-- Date picker -->
    <view class="form-group">
      <text class="form-label">事件日期 *</text>
      <FHWheelDatePicker v-model="form.logDate" placeholder="请选择事件日期" />
    </view>

    <!-- Multi-Select Entities Picker -->
    <view class="form-group">
      <text class="form-label">🏷️ 关联实体（可多选）</text>
      <FHEntitySelector v-model="selectedEntityIds" />
    </view>

  </FHInputModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { api } from '../../utils/api';
import FHInputModal from "../FHInputModal.vue";
import FHWheelDatePicker from "../FHWheelDatePicker.vue";
import FHMentionTextarea from "../FHMentionTextarea.vue";
import FHEntitySelector from "../FHEntitySelector.vue";

const props = defineProps({
  visible: { type: Boolean, default: false }
});

const emit = defineEmits(['update:visible', 'success']);

const showForm = ref(props.visible);

const form = ref({
  title: '',
  content: '',
  logDate: new Date().toISOString().substring(0, 10),
});

const selectedEntityIds = ref<number[]>([]);

watch(() => props.visible, (val) => {
  showForm.value = val;
  if (val) {
    resetForm();
  }
});

watch(showForm, (val) => {
  emit('update:visible', val);
});

function onClose() {
  showForm.value = false;
}

function resetForm() {
  form.value = {
    title: '',
    content: '',
    logDate: new Date().toISOString().substring(0, 10),
  };
  selectedEntityIds.value = [];
}

async function submitForm() {
  if (!form.value.title.trim()) {
    uni.showToast({ title: '请输入标题', icon: 'none' });
    return;
  }
  if (!form.value.logDate) {
    uni.showToast({ title: '请选择日期', icon: 'none' });
    return;
  }

  uni.showLoading({ title: '保存中...' });
  try {
    const res = await api.createFamilyLog({
      title: form.value.title.trim(),
      content: form.value.content.trim(),
      logDate: form.value.logDate,
      logType: 'general',
      relatedIds: selectedEntityIds.value,
    });
    uni.hideLoading();
    if (res.code === 200) {
      uni.showToast({ title: '保存成功', icon: 'success' });
      emit('success');
      showForm.value = false;
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.hideLoading();
    uni.showToast({ title: '网络异常', icon: 'none' });
  }
}
</script>
