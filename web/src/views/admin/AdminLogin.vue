<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import { ADMIN_API_BASE_KEY } from '@/api/client'
import BrandLogo from '@/components/BrandLogo.vue'
import MtIcon from '@/components/MtIcon.vue'

const router = useRouter()
const auth = useAdminAuthStore()

const form = reactive({ username: '', password: '' })
const serverAddr = ref(localStorage.getItem(ADMIN_API_BASE_KEY) || '')
const showServerConfig = ref(!!serverAddr.value)
const loading = ref(false)

const features = [
  {
    icon: 'wallet',
    title: '家庭收支与资产估值治理',
    desc: '集中查阅多家庭账单、油电双车能耗及 AI 资产评估台账。',
  },
  {
    icon: 'sparkle',
    title: '大模型与语义检索引擎',
    desc: '统一管理模型连通性、家庭知识库向量索引与智能问答。',
  },
  {
    icon: 'shield',
    title: '操作审计与全量数据备份',
    desc: '提供完整审计留痕、一键导出恢复与定向消息推送能力。',
  },
]

async function handleLogin() {
  if (!form.username.trim() || !form.password) {
    ElMessage.warning('请输入账号和密码')
    return
  }
  let addr = serverAddr.value.trim().replace(/\/+$/, '')
  if (/^http:\/\/localhost(:\d+)?(\/api)?$/.test(addr)) addr = ''
  if (addr) localStorage.setItem(ADMIN_API_BASE_KEY, addr)
  else localStorage.removeItem(ADMIN_API_BASE_KEY)

  loading.value = true
  try {
    const res = await auth.login(form.username.trim(), form.password)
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
  <div class="admin-login-stage min-h-screen flex items-center justify-center px-4 py-8">
    <div class="login-split-card">
      <!-- 左侧深森屿介绍栏 -->
      <div class="login-editorial hidden md:flex flex-col justify-between">
        <div class="relative z-10">
          <div class="flex items-center gap-3 mb-8">
            <BrandLogo :size="40" />
            <div>
              <div class="text-[17px] font-bold login-ink-primary">觅途家 Meteroa</div>
              <div class="text-[12px] login-ink-muted">家庭综合管理控制台</div>
            </div>
          </div>

          <h1 class="text-[24px] font-bold leading-snug login-ink-primary mb-3">
            让家庭协同与资产台账<br />清晰有序
          </h1>
          <p class="text-[13.5px] leading-relaxed login-ink-muted">
            集中维护家庭成员、账本流水、油电双车与家庭资产评估，所有记录一处掌控。
          </p>
        </div>

        <div class="relative z-10 space-y-3">
          <div
            v-for="(item, idx) in features"
            :key="idx"
            class="login-feature-item"
          >
            <div class="feature-icon-box">
              <MtIcon :name="item.icon" :size="17" />
            </div>
            <div class="min-w-0">
              <div class="text-[13px] font-semibold login-ink-primary">{{ item.title }}</div>
              <div class="text-[12px] leading-relaxed mt-0.5 login-ink-muted">{{ item.desc }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧表单面板 -->
      <div class="login-form-pane">
        <div class="mb-6">
          <div class="flex md:hidden items-center gap-3 mb-4">
            <BrandLogo :size="36" />
            <div>
              <div class="text-[15px] font-bold" style="color: var(--mt-text-primary);">觅途家管理后台</div>
              <div class="text-[12px]" style="color: var(--mt-text-tertiary);">Meteroa FamilyHub</div>
            </div>
          </div>
          <h2 class="text-[22px] font-bold" style="color: var(--mt-text-primary);">管理员登录</h2>
          <p class="text-[13px] mt-1" style="color: var(--mt-text-tertiary);">请输入管理员账号与密码进入系统控制台</p>
        </div>

        <el-form label-position="top" class="space-y-1" @keyup.enter="handleLogin">
          <el-form-item label="管理员账号">
            <el-input
              v-model="form.username"
              size="large"
              autocomplete="username"
              placeholder="请输入管理员账号"
            />
          </el-form-item>

          <el-form-item label="登录密码">
            <el-input
              v-model="form.password"
              size="large"
              type="password"
              show-password
              autocomplete="current-password"
              placeholder="请输入密码"
            />
          </el-form-item>

          <div class="pt-1 pb-3">
            <button
              type="button"
              class="server-toggle-btn"
              @click="showServerConfig = !showServerConfig"
            >
              <MtIcon name="transfer" :size="14" />
              <span>{{ showServerConfig ? '收起服务器配置' : '自定义服务器地址' }}</span>
            </button>
            <div v-show="showServerConfig" class="mt-2">
              <el-input v-model="serverAddr" placeholder="http://ip:端口/api（留空使用当前域名）" />
            </div>
          </div>

          <el-button
            type="primary"
            size="large"
            class="w-full login-submit-btn mt-pressable"
            :loading="loading"
            @click="handleLogin"
          >
            登录管理后台
          </el-button>
        </el-form>

        <div class="mt-8 pt-4 border-t text-center text-[12px]" style="border-color: var(--mt-border-subtle); color: var(--mt-text-tertiary);">
          觅途家 Meteroa 安全认证中心
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-login-stage {
  background:
    radial-gradient(circle at 16% 18%, var(--mt-stage-wash-a), transparent 44%),
    radial-gradient(circle at 84% 82%, var(--mt-stage-wash-b), transparent 46%),
    var(--mt-bg-canvas);
}

.login-split-card {
  width: 100%;
  max-width: 880px;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  border-radius: var(--mt-radius-xl);
  overflow: hidden;
  background: var(--mt-bg-surface);
  color: var(--mt-text-primary);
  border: 1px solid var(--mt-border-default);
  box-shadow: var(--mt-shadow-md);
}

@media (max-width: 767px) {
  .login-split-card {
    grid-template-columns: minmax(0, 1fr);
    max-width: 440px;
  }
}

.login-editorial {
  position: relative;
  padding: 40px 36px;
  background: linear-gradient(155deg, var(--mt-bg-dark-hero) 0%, var(--mt-bg-dark-hero-mid) 56%, var(--mt-bg-dark-hero-end) 100%);
  color: var(--mt-text-inverse);
  gap: 28px;
}

.login-ink-primary {
  color: var(--mt-text-inverse);
}

.login-ink-muted {
  color: var(--mt-text-inverse-sub);
}

.login-feature-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-dark-card);
  color: var(--mt-text-inverse);
  border: 1px solid var(--mt-border-dark);
}

.feature-icon-box {
  width: 32px;
  height: 32px;
  border-radius: var(--mt-radius-sm);
  background: var(--mt-bg-dark-icon);
  color: var(--mt-text-inverse-mint);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.login-form-pane {
  padding: 40px 36px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: var(--mt-bg-surface);
  color: var(--mt-text-primary);
}

.server-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--mt-text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.server-toggle-btn:hover {
  color: var(--mt-jade-700);
}

.login-submit-btn {
  height: 44px;
  font-size: 14.5px;
}
</style>
