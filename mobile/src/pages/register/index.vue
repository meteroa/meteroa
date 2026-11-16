<template>
  <view class="register-page">
    <!-- Top Nav / Back -->
    <view class="top-nav">
      <view class="nav-back-btn" @click="goToLogin">
        <text class="back-arrow">←</text>
        <text class="back-text">返回登录</text>
      </view>
    </view>

    <!-- Scrollable Content -->
    <scroll-view scroll-y class="scroll-body" :show-scrollbar="false">
      <view class="content-wrap">
        <!-- Brand Hero Header -->
        <view class="brand-hero">
          <view class="brand-logo-wrap">
            <image class="brand-logo-img" src="/static/login-logo.png" mode="aspectFit" />
          </view>
          <view class="brand-badge">
            <text class="brand-en">METEROA</text>
            <view class="brand-title">
              <text class="char-m">觅</text>
              <text class="char-t">途</text>
              <text class="char-j">家</text>
            </view>
          </view>
          <text class="hero-title">给家庭建立一个共享起点</text>
          <text class="hero-desc">注册后即可创建家庭、共享账本、车辆能耗与智能档案。</text>
        </view>

        <!-- Form Card -->
        <view class="form-card">
          <view class="card-header">
            <text class="card-title">新用户注册</text>
            <text class="card-sub">开启专属家庭协同空间</text>
          </view>

          <!-- Nickname input -->
          <view class="input-group">
            <text class="input-label">用户昵称 / 用户名</text>
            <view class="input-field">
              <tm-icon name="user-line" size="34" color="#8f9499" class="field-icon"></tm-icon>
              <input
                type="text"
                v-model="nickname"
                placeholder="请输入您的昵称（可作为登录名）"
                placeholder-class="placeholder-style"
                class="custom-input"
              />
            </view>
          </view>

          <!-- Phone input -->
          <view class="input-group">
            <text class="input-label">手机号码</text>
            <view class="input-field">
              <tm-icon name="phone-line" size="34" color="#8f9499" class="field-icon"></tm-icon>
              <input
                type="number"
                v-model="phone"
                placeholder="请输入手机号码"
                placeholder-class="placeholder-style"
                class="custom-input"
              />
            </view>
          </view>

          <!-- Password input -->
          <view class="input-group">
            <text class="input-label">登录密码</text>
            <view class="input-field">
              <tm-icon name="lock-password-line" size="34" color="#8f9499" class="field-icon"></tm-icon>
              <input
                :password="!showPassword"
                v-model="password"
                placeholder="请输入密码（至少6位）"
                placeholder-class="placeholder-style"
                class="custom-input"
              />
              <text class="pwd-toggle" @click="showPassword = !showPassword">
                {{ showPassword ? '👁‍🗨' : '👁' }}
              </text>
            </view>
          </view>

          <!-- Submit Button -->
          <button class="submit-btn" :disabled="loading" @click="handleRegister">
            <view v-if="loading" class="spinner"></view>
            <view v-else class="btn-inner">
              <tm-icon name="user-add-line" size="34" color="#ffffff"></tm-icon>
              <text class="btn-text">立即创建账号</text>
            </view>
          </button>

          <!-- Footer Switch to Login -->
          <view class="card-footer">
            <text class="footer-hint">已有账号？</text>
            <text class="login-link" @click="goToLogin">去登录</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../utils/api";

const nickname = ref("");
const phone = ref("");
const password = ref("");
const showPassword = ref(false);
const loading = ref(false);

function goToLogin() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.navigateTo({ url: "/pages/login/index" });
  }
}

