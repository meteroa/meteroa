<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <!-- Family Banner -->
    <view class="family-banner" :class="motionClass">
      <view class="family-avatar">
        <tm-icon name="group-line" size="46" color="#ffffff"></tm-icon>
      </view>
      <view class="family-info">
        <view class="family-info-top">
          <view style="display: flex; align-items: center; gap: 12rpx;">
            <view class="name">{{ familyDetail.name || '我的家庭' }}</view>
            <view v-if="isOwner" class="edit-name-btn" @click="openEditFamilyName" aria-label="编辑家庭名称">
              <tm-icon name="edit-line" size="18" color="#1fbe6b"></tm-icon>
              <text style="font-size: 22rpx; color: #1fbe6b; font-weight: 500; margin-left: 4rpx;">改名</text>
            </view>
          </view>
          <view class="header-add-btn" @click="handleTabAdd">
            <tm-icon name="add-line" size="17" color="#fff"></tm-icon>
            <text>{{ tabAddLabel }}</text>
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
    <FHInputModal
      v-model:visible="showEditNameModal"
      title="修改家庭名称"
      @confirm="handleSaveFamilyName"
    >
      <view class="form-group" style="padding-top: 16rpx;">
        <text class="form-label">新家庭名称 *</text>
        <input class="form-input" v-model="editNameInput" placeholder="请输入新家庭名称" />
      </view>
    </FHInputModal>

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
        <FamilyFeed ref="familyFeedRef" />
        <view class="feed-more-btn" @click="goEventsPage">查看更多事件 ›</view>
      </view>
      <view class="tab-content" v-if="activeTab === 1">
        <TodoList ref="familyTodoListRef" scope="family" />
      </view>
      <view class="tab-content" v-if="activeTab === 2">
        <FamilyRelation ref="familyRelationRef" :members="members" />
      </view>
      <view class="tab-content" v-if="activeTab === 3">
        <FamilyAsset ref="familyAssetRef" />
      </view>
      <view class="tab-content" v-if="activeTab === 4">
        <FamilyArchive ref="familyArchiveRef" />
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <FHTabbar :current="1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { api } from "../../utils/api";
import FHHeader from "../../components/FHHeader.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import { useTabPageMotion } from "../../composables/useTabMotion";

const { motionClass } = useTabPageMotion(1);
import FamilyFeed from "./components/FamilyFeed.vue";
import FamilyRelation from "./components/FamilyRelation.vue";
import FamilyAsset from "./components/FamilyAsset.vue";
import FamilyArchive from "./components/FamilyArchive.vue";
import TodoList from "../../components/TodoList.vue";
import FHTabbar from "../../components/FHTabbar.vue";

const activeTab = ref(0);
const tabs = ["动态", "待办", "关系", "资产", "档案"];
const tabAddLabels = ["添加记录", "添加待办", "添加关系", "添加资产", "添加档案"];
const familyDetail = ref<any>({});
const members = ref<any[]>([]);

const tabAddLabel = computed(() => tabAddLabels[activeTab.value] || '添加');

// Refs for child components
const familyFeedRef = ref<any>(null);
const familyTodoListRef = ref<any>(null);
const familyRelationRef = ref<any>(null);
const familyAssetRef = ref<any>(null);
const familyArchiveRef = ref<any>(null);

watch(activeTab, (val) => {
  if (val === 3) {
    nextTick(() => {
      familyAssetRef.value?.loadAll?.();
    });
  } else if (val === 0) {
    nextTick(() => {
      familyFeedRef.value?.refresh?.();
    });
  }
});

function handleTabAdd() {
  if (activeTab.value === 0) {
    // 动态 - 添加生活记录（会进入动态流）
    uni.navigateTo({ url: '/pages/family/log-add' });
  } else if (activeTab.value === 1) {
    // 待办 - 打开新增待办弹窗
    familyTodoListRef.value?.openAdd?.();
  } else if (activeTab.value === 2) {
    // 关系 - trigger add relation dialog
    familyRelationRef.value?.openAddDialog?.();
  } else if (activeTab.value === 3) {
    // 资产 - trigger add asset dialog
    familyAssetRef.value?.openAddDialog?.();
  } else if (activeTab.value === 4) {
    // 档案 - trigger add archive dialog
    familyArchiveRef.value?.openAdd?.();
  }
}

function goEventsPage() {
  uni.navigateTo({ url: "/pages/events/index" });
}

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

