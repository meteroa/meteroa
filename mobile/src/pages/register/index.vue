<template>
  <view class="login-container">
    <!-- Glowing glassmorphism blobs -->
    <view class="blob blob-1"></view>
    <view class="blob blob-2"></view>
    <view class="blob blob-3"></view>

    <!-- Main Content Wrapper -->
    <view class="login-content">
      <!-- Header section -->
      <view class="header-section">
        <view class="brand-badge">
          <svg width="20" height="20" viewBox="0 0 100 100" fill="none" class="logo-icon" style="margin-right: 8rpx;">
            <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
            <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
            <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
            <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
            <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
            <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
          </svg>
          <text class="brand-text" style="font-weight:700; color:#1f2937;"><text style="color:#f5a623">觅</text>途家</text>
        </view>
        <text class="slogan-title">给家庭建立一个<br/>共享起点</text>
        <text class="slogan-subtitle">注册后可以创建家庭、共享账本，共享车辆能耗与日志档案。</text>
      </view>

      <!-- Glassmorphic Card -->
      <view class="login-card">
        <text class="card-title">注册账号</text>

        <!-- Nickname input -->
        <view class="input-group">
          <view class="input-wrapper">
            <tm-icon name="user-line" size="34" color="#8f9499" class="input-icon"></tm-icon>
            <input
              type="text"
              v-model="nickname"
              placeholder="请输入您的昵称"
              placeholder-class="placeholder-style"
              class="custom-input"
            />
          </view>
        </view>

        <!-- Phone input -->
        <view class="input-group">
          <view class="input-wrapper">
            <tm-icon name="phone-line" size="34" color="#8f9499" class="input-icon"></tm-icon>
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
          <view class="input-wrapper">
            <tm-icon name="lock-password-line" size="34" color="#8f9499" class="input-icon"></tm-icon>
            <input
              type="text"
              :password="true"
              v-model="password"
              placeholder="请输入密码（至少6位）"
              placeholder-class="placeholder-style"
              class="custom-input"
            />
          </view>
        </view>

        <!-- Register Button -->
        <button class="login-btn" :disabled="loading" @click="handleRegister">
          <view v-if="loading" class="btn-loader"></view>
          <view v-else class="btn-content">
            <tm-icon name="user-add-line" size="36" color="#ffffff"></tm-icon>
            <text class="btn-text">创建账号</text>
          </view>
        </button>

        <!-- Login Link -->
        <view class="footer-links">
          <text class="link-label">已有账号？</text>
          <view class="link-action" @click="goToLogin">去登录</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../utils/api";

const nickname = ref("");
const phone = ref("");
const password = ref("");
const loading = ref(false);

function goToLogin() {
  uni.navigateTo({ url: "/pages/login/index" });
}

async function handleRegister() {
  if (!nickname.value || !phone.value || !password.value) {
    uni.showToast({ title: "请填写所有字段", icon: "none" });
    return;
  }
  if (password.value.length < 6) {
    uni.showToast({ title: "密码至少6位", icon: "none" });
    return;
  }
  if (loading.value) return;
  loading.value = true;
  try {
    const res = await api.register({
      nickname: nickname.value,
      phone: phone.value,
      password: password.value,
    });
    if (res.code === 200) {
      uni.showToast({ title: "注册成功，请登录", icon: "success" });
      setTimeout(() => {
        uni.navigateTo({ url: "/pages/login/index" });
      }, 800);
    } else {
      uni.showToast({ title: res.msg || "注册失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常，请重试", icon: "none" });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: linear-gradient(135deg, #eefcf3 0%, #e0f2fe 50%, #f5f3ff 100%);
  display: flex;
  justify-content: center;
  align-items: center;
}

.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.7;
  z-index: 1;
}
.blob-1 {
  top: -50rpx;
  right: -50rpx;
  width: 400rpx;
  height: 400rpx;
  background: radial-gradient(circle, rgba(31, 190, 107, 0.4) 0%, rgba(31, 190, 107, 0) 70%);
}
.blob-2 {
  bottom: -100rpx;
  left: -100rpx;
  width: 500rpx;
  height: 500rpx;
  background: radial-gradient(circle, rgba(76, 141, 246, 0.35) 0%, rgba(76, 141, 246, 0) 70%);
}
.blob-3 {
  top: 40%;
  right: -150rpx;
  width: 350rpx;
  height: 350rpx;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.3) 0%, rgba(139, 92, 246, 0) 70%);
}

.login-content {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 650rpx;
  padding: 0 40rpx;
  display: flex;
  flex-direction: column;
  gap: 48rpx;
  margin-top: -60rpx;
}

.header-section {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 0 8rpx;
}
.brand-badge {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  align-self: flex-start;
  background: rgba(255, 255, 255, 0.6);
  padding: 8rpx 24rpx;
  border-radius: 30rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.8);
}
.brand-text {
  font-size: 26rpx;
  font-weight: 600;
  color: #1fbe6b;
  letter-spacing: 0.5px;
}
.slogan-title {
  font-size: 54rpx;
  font-weight: 800;
  color: #1a202c;
  line-height: 1.25;
}
.slogan-subtitle {
  font-size: 26rpx;
  color: #4a5568;
  line-height: 1.5;
}

.login-card {
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 40rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 20rpx 50rpx rgba(31, 190, 107, 0.06), 0 4rpx 12rpx rgba(0, 0, 0, 0.01);
  padding: 48rpx 40rpx;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.card-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1a202c;
  margin-bottom: 8rpx;
}

.input-group {
  width: 100%;
}
.input-wrapper {
  display: flex;
  align-items: center;
  gap: 16rpx;
  background: rgba(255, 255, 255, 0.8);
  border: 1rpx solid rgba(226, 232, 240, 0.8);
  border-radius: 24rpx;
  padding: 0 24rpx;
  height: 96rpx;
  transition: all 0.25s ease;
}
.input-wrapper:focus-within {
  border-color: #1fbe6b;
  background: #ffffff;
  box-shadow: 0 0 0 4rpx rgba(31, 190, 107, 0.15);
}
.input-icon {
  flex-shrink: 0;
}
.custom-input {
  flex: 1;
  height: 100%;
  font-size: 28rpx;
  color: #2d3748;
}
.placeholder-style {
  color: #a0aec0;
}

.login-btn {
  width: 100%;
  height: 96rpx;
  background: linear-gradient(135deg, #1fbe6b 0%, #17a058 100%);
  border-radius: 24rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 10rpx 20rpx rgba(31, 190, 107, 0.25);
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-top: 10rpx;
  padding: 0;
}
.login-btn:active {
  transform: scale(0.975);
  box-shadow: 0 4rpx 10rpx rgba(31, 190, 107, 0.15);
}
.btn-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}
.btn-text {
  font-size: 30rpx;
  font-weight: 600;
  color: #ffffff;
}

.btn-loader {
  width: 36rpx;
  height: 36rpx;
  border: 3rpx solid rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.footer-links {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12rpx;
  margin-top: 8rpx;
}
.link-label {
  font-size: 24rpx;
  color: #718096;
}
.link-action {
  font-size: 24rpx;
  font-weight: 600;
  color: #1fbe6b;
  cursor: pointer;
}
.link-action:active {
  opacity: 0.7;
}
</style>
