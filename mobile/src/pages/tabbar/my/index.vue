<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <scroll-view scroll-y class="content-scroll">
      <!-- Profile Card -->
      <view class="profile-card" @click="showEditProfile = true">
        <view class="avatar-wrap" @click.stop="chooseAvatar">
          <image v-if="userInfo.avatar" :src="getImageSrc(userInfo.avatar)" class="avatar-img" mode="aspectFill" />
          <view v-else class="avatar-placeholder">{{ avatarLetter }}</view>
          <view class="avatar-camera">
            <tm-icon name="camera-line" size="12" color="white"></tm-icon>
          </view>
        </view>
        <view class="profile-info">
          <text class="profile-name">{{ userInfo.nickname || '未登录' }}</text>
          <text class="profile-phone">{{ userInfo.phone || '' }}</text>
          <view class="family-role" v-if="familyName">
            <text class="family-role-text">👨 {{ familyName }} · {{ userRoleLabel }}</text>
          </view>
        </view>
        <span class="profile-arrow">›</span>
      </view>

      <!-- Account Section -->
      <view class="menu-section">
        <text class="section-title">账户</text>
        
        <view class="menu-item" @click="showEditProfile = true">
          <view class="icon-wrap bg-blue">👤</view>
          <text class="menu-label">个人资料</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
        
        <view class="menu-item" @click="navigateTo('/pages/family/manage')">
          <view class="icon-wrap bg-green">👨‍👩‍👧‍👦</view>
          <text class="menu-label">家庭管理</text>
          <text class="menu-extra" v-if="familyName">{{ familyName }}</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <!-- Features Section -->
      <view class="menu-section">
        <text class="section-title">功能</text>
        
        <view class="menu-item" @click="navigateTo('/pages/notification/index')">
          <view class="icon-wrap bg-orange">🔔</view>
          <text class="menu-label">系统消息</text>
          <span class="menu-badge" v-if="sysMsgBadge > 0">{{ sysMsgBadge }}</span>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
        
        <view class="menu-item" @click="handleExportData">
          <view class="icon-wrap bg-green-2">📤</view>
          <text class="menu-label">数据导出</text>
          <text class="menu-extra">JSON / CSV</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
        
        <view class="menu-item" @click="handleImportData">
          <view class="icon-wrap bg-purple">📥</view>
          <text class="menu-label">数据导入</text>
          <text class="menu-extra">从导出文件恢复</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <!-- Settings Section -->
      <view class="menu-section">
        <text class="section-title">设置</text>

        <view class="menu-item">
          <view class="icon-wrap bg-grey">🔔</view>
          <text class="menu-label">通知推送</text>
          <tm-switch :model-value="notifyPush" @change="onNotifyPushChange" color="#1fbe6b"></tm-switch>
        </view>
        
        <view class="menu-item" @click="navigateTo('/pages/settings/index')">
          <view class="icon-wrap bg-grey">⚙️</view>
          <text class="menu-label">导航设置</text>
          <text class="menu-extra">排序 · 显示 / 隐藏</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <view class="logout-btn" @click="handleLogout">退出当前账号</view>
      <text class="version-text">Version 2.4.0 (Build 20260617)</text>
      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Profile Edit Bottom Sheet -->
    <view v-if="showEditProfile" class="sheet-overlay" @click="showEditProfile = false"></view>
    <view v-if="showEditProfile" class="profile-sheet">
      <view class="sheet-handle"></view>
      <view class="sheet-title">编辑个人资料</view>
      <scroll-view scroll-y class="sheet-scroll">
        <view class="sheet-avatar-section" @click="chooseAvatar">
          <view class="sheet-avatar-wrap">
            <image v-if="editForm.avatar" :src="getImageSrc(editForm.avatar)" class="sheet-avatar-img" mode="aspectFill" />
            <view v-else class="sheet-avatar-placeholder">{{ avatarLetter }}</view>
            <view class="sheet-avatar-badge">
              <tm-icon name="camera-line" size="14" color="white"></tm-icon>
            </view>
          </view>
          <text class="sheet-avatar-tip">点击更换头像</text>
        </view>

        <view class="sheet-field">
          <text class="field-label">昵称</text>
          <input class="field-input" v-model="editForm.nickname" placeholder="请输入昵称" />
        </view>
        <view class="sheet-field">
          <text class="field-label">手机号</text>
          <input class="field-input" v-model="editForm.phone" type="number" placeholder="手机号" />
        </view>
        <view class="sheet-field">
          <text class="field-label">生日</text>
          <picker mode="date" @change="onBirthdayChange" :value="editForm.birthday">
            <view class="field-picker">
              <text :class="{ placeholder: !editForm.birthday }">{{ editForm.birthday || '请选择生日' }}</text>
              <tm-icon name="calendar-2-line" size="16" color="#9ca3af"></tm-icon>
            </view>
          </picker>
        </view>
        <view class="sheet-field">
          <text class="field-label">性别</text>
          <view class="gender-options">
            <view :class="['gender-option', { active: editForm.gender === 'male' }]" @click="editForm.gender = 'male'">男</view>
            <view :class="['gender-option', { active: editForm.gender === 'female' }]" @click="editForm.gender = 'female'">女</view>
            <view :class="['gender-option', { active: editForm.gender === 'other' }]" @click="editForm.gender = 'other'">其他</view>
          </view>
        </view>
        <view class="sheet-section-title">修改密码（不改则留空）</view>
        <view class="sheet-field">
          <text class="field-label">当前密码</text>
          <input class="field-input" :password="true" v-model="editForm.password" placeholder="当前密码" />
        </view>
        <view class="sheet-field">
          <text class="field-label">新密码</text>
          <input class="field-input" :password="true" v-model="editForm.newPassword" placeholder="新密码" />
        </view>
      </scroll-view>
      <view class="sheet-btns">
        <view class="sheet-btn cancel" @click="showEditProfile = false">取消</view>
        <view class="sheet-btn save" @click="handleSaveProfile">保存</view>
      </view>
    </view>

    <FHTabbar :current="4" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import FHHeader from "../../../components/FHHeader.vue";
