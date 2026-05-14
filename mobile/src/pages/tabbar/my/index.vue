<template>
  <view class="fh-page">
    <FHHeader meta="个人中心" :title="userInfo.nickname || '未登录'" action-text="家庭成员" />

    <view class="fh-card profile-card">
      <view class="profile-card__avatar">{{ avatarLetter }}</view>
      <view>
        <text class="profile-card__name">{{ userInfo.nickname || '未登录' }}</text>
        <text class="profile-card__sub">{{ userInfo.phone || '' }}</text>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-list-item" v-for="item in menus" :key="item.label" @click="handleMenuClick(item)">
        <text>{{ item.label }}</text>
        <text class="fh-label">{{ item.value || '前往 →' }}</text>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-list-item" @click="handleLogout">
        <text class="logout-text">退出登录</text>
        <text class="fh-label">→</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../../components/FHHeader.vue";
import { api } from "../../../utils/api.js";

const userInfo = ref({});
const familyName = ref("未选择");
const memberCount = ref(0);
const vehicleCount = ref(0);

const avatarLetter = computed(() => {
  const name = userInfo.value.nickname || "";
  return name.charAt(0).toUpperCase() || "?";
});

const menus = computed(() => [
  { label: "系统消息", value: "", url: "/pages/notification/index" },
  { label: "当前家庭", value: familyName.value, url: "/pages/family/index" },
  { label: "家庭成员", value: memberCount.value ? `${memberCount.value} 人` : "--", url: "/pages/family/index" },
  { label: "车辆管理", value: vehicleCount.value ? `${vehicleCount.value} 辆` : "--", url: "/pages/vehicle/list" },
  { label: "资产管理", value: "", url: "/pages/asset/index" },
  { label: "家庭待办", value: "", url: "/pages/todo/index" },
]);

function handleMenuClick(item) {
  if (item.url) {
    if (item.url === '/pages/family/index' || item.url === '/pages/todo/index') {
      uni.switchTab({ url: item.url });
    } else {
      uni.navigateTo({ url: item.url });
    }
  }
}

async function loadProfile() {
  try {
    const res = await api.getUserInfo();
    if (res.code === 200 && res.data) {
      userInfo.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }

  // Load family info
  try {
    const familyRes = await api.getCurrentFamily();
    if (familyRes.code === 200 && familyRes.data) {
      familyName.value = familyRes.data.name;
      memberCount.value = familyRes.data.members ? familyRes.data.members.length : 0;
    }
  } catch (e) {
    // no family
  }

  // Load vehicles
  try {
    const vRes = await api.getVehicles();
    if (vRes.code === 200 && vRes.data) {
      vehicleCount.value = vRes.data.length;
    }
  } catch (e) {
    // no vehicles
  }
}

function handleLogout() {
  uni.showModal({
    title: "确认退出",
    content: "退出后需要重新登录",
    success: (res) => {
      if (res.confirm) {
        uni.removeStorageSync("familyhub_token");
        uni.removeStorageSync("familyhub_user");
        uni.reLaunch({ url: "/pages/login/index" });
      }
    },
  });
}

onMounted(() => {
  loadProfile();
});
</script>

<style scoped>
.profile-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.profile-card__avatar {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: var(--fh-green-soft);
  color: var(--fh-green);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  font-weight: 700;
}

.profile-card__name {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
}

.profile-card__sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--fh-text-muted);
}

.logout-text {
  color: var(--fh-red);
}
</style>
