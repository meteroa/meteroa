<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <!-- Family Banner -->
    <view class="family-banner">
      <view class="family-avatar">👨‍👩‍👧‍👦</view>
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
onMounted(() => { loadFamily(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.circle-action-btn { width: 44rpx; height: 44rpx; border-radius: 50%; background: #eefcf3; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s; }
.circle-action-btn:active { background: #dcfce7; }
.edit-name-btn { display: flex; align-items: center; padding: 8rpx 16rpx; border-radius: 20rpx; background: #eefcf3; cursor: pointer; transition: background 0.2s; }
.edit-name-btn:active { background: #dcfce7; }

.header-add-btn {
  background: #f5b942;
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 14rpx 28rpx;
  border-radius: 36rpx;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 6rpx 16rpx rgba(245, 185, 66, 0.35);
  margin-left: auto;
  flex-shrink: 0;
}
.header-add-btn:active { opacity: 0.85; }

.family-info-top { display: flex; align-items: center; justify-content: space-between; width: 100%; }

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

.content-scroll { flex: 1; height: 0; overflow-y: auto; overflow-x: hidden; }
.tab-content { padding: 32rpx 24rpx 0; box-sizing: border-box; }

.feed-more-btn {
  margin: 8rpx 0 24rpx;
  padding: 20rpx 0;
  text-align: center;
  font-size: 26rpx;
  font-weight: 600;
  color: #576b95;
  background: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.02);
  cursor: pointer;
}
.feed-more-btn:active { background: #f3f4f6; }

/* ===== Header ===== */
</style>