<template>
  <view class="login-page">
    <!-- Status Bar (Prototype Simulation) -->
    <view class="status-bar">
      <text class="time">9:41</text>
      <view class="status-icons">
        <svg width="17" height="12" viewBox="0 0 17 12" style="display: block; color: currentColor;">
          <rect x="0.5" y="1.5" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.2"/>
          <rect x="15" y="4" width="1.5" height="4" rx="0.75" fill="currentColor"/>
          <rect x="2.5" y="3.5" width="10" height="5" rx="1" fill="currentColor" opacity=".5"/>
        </svg>
        <svg width="24" height="12" viewBox="0 0 24 12" style="display: block; color: currentColor;">
          <rect x="0" y="0.5" width="22" height="11" rx="5.5" fill="none" stroke="currentColor" stroke-width="1"/>
          <rect x="2" y="3" width="14" height="6" rx="3" fill="var(--accent)"/>
          <rect x="17.5" y="2.5" width="3.5" height="7" rx="1.75" fill="#888"/>
        </svg>
      </view>
    </view>

    <!-- Main Content -->
    <view class="login-content">
      <!-- Brand Hero -->
      <view class="brand-hero">
        <view class="brand-logo">
          <svg viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
            <circle cx="50" cy="50" r="42" fill="none" stroke="#07c160" stroke-width="0.3" opacity="0.06"/>
            <polygon points="50,7 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#07c160"/>
            <circle cx="18" cy="24" r="1.2" fill="#07c160" opacity="0.3"/>
            <circle cx="86" cy="22" r="1" fill="#07c160" opacity="0.2"/>
            <circle cx="86" cy="54" r="0.8" fill="#07c160" opacity="0.15"/>
            <circle cx="14" cy="54" r="0.8" fill="#07c160" opacity="0.12"/>
            <path d="M 22,84 C 28,58 30,36 32,20 C 40,28 47,35 50,40 C 53,35 60,28 68,20 C 70,36 72,58 78,84" stroke="#07c160" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="50" cy="56" r="13" fill="none" stroke="#07c160" stroke-width="2.8"/>
            <line x1="36" y1="56" x2="64" y2="56" stroke="#07c160" stroke-width="0.8" opacity="0.12"/>
            <line x1="28" y1="84" x2="72" y2="84" stroke="#07c160" stroke-width="0.6" opacity="0.15"/>
          </svg>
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
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="spinner">
                <circle cx="12" cy="12" r="10" stroke-dasharray="31.4 31.4" stroke-dashoffset="20">
                  <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".8s" repeatCount="indefinite"/>
                </circle>
              </svg>
            </template>
            <template v-else>
              <text>登 录</text>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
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
import { api } from "../../utils/api";
import config from "../../config/index.js";

const phone = ref("");
const password = ref("");
const showPassword = ref(false);
const loading = ref(false);
const showSuccess = ref(false);
const showServer = ref(false);
const serverAddr = ref(config.baseUrl);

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
    const res = await api.login({ phone: user, password: pwd });
    if (res.code === 200 && res.data) {
      uni.setStorageSync("familyhub_token", res.data.token);
      uni.setStorageSync("familyhub_user", JSON.stringify(res.data.user));
      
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
  } catch (err) {
    showToast("网络异常，请重试");
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  --accent: #07c160;
  --accent-hover: #10b160;
  --accent-active: #059050;
  --bg: #f6f7f8;
  --surface: #ffffff;
  --fg: #1a1a1a;
  --muted: #555555;
  --meta: #888888;
  --danger: #fa5151;
  --border: #e0e0e0;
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
  background: var(--bg);
  color: var(--fg);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px 8px;
  background: var(--surface);
  font-size: 12px;
  font-weight: 600;
  box-sizing: border-box;
}
.status-bar .time {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: .02em;
}
.status-bar .status-icons {
  display: flex;
  gap: 6px;
  align-items: center;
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
  padding: 40px 24px 32px;
  text-align: center;
  animation: fadeUp .4s ease;
  box-sizing: border-box;
}
.brand-logo {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}
.brand-logo svg {
  width: 72px;
  height: 72px;
  filter: drop-shadow(0 4px 16px rgba(31,190,107,.2));
}
.brand-sub {
  font-size: 14px;
  color: var(--meta);
  letter-spacing: .1em;
  text-transform: uppercase;
  margin-bottom: 2px;
  font-weight: 500;
}
.brand-title {
  display: flex;
  justify-content: center;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: .02em;
  margin-bottom: 4px;
}
.brand-title .char-m {
  color: #f5a623;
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
  margin-top: 8px;
  letter-spacing: .02em;
}

