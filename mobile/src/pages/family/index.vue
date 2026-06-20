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

    <!-- Family Banner -->
    <view class="family-banner">
      <view class="family-avatar">👨‍👩‍👧‍👦</view>
      <view class="family-info">
        <view style="display: flex; align-items: center; gap: 12rpx;">
          <view class="name">{{ familyDetail.name || '我的家庭' }}</view>
          <view v-if="isOwner" class="edit-name-btn" @click="openEditFamilyName" aria-label="编辑家庭名称">
            <tm-icon name="edit-line" size="18" color="#1fbe6b"></tm-icon>
            <text style="font-size: 22rpx; color: #1fbe6b; font-weight: 500; margin-left: 4rpx;">改名</text>
          </view>
        </view>
        <view class="meta" style="margin-top: 8rpx; display: flex; flex-direction: column; gap: 8rpx; align-items: flex-start;">
          <view style="display: flex; align-items: center; gap: 12rpx;">
            <text>邀请码: {{ familyDetail.inviteCode || '----' }}</text>
            <view v-if="isOwner" class="circle-action-btn" @click="handleRefreshInvite" aria-label="刷新邀请码">
              <tm-icon name="loop-right-line" size="12" color="#1fbe6b"></tm-icon>
            </view>
          </view>
          <text>{{ members.length }} 位成员</text>
        </view>
      </view>
    </view>

    <!-- Modal to edit family name -->
    <tm-modal v-model:show="showEditNameModal" title="修改家庭名称" :show-cancel="true" confirm-text="确认修改" @confirm="handleSaveFamilyName" height="340">
      <view style="padding: 24rpx 0;">
        <tm-input v-model="editNameInput" placeholder="请输入新家庭名称"></tm-input>
      </view>
    </tm-modal>

    <!-- Tab Nav -->
    <view class="tab-nav">
      <button v-for="(tab, idx) in tabs" :key="idx" 
        class="tab-nav-btn" 
        :class="{ active: activeTab === idx }" 
        @click="activeTab = idx">
        {{ tab }}
      </button>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Tab Content -->
      <view class="tab-content" v-if="activeTab === 0">
        <FamilyLog :members="members" @refresh="loadFamily" />
      </view>
      <view class="tab-content" v-if="activeTab === 1">
        <FamilyRelation :members="members" />
      </view>
      <view class="tab-content" v-if="activeTab === 2">
        <FamilyAsset />
      </view>
      <view class="tab-content" v-if="activeTab === 3">
        <FamilyTodo :members="members" />
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <FHTabbar :current="1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { api } from "../../utils/api";
import FamilyLog from "./components/FamilyLog.vue";
import FamilyRelation from "./components/FamilyRelation.vue";
import FamilyAsset from "./components/FamilyAsset.vue";
import FamilyTodo from "./components/FamilyTodo.vue";
import FHTabbar from "../../components/FHTabbar.vue";

const activeTab = ref(0);
const tabs = ["事件", "关系", "资产", "待办"];
const familyDetail = ref<any>({});
const members = ref<any[]>([]);

const showEditNameModal = ref(false);
const editNameInput = ref("");

const isOwner = computed(() => {
  const userStr = uni.getStorageSync("familyhub_user");
  if (!userStr || !familyDetail.value) return false;
  const user = JSON.parse(userStr);
  return familyDetail.value.ownerId === user.id;
});

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
}

function openEditFamilyName() {
  editNameInput.value = familyDetail.value.name || "";
  showEditNameModal.value = true;
}

async function handleSaveFamilyName() {
  if (!editNameInput.value.trim()) {
    uni.showToast({ title: "家庭名称不能为空", icon: "none" });
    return;
  }
  try {
    const res = await api.updateFamily(familyDetail.value.id, editNameInput.value.trim());
    if (res.code === 200) {
      uni.showToast({ title: "修改成功", icon: "success" });
      familyDetail.value.name = editNameInput.value.trim();
      showEditNameModal.value = false;
    } else {
      uni.showToast({ title: res.msg || "修改失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "操作失败", icon: "none" });
  }
}

async function loadFamily() {
  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) { familyDetail.value = res.data; members.value = res.data.members || []; }
  } catch { /* ignore */ }
}

async function handleRefreshInvite() {
  try {
    const res = await api.refreshInviteCode();
    if (res.code === 200 && res.data) { familyDetail.value.inviteCode = res.data.inviteCode; uni.showToast({ title: "邀请码已刷新", icon: "success" }); }
    else { uni.showToast({ title: res.msg || "刷新失败", icon: "none" }); }
  } catch { uni.showToast({ title: "操作失败", icon: "none" }); }
}

onMounted(() => { loadFamily(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.circle-action-btn { width: 44rpx; height: 44rpx; border-radius: 50%; background: #eefcf3; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s; }
.circle-action-btn:active { background: #dcfce7; }
.edit-name-btn { display: flex; align-items: center; padding: 8rpx 16rpx; border-radius: 20rpx; background: #eefcf3; cursor: pointer; transition: background 0.2s; }
.edit-name-btn:active { background: #dcfce7; }

.family-banner { background: #ffffff; padding: 24rpx 32rpx 32rpx; display: flex; align-items: center; gap: 24rpx; border-bottom: 1rpx solid #e5e5e5; flex-shrink: 0; }
.family-avatar { width: 96rpx; height: 96rpx; border-radius: 28rpx; background: #1fbe6b; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 48rpx; }
.family-info { flex: 1; }
.family-info .name { font-size: 34rpx; font-weight: 600; color: #000000; }
.family-info .meta { font-size: 26rpx; color: #8f9499; margin-top: 4rpx; display: flex; gap: 24rpx; }
.family-info .btn { padding: 12rpx 32rpx; border-radius: 40rpx; border: 2rpx solid #1fbe6b; color: #1fbe6b; background: none; font-size: 26rpx; cursor: pointer; font-weight: 500; outline: none; line-height: 1; }
.family-info .btn:active { background: rgba(31, 190, 107, 0.05); }

.tab-nav { display: flex; background: #ffffff; border-bottom: 1rpx solid #e5e5e5; position: sticky; top: 0; z-index: 5; flex-shrink: 0; }
.tab-nav-btn { flex: 1; padding: 24rpx 0; border: none; background: none; font-size: 28rpx; font-weight: 500; color: #8f9499; text-align: center; position: relative; transition: color .15s; outline: none; }
.tab-nav-btn::after { content: ''; position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); width: 40rpx; height: 6rpx; background: #1fbe6b; border-radius: 4rpx; opacity: 0; transition: opacity .2s; }
.tab-nav-btn.active { color: #000000; font-weight: 600; }
.tab-nav-btn.active::after { opacity: 1; }

.content-scroll { flex: 1; overflow-x: hidden; }
.tab-content { padding: 32rpx 24rpx 0; box-sizing: border-box; }

/* ===== Header ===== */
.app-header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #f1f1f1; box-sizing: border-box; position: relative; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 60rpx; height: 60rpx; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-right { width: 60rpx; }
</style>
