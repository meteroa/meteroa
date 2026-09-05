<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="添加" @add="openAdd" />

    <scroll-view scroll-y class="content-scroll">
      <view class="vault-hint">🔐 密码加密存储于服务端（AES-256-GCM），列表仅显示元数据，点击条目查看明文，仅创建者可见</view>

      <!-- Category filter -->
      <scroll-view scroll-x class="cat-bar">
        <view v-for="c in categories" :key="c.value" :class="['cat-chip', { active: currentCat === c.value }]" @click="currentCat = c.value; loadSecrets()">{{ c.label }}</view>
      </scroll-view>

      <view v-if="secrets.length === 0" class="empty-card">
        <text class="empty-text">保险箱是空的，点右上角添加</text>
      </view>

      <view class="secret-card" v-for="s in secrets" :key="s.id" @click="onTapSecret(s)" @longpress="onLongPress(s)">
        <view class="secret-icon">{{ catEmoji(s.category) }}</view>
        <view class="secret-info">
          <view class="secret-title-row">
            <text class="secret-title">{{ s.title }}</text>
            <text class="secret-owner" :class="{ me: s.isOwner }">{{ s.isOwner ? '我的' : s.ownerName }}</text>
          </view>
          <text class="secret-sub">{{ s.categoryLabel }}<text v-if="s.username"> · {{ s.username }}</text></text>
          <text class="secret-note" v-if="s.notes"><FHMentionText :text="s.notes" /></text>
        </view>
        <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Reveal Modal -->
    <tm-modal v-model:show="showReveal" title="查看密码" :show-cancel="false" confirm-text="关闭">
      <view class="reveal-body">
        <text class="reveal-title">{{ revealed?.title }}</text>
        <view class="reveal-row" v-if="revealed?.username"><text class="reveal-label">账号</text><text class="reveal-value">{{ revealed.username }}</text></view>
        <view class="reveal-row"><text class="reveal-label">密码</text><text class="reveal-value strong">{{ revealedValue || '••••••••' }}</text></view>
        <view class="reveal-copy" @click="copyValue">复制密码</view>
      </view>
    </tm-modal>

    <!-- Add/Edit Modal -->
    <FHInputModal v-model:visible="showForm" :title="editId ? '编辑条目' : '添加密码条目'" :confirm-text="editId ? '保存' : '添加'" @confirm="submitForm">
      <view class="form-group"><text class="form-label">标题</text><input class="form-input" v-model="form.title" placeholder="如：家庭 WiFi" /></view>
      <view class="form-group">
        <text class="form-label">分类</text>
        <view class="type-grid">
          <view v-for="c in categories.filter(c => c.value !== 'all')" :key="c.value" :class="['type-option', { active: form.category === c.value }]" @click="form.category = c.value">{{ c.label }}</view>
        </view>
      </view>
      <view class="form-group"><text class="form-label">账号</text><input class="form-input" v-model="form.username" placeholder="可选" /></view>
      <view class="form-group"><text class="form-label">密码 / 内容</text><input class="form-input" :password="!showValue" v-model="form.value" placeholder="要保存的密码或机密内容" /><view class="show-toggle" @click="showValue = !showValue">{{ showValue ? '隐藏' : '显示' }}</view></view>
      <view class="form-group"><text class="form-label">备注</text><FHMentionTextarea v-model="form.notes" placeholder="可选，输入 @ 关联实体" height="110rpx" /></view>
      <view class="sheet-btn-delete-wrap" v-if="editId" @click="handleDelete">删除该条目</view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import { api } from "../../utils/api";

const categories = [
  { label: "全部", value: "all" },
  { label: "网站账号", value: "website" },
  { label: "银行卡", value: "bank" },
  { label: "WiFi", value: "wifi" },
  { label: "证件", value: "id_card" },
  { label: "其他", value: "other" },
];
const currentCat = ref("all");
const secrets = ref<any[]>([]);

const showReveal = ref(false);
const revealed = ref<any>(null);
const revealedValue = ref("");

const showForm = ref(false);
const editId = ref<number | null>(null);
const showValue = ref(false);
const form = ref<any>({ title: "", category: "website", username: "", value: "", notes: "" });

function catEmoji(cat: string) {
  return { website: "🌐", bank: "💳", wifi: "📶", id_card: "🪪", other: "📦" }[cat] || "📦";
}

async function loadSecrets() {
  try {
    const res = await api.getSecrets(currentCat.value === "all" ? "" : currentCat.value);
    if (res.code === 200) secrets.value = res.data || [];
  } catch {}
}

function openAdd() {
  editId.value = null;
  form.value = { title: "", category: "website", username: "", value: "", notes: "" };
  showValue.value = false;
  showForm.value = true;
}

