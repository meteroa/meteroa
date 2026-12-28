<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref<'receipts' | 'items'>('receipts')

// ── Tab 1: 小票列表 ──
const receipts = ref<adminApi.AdminReceiptRow[]>([])
const receiptsTotal = ref(0)
const loadingReceipts = ref(false)
const receiptsQuery = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
  startDate: '',
  endDate: '',
})

const families = ref<adminApi.AdminFamilyRow[]>([])

async function loadReceipts() {
  loadingReceipts.value = true
  try {
    const res = await adminApi.getAdminReceipts({ ...receiptsQuery })
    if (res.code === 200 && res.data) {
      receipts.value = res.data.items || []
      receiptsTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载小票失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loadingReceipts.value = false
  }
}

async function loadFamilies() {
  const res = await adminApi.getFamilies({ page: 1, size: 200 })
  if (res.code === 200 && res.data) {
    families.value = res.data.items || []
  }
}

function onReceiptSearch() {
  receiptsQuery.page = 1
  loadReceipts()
}

function onReceiptPage(p: number) {
  receiptsQuery.page = p
  loadReceipts()
}

// ── 查看小票明细弹窗 ──
const detailVisible = ref(false)
const currentReceipt = ref<adminApi.AdminReceiptRow | null>(null)
const loadingDetail = ref(false)

async function viewDetail(row: adminApi.AdminReceiptRow) {
  detailVisible.value = true
  loadingDetail.value = true
  try {
    const res = await adminApi.getAdminReceiptDetail(row.id)
    if (res.code === 200 && res.data) {
      currentReceipt.value = res.data
    } else {
      ElMessage.error(res.msg || '加载明细失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loadingDetail.value = false
  }
}

async function handleDeleteReceipt(row: adminApi.AdminReceiptRow) {
  try {
    await ElMessageBox.confirm(`确定删除小票凭证【${row.storeName} - ¥${row.totalAmount}】及其所有明细吗？`, '警告', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAdminReceipt(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadReceipts()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch {
    ElMessage.error('操作异常')
  }
}

// ── Tab 2: 商品比价大盘 ──
const items = ref<adminApi.AdminReceiptItem[]>([])
const itemsTotal = ref(0)
const loadingItems = ref(false)
const itemsQuery = reactive({
  page: 1,
  size: 20,
  keyword: '',
})

async function loadItems() {
  loadingItems.value = true
  try {
    const res = await adminApi.getAdminReceiptItems({ ...itemsQuery })
    if (res.code === 200 && res.data) {
      items.value = res.data.items || []
      itemsTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载比价大盘失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loadingItems.value = false
  }
}

function onItemSearch() {
  itemsQuery.page = 1
  loadItems()
}

function onItemPage(p: number) {
  itemsQuery.page = p
  loadItems()
}

onMounted(() => {
  loadReceipts()
  loadFamilies()
  loadItems()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶栏介绍与 Tab 切换 -->
    <div class="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
      <div>
        <h2 class="text-base font-bold text-slate-800 flex items-center gap-2">
          <span>🧾</span> 智惠采买管理
        </h2>
        <p class="text-xs text-slate-500 mt-1">
          监管家庭购物小票凭据归档、OCR智能明细识别，以及跨商超各商品规格与单位单价横向比价大盘。
        </p>
      </div>

      <el-radio-group v-model="activeTab" size="default">
        <el-radio-button value="receipts">小票凭据库 ({{ receiptsTotal }})</el-radio-button>
        <el-radio-button value="items">商品比价大盘 ({{ itemsTotal }})</el-radio-button>
      </el-radio-group>
    </div>

    <!-- TAB 1: 小票凭据库 -->
    <el-card v-show="activeTab === 'receipts'" shadow="never" class="border-slate-200/80">
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input
          v-model="receiptsQuery.keyword"
          placeholder="搜索商店名称（如盒马、山姆）"
          clearable
          class="w-56"
          @keyup.enter="onReceiptSearch"
        />
        <el-select
          v-model="receiptsQuery.familyId"
          placeholder="所属家庭"
          clearable
          class="w-44"
          @change="onReceiptSearch"
        >
          <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
        <el-date-picker
          v-model="receiptsQuery.startDate"
          type="date"
          placeholder="起始日期"
          value-format="YYYY-MM-DD"
          class="w-36"
        />
        <el-date-picker
          v-model="receiptsQuery.endDate"
          type="date"
          placeholder="截止日期"
          value-format="YYYY-MM-DD"
          class="w-36"
        />
        <el-button type="primary" @click="onReceiptSearch">查询</el-button>
      </div>

      <el-table :data="receipts" v-loading="loadingReceipts" border stripe>
        <el-table-column prop="storeName" label="商店超市" min-width="150" font-weight="bold" />
        <el-table-column prop="purchaseDate" label="消费日期" width="120" />
        <el-table-column label="消费金额" width="120">
          <template #default="{ row }">
            <span class="font-bold text-rose-600">¥{{ row.totalAmount }}</span>
          </template>
        </el-table-column>
        <el-table-column label="商品项数" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.itemCount }} 件</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="小票原图" width="100" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.imageUrl"
              :src="row.imageUrl"
              :preview-src-list="[row.imageUrl]"
              preview-teleported
              fit="cover"
              class="w-10 h-10 rounded-md border cursor-pointer"
            />
            <span v-else class="text-xs text-slate-400">无图片</span>
          </template>
        </el-table-column>
        <el-table-column prop="familyName" label="所属家庭" width="130" />
        <el-table-column prop="userName" label="上传人" width="120" />
        <el-table-column prop="remark" label="备注" min-width="130" show-overflow-tooltip />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="viewDetail(row)">明细</el-button>
            <el-button link type="danger" @click="handleDeleteReceipt(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="receiptsQuery.page"
          :page-size="receiptsQuery.size"
          :total="receiptsTotal"
          @current-change="onReceiptPage"
        />
      </div>
    </el-card>

    <!-- TAB 2: 商品比价大盘 -->
    <el-card v-show="activeTab === 'items'" shadow="never" class="border-slate-200/80">
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input
          v-model="itemsQuery.keyword"
          placeholder="搜索商品名、规范品名（如纯牛奶）或超市名"
          clearable
          class="w-80"
          @keyup.enter="onItemSearch"
        />
        <el-button type="primary" @click="onItemSearch">查询比价大盘</el-button>
      </div>

      <el-table :data="items" v-loading="loadingItems" border stripe>
        <el-table-column prop="name" label="商品名称" min-width="160" />
        <el-table-column prop="standardName" label="归一品名" width="120">
          <template #default="{ row }">
            <el-tag size="small" type="success">{{ row.standardName || '未分类' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="spec" label="规格" width="110" />
        <el-table-column prop="storeName" label="购买商店" min-width="130" />
        <el-table-column label="实付单价" width="110">
          <template #default="{ row }">
            <span class="font-bold text-rose-600">¥{{ row.actualPrice }}</span>
          </template>
        </el-table-column>
        <el-table-column label="折算基准单价" width="130">
          <template #default="{ row }">
            <span v-if="row.unitCost" class="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              ¥{{ row.unitCost }}
            </span>
            <span v-else class="text-xs text-slate-400">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="discountType" label="优惠类型" width="110" />
        <el-table-column prop="purchaseDate" label="购买日期" width="110" />
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="itemsQuery.page"
          :page-size="itemsQuery.size"
          :total="itemsTotal"
          @current-change="onItemPage"
        />
      </div>
    </el-card>

    <!-- 小票明细弹窗 -->
    <el-dialog v-model="detailVisible" title="🧾 小票消费商品明细" width="750px">
      <div v-if="currentReceipt" class="space-y-4" v-loading="loadingDetail">
        <div class="flex justify-between items-center bg-slate-50 p-3 rounded-lg border text-sm">
          <div>
            <span class="font-bold text-slate-800 text-base">{{ currentReceipt.storeName }}</span>
            <span class="ml-3 text-slate-500">{{ currentReceipt.purchaseDate }}</span>
          </div>
          <div class="text-base font-extrabold text-rose-600">
            总计：¥{{ currentReceipt.totalAmount }}
          </div>
        </div>

        <el-table :data="currentReceipt.items || []" border size="small">
          <el-table-column prop="name" label="商品名" min-width="140" />
          <el-table-column prop="spec" label="规格" width="100" />
          <el-table-column prop="quantity" label="数量" width="70" align="center" />
          <el-table-column prop="unitPrice" label="标价" width="80" />
          <el-table-column prop="actualPrice" label="实付" width="90">
            <template #default="{ row }">
              <span class="font-bold text-rose-600">¥{{ row.actualPrice }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="discountType" label="优惠" width="90" />
          <el-table-column prop="unitCost" label="折算单价" width="100" />
        </el-table>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>