/* Form */
.form-wrap {
  flex: 1;
  padding: 24px 20px 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
.form-section {
  flex: 1;
}

.input-group {
  margin-bottom: 20px;
  animation: fadeUp .4s ease;
}
.input-group:nth-child(2) {
  animation-delay: .06s;
}
.input-group .input-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
  margin-bottom: 8px;
  display: block;
}
.input-field {
  display: flex;
  align-items: center;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 0 14px;
  height: 50px;
  transition: border-color .2s ease, box-shadow .2s ease;
  box-sizing: border-box;
}
.input-field:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(31,190,107,.1);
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
  color: var(--meta);
  font-size: 15px;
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
  border-radius: 12px;
  background: var(--accent);
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  font-family: var(--font);
  transition: background .2s ease, transform .15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 4px 16px rgba(31,190,107,.25);
  margin-top: 8px;
  animation: fadeUp .4s ease .12s both;
  line-height: normal;
  padding: 0;
}
.login-btn::after {
  border: none;
}
.login-btn:active {
  background: var(--accent-hover);
  transform: scale(.98);
}
.login-btn:disabled {
  background: var(--border);
  color: var(--meta);
  box-shadow: none;
  cursor: not-allowed;
  transform: none;
}

.spinner {
  animation: spin .8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.form-footer {
  text-align: center;
  padding: 32px 0 40px;
  animation: fadeUp .4s ease .18s both;
}
.register-link {
  font-size: 14px;
  color: var(--meta);
  display: inline-block;
  cursor: pointer;
}
.register-link .strong {
  color: var(--accent);
  font-weight: 600;
  margin-left: 4px;
}

/* Server Section */
.server-section { margin-top: 8px; animation: fadeUp .4s ease .24s both; }
.server-toggle { display: flex; justify-content: center; align-items: center; gap: 6px; padding: 10px 0; cursor: pointer; }
.server-toggle-text { font-size: 13px; color: var(--meta); }
.server-toggle-arrow { font-size: 12px; color: var(--accent); font-weight: 600; }
.server-body { padding: 0 0 12px; }
.server-body .input-field { height: 44px; }
.server-hint { display: block; margin-top: 8px; font-size: 12px; color: var(--meta); text-align: center; }

/* Success Overlay */
.success-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: var(--accent);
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
  animation: successIn .4s ease;
}
@keyframes successIn {
  from { opacity: 0; transform: scale(.95); }
  to { opacity: 1; transform: scale(1); }
}
.success-overlay .check {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: rgba(255,255,255,.15);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  margin-bottom: 20px;
}
.success-overlay .msg {
  font-size: 22px;
  font-weight: 600;
  margin-bottom: 8px;
}
.success-overlay .sub {
  font-size: 15px;
  opacity: .7;
}

/* Toast */
.toast {
  position: fixed;
  top: 60px;
  left: 50%;
  transform: translateX(-50%) translateY(-20px);
  background: var(--danger);
  color: #fff;
  padding: 12px 20px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 500;
  opacity: 0;
  transition: all .3s ease;
  z-index: 300;
  pointer-events: none;
  max-width: 340px;
  text-align: center;
  box-shadow: 0 4px 20px rgba(234,91,91,.25);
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
    --bg: #111214;
    --surface: #1c1e22;
    --fg: #e8eaed;
    --muted: #9aa0a6;
    --meta: #6b7278;
    --border: #2d2f34;
  }
}
</style>
