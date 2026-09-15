<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/genealogy/index" :show-add="true" add-label="写传记" @add="openAdd" />

    <scroll-view scroll-y class="content-scroll">
      <view class="person-banner">
        <text class="person-emoji">👤</text>
        <text class="person-name">{{ personName }}</text>
        <text class="person-hint">人生传记 · 共同书写</text>
      </view>

      <view v-if="bios.length === 0" class="empty-card">
        <text class="empty-text">还没有传记章节，点右上角「写传记」记录一段故事（长按可删除）</text>
      </view>

      <view class="bio-card" v-for="b in bios" :key="b.id" @longpress="confirmDelete(b)">
        <view class="bio-head">
          <text class="bio-period" v-if="b.periodStart || b.periodEnd">{{ b.periodStart || '' }} ~ {{ b.periodEnd || '' }}</text>
          <text class="bio-period" v-else>📌</text>
          <text class="bio-title">{{ b.title }}</text>
        </view>
        <text class="bio-content" v-if="b.content"><FHMentionText :text="b.content" /></text>
        <view class="bio-edit" @click="openEdit(b)">编辑</view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Chapter Modal -->
    <FHInputModal v-model:visible="showModal" :title="editId ? '编辑章节' : '新增传记章节'" :confirm-text="editId ? '保存' : '添加'" @confirm="submitForm">
      <view class="form-group"><text class="form-label">章节标题</text><input class="form-input" v-model="form.title" placeholder="如：求学岁月" /></view>
      <view class="form-group"><text class="form-label">起始时间</text><input class="form-input" v-model="form.periodStart" placeholder="如：1980" /></view>
      <view class="form-group"><text class="form-label">结束时间</text><input class="form-input" v-model="form.periodEnd" placeholder="如：1990" /></view>
      <view class="form-group"><text class="form-label">内容</text><FHMentionTextarea v-model="form.content" placeholder="记录这段经历的故事，输入 @ 关联实体" height="220rpx" /></view>
      <view class="sheet-btn-delete-wrap" v-if="editId" @click="handleDelete">删除该章节</view>
    </FHInputModal>

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import { api } from "../../utils/api";

const entityId = ref<number>(0);
const personName = ref("家人");
const bios = ref<any[]>([]);
const showModal = ref(false);
const editId = ref<number | null>(null);
const form = ref<any>({ title: "", content: "", periodStart: "", periodEnd: "" });

async function loadBios() {
  if (!entityId.value) return;
  try {
    const res = await api.getBiographies(entityId.value);
    if (res.code === 200) bios.value = res.data || [];
  } catch {}
}

function openAdd() {
  editId.value = null;
  form.value = { title: "", content: "", periodStart: "", periodEnd: "" };
  showModal.value = true;
}

function openEdit(b: any) {
  editId.value = b.id;
  form.value = { title: b.title, content: b.content || "", periodStart: b.periodStart || "", periodEnd: b.periodEnd || "" };
  showModal.value = true;
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入章节标题", icon: "none" }); return; }
  const payload = { title: form.value.title.trim(), content: form.value.content, periodStart: form.value.periodStart || null, periodEnd: form.value.periodEnd || null };
  try {
    const res = editId.value ? await api.updateBiography(editId.value, payload) : await api.createBiography({ ...payload, entityId: entityId.value });
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "已保存" : "已添加", icon: "success" });
      showModal.value = false;
      await loadBios();
    } else {
      uni.showToast({ title: res.msg || "操作失败", icon: "none" });
    }
  } catch {}
}

function handleDelete() {
  confirmDelete({ id: editId.value });
}

function confirmDelete(b: any) {
  uni.showModal({
    title: "删除章节",
    content: "确定删除这个传记章节？",
    success: async (r) => {
      if (r.confirm) {
        try {
          const res = await api.deleteBiography(b.id);
          if (res.code === 200) {
            uni.showToast({ title: "已删除", icon: "success" });
            showModal.value = false;
            await loadBios();
          }
        } catch {}
      }
    },
  });
}

onLoad((query: any) => {
  entityId.value = parseInt(query?.entityId ?? "0", 10);
  if (query?.name) personName.value = decodeURIComponent(query.name);
  loadBios();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.person-banner { background: linear-gradient(135deg, #6366f1, #4f46e5); border-radius: 24rpx; padding: 32rpx; color: #fff; margin-bottom: 24rpx; display: flex; flex-direction: column; gap: 8rpx; }
.person-emoji { font-size: 56rpx; }
.person-name { font-size: 40rpx; font-weight: 700; }
.person-hint { font-size: 22rpx; opacity: 0.8; }

.bio-card { background: #ffffff; border-radius: 24rpx; padding: 28rpx; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); position: relative; }
.bio-head { display: flex; align-items: center; gap: 12rpx; margin-bottom: 12rpx; }
.bio-period { font-size: 22rpx; color: #6366f1; background: #eef2ff; padding: 2rpx 12rpx; border-radius: 10rpx; white-space: nowrap; }
.bio-title { font-size: 30rpx; font-weight: 600; color: #1a1a1a; }
.bio-content { font-size: 26rpx; color: #555555; line-height: 1.6; white-space: pre-wrap; }
.bio-edit { position: absolute; top: 24rpx; right: 24rpx; font-size: 22rpx; color: #6366f1; padding: 4rpx 16rpx; background: #eef2ff; border-radius: 12rpx; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }
.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-textarea { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; min-height: 200rpx; }
.sheet-btn-delete-wrap { width: 100%; height: 80rpx; background: #fff; color: #ea5b5b; border: 2rpx solid #ea5b5b; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; margin-top: 24rpx; box-sizing: border-box; }
</style>