async function onTapSecret(s: any) {
  if (!s.isOwner) {
    uni.showToast({ title: `仅创建者（${s.ownerName}）可查看密码`, icon: "none" });
    return;
  }
  uni.showModal({
    title: "查看密码",
    content: `确定查看「${s.title}」的密码明文？`,
    success: async (r) => {
      if (r.confirm) {
        try {
          const res = await api.decryptSecret(s.id);
          if (res.code === 200 && res.data) {
            revealed.value = s;
            revealedValue.value = res.data.value || "";
            showReveal.value = true;
          } else {
            uni.showToast({ title: res.msg || "解密失败", icon: "none" });
          }
        } catch { uni.showToast({ title: "解密失败", icon: "none" }); }
      }
    },
  });
}

function onLongPress(s: any) {
  if (!s.isOwner) {
    uni.showToast({ title: "仅创建者可编辑", icon: "none" });
    return;
  }
  uni.showActionSheet({
    itemList: ["编辑", "删除"],
    success: async (r) => {
      if (r.tapIndex === 0) {
        editId.value = s.id;
        form.value = { title: s.title, category: s.category, username: s.username || "", value: "", notes: s.notes || "" };
        showValue.value = false;
        showForm.value = true;
      } else if (r.tapIndex === 1) {
        handleDelete(s);
      }
    },
  });
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入标题", icon: "none" }); return; }
  const payload: any = { title: form.value.title.trim(), category: form.value.category, username: form.value.username, notes: form.value.notes };
  if (form.value.value) payload.value = form.value.value;
  try {
    const res = editId.value ? await api.updateSecret(editId.value, payload) : await api.createSecret(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "已保存" : "已加密保存", icon: "success" });
      showForm.value = false;
      await loadSecrets();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch {}
}

function handleDelete(s?: any) {
  const id = s ? s.id : editId.value;
  uni.showModal({
    title: "删除条目",
    content: "删除后无法恢复，确定删除？",
    success: async (r) => {
      if (r.confirm) {
        try {
          const res = await api.deleteSecret(id);
          if (res.code === 200) {
            uni.showToast({ title: "已删除", icon: "success" });
            showForm.value = false;
            await loadSecrets();
          }
        } catch {}
      }
    },
  });
}

function copyValue() {
  if (!revealedValue.value) return;
  uni.setClipboardData({ data: revealedValue.value });
}

onMounted(() => { loadSecrets(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.vault-hint { font-size: 22rpx; color: #6b7280; background: #fefce8; border: 1rpx solid #fde68a; border-radius: 16rpx; padding: 16rpx 20rpx; margin-bottom: 20rpx; line-height: 1.5; }

.cat-bar { white-space: nowrap; margin-bottom: 20rpx; }
.cat-chip { display: inline-block; padding: 10rpx 24rpx; margin-right: 12rpx; background: #ffffff; border: 2rpx solid #e5e5e5; border-radius: 24rpx; font-size: 24rpx; color: #5f6368; }
.cat-chip.active { background: #1a1d2e; border-color: #1a1d2e; color: #fff; }

.secret-card { background: #ffffff; border-radius: 20rpx; padding: 24rpx 28rpx; margin-bottom: 16rpx; display: flex; align-items: center; gap: 20rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.secret-icon { width: 72rpx; height: 72rpx; border-radius: 20rpx; background: #f3f4f6; display: flex; align-items: center; justify-content: center; font-size: 32rpx; flex-shrink: 0; }
.secret-info { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.secret-title-row { display: flex; align-items: center; gap: 12rpx; }
.secret-title { font-size: 28rpx; font-weight: 600; color: #1a1a1a; }
.secret-owner { font-size: 20rpx; color: #9ca3af; background: #f3f4f6; padding: 2rpx 12rpx; border-radius: 10rpx; }
.secret-owner.me { color: #07c160; background: #e6f8ef; }
.secret-sub { font-size: 24rpx; color: #888888; }
.secret-note { font-size: 22rpx; color: #9ca3af; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }

.reveal-body { padding: 8rpx 0; }
.reveal-title { font-size: 30rpx; font-weight: 700; color: #1a1a1a; display: block; margin-bottom: 24rpx; }
.reveal-row { display: flex; align-items: center; padding: 16rpx 0; border-bottom: 1rpx solid #f0f0f0; }
.reveal-label { width: 120rpx; font-size: 26rpx; color: #888888; }
.reveal-value { flex: 1; font-size: 28rpx; color: #1a1a1a; word-break: break-all; }
.reveal-value.strong { font-weight: 700; letter-spacing: 2rpx; }
.reveal-copy { margin-top: 24rpx; height: 80rpx; background: #1a1d2e; color: #fff; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 600; }

.form-group { margin-bottom: 24rpx; position: relative; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.type-grid { display: flex; gap: 16rpx; flex-wrap: wrap; }
.type-option { padding: 12rpx 26rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 24rpx; color: #5f6368; background: #fafafa; }
.type-option.active { background: #e6f8ef; border-color: #07c160; color: #07c160; font-weight: 600; }
.show-toggle { position: absolute; right: 20rpx; top: 76rpx; font-size: 22rpx; color: #576b95; }
.sheet-btn-delete-wrap { width: 100%; height: 80rpx; background: #fff; color: #ea5b5b; border: 2rpx solid #ea5b5b; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; margin-top: 24rpx; box-sizing: border-box; }
</style>
