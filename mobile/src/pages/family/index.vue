<template>
  <view class="fh-page">
    <!-- 家庭信息卡 -->
    <view class="fh-card family-info-card">
      <view class="family-info-row">
        <view class="family-info-left">
          <text class="fh-value-lg">{{ familyDetail.name || '未选择' }}</text>
          <view v-if="familyDetail.inviteCode" class="invite-row">
            <text class="fh-label">邀请码：</text>
            <text class="invite-code">{{ familyDetail.inviteCode }}</text>
          </view>
        </view>
        <view class="family-info-actions">
          <view class="fh-button fh-button--secondary fh-button--sm" @click="showSwitchFamily = true">切换</view>
          <view class="fh-button fh-button--primary fh-button--sm" @click="handleRefreshInvite">刷新</view>
        </view>
      </view>
    </view>

    <!-- 子模块 Tab -->
    <view class="fh-tabs family-tabs">
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': activeTab === 0 }" @click="activeTab = 0">
        <uni-icons type="calendar" size="18" :color="activeTab === 0 ? '#1fbe6b' : '#999'" />
        <text>日志</text>
      </view>
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': activeTab === 1 }" @click="activeTab = 1">
        <uni-icons type="person" size="18" :color="activeTab === 1 ? '#1fbe6b' : '#999'" />
        <text>关系</text>
      </view>
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': activeTab === 2 }" @click="activeTab = 2">
        <uni-icons type="wallet" size="18" :color="activeTab === 2 ? '#1fbe6b' : '#999'" />
        <text>资产</text>
      </view>
      <view class="fh-tabs__item" :class="{ 'fh-tabs__item--active': activeTab === 3 }" @click="activeTab = 3">
        <uni-icons type="checkbox" size="18" :color="activeTab === 3 ? '#1fbe6b' : '#999'" />
        <text>待办</text>
      </view>
    </view>

    <!-- 子模块内容 -->
    <scroll-view scroll-y class="family-content">
      <FamilyLog v-if="activeTab === 0" :members="members" @refresh="loadFamily" />
      <FamilyRelation v-if="activeTab === 1" :members="members" />
      <FamilyAsset v-if="activeTab === 2" />
      <FamilyTodo v-if="activeTab === 3" :members="members" />
    </scroll-view>

    <!-- 切换家庭弹窗 -->
    <view v-if="showSwitchFamily" class="modal-mask" @click="showSwitchFamily = false">
      <view class="modal-body" @click.stop>
        <view class="fh-section-title">选择家庭</view>
        <view
          v-for="f in familyList"
          :key="f.id"
          class="family-list-item"
          :class="{ 'family-list-item--active': f.isCurrent }"
          @click="handleSwitch(f.id)"
        >
          <text>{{ f.name }}</text>
          <text v-if="f.isCurrent" class="fh-badge fh-badge--green">当前</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { api } from "../../utils/api.js";
import FamilyLog from "./components/FamilyLog.vue";
import FamilyRelation from "./components/FamilyRelation.vue";
import FamilyAsset from "./components/FamilyAsset.vue";
import FamilyTodo from "./components/FamilyTodo.vue";

const activeTab = ref(0);
const familyDetail = ref({});
const members = ref([]);
const familyList = ref([]);
const showSwitchFamily = ref(false);

async function loadFamily() {
  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) {
      familyDetail.value = res.data;
      members.value = res.data.members || [];
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadFamilyList() {
  try {
    const res = await api.getFamilies();
    if (res.code === 200 && res.data) {
      familyList.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
}

async function handleSwitch(familyId) {
  try {
    const res = await api.switchFamily(familyId);
    if (res.code === 200) {
      uni.showToast({ title: "已切换", icon: "success" });
      showSwitchFamily.value = false;
      await loadFamily();
      await loadFamilyList();
    }
  } catch (e) {
    uni.showToast({ title: "切换失败", icon: "none" });
  }
}

async function handleRefreshInvite() {
  try {
    const res = await api.refreshInviteCode();
    if (res.code === 200 && res.data) {
      familyDetail.value.inviteCode = res.data.inviteCode;
      uni.showToast({ title: "邀请码已刷新", icon: "success" });
    } else {
      uni.showToast({ title: res.msg || "刷新失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "操作失败", icon: "none" });
  }
}

onMounted(() => {
  loadFamily();
  loadFamilyList();
});
</script>

<style scoped>
.family-info-card {
  padding: 24rpx 32rpx;
}

.family-info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.family-info-left {
  flex: 1;
}

.family-info-actions {
  display: flex;
  gap: 12rpx;
}

.fh-button--sm {
  font-size: 24rpx;
  padding: 8rpx 20rpx;
}

.invite-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 8rpx;
}

.invite-code {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--fh-green);
  letter-spacing: 4rpx;
}

.family-tabs {
  display: flex;
  justify-content: space-around;
  padding: 0 16rpx;
  height: 88rpx;
  background: #fff;
  border-bottom: 1rpx solid #eee;
}

.family-tabs .fh-tabs__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  font-size: 22rpx;
  color: #999;
  padding: 8rpx 16rpx;
  position: relative;
}

.family-tabs .fh-tabs__item--active {
  color: var(--fh-green);
}

.family-tabs .fh-tabs__item--active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 32rpx;
  height: 4rpx;
  background: var(--fh-green);
  border-radius: 2rpx;
}

.family-content {
  flex: 1;
  padding: 20rpx;
  box-sizing: border-box;
}

.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.modal-body {
  width: 80%;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
  box-shadow: var(--fh-shadow);
}

.family-list-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 20rpx;
  border-radius: 16rpx;
  margin-bottom: 12rpx;
  background: var(--fh-bg-soft);
}

.family-list-item--active {
  background: var(--fh-green-soft);
}
</style>