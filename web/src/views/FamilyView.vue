<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useFamilyStore } from '@/stores/family'
import { request } from '@/api/client'
import { useToast } from '@/composables/toast'

const family = useFamilyStore()
const toast = useToast()

const loading = ref(false)
const showCreateForm = ref(false)
const showJoinForm = ref(false)
const newFamilyName = ref('')
const inviteCode = ref('')
const errorMsg = ref('')
const successMsg = ref('')

const roleLabels: Record<number, string> = { 1: '创建者', 2: '管理员', 3: '成员' }

onMounted(async () => {
  loading.value = true
  try {
    await Promise.all([
      family.fetchCurrentFamily(),
      family.fetchMembers(),
    ])
  } finally {
    loading.value = false
  }
})

async function handleCreateFamily() {
  if (!newFamilyName.value.trim()) { errorMsg.value = '请输入家庭名称'; return }
  errorMsg.value = ''
  try {
    const res = await request<{ id: number }>('/family', 'POST', { name: newFamilyName.value })
    if (res.code === 200) {
      toast.success('创建成功')
      showCreateForm.value = false
      newFamilyName.value = ''
      await family.fetchCurrentFamily()
      await family.fetchFamilies()
      await family.fetchMembers()
    } else {
      errorMsg.value = res.msg || '创建失败'
    }
  } catch {
    errorMsg.value = '网络错误'
  }
}

async function handleJoinFamily() {
  if (!inviteCode.value.trim()) { errorMsg.value = '请输入邀请码'; return }
  errorMsg.value = ''
  try {
    const res = await request<null>('/family/join', 'POST', { inviteCode: inviteCode.value })
    if (res.code === 200) {
      toast.success('加入成功')
      showJoinForm.value = false
      inviteCode.value = ''
      await family.fetchCurrentFamily()
      await family.fetchFamilies()
      await family.fetchMembers()
    } else {
      errorMsg.value = res.msg || '加入失败'
    }
  } catch {
    errorMsg.value = '网络错误'
  }
}

async function handleRefreshInvite() {
  try {
    const res = await request<{ inviteCode: string }>('/family/invite', 'POST')
    if (res.code === 200 && res.data) {
      if (family.currentFamily) {
        family.currentFamily.inviteCode = (res.data as any).inviteCode || res.data as any
      }
      toast.success('邀请码已刷新')
    }
  } catch {
    errorMsg.value = '刷新失败'
  }
}

async function handleSwitch(familyId: number) {
  await family.switchFamily(familyId)
  await family.fetchMembers()
}
</script>

<template>
  <div class="space-y-5">
    <h1 class="text-lg font-bold text-text-primary">家庭</h1>

    <!-- Error message -->
    <div v-if="errorMsg" class="bg-danger/10 text-danger text-sm px-4 py-2 rounded-lg">{{ errorMsg }}</div>

    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>

    <template v-else>
      <!-- No family state -->
      <div v-if="!family.currentFamily" class="bg-bg-card rounded-xl p-8 border border-line text-center">
        <div class="text-3xl mb-3">👨‍👩‍👧‍👦</div>
        <div class="text-base text-text-primary font-medium mb-2">还没有家庭</div>
        <div class="text-sm text-text-muted mb-4">创建或加入一个家庭后，就可以开始使用全家功能</div>
        <div class="flex gap-3 justify-center">
          <button class="h-9 px-5 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="showCreateForm = true; showJoinForm = false; errorMsg = ''; successMsg = ''">创建家庭</button>
          <button class="h-9 px-5 border border-line text-text-primary rounded-lg text-sm hover:bg-gray-50" @click="showJoinForm = true; showCreateForm = false; errorMsg = ''; successMsg = ''">加入家庭</button>
        </div>
      </div>

      <!-- Family info -->
      <template v-else>
        <div class="bg-bg-card rounded-xl p-5 border border-line">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-base font-bold text-text-primary">{{ family.currentFamily.name }}</div>
              <div class="text-xs text-text-muted mt-1">邀请码：<span class="font-mono text-text-primary">{{ family.currentFamily.inviteCode }}</span></div>
            </div>
            <button class="text-xs text-primary hover:underline" @click="handleRefreshInvite">刷新邀请码</button>
          </div>
        </div>

        <!-- Family switcher (if multiple families) -->
        <div v-if="family.families.length > 1" class="bg-bg-card rounded-xl p-4 border border-line">
          <div class="text-xs text-text-muted mb-2">切换家庭</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="f in family.families"
              :key="f.id"
              class="px-3 py-1.5 rounded-lg text-sm border transition-colors"
              :class="f.id === family.currentFamily?.id ? 'bg-primary/10 border-primary text-primary' : 'border-line text-text-secondary hover:border-primary/30'"
              @click="handleSwitch(f.id)"
            >
              {{ f.name }}
            </button>
          </div>
        </div>

        <!-- Members -->
        <div v-if="family.members.length > 0">
          <div class="text-sm font-medium text-text-secondary mb-2">家庭成员</div>
          <div class="space-y-2">
            <div
              v-for="member in family.members"
              :key="member.id"
              class="bg-bg-card rounded-xl px-4 py-3 border border-line flex items-center justify-between"
            >
              <div>
                <div class="text-sm text-text-primary">{{ member.user?.nickname || `用户${member.userId}` }}</div>
              </div>
              <span class="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">
                {{ roleLabels[member.role] || '成员' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Action buttons -->
        <div class="flex gap-3">
          <button class="h-9 px-4 border border-line text-text-primary rounded-lg text-sm hover:bg-gray-50" @click="showCreateForm = true; showJoinForm = false; errorMsg = ''; successMsg = ''">创建新家庭</button>
          <button class="h-9 px-4 border border-line text-text-primary rounded-lg text-sm hover:bg-gray-50" @click="showJoinForm = true; showCreateForm = false; errorMsg = ''; successMsg = ''">加入家庭</button>
        </div>
      </template>

      <!-- Create family form -->
      <div v-if="showCreateForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
        <h2 class="text-sm font-bold text-text-primary">创建家庭</h2>
        <input v-model="newFamilyName" type="text" placeholder="输入家庭名称" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <div class="flex gap-2">
          <button class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleCreateFamily">创建</button>
          <button class="h-9 px-4 bg-gray-100 text-text-secondary rounded-lg text-sm hover:bg-gray-200" @click="showCreateForm = false">取消</button>
        </div>
      </div>

      <!-- Join family form -->
      <div v-if="showJoinForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
        <h2 class="text-sm font-bold text-text-primary">加入家庭</h2>
        <input v-model="inviteCode" type="text" placeholder="输入邀请码" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <div class="flex gap-2">
          <button class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleJoinFamily">加入</button>
          <button class="h-9 px-4 bg-gray-100 text-text-secondary rounded-lg text-sm hover:bg-gray-200" @click="showJoinForm = false">取消</button>
        </div>
      </div>
    </template>
  </div>
</template>