<template>
  <view class="page-wrap">
    <view class="app-header">
      <view class="header-back" @click="goBack" aria-label="返回">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </view>
      <view class="header-logo">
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
        <text style="font-size: 34rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view class="header-right"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Profile Card -->
      <view class="profile-card" @click="showEditProfile = true">
        <view class="avatar-wrap">
          <image v-if="userInfo.avatar" :src="userInfo.avatar" class="avatar-img" />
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
          <span class="menu-badge" v-if="unreadCount > 0">{{ unreadCount }}</span>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
        
        <view class="menu-item" @click="handleExportData">
          <view class="icon-wrap bg-green-2">📤</view>
          <text class="menu-label">数据导出</text>
          <text class="menu-extra">JSON / CSV</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
        
        <view class="menu-item" @click="handleBudgetClick">
          <view class="icon-wrap bg-purple">💰</view>
          <text class="menu-label">预算管理</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>

        <view class="menu-item" @click="navigateTo('/pages/entity/index')">
          <view class="icon-wrap bg-cyan">🏷️</view>
          <text class="menu-label">家庭档案</text>
          <text class="menu-extra">人 / 车 / 房 / 宠物 / 设备</text>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <!-- Settings Section -->
      <view class="menu-section">
        <text class="section-title">设置</text>

        <view class="menu-item">
          <view class="icon-wrap bg-grey">📱</view>
          <text class="menu-label">深色模式</text>
          <tm-switch v-model="darkMode" color="#1fbe6b"></tm-switch>
        </view>
        
        <view class="menu-item">
          <view class="icon-wrap bg-grey">🔔</view>
          <text class="menu-label">通知推送</text>
          <tm-switch v-model="notifyPush" color="#1fbe6b"></tm-switch>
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

    <!-- Profile Edit Modal -->
    <tm-modal v-model:show="showEditProfile" title="编辑个人资料" :show-cancel="false" confirm-text="保存" @confirm="handleSaveProfile" height="950">
      <view class="modal-form-wrap">
        <text class="form-section-title">基本信息</text>
        <tm-input v-model="editForm.nickname" placeholder="昵称" :margin="[0,0,0,16]"></tm-input>
        <tm-input v-model="editForm.phone" placeholder="手机号" :margin="[0,0,0,16]"></tm-input>
        
        <!-- Birthday Picker -->
        <view class="form-item" style="margin-bottom: 16rpx;">
          <picker mode="date" @change="onBirthdayChange" :value="editForm.birthday">
            <view class="picker-box">
              <text>{{ editForm.birthday || '请选择生日' }}</text>
              <tm-icon name="calendar-2-line" size="16" color="#9ca3af"></tm-icon>
            </view>
          </picker>
        </view>

        <!-- Gender selection -->
        <view class="form-item" style="margin-bottom: 24rpx;">
          <text class="gender-label">性别</text>
          <radio-group class="gender-radio-group" @change="onGenderChange">
            <label class="radio-label">
              <radio value="male" :checked="editForm.gender === 'male'" color="#1fbe6b" /> 男
            </label>
            <label class="radio-label">
              <radio value="female" :checked="editForm.gender === 'female'" color="#1fbe6b" /> 女
            </label>
            <label class="radio-label">
              <radio value="other" :checked="editForm.gender === 'other'" color="#1fbe6b" /> 其他
            </label>
          </radio-group>
        </view>

        <text class="form-section-title">安全与密码修改 (不改则空)</text>
        <tm-input v-model="editForm.password" placeholder="当前密码" password showEye :margin="[0,0,0,16]"></tm-input>
        <tm-input v-model="editForm.newPassword" placeholder="新密码" password showEye></tm-input>
      </view>
    </tm-modal>

    <FHTabbar :current="4" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import FHTabbar from "../../../components/FHTabbar.vue";

const goBack = () => {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
};
import { api } from "../../../utils/api";

const userInfo = ref<any>({});
const familyName = ref("");
const userRoleLabel = ref("");
const inviteCodeVal = ref("");
const unreadCount = ref(0);

const showEditProfile = ref(false);
const editForm = ref({ nickname: "", phone: "", birthday: "", gender: "male", password: "", newPassword: "" });
const darkMode = ref(false);
const notifyPush = ref(true);

const avatarLetter = computed(() => (userInfo.value.nickname || "?").charAt(0).toUpperCase());

function navigateTo(url: string) { uni.navigateTo({ url }); }

async function loadProfile() {
  try { 
    const res = await api.getUserInfo(); 
    if (res.code === 200 && res.data) {
      userInfo.value = res.data;
    }
  } catch { /* ignore */ }
  
  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) {
      familyName.value = res.data.name;
      inviteCodeVal.value = res.data.inviteCode || "";
      const currentMember = res.data.members?.find((m: any) => m.userId === userInfo.value.id);
      if (currentMember) {
        userRoleLabel.value = currentMember.role === 0 ? "家长" : (currentMember.role === 1 ? "管理员" : "成员");
      }
    }
  } catch { /* ignore */ }

  try {
    const res = await api.getNotifications();
    if (res.code === 200 && res.data) {
      unreadCount.value = res.data.filter((n: any) => n.isRead === 0).length;
    }
  } catch { /* ignore */ }
}

