<script setup lang="ts">
import { onLaunch } from "@dcloudio/uni-app";

onLaunch(() => {
  console.log("FamilyHub mobile app launched");
  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
  }
});
</script>

<style>
@import url(@/uni_modules/tm-ui/css/remixicon.min.css);
@import url(@/uni_modules/tm-ui/css/tmui.css);

page {
  background: #f6f7f8;
  font-family: "PingFang SC", "Helvetica Neue", Arial, sans-serif;
}

.page-wrap {
  height: 100vh !important;
  overflow: hidden !important;
  padding-bottom: 0rpx !important;
  box-sizing: border-box !important;
}

/* Fix modal input heights */
tm-modal .tm-modal-body input,
tm-modal .tm-modal-body .tm-input {
  min-height: 80rpx !important;
  font-size: 28rpx !important;
}
tm-modal .tm-modal-body textarea {
  min-height: 160rpx !important;
  font-size: 28rpx !important;
}

/* Unified App Header styling */
.app-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 999;
  background: #ffffff;
  border-bottom: 1rpx solid #e5e7eb;
  padding: 14rpx 32rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  box-sizing: border-box;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.back-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: transparent;
  border: none;
  color: #6b7280;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.back-btn:active {
  background: rgba(31, 190, 107, 0.1);
  color: #1fbe6b;
}

.header-logo {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
</style>