import FHTabbar from "../../../components/FHTabbar.vue";
import { useNotificationStore } from "../../../stores/notification";

const goBack = () => {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
};
import { api } from "../../../utils/api";
import config from "../../../config/index.js";
import { useModuleOrder } from "../../../composables/useModuleOrder";

const notifyStore = useNotificationStore();
const { resetOrder } = useModuleOrder();

const userInfo = ref<any>({});
const familyName = ref("");
const userRoleLabel = ref("");
const inviteCodeVal = ref("");

const showEditProfile = ref(false);
const editForm = ref({ nickname: "", phone: "", birthday: "", gender: "male", avatar: "", password: "", newPassword: "" });

const avatarLetter = computed(() => (userInfo.value.nickname || "?").charAt(0).toUpperCase());

function getImageSrc(url: string) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('file:') || url.startsWith('data:')) return url;
  const baseUrl = config.baseUrl.replace(/\/api\/?$/, '');
  return baseUrl + (url.startsWith('/') ? '' : '/') + url;
}

function chooseAvatar() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      const tempPath = res.tempFilePaths[0];
      if (!tempPath) return;

      editForm.value.avatar = tempPath;
      if (!showEditProfile.value) {
        showEditProfile.value = true;
      }

      uni.showLoading({ title: '头像上传中...' });
      try {
        const uploadRes = await api.upload(tempPath);
        if (uploadRes.code === 200 && uploadRes.data?.url) {
          editForm.value.avatar = uploadRes.data.url;
          uni.showToast({ title: '头像已就绪，点击保存生效', icon: 'none' });
        } else {
          uni.showToast({ title: uploadRes.msg || '头像上传失败', icon: 'none' });
        }
      } catch (e) {
        uni.showToast({ title: '头像上传异常', icon: 'none' });
      } finally {
        uni.hideLoading();
      }
    }
  });
}

