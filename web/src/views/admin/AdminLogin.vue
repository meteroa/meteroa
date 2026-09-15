<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import { ADMIN_API_BASE_KEY } from '@/api/client'
import BrandLogo from '@/components/BrandLogo.vue'

const router = useRouter()
const auth = useAdminAuthStore()

const form = reactive({ username: 'admin', password: '' })
const serverAddr = ref(localStorage.getItem(ADMIN_API_BASE_KEY) || '')
const loading = ref(false)

async function handleLogin() {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入账号和密码')
    return
  }
  let addr = serverAddr.value.trim().replace(/\/+$/, '')
  // 丢弃历史遗留的 localhost 默认值（旧版写死导致 Docker 部署后无法连接后端）
  if (/^http:\/\/localhost(:\d+)?(\/api)?$/.test(addr)) addr = ''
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
  <div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-emerald-50/20 to-slate-200/80 px-4">
    <el-card class="w-[420px] max-w-full shadow-2xl rounded-2xl border border-slate-200/60 p-2">
      <div class="text-center pt-2 pb-5">
        <div class="flex justify-center mb-3">
          <BrandLogo :size="64" />
        </div>
        <div class="text-xs font-semibold text-emerald-600 tracking-widest uppercase mb-1">Meteroa · FamilyHub</div>
        <div class="text-2xl font-black text-slate-800 tracking-tight">觅途家 · 管理后台</div>
        <div class="text-xs text-slate-400 mt-1">寻路归家 · 温暖每一程</div>
      </div>
      <el-form label-position="top" @keyup.enter="handleLogin">
        <el-form-item label="管理员账号">
          <el-input v-model="form.username" size="large" placeholder="请输入管理员账号" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="form.password" size="large" type="password" show-password placeholder="请输入密码" />
        </el-form-item>
        <el-form-item label="服务器 API 地址">
          <el-input v-model="serverAddr" placeholder="http://ip:端口/api" />
          <div class="text-[11px] text-slate-400 mt-1">留空使用默认地址；保存后即时生效</div>
        </el-form-item>
        <el-button type="primary" size="large" class="w-full mt-3 !rounded-xl !bg-[#07c160] hover:!bg-[#059050] !border-none font-semibold shadow-md shadow-emerald-500/20" :loading="loading" @click="handleLogin">
          登 录 管 理 后 台
        </el-button>
      </el-form>
      <div class="text-[11px] text-slate-400 text-center mt-5 pt-3 border-t border-slate-100">
        初始账号：admin / admin123456（可在服务端 .env 修改）
      </div>
    </el-card>
  </div>
</template>
