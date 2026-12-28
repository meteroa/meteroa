<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as adminApi from '@/api/admin'

const form = ref({ baseUrl: '', apiKey: '', model: '' })
const enabled = ref(false)
const loading = ref(false)
const testing = ref(false)
const testResult = ref<{ ok: boolean; message: string } | null>(null)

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
      if (res.data) {
        form.value.apiKey = res.data.apiKey
      }
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

async function testConnectivity() {
  if (!form.value.baseUrl.trim()) {
    ElMessage.warning('请先填写 API 地址')
    return
  }
  testing.value = true
  testResult.value = null
  try {
    const res = await adminApi.testAiConfig({ ...form.value })
    if (res.code === 200 && res.data?.ok) {
      const msg = `连通正常（模型 ${res.data.model}，耗时 ${res.data.latencyMs}ms）`
      testResult.value = { ok: true, message: msg }
      ElMessage.success(msg)
    } else {
      const msg = res.msg || '连通性测试失败'
      testResult.value = { ok: false, message: msg }
      ElMessage.error(msg)
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '请求失败，请检查网络或配置'
    testResult.value = { ok: false, message: msg }
    ElMessage.error(msg)
  } finally {
    testing.value = false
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
          <el-input v-model="form.apiKey" type="password" show-password placeholder="sk-...（留空或保持掩码则沿用已保存密钥）" />
        </el-form-item>
        <el-form-item label="模型">
          <el-input v-model="form.model" placeholder="deepseek-chat" />
        </el-form-item>
        <el-form-item>
          <div class="flex items-center gap-2.5 flex-wrap">
            <el-button type="primary" :loading="loading" @click="save">保存（立即生效，无需重启）</el-button>
            <el-button :loading="testing" @click="testConnectivity">测试连通性</el-button>
          </div>
        </el-form-item>
      </el-form>
      <el-alert
        v-if="testResult"
        :type="testResult.ok ? 'success' : 'error'"
        :title="testResult.message"
        show-icon
        :closable="false"
        class="mt-3"
      />
      <div class="text-xs mt-3" style="color: var(--mt-ink-muted);">
        保存后写入数据库，覆盖服务端 .env 配置；API Key 留空或保持掩码状态则自动沿用已保存密钥。
      </div>
    </el-card>
  </div>
</template>
