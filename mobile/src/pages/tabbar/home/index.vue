<template>
  <view class="fh-page">
    <!-- Loading indicator -->
    <view v-if="loading" class="loading-overlay">
      <text class="loading-text">加载中...</text>
    </view>

    <FHHeader :meta="familyName || '未选择家庭'" :title="monthLabel" action-text="本月" />

    <view class="fh-card hero-card">
      <text class="fh-label">本月结余</text>
      <text class="fh-value-xl">¥ {{ formatNum(stats.balance) }}</text>
      <view class="hero-card__stats">
        <view>
          <text class="fh-label">收入</text>
          <text class="hero-card__value hero-card__value--in">¥ {{ formatNum(stats.income) }}</text>
        </view>
        <view>
          <text class="fh-label">支出</text>
          <text class="hero-card__value hero-card__value--out">¥ {{ formatNum(stats.expense) }}</text>
        </view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">快捷入口</view>
      <view class="quick-grid">
        <navigator url="/pages/tabbar/accounting/index" open-type="switchTab" class="quick-grid__item">
          <text class="quick-grid__icon">+</text>
          <text class="quick-grid__text">记一笔</text>
        </navigator>
        <navigator url="/pages/vehicle/refuel" class="quick-grid__item">
          <text class="quick-grid__icon">⛽</text>
          <text class="quick-grid__text">加油</text>
        </navigator>
        <navigator url="/pages/family/index" class="quick-grid__item">
          <text class="quick-grid__icon">👨‍👩‍👧</text>
          <text class="quick-grid__text">家庭</text>
        </navigator>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">最近记录</view>
      <view v-if="records.length === 0" class="empty-hint">
        <text class="fh-label">暂无记录</text>
      </view>
      <view class="fh-list-item" v-for="item in records" :key="item.id" @click="goToDetail(item)">
        <view>
          <text class="record-title">{{ item.categoryName }}</text>
          <text class="record-date">{{ item.recordDate }}</text>
        </view>
        <text class="record-amount" :class="item.type === 1 ? 'in' : 'out'">
          {{ item.type === 1 ? '+' : '-' }} ¥{{ item.amount }}
        </text>
      </view>
    </view>

    <!-- Family creation prompt if no family -->
    <view v-if="!loading && !hasFamilyId" class="fh-card">
      <view class="fh-section-title">还没有家庭</view>
      <text class="fh-label" style="margin-bottom: 20rpx; display: block;">创建或加入一个家庭后，就可以开始记账啦</text>
      <view class="family-prompt__actions">
        <view class="fh-button fh-button--primary family-prompt__btn" @click="showCreateFamily = true">创建家庭</view>
        <view class="fh-button fh-button--secondary family-prompt__btn" @click="showJoinFamily = true">加入家庭</view>
      </view>
    </view>

    <!-- Pull to refresh hint -->
    <view class="refresh-hint" @click="loadData">
      <text class="refresh-hint__text">下拉刷新</text>
    </view>

    <!-- Create family modal -->
    <view v-if="showCreateFamily" class="modal-mask" @click="showCreateFamily = false">
      <view class="modal-body" @click.stop>
        <view class="fh-section-title">创建家庭</view>
        <input class="fh-input" v-model="newFamilyName" placeholder="输入家庭名称" />
        <view class="auth-page__gap-lg"></view>
        <view class="fh-button fh-button--primary" @click="handleCreateFamily">创建</view>
      </view>
    </view>

    <!-- Join family modal -->
    <view v-if="showJoinFamily" class="modal-mask" @click="showJoinFamily = false">
      <view class="modal-body" @click.stop>
        <view class="fh-section-title">加入家庭</view>
        <input class="fh-input" v-model="inviteCode" placeholder="输入邀请码" />
        <view class="auth-page__gap-lg"></view>
        <view class="fh-button fh-button--primary" @click="handleJoinFamily">加入</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../../components/FHHeader.vue";
import { api } from "../../../utils/api.js";

const familyName = ref("");
const hasFamilyId = ref(false);
const stats = ref({ income: 0, expense: 0, balance: 0 });
const records = ref([]);
const loading = ref(false);

const showCreateFamily = ref(false);
const showJoinFamily = ref(false);
const newFamilyName = ref("");
const inviteCode = ref("");

const now = new Date();
const yearMonth = ref(
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
);
const monthLabel = computed(() => {
  const parts = yearMonth.value.split("-");
  return `${parseInt(parts[1])}月`;
});

