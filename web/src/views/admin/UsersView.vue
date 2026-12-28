<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api$/, '')

function getImgUrl(path?: string) {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${apiBase}${path.startsWith('/') ? '' : '/'}${path}`
}

const rows = ref<adminApi.AdminUserRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', status: undefined as number | undefined })

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getUsers({ ...query })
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

function onSearch() { query.page = 1; load() }
function onStatusChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.status = undefined
  load()
}

const selectedRows = ref<adminApi.AdminUserRow[]>([])
function handleSelectionChange(val: adminApi.AdminUserRow[]) {
  selectedRows.value = val
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量彻底删除选中的 ${ids.length} 个用户吗？其创建的数据将转给家庭创建人，关联数据一并清理，且专属头像将安全清理磁盘空间，不可恢复！`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteUsers(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.count ?? ids.length} 个用户`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

const editVisible = ref(false)
const avatarUploading = ref(false)
const editForm = reactive({
  id: 0,
  phone: '',
  nickname: '',
  avatar: '',
  gender: '',
  birthday: '',
  status: 1,
  password: '',
})

function openEdit(row: adminApi.AdminUserRow) {
  editForm.id = row.id
  editForm.phone = row.phone
  editForm.nickname = row.nickname
  editForm.avatar = row.avatar || ''
  editForm.gender = row.gender || ''
  editForm.birthday = row.birthday || ''
  editForm.status = row.status
  editForm.password = ''
  editVisible.value = true
}

async function handleAvatarUpload(file: File) {
  avatarUploading.value = true
  try {
    const res = await adminApi.uploadAdminFile(file)
    if (res.code === 200 && res.data?.url) {
      editForm.avatar = res.data.url
      ElMessage.success('头像上传成功')
    } else {
      ElMessage.error(res.msg || '上传失败')
    }
  } catch {
    ElMessage.error('上传出错')
  } finally {
    avatarUploading.value = false
  }
  return false
}

async function saveEdit() {
  const payload: {
    phone: string
    nickname: string
    avatar?: string
    gender: string
    birthday: string
    status: number
    password?: string
  } = {
    phone: editForm.phone,
    nickname: editForm.nickname,
    avatar: editForm.avatar,
    gender: editForm.gender,
    birthday: editForm.birthday,
    status: editForm.status,
  }
  if (editForm.password) payload.password = editForm.password
  try {
    const res = await adminApi.updateUser(editForm.id, payload)
    if (res.code === 200) {
      ElMessage.success('已保存修改')
      editVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

const createVisible = ref(false)
const createForm = reactive({ phone: '', password: '', nickname: '' })
function openCreate() {
  Object.assign(createForm, { phone: '', password: '', nickname: '' })
  createVisible.value = true
}
async function saveCreate() {
  if (!createForm.phone || createForm.password.length < 6) {
    ElMessage.warning('请填写手机号，密码至少 6 位')
    return
  }
  try {
    const res = await adminApi.createUser({ ...createForm })
    if (res.code === 200) {
      ElMessage.success('已创建新用户')
      createVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '创建失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleDelete(row: adminApi.AdminUserRow) {
  try {
    await ElMessageBox.confirm(`确定删除用户「${row.nickname}」吗？其创建的数据将转移给家庭创建人，关联数据一并清理，不可恢复！`, '危险操作', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteUser(row.id)
    if (res.code === 200) {
      ElMessage.success('已彻底删除该用户')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-input v-model="query.keyword" placeholder="搜索手机号 / 昵称" clearable class="w-60" @keyup.enter="onSearch" />
          <el-select v-model="query.status" placeholder="状态" clearable class="w-36" @change="onStatusChange">
            <el-option label="正常" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="success" @click="openCreate">+ 新增用户</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column label="头像" width="70" align="center">
          <template #default="{ row }">
            <el-avatar :size="36" :src="getImgUrl(row.avatar)">
              {{ row.nickname?.slice(0, 1) || '用' }}
            </el-avatar>
          </template>
        </el-table-column>
        <el-table-column prop="nickname" label="昵称" min-width="120">
          <template #default="{ row }">
            <span class="font-medium text-slate-800">{{ row.nickname }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" min-width="130" />
        <el-table-column label="性别" width="75" align="center">
          <template #default="{ row }">{{ ({ male: '男', female: '女', other: '其他' } as Record<string, string>)[row.gender] || '-' }}</template>
        </el-table-column>
        <el-table-column label="家庭数" width="80" align="center">
          <template #default="{ row }">{{ row.familyCount }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">{{ row.status === 1 ? '正常' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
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

    <!-- 编辑用户对话框 -->
    <el-dialog v-model="editVisible" title="编辑用户资料" width="480px">
      <el-form label-width="80px">
        <el-form-item label="用户头像">
          <div class="flex items-center gap-3">
            <el-avatar :size="50" :src="getImgUrl(editForm.avatar)">
              {{ editForm.nickname?.slice(0, 1) || '用' }}
            </el-avatar>
            <el-upload
              action=""
              :show-file-list="false"
              :before-upload="handleAvatarUpload"
            >
              <el-button type="primary" plain size="small" :loading="avatarUploading">上传新头像</el-button>
            </el-upload>
            <el-button v-if="editForm.avatar" link type="danger" size="small" @click="editForm.avatar = ''">移除</el-button>
          </div>
        </el-form-item>
        <el-form-item label="手机号" required><el-input v-model="editForm.phone" /></el-form-item>
        <el-form-item label="昵称" required><el-input v-model="editForm.nickname" /></el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio value="male">男</el-radio>
            <el-radio value="female">女</el-radio>
            <el-radio value="other">其他</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="生日"><el-date-picker v-model="editForm.birthday" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="账号状态">
          <el-radio-group v-model="editForm.status">
            <el-radio :value="1">正常</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="重置密码"><el-input v-model="editForm.password" placeholder="留空则不修改原密码" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="createVisible" title="新增用户" width="420px">
      <el-form label-width="80px">
        <el-form-item label="手机号" required><el-input v-model="createForm.phone" placeholder="手机号" /></el-form-item>
        <el-form-item label="密码" required><el-input v-model="createForm.password" type="password" show-password placeholder="至少 6 位密码" /></el-form-item>
        <el-form-item label="昵称"><el-input v-model="createForm.nickname" placeholder="用户名/昵称" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="saveCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>
