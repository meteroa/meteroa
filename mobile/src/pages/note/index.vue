<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" :show-back="true" @add="openAddDialog" />

    <scroll-view scroll-y class="content-scroll">
      <view class="scope-toggle">
        <view :class="['scope-btn', { active: scope === 'family' }]" @click="switchScope('family')"><text>家庭笔记</text></view>
        <view :class="['scope-btn', { active: scope === 'mine' }]" @click="switchScope('mine')"><text>我的笔记</text></view>
      </view>
      <view class="list-wrap">
        <view v-for="item in notes" :key="item.id" class="record-card-wrap">
          <view class="swipe-actions">
            <view class="swipe-btn edit" @click="onSwipeEdit(item)">
              <tm-icon name="edit-line" size="20" color="#fff"></tm-icon>
              <text>编辑</text>
            </view>
            <view class="swipe-btn delete" @click="onSwipeDelete(item)">
              <tm-icon name="delete-2-line" size="20" color="#fff"></tm-icon>
              <text>删除</text>
            </view>
          </view>
          <view class="note-item" :style="{ transform: 'translateX(' + (item._swipeX || 0) + 'rpx)' }" @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)" @click="openEditDialog(item)">
            <view class="note-body">
              <text class="note-title">{{ item.title }}</text>
              <view v-if="item.content" class="note-desc"><FHMentionText :text="item.content" /></view>
              <text class="note-time">{{ formatTime(item.createdAt || item.updatedAt) }}</text>
            </view>
          </view>
        </view>
        <view v-if="notes.length === 0" class="empty-state">
          <text class="empty-icon">📒</text>
          <text class="empty-text">暂无笔记，点击右上角 + 创建</text>
        </view>
      </view>
    </scroll-view>

    <!-- Note Editor Modal -->
    <FHInputModal
      v-model:visible="showEditor"
      :title="editId ? '编辑笔记' : '新建笔记'"
      :confirm-text="editId ? '保存修改' : '保存笔记'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">笔记标题</text>
        <input class="form-input" v-model="form.title" placeholder="输入笔记标题" />
      </view>
      <view class="form-group">
        <text class="form-label">笔记内容</text>
        <FHMentionTextarea
          v-model="form.content"
          placeholder="输入@符号可以插入实体"
          height="240rpx"
          :show-border="true"
        />
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      title="确定要删除这条笔记吗？"
      sub-title="删除后无法恢复"
      @confirm="confirmDelete"
    />

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { api } from "../../utils/api";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHDeleteModal from "../../components/FHDeleteModal.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";

const notes = ref<any[]>([]);
const showEditor = ref(false);
const editId = ref<number | null>(null);
const form = ref({ title: "", content: "" });
const scope = ref<"family" | "mine">("family");

function switchScope(s: "family" | "mine") {
  scope.value = s;
  loadNotes();
}

let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

function onTouchStart(e: any, item: any) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  if (swipedItem && swipedItem !== item) {
    swipedItem._swipeX = 0;
  }
}

function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.abs(dx) < Math.abs(dy)) return;
  if (dx < -30) {
    item._swipeX = -160;
    swipedItem = item;
  } else if (dx > 30) {
    item._swipeX = 0;
    if (swipedItem === item) swipedItem = null;
  }
}

function onTouchEnd(item: any) {
  if ((item._swipeX || 0) > -80) {
    item._swipeX = 0;
  } else {
    item._swipeX = -160;
  }
}

function onSwipeEdit(item: any) {
  item._swipeX = 0;
  if (swipedItem === item) swipedItem = null;
  openEditDialog(item);
}

function onSwipeDelete(item: any) {
  item._swipeX = 0;
  if (swipedItem === item) swipedItem = null;
  handleDelete(item.id);
}

