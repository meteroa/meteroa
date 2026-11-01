<script setup lang="ts">
import { onLaunch } from "@dcloudio/uni-app";
import { useNotificationStore } from "./stores/notification";

onLaunch(() => {
  console.log("FamilyHub mobile app launched");
  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
  } else {
    // 启动通知轮询：未读角标 + 每 30s 同步（幂等，首页/我的/消息页均可再次调用）
    useNotificationStore().init();
  }
});
</script>

<style>
@import url(@/uni_modules/tm-ui/css/remixicon.min.css);
@import url(@/uni_modules/tm-ui/css/tmui.css);

page {
  background: #f6f7f8;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Helvetica Neue", Helvetica, Arial, sans-serif;
  color: #1a1a1a;
  -webkit-font-smoothing: antialiased;
}

.page-wrap {
  display: flex !important;
  flex-direction: column !important;
  height: 100vh !important;
  overflow: hidden !important;
  padding-bottom: 0rpx !important;
  box-sizing: border-box !important;
}

/* Global scrollbar hiding for clean native & web experience */
::-webkit-scrollbar,
uni-scroll-view .uni-scroll-view::-webkit-scrollbar,
scroll-view::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
  background: transparent !important;
}

page, scroll-view, ::-webkit-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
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
  border-bottom: 1rpx solid #e0e0e0;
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
  color: #555555;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.back-btn:active {
  background: rgba(7, 193, 96, 0.08);
  color: #07c160;
}

.header-logo {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

/* ─── Unified Modal System (Reference: demo/input-panel-reference.html) ─── */
.modal-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 999;
  align-items: flex-end;
  justify-content: center;
}
.modal-overlay.show,
.modal-overlay.active {
  display: flex;
}
.modal-sheet {
  background: #ffffff;
  border-radius: 40rpx 40rpx 0 0;
  width: 100%;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  animation: sheetUp 0.25s cubic-bezier(0.2, 0, 0, 1);
  box-sizing: border-box;
}
@keyframes sheetUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.modal-handle {
  width: 72rpx;
  height: 8rpx;
  background: #e5e5e5;
  border-radius: 4rpx;
  margin: 20rpx auto 0;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 32rpx 16rpx;
}
.modal-header .modal-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #000000;
}
.modal-header .modal-close {
  background: none;
  border: none;
  font-size: 36rpx;
  color: #8f9499;
  cursor: pointer;
  padding: 8rpx;
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
}
.modal-header .modal-close:active {
  background: #f6f7f8;
}
.modal-body {
  padding: 0 32rpx 32rpx;
  flex: 1;
  overflow-y: auto;
  box-sizing: border-box;
}
.form-group {
  margin-bottom: 28rpx;
}
.form-group label,
.form-group .form-label {
  font-size: 28rpx;
  color: #333333;
  font-weight: bold;
  margin-bottom: 12rpx;
  display: block;
}
/* Cleaned up input styles to avoid triple borders and increase height */
.form-picker {
  min-height: 100rpx !important;
  height: 100rpx !important;
  line-height: 100rpx !important;
  font-size: 28rpx !important;
  background: #ffffff !important;
  border: 2rpx solid #e5e5e5 !important;
  border-radius: 20rpx !important;
  padding: 0 24rpx !important;
  color: #000000 !important;
  display: flex !important;
  align-items: center !important;
  box-sizing: border-box !important;
  width: 100% !important;
}

/* Remove borders from host and wrapper */
.form-input,
.form-group input,
uni-input,
uni-input.form-input,
.tmInputWrap,
.tm-input,
.tm-input-border,
.tmInputWrap:focus,
.tmInputWrap:focus-within,
.tm-input:focus,
.tm-input:focus-within,
uni-input:not(.custom-input) .uni-input-wrapper,
.form-input .uni-input-wrapper {
  min-height: 100rpx !important;
  height: 100rpx !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  outline: none !important;
  box-sizing: border-box !important;
  width: 100% !important;
}

input:focus,
input:focus-visible,
.uni-input-input:focus,
.uni-input-input:focus-visible,
textarea:focus,
textarea:focus-visible {
  outline: none !important;
  box-shadow: none !important;
}

/* Apply border only to the innermost input */
uni-input:not(.custom-input) .uni-input-input,
.form-input .uni-input-input,
.form-group input .uni-input-input {
  height: 100% !important;
  min-height: 100% !important;
  width: 100% !important;
  font-size: 28rpx !important;
  color: #000000 !important;
  background: #ffffff !important;
  border: 2rpx solid #e5e5e5 !important;
  border-radius: 20rpx !important;
  padding: 0 24rpx !important;
  outline: none !important;
  box-sizing: border-box !important;
}