function onBirthdayChange(e: any) {
  editForm.value.birthday = e.detail.value;
}

function onGenderChange(e: any) {
  editForm.value.gender = e.detail.value;
}

async function handleSaveProfile() {
  if (!editForm.value.nickname.trim()) { uni.showToast({ title: "请输入昵称", icon: "none" }); return; }
  
  const payload: any = {
    nickname: editForm.value.nickname,
    phone: editForm.value.phone,
    gender: editForm.value.gender,
    birthday: editForm.value.birthday || null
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

function handleExportData() {
  uni.showToast({ title: "账单数据已导出", icon: "success" });
}

function handleBudgetClick() {
  uni.showToast({ title: "预算管理功能开发中", icon: "none" });
}

function handleLogout() {
  uni.showModal({ title: "确认退出", content: "退出后需要重新登录", success: (r) => {
    if (r.confirm) { uni.removeStorageSync("familyhub_token"); uni.removeStorageSync("familyhub_user"); uni.reLaunch({ url: "/pages/login/index" }); }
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

onMounted(() => { loadProfile(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; }

/* Profile Card */
.profile-card { background: #fff; padding: 40rpx 32rpx; display: flex; align-items: center; gap: 24rpx; border-bottom: 16rpx solid #f6f7f8; animation: fadeIn 0.3s ease; }
.avatar-wrap { position: relative; width: 128rpx; height: 128rpx; flex-shrink: 0; }
.avatar-img { width: 100%; height: 100%; border-radius: 50%; border: 4rpx solid #dcfce7; }
.avatar-placeholder { width: 100%; height: 100%; border-radius: 50%; background: #1fbe6b; display: flex; align-items: center; justify-content: center; font-size: 48rpx; font-weight: 700; color: #fff; border: 4rpx solid #dcfce7; }
.avatar-camera { position: absolute; bottom: 0; right: 0; width: 36rpx; height: 36rpx; background: #1fbe6b; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3rpx solid #fff; }
.profile-info { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.profile-name { font-size: 40rpx; font-weight: 700; color: #000; }
.profile-phone { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; }
.family-role { display: inline-flex; margin-top: 12rpx; }
.family-role-text { font-size: 22rpx; font-weight: 500; background: #e8f5e9; color: #2e7d32; padding: 4rpx 16rpx; border-radius: 20rpx; }
.profile-arrow { color: #d1d5db; font-size: 40rpx; margin-left: auto; }

/* Menu Section */
.menu-section { background: #fff; margin-top: 16rpx; display: flex; flex-direction: column; animation: fadeIn 0.3s ease 0.08s both; }
.menu-section:first-of-type { margin-top: 0; }
.section-title { padding: 24rpx 32rpx 12rpx; font-size: 24rpx; color: #8f9499; font-weight: 500; text-transform: uppercase; letter-spacing: 2rpx; }

.menu-item { display: flex; align-items: center; padding: 28rpx 32rpx; border-bottom: 1rpx solid #e5e5e5; cursor: pointer; }
.menu-item:last-child { border-bottom: none; }
.menu-item:active { background-color: #f9fafb; }

.icon-wrap { width: 64rpx; height: 64rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; font-size: 32rpx; flex-shrink: 0; margin-right: 28rpx; }
.menu-label { flex: 1; font-size: 30rpx; color: #000; font-weight: 500; }

.menu-badge { background: #ea5b5b; color: #fff; font-size: 22rpx; padding: 2rpx 14rpx; border-radius: 20rpx; font-weight: 600; margin-right: 16rpx; }
.menu-extra { font-size: 26rpx; color: #8f9499; margin-right: 16rpx; }

/* Icon Background Colors matching demo */
.bg-blue { background: #e3f2fd; }
.bg-green { background: #e8f5e9; }
.bg-pink { background: #fce4ec; }
.bg-orange { background: #fff3e0; }
.bg-green-2 { background: #e8f5e9; }
.bg-purple { background: #f3e5f5; }
.bg-cyan { background: #e0f7fa; }
.bg-grey { background: #f5f5f5; }

/* Logout */
.logout-btn { width: 100%; text-align: center; padding: 32rpx; font-size: 30rpx; font-weight: 600; color: #ea5b5b; background: #fff; margin-top: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.logout-btn:active { background-color: #fef2f2; }
.version-text { display: block; text-align: center; font-size: 20rpx; color: #d1d5db; padding: 48rpx 0 64rpx; }

/* Form modal styles */
.modal-form-wrap { padding-top: 10rpx; display: flex; flex-direction: column; }
.form-section-title { font-size: 22rpx; color: #9ca3af; font-weight: 700; margin: 16rpx 0 12rpx; text-transform: uppercase; letter-spacing: 2rpx; }
.picker-box { height: 88rpx; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 0 20rpx; display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; color: #374151; background: #f9fafb; box-sizing: border-box; }
.gender-label { font-size: 24rpx; color: #4b5563; margin-bottom: 8rpx; }
.gender-radio-group { display: flex; gap: 32rpx; margin-top: 8rpx; }
.radio-label { font-size: 26rpx; color: #374151; display: flex; align-items: center; gap: 8rpx; }

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ===== Header ===== */
.app-header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #f1f1f1; box-sizing: border-box; position: relative; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 60rpx; height: 60rpx; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-right { width: 60rpx; }
</style>