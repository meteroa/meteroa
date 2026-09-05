<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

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

const editVisible = ref(false)
const editForm = reactive({ id: 0, phone: '', nickname: '', gender: '', birthday: '', status: 1, password: '' })

function openEdit(row: adminApi.AdminUserRow) {
  editForm.id = row.id
  editForm.phone = row.phone
  editForm.nickname = row.nickname
  editForm.gender = row.gender || ''
  editForm.birthday = row.birthday || ''
  editForm.status = row.status
  editForm.password = ''
  editVisible.value = true
}

async function saveEdit() {
  const payload: { phone: string; nickname: string; gender: string; birthday: string; status: number; password?: string } = {
    phone: editForm.phone,
    nickname: editForm.nickname,
    gender: editForm.gender,
    birthday: editForm.birthday,
    status: editForm.status,
  }
  if (editForm.password) payload.password = editForm.password
  try {
    const res = await adminApi.updateUser(editForm.id, payload)
    if (res.code === 200) { ElMessage.success('已保存'); editVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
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
      ElMessage.success('已创建')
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
  await ElMessageBox.confirm(`确定删除用户「${row.nickname}」吗？其创建的数据将转移给家庭创建人，关联数据一并清理，不可恢复！`, '危险操作', { type: 'warning' })
  try {
    const res = await adminApi.deleteUser(row.id)
    if (res.code === 200) { ElMessage.success('已禁用'); load() }
    else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4">
        <el-input v-model="query.keyword" placeholder="搜索手机号 / 昵称" clearable class="w-60" @keyup.enter="onSearch" />
        <el-select v-model="query.status" placeholder="状态" clearable class="w-32" @change="onStatusChange">
          <el-option label="正常" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增用户</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="nickname" label="昵称" min-width="120" />
        <el-table-column prop="phone" label="手机号" min-width="130" />
        <el-table-column label="性别" width="70">
          <template #default="{ row }">{{ ({ male: '男', female: '女', other: '其他' } as Record<string, string>)[row.gender] || '-' }}</template>
        </el-table-column>
        <el-table-column label="家庭数" width="80">
          <template #default="{ row }">{{ row.familyCount }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'">{{ row.status === 1 ? '正常' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          layout="total, prev, pager, next"
          :total="total"
          :page-size="query.size"
          :current-page="query.page"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <el-dialog v-model="editVisible" title="编辑用户" width="460">
      <el-form label-width="80px">
        <el-form-item label="手机号"><el-input v-model="editForm.phone" /></el-form-item>
        <el-form-item label="昵称"><el-input v-model="editForm.nickname" /></el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio value="male">男</el-radio>
            <el-radio value="female">女</el-radio>
            <el-radio value="other">其他</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="生日"><el-date-picker v-model="editForm.birthday" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="editForm.status">
            <el-radio :value="1">正常</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="新密码"><el-input v-model="editForm.password" placeholder="留空则不修改" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="createVisible" title="新增用户" width="420">
      <el-form label-width="80px">
        <el-form-item label="手机号"><el-input v-model="createForm.phone" placeholder="手机号" /></el-form-item>
        <el-form-item label="密码"><el-input v-model="createForm.password" type="password" show-password placeholder="至少 6 位" /></el-form-item>
        <el-form-item label="昵称"><el-input v-model="createForm.nickname" placeholder="可选" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="saveCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>
