<template>
  <view class="fh-page auth-page">
    <view class="auth-page__hero">
      <text class="auth-page__eyebrow">新建账号</text>
      <text class="auth-page__title">给家庭建立一个共享起点。</text>
      <text class="auth-page__subtitle">注册后可以创建家庭、共享账本，也能继续扩展车辆和待办模块。</text>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">注册</view>
      <input class="fh-input" v-model="nickname" placeholder="昵称" />
      <view class="auth-page__gap"></view>
      <input class="fh-input" v-model="phone" placeholder="手机号" type="number" />
      <view class="auth-page__gap"></view>
      <input class="fh-input" v-model="password" password placeholder="密码（至少6位）" />
      <view class="auth-page__gap-lg"></view>
      <view class="fh-button fh-button--primary" :class="{ 'fh-button--loading': loading }" @click="handleRegister">
        {{ loading ? '注册中...' : '创建账号' }}
      </view>
      <view class="auth-page__footer">
        <text>已经有账号？</text>
        <navigator url="/pages/login/index" class="auth-page__link">去登录</navigator>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from "vue";
import { api } from "../../utils/api.js";

const nickname = ref("");
const phone = ref("");
const password = ref("");
const loading = ref(false);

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
