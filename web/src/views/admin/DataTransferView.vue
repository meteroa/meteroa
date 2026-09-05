<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const families = ref<adminApi.AdminFamilyRow[]>([])
const familyId = ref<number | null>(null)
const loading = ref(false)

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200) families.value = res.data?.items || []
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleExport() {
  if (!familyId.value) {
    ElMessage.warning('请先选择家庭')
    return
  }
  loading.value = true
  try {
    const res = await adminApi.adminExportData(familyId.value)
    if (res.code === 200 && res.data) {
      const json = JSON.stringify(res.data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `family_${familyId.value}_export_${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      ElMessage.success('导出完成')
    } else {
      ElMessage.error(res.msg || '导出失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

function handleImport() {
  if (!familyId.value) {
    ElMessage.warning('请先选择目标家庭')
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files && input.files[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const famName = families.value.find(f => f.id === familyId.value)?.name
      await ElMessageBox.confirm(`确定将数据导入到家庭「${famName}」吗？`, '提示', { type: 'warning' })
      const res = await adminApi.adminImportData(familyId.value!, data)
      if (res.code === 200) {
        const c = res.data?.counts || {}
        ElMessage.success(`导入完成：账目${c.records || 0} 待办${c.todos || 0} 实体${c.entities || 0} 日志${c.logs || 0} 资产${c.assets || 0}`)
      } else {
        ElMessage.error(res.msg || '导入失败')
      }
    } catch {
      ElMessage.error('文件解析失败或操作取消')
    }
  }
  input.click()
}

onMounted(loadFamilies)
</script>

<template>
  <div class="max-w-2xl">
    <el-card>
      <div class="text-base font-semibold mb-4">数据导入导出</div>
      <el-form label-width="120px">
        <el-form-item label="目标家庭">
          <el-select v-model="familyId" placeholder="选择家庭" class="w-72">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="导出">
          <el-button type="primary" :loading="loading" @click="handleExport">导出该家庭全部数据 (JSON)</el-button>
        </el-form-item>
        <el-form-item label="导入">
          <el-button @click="handleImport">从 JSON 文件导入</el-button>
        </el-form-item>
      </el-form>
      <div class="text-xs text-slate-400 mt-2">导入将恢复：记账记录、待办、实体、家庭日志、资产；分类按名称自动映射/创建</div>
    </el-card>
  </div>
</template>