onLoad((query: any) => {
  const tab = parseInt(query?.tab ?? '', 10);
  if (!isNaN(tab) && tab >= 0 && tab < tabs.length) {
    activeTab.value = tab;
  }
});
onShow(() => {
  const pending = uni.getStorageSync("family_pending_tab");
  if (pending !== "" && pending !== undefined && pending !== null) {
    const tab = parseInt(String(pending), 10);
    uni.removeStorageSync("family_pending_tab");
    if (!isNaN(tab) && tab >= 0 && tab < tabs.length) {
      activeTab.value = tab;
    }
  }
  loadFamily();
});
onMounted(() => { loadFamily(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f5f4; overflow: hidden; box-sizing: border-box; }
.circle-action-btn { width: 44rpx; height: 44rpx; border-radius: 50%; background: #eefaf4; border: 1rpx solid rgba(5, 150, 105, 0.20); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background 0.16s ease; }
.circle-action-btn:active { background: #d6f3e4; transform: scale(0.92); }
.edit-name-btn { display: flex; align-items: center; padding: 6rpx 16rpx; border-radius: 999rpx; background: #eefaf4; border: 1rpx solid rgba(5, 150, 105, 0.20); cursor: pointer; transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background 0.16s ease; }
.edit-name-btn:active { background: #d6f3e4; transform: scale(0.95); }

.header-add-btn {
  background: linear-gradient(135deg, #0ea76b 0%, #059669 65%, #047857 100%);
  color: #fff;
  font-size: 25rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 14rpx 26rpx;
  border-radius: 22rpx;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 8rpx 20rpx -4rpx rgba(5, 150, 105, 0.36), inset 0 2rpx 0 rgba(255, 255, 255, 0.26);
  margin-left: auto;
  flex-shrink: 0;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), filter 0.16s ease;
}
.header-add-btn:active { transform: scale(0.95); filter: brightness(0.94); }

.family-info-top { display: flex; align-items: center; justify-content: space-between; width: 100%; }

.family-banner { background: #ffffff; padding: 26rpx 30rpx 30rpx; display: flex; align-items: center; gap: 24rpx; border-bottom: 1rpx solid rgba(20, 33, 28, 0.06); flex-shrink: 0; animation: tabFadeUp 0.32s cubic-bezier(0.23, 1, 0.32, 1); }
.family-avatar { width: 98rpx; height: 98rpx; border-radius: 30rpx; background: linear-gradient(145deg, #0ea76b 0%, #059669 65%, #047857 100%); display: flex; align-items: center; justify-content: center; color: #fff; font-size: 46rpx; box-shadow: 0 10rpx 24rpx -6rpx rgba(5, 150, 105, 0.38), inset 0 2rpx 0 rgba(255, 255, 255, 0.28); }
.family-info { flex: 1; }
.family-info .name { font-size: 35rpx; font-weight: 800; color: #14211c; letter-spacing: -0.01em; }
.family-info .meta { font-size: 25rpx; color: #63756e; margin-top: 4rpx; display: flex; gap: 24rpx; font-variant-numeric: tabular-nums; }
.family-info .btn { padding: 12rpx 32rpx; border-radius: 40rpx; border: 2rpx solid #059669; color: #059669; background: none; font-size: 26rpx; cursor: pointer; font-weight: 600; outline: none; line-height: 1; }
.family-info .btn:active { background: rgba(5, 150, 105, 0.08); }

.tab-nav { display: flex; background: rgba(255, 255, 255, 0.94); backdrop-filter: blur(12px); border-bottom: 1rpx solid rgba(20, 33, 28, 0.08); position: sticky; top: 0; z-index: 5; flex-shrink: 0; }
.tab-nav-btn { flex: 1; padding: 24rpx 0; border: none; background: none; font-size: 28rpx; font-weight: 500; color: #63756e; text-align: center; position: relative; transition: color .18s ease; outline: none; }
.tab-nav-btn::after { content: ''; position: absolute; bottom: 0; left: 50%; transform: translateX(-50%) scaleX(0); width: 44rpx; height: 6rpx; background: linear-gradient(90deg, #0ea76b, #059669); border-radius: 999rpx; opacity: 0; transition: transform .24s cubic-bezier(0.23, 1, 0.32, 1), opacity .18s ease; }
.tab-nav-btn.active { color: #047857; font-weight: 700; }
.tab-nav-btn.active::after { opacity: 1; transform: translateX(-50%) scaleX(1); }

.content-scroll { flex: 1; height: 0; overflow-y: auto; overflow-x: hidden; }
.tab-content { padding: 28rpx 24rpx 0; box-sizing: border-box; animation: tabFadeUp 0.28s cubic-bezier(0.23, 1, 0.32, 1); }

.feed-more-btn {
  margin: 8rpx 0 24rpx;
  padding: 22rpx 0;
  text-align: center;
  font-size: 26rpx;
  font-weight: 600;
  color: #047857;
  background: #ffffff;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  border-radius: 26rpx;
  box-shadow: 0 2rpx 6rpx rgba(16, 30, 24, 0.03), 0 8rpx 20rpx -4rpx rgba(16, 30, 24, 0.05);
  cursor: pointer;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background-color 0.16s ease;
}
.feed-more-btn:active { background: #eefaf4; transform: scale(0.98); }

@keyframes tabFadeUp {
  from { opacity: 0; transform: translateY(12rpx); }
  to { opacity: 1; transform: translateY(0); }
}

/* ===== Header ===== */
</style>