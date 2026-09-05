<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import { ADMIN_API_BASE_KEY } from '@/api/client'

const router = useRouter()
const auth = useAdminAuthStore()

const form = reactive({ username: 'admin', password: '' })
const serverAddr = ref(localStorage.getItem(ADMIN_API_BASE_KEY) || 'http://localhost:8001/api')
const loading = ref(false)

async function handleLogin() {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入账号和密码')
    return
  }
  const addr = serverAddr.value.trim().replace(/\/+$/, '')
  if (addr) localStorage.setItem(ADMIN_API_BASE_KEY, addr)
  else localStorage.removeItem(ADMIN_API_BASE_KEY)

  loading.value = true
  try {
    const res = await auth.login(form.username, form.password)
    if (res.code === 200) {
      ElMessage.success('登录成功')
      router.push('/')
    } else {
      ElMessage.error(res.msg || '登录失败')
    }
  } catch {
    ElMessage.error('网络错误，请检查服务器地址')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100 px-4">
    <el-card class="w-[400px] max-w-full shadow-xl">
      <div class="text-center mb-6">
        <div class="text-2xl font-bold text-slate-800">觅途家 · 管理后台</div>
        <div class="text-sm text-slate-400 mt-1">FamilyHub Admin</div>
      </div>
      <el-form label-position="top" @keyup.enter="handleLogin">
        <el-form-item label="账号">
          <el-input v-model="form.username" placeholder="管理员账号" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="form.password" type="password" show-password placeholder="管理员密码" />
        </el-form-item>
        <el-form-item label="服务器地址">
          <el-input v-model="serverAddr" placeholder="http://ip:端口/api" />
          <div class="text-xs text-slate-400 mt-1">留空使用默认地址；保存后立即生效</div>
        </el-form-item>
        <el-button type="primary" class="w-full mt-2" :loading="loading" @click="handleLogin">登 录</el-button>
      </el-form>
      <div class="text-xs text-slate-400 text-center mt-4">初始账号：admin / admin123456（可在服务端 .env 修改）</div>
    </el-card>
  </div>
</template>
