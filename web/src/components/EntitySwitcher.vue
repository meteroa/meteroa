<script setup lang="ts">
import { ref } from 'vue'
import type { EntityType } from '@/api/types'
import { ENTITY_TYPE_LABELS, ENTITY_TYPE_ICONS } from '@/api/types'

const props = defineProps<{
  modelValue: EntityType | ''
}>()

const emit = defineEmits<{
  'update:modelValue': [value: EntityType | '']
}>()

const options: { value: EntityType | ''; label: string }[] = [
  { value: '', label: '全家' },
  ...Object.entries(ENTITY_TYPE_LABELS).map(([k, v]) => ({
    value: k as EntityType,
    label: ENTITY_TYPE_ICONS[k as EntityType] + ' ' + v,
  })),
]

function select(val: EntityType | '') {
  emit('update:modelValue', val)
}
</script>

<template>
  <div class="flex flex-wrap gap-1.5">
    <button
      v-for="opt in options"
      :key="opt.value"
      class="rounded-full px-3 py-1 text-xs font-medium transition"
      :class="modelValue === opt.value
        ? 'bg-[#1fbe6b] text-white'
        : 'bg-gray-100 text-[#5f6368] hover:bg-gray-200'"
      @click="select(opt.value)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>