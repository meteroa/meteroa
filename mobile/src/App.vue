<script setup lang="ts">
import { onLaunch, onShow } from "@dcloudio/uni-app";
import { useNotificationStore } from "./stores/notification";
import { useOfflineStore } from "./stores/offline";

function hideNativeTabBarSafe() {
  try {
    uni.hideTabBar({ animation: false });
  } catch {
    /* ignore */
  }
}

onLaunch(() => {
  console.log("FamilyHub mobile app launched");
  hideNativeTabBarSafe();
  const offlineStore = useOfflineStore();
  offlineStore.init().then(() => {
    const token = uni.getStorageSync("familyhub_token");
    if (token && offlineStore.pendingCount > 0) {
      offlineStore.syncAll({ silent: true });
    }
  });

  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
  } else {
    // 启动通知轮询：未读角标 + 每 30s 同步（幂等，首页/我的/消息页均可再次调用）
    useNotificationStore().init();
  }
});

onShow(() => {
  hideNativeTabBarSafe();
  const token = uni.getStorageSync("familyhub_token");
  if (!token) return;
  const offlineStore = useOfflineStore();
  if (offlineStore.initialized && offlineStore.pendingCount > 0) {
    offlineStore.syncAll({ silent: true });
  }
});
</script>

<style>
@import url(@/uni_modules/tm-ui/css/remixicon.min.css);
@import url(@/uni_modules/tm-ui/css/tmui.css);

page {
  background: #f3f5f4;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Helvetica Neue", Helvetica, Arial, sans-serif;
  color: #14211c;
  -webkit-font-smoothing: antialiased;
}

.page-wrap {
  display: flex !important;
  flex-direction: column !important;
  height: 100vh !important;
  overflow: hidden !important;
  padding-bottom: 0rpx !important;
  box-sizing: border-box !important;
  background: #f3f5f4;
}

/* H5 端隐藏原生系统 tabBar，统一展示自定义 FHTabbar */
/* #ifdef H5 */
.uni-tabbar-bottom,
uni-tabbar {
  display: none !important;
}
/* #endif */

/* 等宽数字工具类与克制微交互动效 */
.mt-num {
  font-variant-numeric: tabular-nums lining-nums;
  font-feature-settings: "tnum" 1, "lnum" 1;
}

@keyframes mtTabPop {
  0% { transform: scale(0.74) translateY(3rpx); }
  48% { transform: scale(1.22) translateY(-6rpx); }
  78% { transform: scale(0.96) translateY(-1rpx); }
  100% { transform: scale(1.04) translateY(-2rpx); }
}

@keyframes mtTabRipple {
  0% {
    opacity: 0.65;
    transform: translate(-50%, -50%) scale(0.38);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1.68);
  }
}

