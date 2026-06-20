<template>
  <view class="page-wrap">
    <!-- Header -->
    <view class="header">
      <view class="header-back" @click="goBack">
        <tm-icon name="arrow-left-s-line" size="26" color="#4b5563"></tm-icon>
      </view>
      <view class="header-logo" style="display: flex; align-items: center; gap: 10rpx; text-decoration: none;">
        <!-- Castle logo -->
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
        </svg>
        <text style="font-size: 40rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view style="width: 40rpx;"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- 1. Current Family Card -->
      <view class="section-card" v-if="currentFamily.id">
        <view class="section-header-row">
          <text class="section-title">当前激活家庭</text>
          <view class="badge-owner" v-if="isOwner">创建者</view>
        </view>
        
        <view class="current-family-details">
          <view class="family-name-row">
            <text class="family-name">{{ currentFamily.name }}</text>
            <view class="circle-action-btn" v-if="isOwner" @click="openEditFamily(currentFamily)" aria-label="编辑">
              <tm-icon name="edit-line" size="14" color="#1fbe6b"></tm-icon>
            </view>
          </view>
          
          <view class="invite-code-row">
            <text class="invite-lbl">邀请码: </text>
            <text class="invite-val">{{ currentFamily.inviteCode }}</text>
            <view class="circle-action-btn" v-if="isOwner" @click="handleRefreshInvite" aria-label="刷新">
              <tm-icon name="loop-right-line" size="12" color="#1fbe6b"></tm-icon>
            </view>
          </view>
        </view>

        <!-- Member list -->
        <view class="members-list-section">
          <text class="members-lbl">家庭成员 ({{ currentFamily.members?.length || 0 }}人)</text>
          <view class="member-item" v-for="m in currentFamily.members" :key="m.userId">
            <view class="member-avatar">👤</view>
            <view class="member-info">
              <text class="member-name">{{ m.nickname }}</text>
              <text class="member-phone">{{ m.phone }}</text>
            </view>
            <text class="member-role" :class="{ owner: m.role === 1 }">{{ m.role === 1 ? '创建者' : '成员' }}</text>
            <!-- Delete member button (restricted to owner removing others) -->
            <view class="member-delete-btn" v-if="isOwner && m.userId !== userId" @click="handleRemoveMember(m)">
              <tm-icon name="delete-bin-line" size="16" color="#ea5b5b"></tm-icon>
            </view>
          </view>
        </view>

        <!-- Family Leave or Delete -->
        <view class="action-row-wrap" style="margin-top: 32rpx;">
          <button v-if="isOwner" class="btn-danger" @click="handleDeleteFamily(currentFamily)">解散当前家庭</button>
          <button v-else class="btn-danger-outline" @click="handleLeaveFamily(currentFamily)">退出该家庭</button>
        </view>
      </view>

      <view class="section-card" v-else>
        <text class="empty-text">您目前尚未加入或创建任何家庭，请在下方添加或加入。</text>
      </view>

      <!-- 2. Family List Selection -->
      <view class="section-card" v-if="familyList.length > 1">
        <text class="section-title" style="margin-bottom: 20rpx;">我的全部家庭</text>
        <view class="family-list-item" v-for="f in familyList" :key="f.id" :class="{ active: f.id === currentFamily.id }">
          <view class="fam-info-col">
            <text class="fam-name">{{ f.name }}</text>
            <text class="fam-role-tag">{{ f.role === 1 ? '创建者' : '成员' }}</text>
          </view>
          <view class="fam-actions-col">
            <button v-if="f.id !== currentFamily.id" class="btn-switch" @click="handleSwitchFamily(f.id)">切换</button>
            <text v-else class="active-lbl">当前激活</text>
          </view>
        </view>
      </view>

      <!-- 3. Join or Create -->
      <view class="section-card">
        <text class="section-title" style="margin-bottom: 24rpx;">新建或加入家庭</text>
        <view style="display: flex; gap: 16rpx;">
          <button class="btn-action-primary" @click="showCreateModal = true">创建新家庭</button>
          <button class="btn-action-outline" @click="showJoinModal = true">加入其他家庭</button>
        </view>
      </view>

      <view style="height: 140rpx;"></view>
    </scroll-view>

    <!-- Modals -->
    <!-- Create Family Modal -->
    <tm-modal v-model:show="showCreateModal" title="新建家庭" :show-cancel="true" confirm-text="创建" @confirm="handleCreateFamily">
      <view style="padding: 24rpx 0;">
        <tm-input v-model="createNameInput" placeholder="请输入家庭名称"></tm-input>
      </view>
    </tm-modal>

    <!-- Join Family Modal -->
    <tm-modal v-model:show="showJoinModal" title="加入家庭" :show-cancel="true" confirm-text="加入" @confirm="handleJoinFamily">
      <view style="padding: 24rpx 0;">
        <tm-input v-model="joinInviteCode" placeholder="请输入6位家庭邀请码"></tm-input>
      </view>
    </tm-modal>

    <!-- Edit Family Modal -->
    <tm-modal v-model:show="showEditModal" title="修改家庭名称" :show-cancel="true" confirm-text="保存" @confirm="handleSaveFamilyName">
      <view style="padding: 24rpx 0;">
        <tm-input v-model="editNameInput" placeholder="请输入新家庭名称"></tm-input>
      </view>
    </tm-modal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import FHTabbar from "../../components/FHTabbar.vue";