function formatNum(val) {
  const n = Number(val) || 0;
  return n.toLocaleString("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

async function loadData() {
  // Check login
  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
    return;
  }

  loading.value = true;

  // Check user info for family
  try {
    const userRes = await api.getUserInfo();
    if (userRes.code === 200 && userRes.data) {
      hasFamilyId.value = !!userRes.data.currentFamilyId;
      uni.setStorageSync("familyhub_user", JSON.stringify(userRes.data));
    }
  } catch (e) {
    console.error("Failed to fetch user info", e);
  } finally {
    loading.value = false;
  }

  if (!hasFamilyId.value) return;

  loading.value = true;

  // Load family name
  try {
    const familyRes = await api.getCurrentFamily();
    if (familyRes.code === 200 && familyRes.data) {
      familyName.value = familyRes.data.name;
    }
  } catch (e) {
    console.error("Failed to fetch family", e);
  }

  // Load monthly stats
  try {
    const statsRes = await api.getMonthlyStats(yearMonth.value);
    if (statsRes.code === 200 && statsRes.data) {
      stats.value = {
        income: statsRes.data.income || 0,
        expense: statsRes.data.expense || 0,
        balance: statsRes.data.balance || 0,
      };
    }
  } catch (e) {
    console.error("Failed to fetch stats", e);
  }

  // Load recent records
  try {
    const recRes = await api.getRecords(yearMonth.value, 1, 5);
    if (recRes.code === 200 && recRes.data) {
      records.value = recRes.data.items || [];
    }
  } catch (e) {
    console.error("Failed to fetch records", e);
  } finally {
    loading.value = false;
  }
}

async function handleCreateFamily() {
  if (!newFamilyName.value) {
    uni.showToast({ title: "请输入家庭名称", icon: "none" });
    return;
  }
  try {
    const res = await api.createFamily({ name: newFamilyName.value });
    if (res.code === 200) {
      uni.showToast({ title: "创建成功", icon: "success" });
      showCreateFamily.value = false;
      newFamilyName.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "创建失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

async function handleJoinFamily() {
  if (!inviteCode.value) {
    uni.showToast({ title: "请输入邀请码", icon: "none" });
    return;
  }
  try {
    const res = await api.joinFamily(inviteCode.value);
    if (res.code === 200) {
      uni.showToast({ title: "加入成功", icon: "success" });
      showJoinFamily.value = false;
      inviteCode.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "加入失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

function goToDetail(item) {
  uni.navigateTo({
    url: `/pages/accounting/detail?recordData=${encodeURIComponent(JSON.stringify(item))}`,
  });
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.hero-card {
  background: var(--fh-bg-hero);
}

.hero-card__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  margin-top: 28rpx;
}

.hero-card__value {
  display: block;
  margin-top: 12rpx;
  font-size: 40rpx;
  font-weight: 700;
}

.hero-card__value--in {
  color: var(--fh-green);
}

.hero-card__value--out {
  color: var(--fh-red);
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20rpx;
}

.quick-grid__item {
  padding: 24rpx 16rpx;
  border-radius: 24rpx;
  background: var(--fh-bg-soft);
  text-align: center;
}

.quick-grid__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: #ffffff;
  color: var(--fh-green);
  font-size: 36rpx;
  font-weight: 700;
}

.quick-grid__text {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  color: var(--fh-text-primary);
}

.record-title {
  display: block;
  font-size: 28rpx;
  color: var(--fh-text-primary);
}

.record-date {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--fh-text-muted);
}

.record-amount {
  font-size: 30rpx;
  font-weight: 700;
}

.record-amount.out {
  color: var(--fh-red);
}

.record-amount.in {
  color: var(--fh-green);
}

.empty-hint {
  padding: 40rpx 0;
  text-align: center;
}

.family-prompt__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.family-prompt__btn {
  font-size: 26rpx;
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

.auth-page__gap-lg {
  height: 32rpx;
}

.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  background: rgba(255, 255, 255, 0.9);
  padding: 20rpx;
  text-align: center;
}

.loading-text {
  font-size: 24rpx;
  color: var(--fh-text-muted);
}

.refresh-hint {
  padding: 24rpx;
  text-align: center;
}

.refresh-hint__text {
  font-size: 22rpx;
  color: var(--fh-text-muted);
}
</style>