function formatTime(timeStr: string) {
  if (!timeStr || timeStr === "CURRENT_TIMESTAMP") {
    const now = new Date();
    return `${now.getMonth() + 1}月${now.getDate()}日`;
  }
  try {
    // Handle both space-separated and T-separated dates
    let cleanStr = timeStr;
    if (cleanStr.includes(' ') && !cleanStr.includes('T')) {
      cleanStr = cleanStr.replace(' ', 'T');
    }
    const d = new Date(cleanStr);
    if (isNaN(d.getTime())) {
      // Try parsing with replaced dashes if it failed
      const altDate = new Date(timeStr.replace(/-/g, '/'));
      if (isNaN(altDate.getTime())) {
        const now = new Date();
        return `${now.getMonth() + 1}月${now.getDate()}日`;
      }
      return `${altDate.getMonth() + 1}月${altDate.getDate()}日`;
    }
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "昨天";
    if (days < 7) return `${days}天前`;
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  } catch {
    const now = new Date();
    return `${now.getMonth() + 1}月${now.getDate()}日`;
  }
}

async function loadNotes() {
  try {
    const res = await api.getNotes(scope.value);
    if (res.code === 200) {
      notes.value = (res.data || []).map((t: any) => ({ ...t, _swipeX: 0 }));
    }
  } catch { /* ignore */ }
}

function resetForm() {
  editId.value = null;
  form.value = { title: "", content: "" };
}

function openAddDialog() {
  resetForm();
  showEditor.value = true;
}

function openEditDialog(item: any) {
  editId.value = item.id;
  form.value = {
    title: item.title || "",
    content: item.content || "",
  };
  showEditor.value = true;
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入笔记标题", icon: "none" }); return; }
  try {
    const payload = { title: form.value.title.trim(), content: form.value.content || null };
    const res = editId.value ? await api.updateNote(editId.value, payload) : await api.createNote(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "保存成功" : "创建成功", icon: "success" });
      showEditor.value = false;
      resetForm();
      await loadNotes();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); }
}

const showDeleteModal = ref(false);
const deletingNoteId = ref<number | null>(null);

function handleDelete(id: number) {
  deletingNoteId.value = id;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingNoteId.value) return;
  try {
    const r = await api.deleteNote(deletingNoteId.value);
    if (r.code === 200) {
      uni.showToast({ title: "删除成功", icon: "success" });
      showDeleteModal.value = false;
      loadNotes();
    }
  } catch {
    uni.showToast({ title: "删除失败", icon: "none" });
  }
}

onLoad((options: any) => {
  if (options?.add === "true") openAddDialog();
});

onMounted(() => {
  loadNotes();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; }
.scope-toggle { display: flex; background: #fff; padding: 12rpx 32rpx; gap: 12rpx; border-bottom: 1rpx solid #f3f4f6; }
.scope-btn { flex: 1; text-align: center; padding: 12rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; background: #f3f4f6; }
.scope-btn.active { background: #1fbe6b; color: #fff; }
.list-wrap { padding: 24rpx; box-sizing: border-box; }
.record-card-wrap { position: relative; overflow: hidden; border-radius: 24rpx; margin-bottom: 16rpx; }
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.edit { background: #4c8df6; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }
.note-item { background: #fff; border-radius: 24rpx; padding: 28rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); position: relative; z-index: 1; transition: transform 0.15s ease; }
.note-body { min-width: 0; }
.note-title { font-size: 30rpx; font-weight: 600; color: #1f2937; display: block; }
.note-desc { display: block; margin-top: 12rpx; font-size: 24rpx; color: #6b7280; line-height: 1.6; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
.note-time { display: block; margin-top: 12rpx; font-size: 20rpx; color: #9ca3af; }
.empty-state { text-align: center; padding: 120rpx 0; }
.empty-icon { font-size: 80rpx; display: block; margin-bottom: 20rpx; }
.empty-text { font-size: 26rpx; color: #9ca3af; }
.form-textarea { width: 100%; min-height: 200rpx; border: 2rpx solid #e5e7eb; border-radius: 16rpx; padding: 20rpx; font-size: 28rpx; color: #1f2937; background: #f9fafb; box-sizing: border-box; line-height: 1.6; }
</style>
