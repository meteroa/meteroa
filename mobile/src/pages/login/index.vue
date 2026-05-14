<template>
  <view class="fh-page auth-page">
    <view class="auth-page__hero">
      <text class="auth-page__eyebrow">FamilyHub</text>
      <text class="auth-page__title">把家庭账本、车辆油耗和日常提醒放在一起。</text>
      <text class="auth-page__subtitle">登录你的账号，开始家庭记账之旅。</text>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">登录</view>
      <input class="fh-input" v-model="phone" placeholder="手机号" type="number" />
      <view class="auth-page__gap"></view>
      <input class="fh-input" v-model="password" password placeholder="密码" />
      <view class="auth-page__gap-lg"></view>
      <view class="fh-button fh-button--primary" :class="{ 'fh-button--loading': loading }" @click="handleLogin">
        {{ loading ? '登录中...' : '登录' }}
      </view>
      <view class="auth-page__footer">
        <text>还没有账号？</text>
        <navigator url="/pages/register/index" class="auth-page__link">去注册</navigator>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from "vue";
import { api } from "../../utils/api.js";

const phone = ref("");
const password = ref("");
const loading = ref(false);

async function handleLogin() {
  if (!phone.value || !password.value) {
    uni.showToast({ title: "请填写手机号和密码", icon: "none" });
    return;
  }
  if (loading.value) return;
  loading.value = true;

  try {
    const res = await api.login({ phone: phone.value, password: password.value });
    if (res.code === 200 && res.data) {
      uni.setStorageSync("familyhub_token", res.data.token);
      uni.setStorageSync("familyhub_user", JSON.stringify(res.data.user));
      uni.showToast({ title: "登录成功", icon: "success" });
      setTimeout(() => {
        uni.switchTab({ url: "/pages/tabbar/home/index" });
      }, 500);
    } else {
      uni.showToast({ title: res.msg || "登录失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常，请重试", icon: "none" });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.auth-page {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 32rpx;
}

.auth-page__hero {
  padding: 24rpx 8rpx;
}

.auth-page__eyebrow {
  display: block;
  margin-bottom: 20rpx;
  font-size: 24rpx;
  color: var(--fh-text-muted);
}

.auth-page__title {
  display: block;
  font-size: 54rpx;
  line-height: 1.1;
  font-weight: 700;
  color: var(--fh-text-primary);
}

.auth-page__subtitle {
  display: block;
  margin-top: 20rpx;
  font-size: 26rpx;
  line-height: 1.5;
  color: var(--fh-text-secondary);
}

.auth-page__gap {
  height: 20rpx;
}

.auth-page__gap-lg {
  height: 32rpx;
}

.auth-page__footer {
  margin-top: 24rpx;
  display: flex;
  justify-content: center;
  gap: 8rpx;
  font-size: 24rpx;
  color: var(--fh-text-secondary);
}

.auth-page__link {
  color: var(--fh-green);
}

.fh-button--loading {
  opacity: 0.7;
}
</style>
