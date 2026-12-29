<template>
  <view class="login-page">
    <!-- Main Content -->
    <view class="login-content">
      <!-- Brand Hero -->
      <view class="brand-hero">
        <view class="brand-logo">
          <image class="brand-logo-img" src="/static/login-logo.png" mode="aspectFit" />
        </view>
        <text class="brand-sub">Meteroa</text>
        <view class="brand-title">
          <text class="char-m">觅</text>
          <text class="char-t">途</text>
          <text class="char-j">家</text>
        </view>
        <text class="brand-tagline">寻路归家 · 温暖每一程</text>
      </view>

      <!-- Login Form -->
      <view class="form-wrap">
        <view class="form-section">
          <!-- Username Input -->
          <view class="input-group">
            <text class="input-label">用户名</text>
            <view class="input-field">
              <input
                type="text"
                v-model="phone"
                placeholder="请输入用户名"
                placeholder-class="placeholder-style"
                class="custom-input"
                autocomplete="username"
              />
            </view>
          </view>

          <!-- Password Input -->
          <view class="input-group">
            <text class="input-label">密码</text>
            <view class="input-field">
              <input
                :password="!showPassword"
                v-model="password"
                placeholder="请输入密码"
                placeholder-class="placeholder-style"
                class="custom-input"
                autocomplete="current-password"
              />
              <text class="suffix" @click="togglePwd">{{ showPassword ? '👁‍🗨' : '👁' }}</text>
            </view>
          </view>

          <!-- Login Button -->
          <button class="login-btn" :disabled="loading" @click="handleLogin">
            <template v-if="loading">
              <view class="spinner" />
            </template>
            <template v-else>
              <text>登 录</text>
              <text class="btn-arrow">→</text>
            </template>
          </button>
        </view>

        <!-- Footer -->
        <view class="form-footer">
          <view class="register-link" @click="goToRegister">
            还没有账号？<text class="strong">立即注册</text>
          </view>
        </view>

        <!-- Server Address -->
        <view class="server-section">
          <view class="server-toggle" @click="showServer = !showServer">
            <text class="server-toggle-text">服务器地址</text>
            <text class="server-toggle-arrow">{{ showServer ? '收起' : '设置' }}</text>
          </view>
          <view v-if="showServer" class="server-body">
            <view class="input-field">
              <input
                v-model="serverAddr"
                placeholder="http://ip:端口/api"
                placeholder-class="placeholder-style"
                class="custom-input"
                @blur="saveServerAddr"
              />
            </view>
            <text class="server-hint">保存后立即生效，留空恢复默认地址</text>
          </view>
        </view>
      </view>
    </view>

    <!-- Success Overlay -->
    <view class="success-overlay" :class="{ show: showSuccess }">
      <view class="check">✓</view>
      <text class="msg">欢迎回来</text>
      <text class="sub">正在进入觅途家…</text>
    </view>

    <!-- Custom Toast -->
    <view class="toast" :class="{ show: toastShow }">{{ toastMsg }}</view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { api } from "../../utils/api";
import config from "../../config/index.js";

const LAST_ACCOUNT_KEY = "familyhub_last_account";

const phone = ref(uni.getStorageSync(LAST_ACCOUNT_KEY) || "");
const password = ref("");
const showPassword = ref(false);
const loading = ref(false);
const showSuccess = ref(false);
const showServer = ref(false);
const serverAddr = ref(config.baseUrl);

onLoad(() => {
  // 若本地已有有效登录态，直接免密进入首页
  const token = uni.getStorageSync(config.tokenKey) || uni.getStorageSync("familyhub_token");
  if (token) {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
});

// Custom Toast State
const toastShow = ref(false);
const toastMsg = ref("");
let toastTimeout: any = null;

function showToast(msg: string) {
  toastMsg.value = msg;
  toastShow.value = true;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastShow.value = false;
  }, 2500);
}

function togglePwd() {
  showPassword.value = !showPassword.value;
}

function goToRegister() {
  uni.navigateTo({ url: "/pages/register/index" });
}

function saveServerAddr() {
  const addr = serverAddr.value.trim().replace(/\/+$/, "");
  if (addr) {
    uni.setStorageSync(config.apiBaseKey, addr);
    serverAddr.value = addr;
    showToast("服务器地址已保存");
  } else {
    uni.removeStorageSync(config.apiBaseKey);
    serverAddr.value = config.baseUrl;
    showToast("已恢复默认地址");
  }
}

