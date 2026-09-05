<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/my/index" />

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
            <text class="member-role" :class="{ owner: m.userId === currentFamily.ownerId }">{{ memberRoleLabel(m) }}</text>
            <!-- Owner: 切换成员角色（管理员/成员），不可对自己操作 -->
            <view v-if="isOwner && m.userId !== currentFamily.ownerId && m.userId !== userId" class="member-role-btn" @click="handleToggleRole(m)">
              <text>{{ m.role === 1 ? '降为成员' : '设为管理员' }}</text>
            </view>
            <!-- Delete member button (restricted to owner removing others) -->
            <view class="member-delete-btn" v-if="isOwner && m.userId !== userId" @click="handleRemoveMember(m)">
              <tm-icon name="delete-bin-line" size="16" color="#ea5b5b"></tm-icon>
            </view>
          </view>
        </view>

        <!-- Family Leave or Delete -->
        <view class="action-row-wrap" style="margin-top: 32rpx;">
          <button v-if="isOwner" class="btn-danger" @click="handleDeleteFamily(currentFamily)">解散当前家庭</button>
          <button v-else class="btn-danger-outline" @click="handleLeaveFamily(currentFamily)">退出家庭</button>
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
          <button class="btn-action-primary" :disabled="hasFamily" @click="showCreateModal = true">创建新家庭</button>
          <button class="btn-action-outline" :disabled="hasFamily" @click="showJoinModal = true">加入家庭</button>
        </view>
        <text v-if="hasFamily" class="join-hint">已在一个家庭中，请先退出当前家庭后才能加入新家庭</text>
      </view>

      <view style="height: 140rpx;"></view>
    </scroll-view>

    <!-- Modals -->
    <!-- Create Family Modal -->
    <FHInputModal
      v-model:visible="showCreateModal"
      title="新建家庭"
      confirm-text="创建"
      @confirm="handleCreateFamily"
    >
      <view class="form-group">
        <text class="form-label">家庭名称</text>
        <input class="form-input" v-model="createNameInput" placeholder="请输入家庭名称" />
      </view>
    </FHInputModal>

    <!-- Join Family Modal -->
    <FHInputModal
      v-model:visible="showJoinModal"
      title="加入家庭"
      confirm-text="加入"
      @confirm="handleJoinFamily"
    >
      <view class="form-group">
        <text class="form-label">邀请码</text>
        <input class="form-input" v-model="joinInviteCode" placeholder="请输入6位家庭邀请码" />
      </view>
    </FHInputModal>

    <!-- Edit Family Modal -->
    <FHInputModal
      v-model:visible="showEditModal"
      title="修改家庭名称"
      confirm-text="保存"
      @confirm="handleSaveFamilyName"
    >
      <view class="form-group">
        <text class="form-label">新家庭名称</text>
        <input class="form-input" v-model="editNameInput" placeholder="请输入新家庭名称" />
      </view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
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

const hasFamily = computed(() => familyList.value.length > 0 || !!(currentFamily.value && currentFamily.value.id));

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

function memberRoleLabel(m: any) {
  if (m.userId === currentFamily.value.ownerId) return "创建者";
  return m.role === 1 ? "管理员" : "成员";
}

async function handleToggleRole(m: any) {
  const newRole = m.role === 1 ? 0 : 1;
  try {
    const r = await api.updateFamilyMemberRole(currentFamily.value.id, m.userId, newRole);
    if (r.code === 200) {
      uni.showToast({ title: newRole === 1 ? "已设为管理员" : "已降为成员", icon: "success" });
      await loadData();
    } else {
      uni.showToast({ title: r.msg || "操作失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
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

.member-role-btn { padding: 8rpx 18rpx; background: #eef2ff; border-radius: 20rpx; font-size: 22rpx; color: #4c6ef5; font-weight: 600; cursor: pointer; margin-right: 8rpx; }
.member-role-btn:active { background: #dbe4ff; }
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

.btn-action-primary:disabled, .btn-action-outline:disabled { opacity: 0.5; }
.join-hint { display: block; margin-top: 16rpx; font-size: 22rpx; color: #9ca3af; }

.empty-text { font-size: 26rpx; color: #8f9499; text-align: center; display: block; line-height: 1.6; }
</style>