@keyframes mtTabEnterRight {
  0% {
    opacity: 0.68;
    transform: translate3d(34rpx, 0, 0);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@keyframes mtTabEnterLeft {
  0% {
    opacity: 0.68;
    transform: translate3d(-34rpx, 0, 0);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

.mt-tab-enter-right {
  animation: mtTabEnterRight 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
  will-change: transform, opacity;
}

.mt-tab-enter-left {
  animation: mtTabEnterLeft 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
  will-change: transform, opacity;
}

@keyframes mtFabBreathe {
  0%, 100% {
    box-shadow:
      0 14rpx 30rpx -6rpx rgba(5, 150, 105, 0.46),
      0 0 0 0 rgba(16, 185, 129, 0.28),
      inset 0 2rpx 0 rgba(255, 255, 255, 0.34);
  }
  50% {
    box-shadow:
      0 16rpx 34rpx -6rpx rgba(5, 150, 105, 0.56),
      0 0 0 12rpx rgba(16, 185, 129, 0),
      inset 0 2rpx 0 rgba(255, 255, 255, 0.38);
  }
}

@keyframes mtFadeUp {
  from {
    opacity: 0;
    transform: translateY(16rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mtScaleIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes mtPulseSoft {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.55;
    transform: scale(0.88);
  }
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
  z-index: var(--z-index-fixed, 300);
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1rpx solid rgba(20, 33, 28, 0.08);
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
  border-radius: 18rpx;
  background: transparent;
  border: none;
  color: #465851;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background-color 0.16s ease, color 0.16s ease;
}

.back-btn:active {
  background: rgba(5, 150, 105, 0.10);
  color: #059669;
  transform: scale(0.94);
}

.header-logo {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

/* ─── Unified Modal System (OpenDesign Damped Drawer & Scrim) ─── */
.modal-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(16, 26, 22, 0.46);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: var(--z-index-modal, 500);
  align-items: flex-end;
  justify-content: center;
}
.modal-overlay.show,
.modal-overlay.active {
  display: flex;
  animation: overlayFade 0.22s cubic-bezier(0.23, 1, 0.32, 1);
}
@keyframes overlayFade {
  from { opacity: 0; }
  to { opacity: 1; }
}
.modal-sheet {
  background: #ffffff;
  border-radius: 44rpx 44rpx 0 0;
  width: 100%;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -16rpx 48rpx rgba(16, 30, 24, 0.18), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  animation: sheetUp 0.34s cubic-bezier(0.32, 0.72, 0, 1);
  box-sizing: border-box;
}
@keyframes sheetUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.modal-handle {
  width: 76rpx;
  height: 8rpx;
  background: rgba(20, 33, 28, 0.16);
  border-radius: 999rpx;
  margin: 20rpx auto 0;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 32rpx 18rpx;
}
.modal-header .modal-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #14211c;
}
.modal-header .modal-close {
  background: #f3f5f4;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  font-size: 32rpx;
  color: #63756e;
  cursor: pointer;
  padding: 8rpx;
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background-color 0.16s ease;
}
.modal-header .modal-close:active {
  background: #ebefed;
  transform: scale(0.92);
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
  font-size: 26rpx;
  color: #465851;
  font-weight: 600;
  margin-bottom: 12rpx;
  display: block;
}
/* Cleaned up input styles to avoid triple borders and increase height */
.form-picker {
  min-height: 98rpx !important;
  height: 98rpx !important;
  line-height: 98rpx !important;
  font-size: 28rpx !important;
  background: #f8faf9 !important;
  border: 2rpx solid rgba(20, 33, 28, 0.10) !important;
  border-radius: 22rpx !important;
  padding: 0 24rpx !important;
  color: #14211c !important;
  display: flex !important;
  align-items: center !important;
  box-sizing: border-box !important;
  width: 100% !important;
  transition: border-color 0.18s ease, background-color 0.18s ease !important;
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
  min-height: 98rpx !important;
  height: 98rpx !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  outline: none !important;
  box-sizing: border-box !important;
  width: 100% !important;
}

input:focus,
.uni-input-input:focus,
textarea:focus {
  outline: none !important;
  box-shadow: none !important;
}

/* 键盘导航焦点可见态（H5 A11y） */
:where(button, a, input, textarea, [tabindex]):focus-visible {
  outline: 2px solid #059669 !important;
  outline-offset: 2px !important;
}

/* Apply border only to the innermost input */
uni-input:not(.custom-input) .uni-input-input,
.form-input .uni-input-input,
.form-group input .uni-input-input {
  height: 100% !important;
  min-height: 100% !important;
  width: 100% !important;
  font-size: 28rpx !important;
  color: #14211c !important;
  background: #f8faf9 !important;
  border: 2rpx solid rgba(20, 33, 28, 0.10) !important;
  border-radius: 22rpx !important;
  padding: 0 24rpx !important;
  outline: none !important;
  box-sizing: border-box !important;
  transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease !important;
}

.form-textarea,
.form-group textarea,
uni-textarea,
uni-textarea.form-textarea {
  min-height: 140rpx !important;
  height: auto !important;
  padding: 20rpx 24rpx !important;
  border: 2rpx solid rgba(20, 33, 28, 0.10) !important;
  border-radius: 22rpx !important;
  font-size: 28rpx !important;
  background: #f8faf9 !important;
  color: #14211c !important;
  outline: none !important;
  box-sizing: border-box !important;
  width: 100% !important;
  transition: border-color 0.18s ease, background-color 0.18s ease !important;
}

uni-textarea .uni-textarea-wrapper,
uni-textarea .uni-textarea-textarea,
.form-textarea .uni-textarea-wrapper,
.form-textarea .uni-textarea-textarea,
.form-group textarea {
  width: 100% !important;
  min-height: 100rpx !important;
  font-size: 28rpx !important;
  color: #14211c !important;
  line-height: 1.5 !important;
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-sizing: border-box !important;
}

textarea::placeholder,
input::placeholder {
  font-size: 25rpx !important;
  color: #99a8a2 !important;
}

.form-input:focus,
.form-input:focus-within,
.form-textarea:focus,
.form-textarea:focus-within,
.form-group textarea:focus,
uni-textarea:focus-within {
  border-color: #059669 !important;
  background: #ffffff !important;
}

.form-picker:focus,
.form-picker:focus-within,
uni-input .uni-input-input:focus,
uni-input:focus-within .uni-input-input {
  border-color: #059669 !important;
  background: #ffffff !important;
  box-shadow: 0 0 0 6rpx rgba(5, 150, 105, 0.14) !important;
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
  border: 2rpx solid rgba(20, 33, 28, 0.10);
  border-radius: 26rpx;
  text-align: center;
  cursor: pointer;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
  background: #f8faf9;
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
  font-weight: 600;
  color: #465851;
}
.picker-option.selected {
  border-color: #059669;
  background: #eefaf4;
  box-shadow: 0 4rpx 14rpx rgba(5, 150, 105, 0.12);
}
.picker-option.selected .picker-label {
  color: #047857;
}

/* Modal Footer */
.modal-footer {
  padding: 18rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  display: flex;
  gap: 20rpx;
  border-top: 1rpx solid rgba(20, 33, 28, 0.06);
  background: #ffffff;
}
.modal-footer button,
.modal-footer .modal-btn,
.modal-footer .btn-cancel,
.modal-footer .btn-confirm,
.modal-footer .btn-danger {
  flex: 1;
  padding: 22rpx;
  border-radius: 22rpx;
  font-size: 28rpx;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  border: none;
  transition: opacity 0.15s, transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), box-shadow 0.18s ease;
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
  background: #ebefed;
  color: #465851;
}
.btn-confirm, .modal-btn.confirm {
  background: linear-gradient(135deg, #0ea76b 0%, #059669 60%, #047857 100%);
  color: #ffffff;
  box-shadow: 0 6rpx 18rpx -4rpx rgba(5, 150, 105, 0.36);
}
.btn-danger, .modal-btn.danger {
  background: linear-gradient(135deg, #f26b70 0%, #e5484d 100%);
  color: #ffffff;
  box-shadow: 0 6rpx 18rpx -4rpx rgba(229, 72, 77, 0.32);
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
  animation: mtScaleIn 0.22s cubic-bezier(0.23, 1, 0.32, 1);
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
  font-weight: 700;
  color: #14211c;
  line-height: 1.5;
  text-align: center;
}
.delete-sub {
  font-size: 26rpx;
  color: #63756e;
  margin-top: 12rpx;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
