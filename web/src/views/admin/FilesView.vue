<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api$/, '')

function getImgUrl(path?: string) {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${apiBase}${path.startsWith('/') ? '' : '/'}${path}`
}

function isImage(url?: string) {
  if (!url) return false
  return /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(url)
}

const rows = ref<adminApi.AdminFileRow[]>([])
const families = ref<adminApi.AdminFamilyRow[]>([])
const users = ref<adminApi.AdminUserRow[]>([])
const total = ref(0)
const loading = ref(false)

const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  category: '',
  familyId: undefined as number | undefined,
})

const categoryLabels: Record<string, string> = {
  id_card: '身份户籍',
  contract: '合同契约',
  insurance: '保险保障',
  education: '学业证书',
  health: '医疗健康',
  other: '其他文件',
}

const categoryColors: Record<string, string> = {
  id_card: 'primary',
  contract: 'success',
  insurance: 'warning',
  education: 'info',
  health: 'danger',
  other: '',
}

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getFiles({ ...query })
    if (res.code === 200 && res.data) {
      rows.value = res.data.items || []
      total.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

async function loadSelectors() {
  try {
    const [fRes, uRes] = await Promise.all([
      adminApi.getFamilies({ page: 1, size: 200 }),
      adminApi.getUsers({ page: 1, size: 200 }),
    ])
    if (fRes.code === 200) families.value = fRes.data?.items || []
    if (uRes.code === 200) users.value = uRes.data?.items || []
  } catch {
    /* ignore */
  }
}

function onSearch() {
  query.page = 1
  load()
}

function resetQuery() {
  query.familyId = undefined
  query.category = ''
  query.keyword = ''
  query.page = 1
  load()
}

function onPage(p: number) {
  query.page = p
  load()
}

const selectedRows = ref<adminApi.AdminFileRow[]>([])
function handleSelectionChange(val: adminApi.AdminFileRow[]) {
  selectedRows.value = val
}

// ── 到期计算 ──
function getExpiryStatus(expiryDate?: string) {
  if (!expiryDate) return { text: '永久有效', type: 'info', status: 'permanent' }
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const target = new Date(expiryDate)
  target.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) {
    return { text: `已逾期 ${Math.abs(diffDays)} 天`, type: 'danger', status: 'expired' }
  } else if (diffDays === 0) {
    return { text: '今日到期', type: 'danger', status: 'today' }
  } else if (diffDays <= 30) {
    return { text: `即将到期 (${diffDays}天)`, type: 'warning', status: 'urgent' }
  }
  return { text: `${expiryDate} (${diffDays}天)`, type: 'success', status: 'valid' }
}

// ── 编辑 ──
const editDialogVisible = ref(false)
const editingId = ref<number | null>(null)
const editForm = reactive({
  name: '',
  category: 'other',
  remark: '',
  expiryDate: '',
  isPrivate: 0,
})

function openEdit(row: adminApi.AdminFileRow) {
  editingId.value = row.id
  Object.assign(editForm, {
    name: row.name,
    category: row.category,
    remark: row.remark || '',
    expiryDate: row.expiryDate || '',
    isPrivate: row.isPrivate,
  })
  editDialogVisible.value = true
}

async function saveEdit() {
  if (!editForm.name.trim()) {
    ElMessage.warning('请输入文件名称')
    return
  }
  try {
    const res = await adminApi.updateFile(editingId.value!, {
      name: editForm.name,
      category: editForm.category,
      remark: editForm.remark,
      expiryDate: editForm.expiryDate,
      isPrivate: editForm.isPrivate,
    })
    if (res.code === 200) {
      ElMessage.success('已保存修改')
      editDialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 新增/上传 ──
const createDialogVisible = ref(false)
const uploading = ref(false)
const createForm = reactive({
  familyId: undefined as number | undefined,
  userId: undefined as number | undefined,
  name: '',
  category: 'id_card',
  fileUrl: '',
  fileType: '',
  fileSize: 0,
  remark: '',
  expiryDate: '',
  isPrivate: 0,
})

function openCreate() {
  Object.assign(createForm, {
    familyId: families.value[0]?.id || undefined,
    userId: undefined,
    name: '',
    category: 'id_card',
    fileUrl: '',
    fileType: '',
    fileSize: 0,
    remark: '',
    expiryDate: '',
    isPrivate: 0,
  })
  createDialogVisible.value = true
}

async function handleFileUpload(file: File) {
  uploading.value = true
  try {
    const res = await adminApi.uploadAdminFile(file)
    if (res.code === 200 && res.data) {
      // 后端 /admin/upload 返回字段: { url, filename, originalName, size, mimeType }
      createForm.fileUrl = res.data.url
      createForm.fileSize = res.data.size || 0
      createForm.fileType = res.data.mimeType || ''
      if (!createForm.name) {
        createForm.name = (res.data.originalName || '').replace(/\.[^/.]+$/, '')
      }
      ElMessage.success('文件上传成功')
    } else {
      ElMessage.error(res.msg || '上传失败')
    }
  } catch {
    ElMessage.error('上传出错')
  } finally {
    uploading.value = false
  }
  return false
}

async function saveCreate() {
  if (!createForm.familyId) {
    ElMessage.warning('请选择所属家庭')
    return
  }
  if (!createForm.name.trim()) {
    ElMessage.warning('请输入证件/文件名称')
    return
  }
  if (!createForm.fileUrl) {
    ElMessage.warning('请先上传附件或证件文件')
    return
  }
  try {
    const res = await adminApi.createFile({
      familyId: createForm.familyId,
      name: createForm.name,
      category: createForm.category,
      fileUrl: createForm.fileUrl,
      size: createForm.fileSize,
      remark: createForm.remark,
      expiryDate: createForm.expiryDate,
      isPrivate: createForm.isPrivate,
    })
    if (res.code === 200) {
      ElMessage.success('新增证件文件成功')
      createDialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '创建失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleDelete(row: adminApi.AdminFileRow) {
  try {
    // 先做引用预检（排除自身记录，避免"自己引用自己"误报为共享文件）
    let tip = `确定删除证件文件「${row.name}」吗？`
    if (row.fileUrl) {
      try {
        const refRes = await adminApi.checkFileReferences(row.fileUrl, 'FamilyFile', row.id)
        const refs = refRes.code === 200 && refRes.data ? refRes.data.references : []
        if (refs && refs.length > 0) {
          tip += `\n\n【注意】检测到该实体物理文件还被以下其他业务引用（${refs.map((r: any) => `${r.table}: ${r.name}`).join('、')}）。删除后记录将被移除，但物理文件将安全保留，不影响其他数据。`
        } else {
          tip += '\n\n【提示】该物理文件仅归当前记录专属使用，删除后将同时清理服务器磁盘空间。'
        }
      } catch {
        /* ignore check error */
      }
    }
    await ElMessageBox.confirm(tip, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
    const res = await adminApi.deleteFile(row.id)
    if (res.code === 200) {
      ElMessage.success(res.data?.fileMessage || '已删除')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${ids.length} 个文件吗？\n系统将自动检测物理文件关联状态：仅当文件无其他关联时清理服务器磁盘空间，若仍被其他记录引用则安全保留。`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '批量删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteFiles(ids)
    if (res.code === 200 && res.data) {
      // 后端返回: { success, deletedCount, cleanedFilesCount, retainedFiles }
      const { deletedCount, cleanedFilesCount, retainedFiles } = res.data
      let msg = `已批量删除 ${deletedCount} 条文件记录，清理磁盘实体文件 ${cleanedFilesCount} 个`
      if (retainedFiles && retainedFiles.length > 0) {
        msg += `，另有 ${retainedFiles.length} 个文件因被其他数据引用已安全保留`
      }
      ElMessage.success(msg)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

function openExternal(url?: string) {
  if (!url) return
  window.open(getImgUrl(url), '_blank')
}

onMounted(() => {
  load()
  loadSelectors()
})
</script>

<template>
  <div class="space-y-4">
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-44"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-select v-model="query.category" placeholder="全部分类" clearable class="w-36" @change="onSearch">
            <el-option v-for="(l, k) in categoryLabels" :key="k" :label="l" :value="k" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索证件/文件名称"
            clearable
            class="w-60"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="success" @click="openCreate">+ 上传证件/文件</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column label="预览" width="80" align="center">
          <template #default="{ row }">
            <template v-if="isImage(row.fileUrl)">
              <el-image
                :src="getImgUrl(row.fileUrl)"
                :preview-src-list="[getImgUrl(row.fileUrl)]"
                preview-teleported
                fit="cover"
                class="w-10 h-10 rounded border border-slate-200 cursor-pointer object-cover shadow-xs"
              />
            </template>
            <template v-else>
              <div
                class="w-10 h-10 rounded bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer hover:bg-slate-200"
                @click="openExternal(row.fileUrl)"
                title="打开附件"
              >
                <span class="text-xs font-mono font-semibold">FILE</span>
              </div>
            </template>
          </template>
        </el-table-column>

        <el-table-column prop="name" label="证件/文件名称" min-width="160">
          <template #default="{ row }">
            <div class="font-medium text-slate-800">{{ row.name }}</div>
            <div v-if="row.remark" class="text-xs text-slate-400 truncate max-w-xs">{{ row.remark }}</div>
          </template>
        </el-table-column>

        <el-table-column label="分类" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="(categoryColors[row.category] as any) || ''">
              {{ categoryLabels[row.category] || row.category }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="到期状态" min-width="150">
          <template #default="{ row }">
            <div class="flex items-center gap-1.5">
              <el-tag size="small" :type="getExpiryStatus(row.expiryDate).type as any">
                {{ getExpiryStatus(row.expiryDate).text }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="隐私状态" width="110">
          <template #default="{ row }">
            <el-tag :type="row.isPrivate === 1 ? 'warning' : 'success'" size="small">
              {{ row.isPrivate === 1 ? '私密' : '家庭共享' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="familyName" label="所属家庭" width="130" />

        <el-table-column prop="fileUrl" label="存储文件" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <el-link
              v-if="row.fileUrl"
              type="primary"
              :underline="false"
              class="text-xs font-mono"
              @click="openExternal(row.fileUrl)"
            >
              {{ row.fileUrl }}
            </el-link>
            <span v-else class="text-xs text-slate-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.size"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="(sz: number) => { query.size = sz; query.page = 1; load() }"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <!-- 新增 / 上传对话框 -->
    <el-dialog v-model="createDialogVisible" title="上传家庭证件 / 文件" width="520px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="所属家庭" required>
          <el-select v-model="createForm.familyId" placeholder="请选择家庭" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="关联成员">
          <el-select v-model="createForm.userId" placeholder="可选特定成员" clearable class="w-full">
            <el-option v-for="u in users" :key="u.id" :label="`${u.nickname} (${u.phone})`" :value="u.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="证件文件" required>
          <div class="w-full space-y-2">
            <el-upload
              class="upload-demo"
              action=""
              :show-file-list="false"
              :before-upload="handleFileUpload"
            >
              <el-button type="primary" plain :loading="uploading">
                {{ createForm.fileUrl ? '更换文件' : '选择并上传证件/附件' }}
              </el-button>
            </el-upload>
            <div v-if="createForm.fileUrl" class="flex items-center gap-2 p-2 bg-emerald-50 rounded border border-emerald-200">
              <span class="text-xs text-emerald-800 font-mono truncate flex-1">{{ createForm.fileUrl }}</span>
              <el-button link type="primary" size="small" @click="openExternal(createForm.fileUrl)">预览</el-button>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="证件名称" required>
          <el-input v-model="createForm.name" placeholder="例如：房屋不动产权证 / 护照 / 结婚证" />
        </el-form-item>

        <el-form-item label="分类" required>
          <el-select v-model="createForm.category" class="w-full">
            <el-option v-for="(l, k) in categoryLabels" :key="k" :label="l" :value="k" />
          </el-select>
        </el-form-item>

        <el-form-item label="到期日期">
          <el-date-picker
            v-model="createForm.expiryDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="留空表示永久有效"
            class="w-full"
          />
        </el-form-item>

        <el-form-item label="备注说明">
          <el-input v-model="createForm.remark" type="textarea" :rows="2" placeholder="存放位置、编号或注意事项" />
        </el-form-item>

        <el-form-item label="公开范围">
          <el-switch
            :model-value="createForm.isPrivate === 0"
            active-text="公开给家庭"
            inactive-text="仅本人可见(私密)"
            @change="(v: any) => createForm.isPrivate = v ? 0 : 1"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveCreate">提交上传</el-button>
      </template>
    </el-dialog>

    <!-- 编辑对话框 -->
    <el-dialog v-model="editDialogVisible" title="编辑证件属性" width="480px">
      <el-form label-width="90px">
        <el-form-item label="证件名称" required>
          <el-input v-model="editForm.name" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="editForm.category" class="w-full">
            <el-option v-for="(l, k) in categoryLabels" :key="k" :label="l" :value="k" />
          </el-select>
        </el-form-item>
        <el-form-item label="到期日期">
          <el-date-picker
            v-model="editForm.expiryDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="留空表示永久有效"
            class="w-full"
          />
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="editForm.remark" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="公开范围">
          <el-switch
            :model-value="editForm.isPrivate === 0"
            active-text="公开给家庭"
            inactive-text="仅个人可见(私密)"
            @change="(v: any) => editForm.isPrivate = v ? 0 : 1"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