async function handleLogin() {
  const user = phone.value.trim();
  const pwd = password.value;

  if (!user) {
    showToast("请输入用户名");
    return;
  }
  if (!pwd) {
    showToast("请输入密码");
    return;
  }
  if (pwd.length < 6) {
    showToast("密码至少 6 位");
    return;
  }

  if (loading.value) return;
  loading.value = true;

  // 保存服务器地址（确保登录请求用最新地址）
  const addr = serverAddr.value.trim().replace(/\/+$/, "");
  if (addr) uni.setStorageSync(config.apiBaseKey, addr);

  try {
    const res = await api.login({ phone: user, username: user, password: pwd });
    if (res.code === 200 && res.data) {
      uni.setStorageSync(config.tokenKey, res.data.token);
      uni.setStorageSync("familyhub_token", res.data.token);
      uni.setStorageSync(config.userKey, JSON.stringify(res.data.user));
      uni.setStorageSync("familyhub_user", JSON.stringify(res.data.user));
      uni.setStorageSync(LAST_ACCOUNT_KEY, user);
      
      // Show success animation overlay
      showSuccess.value = true;
      
      // Delay navigation to allow welcome overlay to display premium feel
      setTimeout(() => {
        uni.reLaunch({ url: "/pages/tabbar/home/index" });
      }, 1500);
    } else {
      showToast(res.msg || "登录失败");
      loading.value = false;
    }
  } catch (err: any) {
    showToast(err?.message || "网络异常，请重试");
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  --accent: #059669;
  --accent-hover: #047857;
  --accent-active: #065f46;
  --bg: #f3f5f4;
  --surface: #ffffff;
  --fg: #14211c;
  --muted: #465851;
  --meta: #63756e;
  --danger: #e5484d;
  --border: rgba(20, 33, 28, 0.10);
  --font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Helvetica Neue", Helvetica, Arial, sans-serif;

  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  max-width: 390px;
  margin: 0 auto;
  position: relative;
  overflow: hidden;
  font-family: var(--font);
  background:
    radial-gradient(circle at 20% 10%, rgba(5, 150, 105, 0.12), transparent 44%),
    radial-gradient(circle at 86% 85%, rgba(13, 148, 136, 0.10), transparent 42%),
    var(--bg);
  color: var(--fg);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
  /* App/小程序端 env(safe-area-inset-top) 恒为 0，需用 --status-bar-height 为系统状态栏留白（H5 端为 0 不受影响） */
  padding-top: var(--status-bar-height);
}

.login-content {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
}
.login-content::-webkit-scrollbar {
  display: none;
}

/* Brand */
.brand-hero {
  padding: 40px 24px 26px;
  text-align: center;
  animation: fadeUp .38s cubic-bezier(0.23, 1, 0.32, 1);
  box-sizing: border-box;
}
.brand-logo {
  display: flex;
  justify-content: center;
  margin-bottom: 14px;
}
.brand-logo-img {
  width: 72px;
  height: 72px;
  border-radius: 20px;
  filter: drop-shadow(0 8px 20px rgba(5, 150, 105, 0.24));
}
.brand-sub {
  font-size: 13px;
  color: var(--accent);
  letter-spacing: .12em;
  text-transform: uppercase;
  margin-bottom: 4px;
  font-weight: 700;
}
.brand-title {
  display: flex;
  justify-content: center;
  font-size: 32px;
  font-weight: 800;
  letter-spacing: .02em;
  margin-bottom: 4px;
}
.brand-title .char-m {
  color: #d97706;
}
.brand-title .char-t {
  color: var(--accent);
}
.brand-title .char-j {
  color: var(--fg);
}
.brand-tagline {
  font-size: 13px;
  color: var(--muted);
  margin-top: 6px;
  letter-spacing: .03em;
}

/* Form (OpenDesign Floating Card) */
.form-wrap {
  flex: 1;
  padding: 0 18px 24px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
.form-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 22px;
  padding: 24px 20px 22px;
  box-shadow: 0 2px 6px rgba(16, 30, 24, 0.04), 0 16px 36px -12px rgba(16, 30, 24, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  animation: fadeUp .4s cubic-bezier(0.23, 1, 0.32, 1) .04s both;
}

.input-group {
  margin-bottom: 18px;
  animation: fadeUp .38s cubic-bezier(0.23, 1, 0.32, 1);
}
.input-group:nth-child(2) {
  animation-delay: .06s;
}
.input-group .input-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 8px;
  display: block;
}
.input-field {
  display: flex;
  align-items: center;
  background: #f8faf9;
  border: 1.5px solid var(--border);
  border-radius: 14px;
  padding: 0 14px;
  height: 50px;
  transition: border-color .18s ease, box-shadow .18s ease, background-color .18s ease;
  box-sizing: border-box;
}
.input-field:focus-within {
  background: var(--surface);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(5, 150, 105, 0.16);
}
.custom-input {
  flex: 1;
  border: none;
  outline: none;
  background: none;
  font-size: 16px;
  font-family: var(--font);
  color: var(--fg);
  height: 100%;
  width: 100%;
}
.placeholder-style {
  color: #99a8a2;
  font-size: 14.5px;
}
.suffix {
  color: var(--meta);
  cursor: pointer;
  font-size: 14px;
  padding: 6px;
  flex-shrink: 0;
}
.suffix:hover {
  color: var(--accent);
}

.login-btn {
  width: 100%;
  height: 52px;
  border-radius: 14px;
  background: linear-gradient(135deg, #0ea76b 0%, #059669 60%, #047857 100%);
  color: #fff;
  font-size: 16.5px;
  font-weight: 700;
  border: none;
  cursor: pointer;
  font-family: var(--font);
  transition: filter .18s ease, transform .14s cubic-bezier(0.23, 1, 0.32, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 22px -4px rgba(5, 150, 105, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  margin-top: 8px;
  animation: fadeUp .4s cubic-bezier(0.23, 1, 0.32, 1) .12s both;
  line-height: normal;
  padding: 0;
}
.login-btn::after {
  border: none;
}
.login-btn:active {
  filter: brightness(0.95);
  transform: scale(.97);
}
.login-btn:disabled {
  background: #d3dcd7;
  color: var(--meta);
  box-shadow: none;
  cursor: not-allowed;
  transform: none;
}

.spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, .35);
  border-top-color: #ffffff;
  box-sizing: border-box;
  animation: spin .8s linear infinite;
  flex-shrink: 0;
}
.btn-arrow {
  font-size: 18px;
  line-height: 1;
  flex-shrink: 0;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.form-footer {
  text-align: center;
  padding: 24px 0 18px;
  animation: fadeUp .4s cubic-bezier(0.23, 1, 0.32, 1) .18s both;
}
.register-link {
  font-size: 14px;
  color: var(--meta);
  display: inline-block;
  cursor: pointer;
}
.register-link .strong {
  color: var(--accent);
  font-weight: 700;
  margin-left: 4px;
}

/* Server Section */
.server-section { margin-top: 4px; animation: fadeUp .4s cubic-bezier(0.23, 1, 0.32, 1) .24s both; }
.server-toggle { display: flex; justify-content: center; align-items: center; gap: 6px; padding: 10px 0; cursor: pointer; }
.server-toggle-text { font-size: 13px; color: var(--meta); }
.server-toggle-arrow { font-size: 12px; color: var(--accent); font-weight: 700; }
.server-body { padding: 4px 0 12px; }
.server-body .input-field { height: 44px; background: var(--surface); }
.server-hint { display: block; margin-top: 8px; font-size: 12px; color: var(--meta); text-align: center; }

/* Success Overlay */
.success-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: linear-gradient(150deg, #0ea76b 0%, #059669 55%, #047857 100%);
  z-index: 200;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  max-width: 390px;
  margin: 0 auto;
}
.success-overlay.show {
  display: flex;
  animation: successIn .36s cubic-bezier(0.23, 1, 0.32, 1);
}
@keyframes successIn {
  from { opacity: 0; transform: scale(.95); }
  to { opacity: 1; transform: scale(1); }
}
.success-overlay .check {
  width: 82px;
  height: 82px;
  border-radius: 26px;
  background: rgba(255,255,255,.16);
  border: 1.5px solid rgba(255,255,255,.32);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  margin-bottom: 20px;
}
.success-overlay .msg {
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 8px;
}
.success-overlay .sub {
  font-size: 14.5px;
  opacity: .8;
}

/* Toast */
.toast {
  position: fixed;
  top: 60px;
  left: 50%;
  transform: translateX(-50%) translateY(-20px);
  background: #14211c;
  color: #f7faf8;
  padding: 12px 20px;
  border-radius: 14px;
  font-size: 13.5px;
  font-weight: 500;
  opacity: 0;
  transition: all .24s cubic-bezier(0.23, 1, 0.32, 1);
  z-index: 300;
  pointer-events: none;
  max-width: 340px;
  text-align: center;
  box-shadow: 0 12px 28px -6px rgba(10, 20, 16, 0.36);
}
.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-color-scheme: dark) {
  .login-page {
    --bg: #0f1916;
    --surface: #172520;
    --fg: #eef5f1;
    --muted: #a8bfb6;
    --meta: #7d968d;
    --border: rgba(255, 255, 255, 0.10);
  }
  .input-field {
    background: #121e1a;
  }
}
</style>
