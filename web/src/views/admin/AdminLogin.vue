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
    title: '家庭收支与多维资产治理',
    desc: '穿透查看多家庭账单、预算、车辆全周期能耗与固定资产估值。',
  },
  {
    icon: 'sparkle',
    title: 'AI 大模型与 Zvec 语义检索引擎',
    desc: '集中调度多模态识图、家庭知识库向量化与跨模块智能问答。',
  },
  {
    icon: 'shield',
    title: '安全审计与全量数据备份',
    desc: '支持操作日志留痕、一键导出恢复与精细化消息推送控制。',
  },
]

async function handleLogin() {
  if (!form.username.trim() || !form.password) {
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
    <div class="login-split-card mt-stagger" style="--stagger-index: 0;">
      <!-- 左侧森屿深林视觉面板 -->
      <div class="login-editorial hidden md:flex flex-col justify-between">
        <svg class="login-rings" viewBox="0 0 420 520" fill="none" aria-hidden="true">
          <circle cx="340" cy="86" r="136" stroke="#3bb985" stroke-width="1" />
          <circle cx="340" cy="86" r="196" stroke="#3bb985" stroke-width="1" stroke-dasharray="4 8" />
          <circle cx="72" cy="458" r="126" stroke="#2dd4bf" stroke-width="1" />
        </svg>

        <div class="relative z-10">
          <div class="flex items-center gap-3 mb-7">
            <BrandLogo :size="44" />
            <div>
              <div class="text-lg font-bold tracking-tight text-white">觅途家 · Meteroa</div>
              <div class="text-xs" style="color: var(--mt-text-inverse-sub);">FamilyHub 家庭综合管理平台</div>
            </div>
          </div>

          <h1 class="text-[26px] font-bold leading-snug text-white tracking-tight mb-3">
            让家庭协同与资产治理<br />清晰而有温度
          </h1>
          <p class="text-[13.5px] leading-relaxed" style="color: var(--mt-text-inverse-sub);">
            寻路归家 · 温暖每一程。集中掌控家庭成员、财务账本、油电双车能耗与数字档案。
          </p>
        </div>

        <div class="relative z-10 space-y-2.5">
          <div
            v-for="(item, idx) in features"
            :key="idx"
            class="login-feature-item mt-stagger"
            :style="{ '--stagger-index': idx + 1 }"
          >
            <div class="feature-icon-box">
              <MtIcon :name="item.icon" :size="18" />
            </div>
            <div class="min-w-0">
              <div class="text-[13px] font-semibold text-white">{{ item.title }}</div>
              <div class="text-[11.5px] leading-relaxed mt-0.5" style="color: var(--mt-text-inverse-sub);">{{ item.desc }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧表单面板（严格不显示任何默认账号提示） -->
      <div class="login-form-pane">
        <div class="mb-6">
          <div class="flex md:hidden items-center gap-2.5 mb-4">
            <BrandLogo :size="40" />
            <div>
              <div class="text-base font-bold" style="color: var(--mt-text-primary);">觅途家 · 管理后台</div>
              <div class="text-[11px]" style="color: var(--mt-text-tertiary);">Meteroa · FamilyHub</div>
            </div>
          </div>
          <div class="text-[11px] font-semibold uppercase tracking-widest mb-1.5" style="color: var(--mt-jade-700);">
            Meteroa · Admin Console
          </div>
          <h2 class="text-2xl font-extrabold tracking-tight" style="color: var(--mt-text-primary);">管理员登录</h2>
          <p class="text-[13px] mt-1" style="color: var(--mt-text-tertiary);">请输入您的管理员凭据以进入控制台</p>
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

          <div class="pt-1 pb-2">
            <button
              type="button"
              class="server-toggle-btn"
              @click="showServerConfig = !showServerConfig"
            >
              <MtIcon name="transfer" :size="14" />
              <span>{{ showServerConfig ? '收起服务器地址配置' : '配置自定义服务器 API 地址' }}</span>
            </button>
            <div v-show="showServerConfig" class="mt-2.5">
              <el-input v-model="serverAddr" placeholder="http://ip:端口/api（留空使用默认地址）" />
            </div>
          </div>

          <el-button
            type="primary"
            size="large"
            class="w-full !h-11 !rounded-[12px] !text-[15px] !font-semibold !border-none mt-pressable login-submit-btn"
            :loading="loading"
            @click="handleLogin"
          >
            登 录 管 理 后 台
          </el-button>
        </el-form>

        <div class="mt-7 pt-4 border-t text-center text-[11.5px]" style="border-color: var(--mt-border-subtle); color: var(--mt-text-tertiary);">
          © 2026 觅途家 Meteroa · FamilyHub 安全认证中心
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-login-stage {
  background:
    radial-gradient(circle at 16% 18%, rgba(5, 150, 105, 0.11), transparent 42%),
    radial-gradient(circle at 84% 82%, rgba(13, 148, 136, 0.09), transparent 44%),
    var(--mt-bg-canvas);
}

.login-split-card {
  width: 100%;
  max-width: 900px;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  border-radius: var(--mt-radius-xl);
  overflow: hidden;
  background: var(--mt-bg-surface);
  border: 1px solid var(--mt-border-default);
  box-shadow: var(--mt-shadow-lg);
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
  background: linear-gradient(155deg, #0d241c 0%, #133529 56%, #0b2019 100%);
  overflow: hidden;
  gap: 28px;
}

.login-rings {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  opacity: 0.36;
}

.login-feature-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--mt-radius-md);
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(255, 255, 255, 0.09);
  backdrop-filter: blur(6px);
}

.feature-icon-box {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.login-form-pane {
  padding: 42px 38px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.server-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--mt-text-tertiary);
  background: transparent;
  border: none;
  padding: 2px 0;
  cursor: pointer;
  transition: color 160ms ease;
}
.server-toggle-btn:hover {
  color: var(--mt-jade-700);
}

.login-submit-btn {
  background: linear-gradient(135deg, var(--mt-jade-500) 0%, var(--mt-jade-600) 60%, var(--mt-jade-700) 100%) !important;
  box-shadow: var(--mt-shadow-brand) !important;
}
.login-submit-btn:hover {
  filter: brightness(1.04);
}
</style>