watch(showEditProfile, (val) => {
  if (val) {
    editForm.value = {
      nickname: userInfo.value.nickname || "",
      phone: userInfo.value.phone || "",
      birthday: userInfo.value.birthday || "",
      gender: userInfo.value.gender || "male",
      avatar: userInfo.value.avatar || "",
      password: "",
      newPassword: "",
    };
  }
});

// 系统消息角标：与全局通知 store 保持一致，关闭推送时隐藏
const sysMsgBadge = computed(() => (notifyStore.notifyEnabled === 1 ? notifyStore.unreadCount : 0));

// 通知推送开关：读全局 store（与后端 User.notifyEnabled 同步）
const notifyPush = computed(() => notifyStore.notifyEnabled === 1);

function onNotifyPushChange(val: any) {
  const v = val === true || val === 1 || val === "1";
  uni.showLoading({ title: v ? "开启推送" : "关闭推送" });
  notifyStore.setNotifyEnabled(v).finally(() => uni.hideLoading());
  if (!v) {
    uni.showToast({ title: "已关闭推送，不再接收系统消息", icon: "none" });
  }
}

function navigateTo(url: string) { uni.navigateTo({ url }); }

async function loadProfile() {
  try {
    const res = await api.getUserInfo();
    if (res.code === 200 && res.data) {
      userInfo.value = res.data;
      // 推送开关以后端为准
      if (res.data.notifyEnabled === 0 || res.data.notifyEnabled === 1) {
        notifyStore.notifyEnabled = res.data.notifyEnabled;
      }
    }
  } catch { /* ignore */ }

  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) {
      familyName.value = res.data.name;
      inviteCodeVal.value = res.data.inviteCode || "";
      const currentMember = res.data.members?.find((m: any) => m.userId === userInfo.value.id);
      if (currentMember) {
        userRoleLabel.value = currentMember.userId === res.data.ownerId
          ? "创建者"
          : (currentMember.role === 1 ? "管理员" : "成员");
      }
    }
  } catch { /* ignore */ }
}

function onBirthdayChange(e: any) {
  editForm.value.birthday = e.detail.value;
}