.form-textarea,
.form-group textarea,
uni-textarea,
uni-textarea.form-textarea {
  min-height: 140rpx !important;
  height: auto !important;
  padding: 20rpx 24rpx !important;
  border: 2rpx solid #e5e5e5 !important;
  border-radius: 20rpx !important;
  font-size: 28rpx !important;
  background: #ffffff !important;
  color: #000000 !important;
  outline: none !important;
  box-sizing: border-box !important;
  width: 100% !important;
}

uni-textarea .uni-textarea-wrapper,
uni-textarea .uni-textarea-textarea,
.form-textarea .uni-textarea-wrapper,
.form-textarea .uni-textarea-textarea,
.form-group textarea {
  width: 100% !important;
  min-height: 100rpx !important;
  font-size: 28rpx !important;
  color: #000000 !important;
  line-height: 1.5 !important;
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-sizing: border-box !important;
}

textarea::placeholder,
input::placeholder {
  font-size: 24rpx !important;
  color: #b0b4b8 !important;
}

.form-input:focus,
.form-input:focus-within,
.form-textarea:focus,
.form-textarea:focus-within,
.form-group textarea:focus,
uni-textarea:focus-within {
  border-color: #1fbe6b !important;
}

.form-picker:focus,
.form-picker:focus-within,
uni-input .uni-input-input:focus,
uni-input:focus-within .uni-input-input {
  border-color: #1fbe6b !important;
  outline: none !important;
}
.form-row {
  display: flex;
  gap: 20rpx;
}
.form-row .form-group {
  flex: 1;
}

/* Grid Picker */
.picker-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
}
.picker-option {
  padding: 28rpx 24rpx;
  border: 3rpx solid #e5e5e5;
  border-radius: 24rpx;
  text-align: center;
  cursor: pointer;
  transition: all 0.15s;
  background: #f6f7f8;
}
.picker-option:active {
  transform: scale(0.96);
}
.picker-option .picker-emoji {
  font-size: 48rpx;
  display: block;
  margin-bottom: 8rpx;
}
.picker-option .picker-label {
  font-size: 26rpx;
  font-weight: 500;
  color: #5f6368;
}
.picker-option.selected {
  border-color: #1fbe6b;
  background: #f0faf4;
}
.picker-option.selected .picker-label {
  color: #1fbe6b;
}

/* Modal Footer */
.modal-footer {
  padding: 16rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  display: flex;
  gap: 20rpx;
  border-top: 1rpx solid #f0f0f0;
}
.modal-footer button,
.modal-footer .modal-btn,
.modal-footer .btn-cancel,
.modal-footer .btn-confirm,
.modal-footer .btn-danger {
  flex: 1;
  padding: 20rpx;
  border-radius: 20rpx;
  font-size: 28rpx;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  border: none;
  transition: opacity 0.15s, transform 0.1s;
  text-align: center;
}
.modal-footer button:active,
.modal-footer .modal-btn:active,
.modal-footer .btn-cancel:active,
.modal-footer .btn-confirm:active,
.modal-footer .btn-danger:active {
  transform: scale(0.97);
}
.btn-cancel, .modal-btn.cancel {
  background: #f6f7f8;
  color: #5f6368;
}
.btn-confirm, .modal-btn.confirm {
  background: #1fbe6b;
  color: #ffffff;
}
.btn-danger, .modal-btn.danger {
  background: #ea5b5b;
  color: #ffffff;
}

/* Delete Modal Variant */
.delete-modal {
  align-items: center;
  justify-content: center;
}
.delete-sheet,
.delete-modal .modal-sheet {
  border-radius: 40rpx;
  width: 640rpx;
  max-width: 90%;
  margin: auto;
  max-height: none;
  padding-bottom: 0;
}
.delete-body,
.delete-modal .modal-body {
  text-align: center;
  padding: 48rpx 32rpx;
}
.delete-icon {
  font-size: 96rpx;
  margin-bottom: 24rpx;
  text-align: center;
}
.delete-msg {
  font-size: 30rpx;
  font-weight: 600;
  color: #000000;
  line-height: 1.5;
  text-align: center;
}
.delete-sub {
  font-size: 26rpx;
  color: #8f9499;
  margin-top: 12rpx;
  text-align: center;
}
</style>
