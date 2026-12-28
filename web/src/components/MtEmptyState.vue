<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import MtIcon from '@/components/MtIcon.vue'

export type EmptyStateType = 'empty' | 'search' | 'filter' | 'error'

const props = withDefaults(
  defineProps<{
    type?: EmptyStateType
    title?: string
    description?: string
    actionText?: string
  }>(),
  {
    type: 'empty',
  }
)

const emit = defineEmits<{
  (e: 'action'): void
}>()

const attrs = useAttrs()
const hasActionHandler = computed(() => typeof attrs.onAction === 'function')

const DEFAULTS: Record<EmptyStateType, { icon: string; title: string; description: string; tone: string }> = {
  empty: {
    icon: 'inbox',
    title: '暂无数据',
    description: '当前还没有相关记录',
    tone: 'tone-neutral',
  },
  search: {
    icon: 'search',
    title: '未找到匹配结果',
    description: '尝试更换关键词或缩短搜索词',
    tone: 'tone-info',
  },
  filter: {
    icon: 'filter',
    title: '当前筛选条件下无数据',
    description: '可以调整或清空筛选条件后重新查看',
    tone: 'tone-warn',
  },
  error: {
    icon: 'alertCircle',
    title: '数据加载失败',
    description: '服务暂时不可用或网络异常，请稍后重试',
    tone: 'tone-danger',
  },
}

const meta = computed(() => DEFAULTS[props.type] || DEFAULTS.empty)
const showAction = computed(() => Boolean(props.actionText) && hasActionHandler.value)
</script>

<template>
  <div class="mt-empty-state" role="status">
    <div class="mt-empty-icon" :class="meta.tone">
      <MtIcon :name="meta.icon" :size="24" />
    </div>
    <div class="mt-empty-title">{{ title || meta.title }}</div>
    <div class="mt-empty-desc">{{ description || meta.description }}</div>
    <el-button
      v-if="showAction"
      type="primary"
      plain
      size="small"
      class="mt-3"
      @click="emit('action')"
    >
      {{ actionText }}
    </el-button>
  </div>
</template>

<style scoped>
.mt-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 36px 20px;
  text-align: center;
}
.mt-empty-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}
.tone-neutral {
  background: var(--mt-bg-subtle);
  color: var(--mt-text-tertiary);
}
.tone-info {
  background: var(--mt-info-soft);
  color: var(--mt-info);
}
.tone-warn {
  background: var(--mt-warning-soft);
  color: var(--mt-warning);
}
.tone-danger {
  background: var(--mt-danger-soft);
  color: var(--mt-danger);
}
.mt-empty-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--mt-text-primary);
}
.mt-empty-desc {
  font-size: 12.5px;
  margin-top: 4px;
  color: var(--mt-text-tertiary);
}
</style>
