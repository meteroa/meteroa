<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="fh-section-title">当前家庭</view>
      <text class="fh-value-lg">{{ familyDetail.name || '未选择' }}</text>
      <view v-if="familyDetail.inviteCode" class="invite-row">
        <text class="fh-label">邀请码：</text>
        <text class="invite-code">{{ familyDetail.inviteCode }}</text>
      </view>
      <view class="family-actions">
        <view class="fh-button fh-button--secondary family-actions__item" @click="showSwitchFamily = true">切换家庭</view>
        <view class="fh-button fh-button--primary family-actions__item" @click="handleRefreshInvite">刷新邀请码</view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">成员列表</view>
      <view v-if="members.length === 0" class="empty-hint">
        <text class="fh-label">暂无成员信息</text>
      </view>
      <view class="fh-list-item" v-for="member in members" :key="member.id">
        <view>
          <text class="member-name">{{ member.nickname }}</text>
          <text class="member-role">{{ member.role === 1 ? '家庭管理员' : '家庭成员' }}</text>
        </view>
        <text class="fh-label">{{ member.phone }}</text>
      </view>
    </view>

    <!-- Switch family modal -->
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
.invite-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 16rpx;
}

.invite-code {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--fh-green);
  letter-spacing: 4rpx;
}

.family-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 28rpx;
}

.family-actions__item {
  font-size: 26rpx;
}

.member-name {
  display: block;
  font-size: 28rpx;
}

.member-role {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--fh-text-muted);
}

.empty-hint {
  padding: 40rpx 0;
  text-align: center;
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
