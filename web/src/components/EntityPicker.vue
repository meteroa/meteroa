<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { getEntities } from '@/api/entity'
import { getEntityTree } from '@/api/entity'
import type { Entity, EntityTreeNode, EntityType } from '@/api/types'
import { ENTITY_TYPE_LABELS, ENTITY_TYPE_ICONS } from '@/api/types'

const props = defineProps<{
  modelValue: number | null
  filterType?: EntityType
  placeholder?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
}>()

const open = ref(false)
const tree = ref<EntityTreeNode[]>([])
const selectedName = ref('')

async function loadTree() {
  try {
    const res = await getEntityTree(props.filterType)
    if ((res.data as any).code === 200) {
      tree.value = (res.data as any).data || []
    }
  } catch {
    // silent
  }
}

function selectNode(id: number, name: string) {
  emit('update:modelValue', id)
  selectedName.value = name
  open.value = false
}

function clear() {
  emit('update:modelValue', null)
  selectedName.value = ''
  open.value = false
}

onMounted(() => {
  loadTree()
  // If modelValue exists, find name
  if (props.modelValue) {
    findName(tree.value, props.modelValue)
  }
})

function findName(nodes: EntityTreeNode[], targetId: number): boolean {
  for (const node of nodes) {
    if (node.id === targetId) {
      selectedName.value = node.name
      return true
    }
    if (node.children && findName(node.children, targetId)) return true
  }
  return false
}

watch(() => props.modelValue, (val) => {
  if (!val) {
    selectedName.value = ''
  }
})
</script>

<template>
  <div class="relative">
    <!-- Trigger -->
    <div
      class="w-full border border-gray-200 rounded-lg px-3 py-2 cursor-pointer flex items-center justify-between hover:border-[#1fbe6b] transition"
      :class="{ 'ring-2 ring-[#1fbe6b]/20 border-[#1fbe6b]': open }"
      @click="open = !open"
    >
      <span v-if="modelValue" class="text-[#000]">{{ selectedName }}</span>
      <span v-else class="text-[#8f9499]">{{ placeholder || '选择实体' }}</span>
      <span class="text-[#8f9499] text-sm">{{ open ? '▲' : '▼' }}</span>
    </div>

    <!-- Dropdown -->
    <div v-if="open" class="absolute z-50 mt-1 w-full bg-white rounded-lg shadow-lg border border-gray-100 max-h-64 overflow-y-auto">
      <div class="p-2">
        <button
          class="w-full text-left px-3 py-2 rounded-md text-sm text-[#5f6368] hover:bg-gray-100 transition"
          @click="clear"
        >
          不选择
        </button>
        <template v-for="node in tree" :key="node.id">
          <button
            class="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-[#1fbe6b]/10 transition flex items-center gap-2"
            :class="{ 'bg-[#1fbe6b]/10 text-[#1fbe6b]': modelValue === node.id }"
            @click="selectNode(node.id, node.name)"
          >
            <span>{{ ENTITY_TYPE_ICONS[node.type] || '📋' }}</span>
            <span>{{ node.name }}</span>
          </button>
          <!-- Children level 1 -->
          <button
            v-for="child in node.children || []"
            :key="child.id"
            class="w-full text-left pl-8 pr-3 py-1.5 rounded-md text-sm hover:bg-[#1fbe6b]/10 transition flex items-center gap-2"
            :class="{ 'bg-[#1fbe6b]/10 text-[#1fbe6b]': modelValue === child.id }"
            @click="selectNode(child.id, child.name)"
          >
            <span>{{ ENTITY_TYPE_ICONS[child.type] || '📋' }}</span>
            <span>{{ child.name }}</span>
          </button>
        </template>
      </div>
    </div>

    <!-- Click outside to close -->
    <div v-if="open" class="fixed inset-0 z-40" @click="open = false" />
  </div>
</template>