import { api } from "../../utils/api";

const userId = ref<number>(0);
const currentFamily = ref<any>({});
const familyList = ref<any[]>([]);

const showCreateModal = ref(false);
const createNameInput = ref("");

const showJoinModal = ref(false);
const joinInviteCode = ref("");

const showEditModal = ref(false);
const editNameInput = ref("");

const isOwner = computed(() => {
  return currentFamily.value && currentFamily.value.ownerId === userId.value;
});

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/my/index" });
  }
}

async function loadData() {
  const userStr = uni.getStorageSync("familyhub_user");
  if (userStr) {
    userId.value = JSON.parse(userStr).id;
  }

  try {
    const res = await api.getCurrentFamily();
    if (res.code === 200 && res.data) {
      currentFamily.value = res.data;
    } else {
      currentFamily.value = {};
    }
  } catch {
    currentFamily.value = {};
  }

  try {
    const res = await api.getFamilies();
    if (res.code === 200 && res.data) {
      familyList.value = res.data;
    }
  } catch { /* ignore */ }
}

async function handleSwitchFamily(familyId: number) {
  uni.showLoading({ title: "切换中..." });
  try {
    const res = await api.switchFamily(familyId);
    if (res.code === 200) {
      uni.showToast({ title: "切换成功", icon: "success" });
      
      const userStr = uni.getStorageSync("familyhub_user");
      if (userStr) {
        const u = JSON.parse(userStr);
        u.currentFamilyId = familyId;
        uni.setStorageSync("familyhub_user", JSON.stringify(u));
      }
      
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "切换失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

async function handleCreateFamily() {
  if (!createNameInput.value.trim()) {
    uni.showToast({ title: "名称不能为空", icon: "none" });
    return;
  }
  try {
    const res = await api.createFamily({ name: createNameInput.value.trim() });
    if (res.code === 200) {
      uni.showToast({ title: "创建成功", icon: "success" });
      createNameInput.value = "";
      showCreateModal.value = false;
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "创建失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "操作失败", icon: "none" });
  }
}

async function handleJoinFamily() {
  if (!joinInviteCode.value.trim()) {
    uni.showToast({ title: "邀请码不能为空", icon: "none" });
    return;
  }
  try {
    const res = await api.joinFamily(joinInviteCode.value.trim());
    if (res.code === 200) {
      uni.showToast({ title: "加入成功", icon: "success" });
      joinInviteCode.value = "";
      showJoinModal.value = false;
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "加入失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "操作失败", icon: "none" });
  }
}

function openEditFamily(f: any) {
  editNameInput.value = f.name || "";
  showEditModal.value = true;
}

async function handleSaveFamilyName() {
  if (!editNameInput.value.trim()) {
    uni.showToast({ title: "家庭名称不能为空", icon: "none" });
    return;
  }
  try {
    const res = await api.updateFamily(currentFamily.value.id, editNameInput.value.trim());
    if (res.code === 200) {
      uni.showToast({ title: "修改成功", icon: "success" });
      showEditModal.value = false;
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "修改失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "修改失败", icon: "none" });
  }
}

async function handleRefreshInvite() {
  uni.showLoading({ title: "刷新中..." });
  try {
    const res = await api.refreshInviteCode();
    if (res.code === 200 && res.data) {
      currentFamily.value.inviteCode = res.data.inviteCode;
      uni.showToast({ title: "已刷新邀请码", icon: "success" });
    } else {
      uni.showToast({ title: res.msg || "刷新失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "操作失败", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

function handleRemoveMember(m: any) {
  uni.showModal({
    title: "确认移出",
    content: `确定要将成员 [${m.nickname}] 移出家庭吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.removeFamilyMember(currentFamily.value.id, m.userId);
          if (r.code === 200) {
            uni.showToast({ title: "移出成功", icon: "success" });
            await loadData();
          } else {
            uni.showToast({ title: r.msg || "操作失败", icon: "none" });
          }
        } catch {
          uni.showToast({ title: "网络异常", icon: "none" });
        }
      }
    }
  });
}

function handleDeleteFamily(f: any) {
  uni.showModal({
    title: "危险操作",
    content: `确定要解散家庭 [${f.name}] 吗？解散后所有关联的财务、车辆、日志、待办数据将永久清除！`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamily(f.id);
          if (r.code === 200) {
            uni.showToast({ title: "解散成功", icon: "success" });
            
            const userStr = uni.getStorageSync("familyhub_user");
            if (userStr) {
              const u = JSON.parse(userStr);
              u.currentFamilyId = null;
              uni.setStorageSync("familyhub_user", JSON.stringify(u));
            }

            await loadData();
          } else {
            uni.showToast({ title: r.msg || "解散失败", icon: "none" });
          }
        } catch {
          uni.showToast({ title: "网络异常", icon: "none" });
        }
      }
    }
  });
}

function handleLeaveFamily(f: any) {
  uni.showModal({
    title: "退出家庭",
    content: `确定要退出家庭 [${f.name}] 吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamily(f.id);
          if (r.code === 200) {
            uni.showToast({ title: "退出成功", icon: "success" });
            
            const userStr = uni.getStorageSync("familyhub_user");
            if (userStr) {
              const u = JSON.parse(userStr);
              u.currentFamilyId = null;
              uni.setStorageSync("familyhub_user", JSON.stringify(u));
            }

            await loadData();
          } else {
            uni.showToast({ title: r.msg || "操作失败", icon: "none" });
          }
        } catch {
          uni.showToast({ title: "网络异常", icon: "none" });
        }
      }
    }
  });
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }

.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.section-card { background: #ffffff; border-radius: 24rpx; padding: 32rpx; margin-bottom: 24rpx; border: 1rpx solid #e5e5e5; box-shadow: 0 4rpx 16rpx rgba(0,0,0,0.02); }
.section-header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; }
.section-title { font-size: 30rpx; font-weight: 700; color: #1f2937; }

.badge-owner { font-size: 20rpx; background: #e8f5e9; color: #2e7d32; padding: 4rpx 12rpx; border-radius: 8rpx; font-weight: 600; }

.current-family-details { background: #fafafa; border-radius: 16rpx; padding: 24rpx; border: 1rpx solid #f0f0f0; margin-bottom: 28rpx; }
.family-name-row { display: flex; align-items: center; gap: 16rpx; margin-bottom: 16rpx; }
.family-name { font-size: 32rpx; font-weight: 700; color: #000; }

.invite-code-row { display: flex; align-items: center; gap: 12rpx; font-size: 26rpx; color: #5f6368; }
.invite-lbl { font-weight: 500; }
.invite-val { font-weight: 700; color: #1fbe6b; letter-spacing: 1rpx; }

.circle-action-btn { width: 44rpx; height: 44rpx; border-radius: 50%; background: #eefcf3; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s; }
.circle-action-btn:active { background: #dcfce7; }

.members-list-section { display: flex; flex-direction: column; gap: 16rpx; }
.members-lbl { font-size: 26rpx; font-weight: 600; color: #5f6368; border-bottom: 1rpx solid #f0f0f0; padding-bottom: 12rpx; margin-bottom: 4rpx; }

.member-item { display: flex; align-items: center; gap: 16rpx; padding: 16rpx 0; border-bottom: 1rpx dashed #f0f0f0; }
.member-item:last-child { border-bottom: none; }

.member-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; background: #f0f0f0; display: flex; align-items: center; justify-content: center; font-size: 32rpx; }
.member-info { flex: 1; display: flex; flex-direction: column; gap: 2rpx; }
.member-name { font-size: 28rpx; font-weight: 600; color: #1f2937; }
.member-phone { font-size: 22rpx; color: #8f9499; }

.member-role { font-size: 20rpx; color: #5f6368; padding: 2rpx 10rpx; border-radius: 6rpx; background: #f0f0f0; font-weight: 500; }
.member-role.owner { background: #eefcf3; color: #1fbe6b; }

.member-delete-btn { width: 56rpx; height: 56rpx; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #fff5f5; cursor: pointer; }
.member-delete-btn:active { background: #fee2e2; }

.btn-danger { width: 100%; height: 80rpx; background: #ea5b5b; color: #fff; font-size: 26rpx; font-weight: 600; border: none; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; box-shadow: 0 4rpx 12rpx rgba(234,91,91,0.2); }
.btn-danger:active { background: #d32f2f; }

.btn-danger-outline { width: 100%; height: 80rpx; background: none; border: 2rpx solid #ea5b5b; color: #ea5b5b; font-size: 26rpx; font-weight: 600; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; }
.btn-danger-outline:active { background: #fff5f5; }

.family-list-item { display: flex; justify-content: space-between; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f3f4f6; }
.family-list-item:last-child { border-bottom: none; }
.family-list-item.active .fam-name { color: #1fbe6b; font-weight: 700; }

.fam-info-col { display: flex; flex-direction: column; gap: 4rpx; }
.fam-name { font-size: 28rpx; color: #374151; font-weight: 500; }
.fam-role-tag { font-size: 20rpx; color: #8f9499; }

.fam-actions-col { display: flex; align-items: center; }
.btn-switch { height: 54rpx; padding: 0 24rpx; background: #1fbe6b; color: #fff; font-size: 22rpx; border: none; border-radius: 28rpx; display: flex; align-items: center; font-weight: 600; }
.btn-switch:active { opacity: 0.85; }

.active-lbl { font-size: 22rpx; color: #1fbe6b; font-weight: 600; }

.btn-action-primary { flex: 1; height: 88rpx; background: #1fbe6b; color: #fff; border-radius: 16rpx; border: none; font-size: 26rpx; font-weight: 600; display: flex; align-items: center; justify-content: center; box-shadow: 0 4rpx 12rpx rgba(31,190,107,0.15); }
.btn-action-primary:active { opacity: 0.85; }

.btn-action-outline { flex: 1; height: 88rpx; background: none; border: 2rpx solid #1fbe6b; color: #1fbe6b; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; display: flex; align-items: center; justify-content: center; }
.btn-action-outline:active { background: #eefcf3; }

.empty-text { font-size: 26rpx; color: #8f9499; text-align: center; display: block; line-height: 1.6; }
</style>
