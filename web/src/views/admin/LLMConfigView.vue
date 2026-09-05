<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as adminApi from '@/api/admin'

const form = ref({ baseUrl: '', apiKey: '', model: '' })
const enabled = ref(false)
const loading = ref(false)

async function load() {
  try {
    const res = await adminApi.getAiConfig()
    if (res.code === 200 && res.data) {
      form.value = { baseUrl: res.data.baseUrl, apiKey: res.data.apiKey, model: res.data.model }
      enabled.value = !!res.data.enabled
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function save() {
  if (!form.value.baseUrl.trim()) {
    ElMessage.warning('请输入 API 地址')
    return
  }
  loading.value = true
  try {
    const res = await adminApi.updateAiConfig({ ...form.value })
    if (res.code === 200) {
      ElMessage.success('已保存，立即生效')
      enabled.value = !!res.data?.enabled
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="max-w-2xl">
    <el-card>
      <div class="flex items-center gap-3 mb-4">
        <div class="text-base font-semibold">大模型 API 配置</div>
        <el-tag :type="enabled ? 'success' : 'danger'">{{ enabled ? '已启用' : '未配置' }}</el-tag>
      </div>
      <el-form label-width="100px">
        <el-form-item label="API 地址">
          <el-input v-model="form.baseUrl" placeholder="https://api.deepseek.com/v1" />
        </el-form-item>
        <el-form-item label="API Key">
          <el-input v-model="form.apiKey" type="password" show-password placeholder="sk-..." />
        </el-form-item>
        <el-form-item label="模型">
          <el-input v-model="form.model" placeholder="deepseek-chat" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="save">保存（立即生效，无需重启）</el-button>
        </el-form-item>
      </el-form>
      <div class="text-xs text-slate-400 mt-2">保存后写入数据库，覆盖服务端 .env 配置；API Key 留空则回退 .env</div>
    </el-card>
  </div>
</template>
