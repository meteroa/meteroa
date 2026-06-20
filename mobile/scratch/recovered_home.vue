<template>
  <view class="page-wrap">
    <!-- Header -->
    <view class="header">
      <view class="header-logo" style="display: flex; align-items: center; gap: 10rpx; text-decoration: none;">
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
        </svg>
        <text style="font-size: 40rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
    </view>

    <!-- Family Switcher Strip -->
    <view class="family-switch" @click="openSwitchModal" v-if="hasFamilyId">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5f6368
<truncated 30688 bytes>
content: center; }
.btn-outlined { height: 72rpx; border: 2rpx solid #1fbe6b; color: #1fbe6b; font-size: 26rpx; font-weight: 600; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; }

/* Modals switch family */
.switch-family-row { display: flex; justify-content: space-between; align-items: center; padding: 28rpx 20rpx; border-bottom: 1rpx solid #f3f4f6; }
.switch-family-row:active { background: #f9fafb; }
.switch-family-name { font-size: 28rpx; color: #374151; font-weight: 500; }
.switch-family-current { font-size: 22rpx; color: #1fbe6b; font-weight: 600; }

/* Animations */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Recent Todos */
.todo-card { background: #fff; border-radius: 24rpx; padding: 12rpx 28rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); animation: fadeIn 0.35s ease 0.28s both; }
.home-todo-item { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 0; border-bottom: 1rpx solid #e5e5e5; }
.home-todo-item:last-child { border-bottom: none; }
.home-todo-check { width: 36rpx; height: 36rpx; border-radius: 50%; border: 3rpx solid #d1d5db; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.home-todo-check.done { background: #1fbe6b; border-color: #1fbe6b; }
.home-todo-body { flex: 1; }
.home-todo-title { font-size: 26rpx; font-weight: 500; color: #1f2937; }
.home-todo-title.done { text-decoration: line-through; color: #9ca3af; }
.home-todo-meta { font-size: 18rpx; color: #9ca3af; display: block; margin-top: 4rpx; }
.home-todo-pri { font-size: 14rpx; font-weight: 600; padding: 4rpx 10rpx; border-radius: 8rpx; }
.home-todo-pri.urgent { background: #fef2f2; color: #ef4444; }
.home-todo-pri.high { background: #dbeafe; color: #3b82f6; }
</style>