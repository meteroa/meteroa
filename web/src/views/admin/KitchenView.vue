<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref<'pantry' | 'recipes'>('pantry')
const families = ref<adminApi.AdminFamilyRow[]>([])

// ── Tab 1: 食材库存 ──
const pantryList = ref<adminApi.AdminPantryRow[]>([])
const pantryTotal = ref(0)
const loadingPantry = ref(false)
const pantryQuery = reactive({
  page: 1,
  size: 20,
  familyId: undefined as number | undefined,
  category: '',
  status: 0 as number | undefined,
  keyword: '',
})

async function loadPantry() {
  loadingPantry.value = true
  try {
    const res = await adminApi.getAdminPantry({ ...pantryQuery })
    if (res.code === 200 && res.data) {
      pantryList.value = res.data.items || []
      pantryTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载食材库失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loadingPantry.value = false
  }
}

function onPantrySearch() {
  pantryQuery.page = 1
  loadPantry()
}

function onPantryPage(p: number) {
  pantryQuery.page = p
  loadPantry()
}

async function handleDeletePantry(row: adminApi.AdminPantryRow) {
  try {
    await ElMessageBox.confirm(`确定从家庭食材库删除【${row.name}】吗？`, '提示', {
      type: 'warning',
    })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAdminPantryItem(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadPantry()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch {
    ElMessage.error('操作异常')
  }
}

// ── Tab 2: 家庭食谱库 ──
const recipes = ref<adminApi.AdminRecipeRow[]>([])
const recipesTotal = ref(0)
const loadingRecipes = ref(false)
const recipesQuery = reactive({
  page: 1,
  size: 20,
  familyId: undefined as number | undefined,
  source: '',
  keyword: '',
})

async function loadRecipes() {
  loadingRecipes.value = true
  try {
    const res = await adminApi.getAdminRecipes({ ...recipesQuery })
    if (res.code === 200 && res.data) {
      recipes.value = res.data.items || []
      recipesTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载菜谱库失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loadingRecipes.value = false
  }
}

function onRecipeSearch() {
  recipesQuery.page = 1
  loadRecipes()
}

function onRecipePage(p: number) {
  recipesQuery.page = p
  loadRecipes()
}

// ── 食谱详情抽屉 ──
const recipeDrawerVisible = ref(false)
const activeRecipe = ref<adminApi.AdminRecipeRow | null>(null)

function viewRecipe(row: adminApi.AdminRecipeRow) {
  activeRecipe.value = row
  recipeDrawerVisible.value = true
}

async function handleDeleteRecipe(row: adminApi.AdminRecipeRow) {
  try {
    await ElMessageBox.confirm(`确定从家庭菜谱库移除【${row.title}】吗？`, '提示', {
      type: 'warning',
    })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAdminRecipe(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadRecipes()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch {
    ElMessage.error('操作异常')
  }
}

async function loadFamilies() {
  const res = await adminApi.getFamilies({ page: 1, size: 200 })
  if (res.code === 200 && res.data) {
    families.value = res.data.items || []
  }
}

function formatStorage(type: string) {
  if (type === 'frozen') return '冷冻'
  if (type === 'room') return '常温'
  return '冷藏'
}

function formatCategory(c: string) {
  const map: Record<string, string> = {
    vegetable: '蔬菜',
    meat: '肉禽',
    seafood: '水产',
    dairy: '蛋奶',
    fruit: '水果',
    seasoning: '调料',
    staple: '主食',
  }
  return map[c] || '其他'
}

onMounted(() => {
  loadPantry()
  loadRecipes()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶栏与 Tab 切换 -->
    <div class="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
      <div>
        <h2 class="text-base font-bold text-slate-800 flex items-center gap-2">
          <span>🍳</span> 灵感厨房管理
        </h2>
        <p class="text-xs text-slate-500 mt-1">
          掌握全家庭冰箱厨房食材库存、临期食品保质期预警健康度，审查由 AI 定制的专属智能食谱与消耗闭环。
        </p>
      </div>

      <el-radio-group v-model="activeTab" size="default">
        <el-radio-button value="pantry">食材库存总览 ({{ pantryTotal }})</el-radio-button>
        <el-radio-button value="recipes">家庭食谱库 ({{ recipesTotal }})</el-radio-button>
      </el-radio-group>
    </div>

    <!-- TAB 1: 食材库存 -->
    <el-card v-show="activeTab === 'pantry'" shadow="never" class="border-slate-200/80">
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input
          v-model="pantryQuery.keyword"
          placeholder="搜索食材名（如牛腩、菠菜）"
          clearable
          class="w-56"
          @keyup.enter="onPantrySearch"
        />
        <el-select
          v-model="pantryQuery.familyId"
          placeholder="所属家庭"
          clearable
          class="w-44"
          @change="onPantrySearch"
        >
          <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
        <el-select
          v-model="pantryQuery.category"
          placeholder="食材品类"
          clearable
          class="w-32"
          @change="onPantrySearch"
        >
          <el-option label="全部品类" value="" />
          <el-option label="蔬菜" value="vegetable" />
          <el-option label="肉禽" value="meat" />
          <el-option label="水产" value="seafood" />
          <el-option label="蛋奶" value="dairy" />
          <el-option label="水果" value="fruit" />
          <el-option label="调料" value="seasoning" />
          <el-option label="主食" value="staple" />
        </el-select>
        <el-select
          v-model="pantryQuery.status"
          placeholder="库存状态"
          clearable
          class="w-32"
          @change="onPantrySearch"
        >
          <el-option label="全部状态" :value="undefined" />
          <el-option label="在库" :value="0" />
          <el-option label="已用完" :value="1" />
        </el-select>
        <el-button type="primary" @click="onPantrySearch">查询</el-button>
      </div>

      <el-table :data="pantryList" v-loading="loadingPantry" border stripe>
        <el-table-column prop="name" label="食材名称" min-width="140" font-weight="bold" />
        <el-table-column label="品类" width="90">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ formatCategory(row.category) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="当前存量" width="100">
          <template #default="{ row }">
            <span class="font-semibold">{{ row.quantity }} {{ row.unit }}</span>
          </template>
        </el-table-column>
        <el-table-column label="存放方式" width="90">
          <template #default="{ row }">
            <span class="text-xs text-slate-600">{{ formatStorage(row.storageType) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="purchaseDate" label="购入日期" width="110" />
        <el-table-column prop="expireDate" label="到期日期" width="110" />
        <el-table-column label="保质预警" width="130" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.urgency === 'expired'" type="info" size="small">已过期</el-tag>
            <el-tag v-else-if="row.urgency === 'urgent'" type="danger" size="small">🔴 剩 {{ row.daysLeft }} 天</el-tag>
            <el-tag v-else-if="row.urgency === 'warning'" type="warning" size="small">🟡 剩 {{ row.daysLeft }} 天</el-tag>
            <el-tag v-else type="success" size="small">🟢 剩 {{ row.daysLeft }} 天</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="familyName" label="家庭" width="120" />
        <el-table-column prop="userName" label="登记人" width="110" />
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="danger" @click="handleDeletePantry(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="pantryQuery.page"
          :page-size="pantryQuery.size"
          :total="pantryTotal"
          @current-change="onPantryPage"
        />
      </div>
    </el-card>

    <!-- TAB 2: 家庭食谱库 -->
    <el-card v-show="activeTab === 'recipes'" shadow="never" class="border-slate-200/80">
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input
          v-model="recipesQuery.keyword"
          placeholder="搜索菜品名称"
          clearable
          class="w-56"
          @keyup.enter="onRecipeSearch"
        />
        <el-select
          v-model="recipesQuery.familyId"
          placeholder="所属家庭"
          clearable
          class="w-44"
          @change="onRecipeSearch"
        >
          <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
        <el-select
          v-model="recipesQuery.source"
          placeholder="来源"
          clearable
          class="w-32"
          @change="onRecipeSearch"
        >
          <el-option label="全部来源" value="" />
          <el-option label="AI 智能生成" value="ai" />
          <el-option label="手工录入" value="manual" />
        </el-select>
        <el-button type="primary" @click="onRecipeSearch">查询</el-button>
      </div>

      <el-table :data="recipes" v-loading="loadingRecipes" border stripe>
        <el-table-column prop="title" label="菜品名称" min-width="160" font-weight="bold" />
        <el-table-column label="来源" width="100">
          <template #default="{ row }">
            <el-tag :type="row.source === 'ai' ? 'warning' : 'info'" size="small">
              {{ row.source === 'ai' ? '🤖 AI 大厨' : '✍️ 手工' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="cookingTime" label="耗时" width="100" />
        <el-table-column prop="difficulty" label="难度" width="90" />
        <el-table-column label="标签" min-width="140">
          <template #default="{ row }">
            <div class="flex flex-wrap gap-1">
              <el-tag v-for="t in row.tags" :key="t" size="small" type="success">{{ t }}</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="familyName" label="家庭" width="120" />
        <el-table-column prop="creatorName" label="创建人" width="110" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="viewRecipe(row)">配方与步骤</el-button>
            <el-button link type="danger" @click="handleDeleteRecipe(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="recipesQuery.page"
          :page-size="recipesQuery.size"
          :total="recipesTotal"
          @current-change="onRecipePage"
        />
      </div>
    </el-card>

    <!-- 食谱详情抽屉 -->
    <el-drawer v-model="recipeDrawerVisible" :title="activeRecipe?.title || '菜谱详情'" size="500px">
      <div v-if="activeRecipe" class="space-y-4 text-sm">
        <div class="flex gap-2">
          <el-tag type="info">⏱️ {{ activeRecipe.cookingTime || '25分钟' }}</el-tag>
          <el-tag type="warning">🔥 难度：{{ activeRecipe.difficulty || '简单' }}</el-tag>
          <el-tag type="success">{{ activeRecipe.source === 'ai' ? 'AI 定制' : '家庭手写' }}</el-tag>
        </div>

        <div class="border-t pt-3">
          <h4 class="font-bold text-slate-800 mb-2">所需用料清单：</h4>
          <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border">
            <div v-for="(ing, i) in activeRecipe.ingredients" :key="i" class="flex justify-between text-xs py-0.5">
              <span class="font-medium text-slate-700">{{ ing.name }}</span>
              <span class="text-slate-500">{{ ing.amount }}</span>
            </div>
          </div>
        </div>

        <div class="border-t pt-3">
          <h4 class="font-bold text-slate-800 mb-2">烹饪步骤：</h4>
          <div class="space-y-3">
            <div v-for="st in activeRecipe.steps" :key="st.step" class="flex gap-3 bg-slate-50 p-2.5 rounded-lg border text-xs">
              <div class="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold shrink-0">
                {{ st.step }}
              </div>
              <div class="leading-relaxed">
                <div v-if="st.title" class="font-bold text-slate-800 mb-0.5">{{ st.title }}</div>
                <div class="text-slate-600">{{ st.desc }}</div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="activeRecipe.tips" class="border-t pt-3 bg-emerald-50 p-3 rounded-lg border border-emerald-200 text-emerald-800 text-xs leading-relaxed">
          <span class="font-bold">👨‍🍳 大厨贴士：</span>{{ activeRecipe.tips }}
        </div>
      </div>
    </el-drawer>
  </div>
</template>