async function handleSaveProfile() {
  if (!editForm.value.nickname.trim()) { uni.showToast({ title: "请输入昵称", icon: "none" }); return; }
  
  const payload: any = {
    nickname: editForm.value.nickname,
    phone: editForm.value.phone,
    gender: editForm.value.gender,
    birthday: editForm.value.birthday || null,
    avatar: editForm.value.avatar || null,
  };

  if (editForm.value.password && editForm.value.newPassword) {
    payload.password = editForm.value.password;
    payload.newPassword = editForm.value.newPassword;
  }

  uni.showLoading({ title: "保存中..." });
  try {
    const res = await api.updateUser(payload);
    if (res.code === 200) {
      uni.showToast({ title: "保存成功", icon: "success" });
      showEditProfile.value = false;
      await loadProfile();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

async function handleExportData() {
  uni.showLoading({ title: "导出中..." });
  try {
    const res = await api.exportData("json", "all");
    uni.hideLoading();
    if (res.code === 200 && res.data) {
      const json = JSON.stringify(res.data, null, 2);
      // H5：浏览器下载 JSON 文件
      // #ifdef H5
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `familyhub_export_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      uni.showToast({ title: "导出完成，已下载 JSON 文件", icon: "success" });
      // #endif
      // APP：从 /data/export/download 下载并落到系统「下载」目录
      // #ifdef APP-PLUS
      const token = uni.getStorageSync("familyhub_token");
      uni.downloadFile({
        url: api.exportDownloadUrl("all"),
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success: (dl) => {
          if (dl.statusCode !== 200 || !dl.tempFilePath) {
            uni.showToast({ title: "导出失败", icon: "none" });
            return;
          }
          const filename = `familyhub_export_${Date.now()}.json`;
          if (typeof plus !== "undefined") {
            plus.io.resolveLocalFileSystemURL("_downloads", (droot: any) => {
              plus.io.resolveLocalFileSystemURL(dl.tempFilePath, (tentry: any) => {
                tentry.copyTo(
                  droot,
                  filename,
                  () => {
                    const savedPath = plus.io.convertAbsoluteFileSystem("_downloads/" + filename);
                    uni.showModal({
                      title: "导出成功",
                      content: `已保存到系统下载目录：${filename}`,
                      confirmText: "打开",
                      cancelText: "取消",
                      success: (r) => {
                        if (r.confirm && plus.runtime.openFile) {
                          plus.runtime.openFile(savedPath || "_downloads/" + filename);
                        }
                      },
                    });
                  },
                  () => uni.showToast({ title: "写入下载目录失败", icon: "none" })
                );
              }, () => uni.showToast({ title: "读取导出文件失败", icon: "none" }));
            }, () => uni.showToast({ title: "无法访问下载目录", icon: "none" }));
          } else {
            uni.setClipboardData({
              data: dl.tempFilePath,
              success: () => uni.showToast({ title: "已复制临时文件路径", icon: "success" }),
            });
          }
        },
        fail: () => {
          uni.hideLoading();
          uni.showToast({ title: "导出失败", icon: "none" });
        },
      });
      // #endif
      // 其它小程序端：剪贴板回退
      // #ifdef MP-WEIXIN
      uni.setClipboardData({
        data: json,
        success: () => uni.showToast({ title: "数据已复制到剪贴板（可粘贴保存）", icon: "success" }),
      });
      // #endif
    } else {
      uni.showToast({ title: res.msg || "导出失败", icon: "none" });
    }
  } catch {
    uni.hideLoading();
    uni.showToast({ title: "导出失败", icon: "none" });
  }
}

function doImport(data: any) {
  uni.showLoading({ title: "导入中..." });
  api.importData(data)
    .then((res: any) => {
      uni.hideLoading();
      if (res.code === 200) {
        const c = res.data?.counts || {};
        uni.showToast({ title: `导入完成：账目${c.records || 0} 待办${c.todos || 0} 资产${c.assets || 0}`, icon: "success" });
      } else {
        uni.showToast({ title: res.msg || "导入失败", icon: "none" });
      }
    })
    .catch(() => {
      uni.hideLoading();
      uni.showToast({ title: "导入失败", icon: "none" });
    });
}

function parseImportText(text: string) {
  try {
    const data = JSON.parse(String(text).replace(/^﻿/, ""));
    doImport(data);
  } catch {
    uni.hideLoading();
    uni.showToast({ title: "文件解析失败，请选择导出的 JSON", icon: "none" });
  }
}

function handleImportData() {
  // H5：文件选择器
  // #ifdef H5
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      parseImportText(text);
    } catch {
      uni.showToast({ title: "文件读取失败", icon: "none" });
    }
  };
  input.click();
  // #endif
  // APP：系统文件选择器 + 读取内容
  // #ifdef APP-PLUS
  uni.chooseFile({
    count: 1,
    extension: ["json"],
    type: "file",
    success: (r: any) => {
      const path = r.tempFiles && r.tempFiles[0] ? r.tempFiles[0].path : r.tempFilePaths[0];
      if (!path) return;
      plus.io.resolveLocalFileSystemURL(path, (entry: any) => {
        entry.file((file: any) => {
          const reader = new plus.io.FileReader();
          reader.onloadend = (e: any) => parseImportText(e.target.result || "");
          reader.readAsText(file, "utf-8");
        }, () => uni.showToast({ title: "读取文件失败", icon: "none" }));
      }, () => uni.showToast({ title: "读取文件失败", icon: "none" }));
    },
  });
  // #endif
  // 其它端
  // #ifndef H5
  // #ifndef APP-PLUS
  uni.showToast({ title: "导入暂仅支持 H5 / App 端", icon: "none" });
  // #endif
  // #endif
}

function handleLogout() {
  uni.showModal({ title: "确认退出", content: "退出后需要重新登录", success: (r) => {
    if (r.confirm) {
      // 停止轮询并重置通知 store（角标/去重状态）
      notifyStore.stopPolling();
      notifyStore.$reset();
      // 清理跨账号缓存：模块排序（换账号后首页宫格不应沿用上一账号的排序）
      resetOrder();
      uni.removeStorageSync("familyhub_token");
      uni.removeStorageSync("familyhub_user");
      // 推送偏好随账号走，登出时一并清理
      try { uni.removeStorageSync("familyhub_notify_pref"); } catch {}
      uni.reLaunch({ url: "/pages/login/index" });
    }
  }});
}

watch(showEditProfile, (val) => {
  if (val) {
    editForm.value = {
      nickname: userInfo.value.nickname || "",
      phone: userInfo.value.phone || "",
      birthday: userInfo.value.birthday || "",
      gender: userInfo.value.gender || "male",
      password: "",
      newPassword: ""
    };
  }
});

onShow(() => {
  // 每次进入页面都刷新：从系统消息页返回后角标即时清零
  notifyStore.refreshPref();
  notifyStore.load();
  loadProfile();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; overflow-x: hidden; }

/* Profile Card */
.profile-card { background: #ffffff; padding: 40rpx 32rpx; display: flex; align-items: center; gap: 24rpx; border-bottom: 16rpx solid #f6f7f8; animation: fadeIn 0.3s ease; }
.avatar-wrap { position: relative; width: 128rpx; height: 128rpx; flex-shrink: 0; }
.avatar-img { width: 100%; height: 100%; border-radius: 50%; border: 4rpx solid #e6f8ef; }
.avatar-placeholder { width: 100%; height: 100%; border-radius: 50%; background: #07c160; display: flex; align-items: center; justify-content: center; font-size: 48rpx; font-weight: 700; color: #ffffff; border: 4rpx solid #e6f8ef; }
.avatar-camera { position: absolute; bottom: 0; right: 0; width: 36rpx; height: 36rpx; background: #07c160; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3rpx solid #ffffff; }
.profile-info { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.profile-name { font-size: 40rpx; font-weight: 700; color: #1a1a1a; }
.profile-phone { font-size: 24rpx; color: #888888; margin-top: 4rpx; }
.family-role { display: inline-flex; margin-top: 12rpx; }
.family-role-text { font-size: 22rpx; font-weight: 500; background: #e6f8ef; color: #07c160; padding: 4rpx 16rpx; border-radius: 20rpx; }
.profile-arrow { color: #888888; font-size: 40rpx; margin-left: auto; }

/* Menu Section */
.menu-section { background: #ffffff; margin-top: 16rpx; display: flex; flex-direction: column; animation: fadeIn 0.3s ease 0.08s both; }
.menu-section:first-of-type { margin-top: 0; }
.section-title { padding: 24rpx 32rpx 12rpx; font-size: 24rpx; color: #888888; font-weight: 500; text-transform: uppercase; letter-spacing: 2rpx; }

.menu-item { display: flex; align-items: center; padding: 28rpx 32rpx; border-bottom: 1rpx solid #e0e0e0; cursor: pointer; }
.menu-item:last-child { border-bottom: none; }
.menu-item:active { background-color: #f7f7f7; }

.icon-wrap { width: 64rpx; height: 64rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; font-size: 32rpx; flex-shrink: 0; margin-right: 28rpx; }
.menu-label { flex: 1; font-size: 30rpx; color: #1a1a1a; font-weight: 500; }

.menu-badge { background: #fa5151; color: #ffffff; font-size: 22rpx; padding: 2rpx 14rpx; border-radius: 20rpx; font-weight: 600; margin-right: 16rpx; }
.menu-extra { font-size: 26rpx; color: #888888; margin-right: 16rpx; }

/* Icon Background Colors matching demo */
.bg-blue { background: #e3f2fd; }
.bg-green { background: #e6f8ef; }
.bg-pink { background: #fce4ec; }
.bg-orange { background: #fff3e0; }
.bg-green-2 { background: #e6f8ef; }
.bg-purple { background: #f3e5f5; }
.bg-cyan { background: #e0f7fa; }
.bg-grey { background: #f5f5f5; }

/* Logout */
.logout-btn { width: 100%; text-align: center; padding: 32rpx; font-size: 30rpx; font-weight: 600; color: #fa5151; background: #ffffff; margin-top: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.logout-btn:active { background-color: #fde8e8; }
.version-text { display: block; text-align: center; font-size: 20rpx; color: #888888; padding: 48rpx 0 64rpx; }

/* Profile Edit Bottom Sheet */
.sheet-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 101; backdrop-filter: blur(2px); }
.profile-sheet { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-radius: 32rpx 32rpx 0 0; z-index: 102; padding: 16rpx 32rpx calc(32rpx + env(safe-area-inset-bottom)); max-height: 80vh; display: flex; flex-direction: column; box-sizing: border-box; animation: sheetUp .28s ease; }
.sheet-handle { width: 64rpx; height: 6rpx; background: #d1d5db; border-radius: 999rpx; margin: 8rpx auto 24rpx; }
.sheet-title { font-size: 32rpx; font-weight: 700; color: #1f2937; margin-bottom: 20rpx; }
.sheet-scroll { height: 56vh; }
.sheet-field { margin-bottom: 24rpx; }
.field-label { font-size: 24rpx; color: #5f6368; font-weight: 500; margin-bottom: 10rpx; display: block; }
.field-input { width: 100%; height: 88rpx; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 0 20rpx; font-size: 28rpx; color: #1f2937; background: #fafafa; box-sizing: border-box; }
.field-picker { height: 88rpx; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 0 20rpx; display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; color: #1f2937; background: #fafafa; box-sizing: border-box; }
.field-picker .placeholder { color: #9ca3af; }
.gender-options { display: flex; gap: 16rpx; }
.gender-option { flex: 1; text-align: center; padding: 20rpx 0; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 26rpx; color: #5f6368; background: #fafafa; }
.gender-option.active { background: #e6f8ef; border-color: #1fbe6b; color: #1fbe6b; font-weight: 600; }
.sheet-section-title { font-size: 22rpx; color: #888888; font-weight: 700; margin: 8rpx 0 16rpx; }
.sheet-btns { display: flex; gap: 16rpx; margin-top: 20rpx; }
.sheet-btn { flex: 1; height: 88rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 30rpx; font-weight: 700; }
.sheet-btn.cancel { background: #f3f4f6; color: #5f6368; }
.sheet-btn.save { background: #1fbe6b; color: #fff; }
@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.sheet-avatar-section { display: flex; flex-direction: column; align-items: center; justify-content: center; margin-bottom: 32rpx; cursor: pointer; }
.sheet-avatar-wrap { position: relative; width: 140rpx; height: 140rpx; border-radius: 50%; }
.sheet-avatar-img { width: 100%; height: 100%; border-radius: 50%; border: 4rpx solid #1fbe6b; }
.sheet-avatar-placeholder { width: 100%; height: 100%; border-radius: 50%; background: #1fbe6b; display: flex; align-items: center; justify-content: center; font-size: 52rpx; font-weight: 700; color: #ffffff; border: 4rpx solid #e6f8ef; }
.sheet-avatar-badge { position: absolute; bottom: 0; right: 0; width: 44rpx; height: 44rpx; background: #1fbe6b; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3rpx solid #ffffff; box-shadow: 0 2rpx 6rpx rgba(0,0,0,0.15); }
.sheet-avatar-tip { font-size: 22rpx; color: #1fbe6b; font-weight: 500; margin-top: 12rpx; }
</style>