async function handleRegister() {
  const nick = nickname.value.trim();
  const tel = phone.value.trim();
  const pwd = password.value;

  if (!nick) {
    uni.showToast({ title: "请输入用户昵称", icon: "none" });
    return;
  }
  if (!tel) {
    uni.showToast({ title: "请输入手机号码", icon: "none" });
    return;
  }
  if (!pwd) {
    uni.showToast({ title: "请输入密码", icon: "none" });
    return;
  }
  if (pwd.length < 6) {
    uni.showToast({ title: "密码至少6位", icon: "none" });
    return;
  }

  if (loading.value) return;
  loading.value = true;

  try {
    const res = await api.register({
      nickname: nick,
      phone: tel,
      password: pwd,
    });
    if (res.code === 200) {
      uni.showToast({ title: "注册成功，请登录", icon: "success" });
      setTimeout(() => {
        uni.navigateTo({ url: "/pages/login/index" });
      }, 900);
    } else {
      uni.showToast({ title: res.msg || "注册失败", icon: "none" });
    }
  } catch (err: any) {
    uni.showToast({ title: err?.message || "网络异常，请重试", icon: "none" });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.register-page {
  --accent: #07c160;
  --accent-hover: #10b160;
  --accent-active: #059050;
  --bg: #f6f7f8;
  --surface: #ffffff;
  --fg: #1a1a1a;
  --muted: #555555;
  --meta: #888888;
  --border: #e0e0e0;
  --font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Helvetica Neue", Helvetica, Arial, sans-serif;

  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  position: relative;
  overflow: hidden;
  /* 系统状态栏占位（沉浸式自定义导航），H5 端为 0 */
  padding-top: var(--status-bar-height);
  font-family: var(--font);
  background: linear-gradient(180deg, #eefcf3 0%, #f6f7f8 35%, #f6f7f8 100%);
  color: var(--fg);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}

.top-nav {
  height: 44px;
  display: flex;
  align-items: center;
  padding: 0 16px;
  box-sizing: content-box;
  z-index: 10;
}

.nav-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(0, 0, 0, 0.05);
  cursor: pointer;
}
.back-arrow {
  font-size: 16px;
  color: var(--fg);
  line-height: 1;
}
.back-text {
  font-size: 13px;
  color: var(--muted);
  font-weight: 500;
}

.scroll-body {
  flex: 1;
  width: 100%;
  overflow-y: auto;
  box-sizing: border-box;
}

.content-wrap {
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  padding: 8px 20px calc(36px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Brand Hero */
.brand-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 4px 12px 12px;
  animation: fadeUp .35s ease;
}

.brand-logo-wrap {
  width: 60px;
  height: 60px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  background: #ffffff;
  box-shadow: 0 8px 24px rgba(7, 193, 96, 0.16);
  padding: 6px;
  box-sizing: border-box;
}

.brand-logo-img {
  width: 48px;
  height: 48px;
}

.brand-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.brand-en {
  font-size: 11px;
  color: var(--meta);
  letter-spacing: 0.15em;
  font-weight: 600;
  text-transform: uppercase;
}
.brand-title {
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: 700;
}
.brand-title .char-m { color: var(--accent); }
.brand-title .char-t { color: #f5a623; }
.brand-title .char-j { color: var(--fg); }

.hero-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--fg);
  line-height: 1.3;
  margin-bottom: 6px;
  letter-spacing: -0.02em;
}

.hero-desc {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
  max-width: 320px;
}

/* Form Card */
.form-card {
  background: var(--surface);
  border-radius: 20px;
  border: 1px solid var(--border);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.04);
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
  animation: fadeUp .4s ease .08s both;
}

.card-header {
  border-bottom: 1px solid #f0f0f0;
  padding-bottom: 14px;
  margin-bottom: 4px;
}
.card-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--fg);
  display: block;
}
.card-sub {
  font-size: 12px;
  color: var(--meta);
  margin-top: 3px;
  display: block;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.input-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}

.input-field {
  display: flex;
  align-items: center;
  background: #fafafa;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 0 14px;
  height: 48px;
  transition: all .2s ease;
  box-sizing: border-box;
}
.input-field:focus-within {
  border-color: var(--accent);
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(7, 193, 96, 0.12);
}

.field-icon {
  margin-right: 10px;
  flex-shrink: 0;
}

.custom-input {
  flex: 1;
  height: 100%;
  border: none;
  background: transparent;
  font-size: 15px;
  color: var(--fg);
}
.placeholder-style {
  color: var(--meta);
  font-size: 14px;
}

.pwd-toggle {
  font-size: 15px;
  color: var(--meta);
  padding: 6px;
  cursor: pointer;
  flex-shrink: 0;
}

.submit-btn {
  width: 100%;
  height: 50px;
  background: var(--accent);
  border-radius: 12px;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  box-shadow: 0 6px 18px rgba(7, 193, 96, 0.28);
  margin-top: 8px;
  transition: all .15s ease;
  padding: 0;
  line-height: normal;
}
.submit-btn::after {
  border: none;
}
.submit-btn:active {
  background: var(--accent-hover);
  transform: scale(0.985);
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.btn-text {
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}

.spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: spin .8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 4px;
}
.footer-hint {
  font-size: 13px;
  color: var(--meta);
}
.login-link {
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-color-scheme: dark) {
  .register-page {
    --bg: #111214;
    --surface: #1c1e22;
    --fg: #e8eaed;
    --muted: #9aa0a6;
    --meta: #6b7278;
    --border: #2d2f34;
    background: #111214;
  }
  .input-field {
    background: #16181b;
  }
  .nav-back-btn {
    background: rgba(28, 30, 34, 0.85);
    border-color: #2d2f34;
  }
  .brand-logo-wrap {
    background: #1c1e22;
  }
}
</style>
