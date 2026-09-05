<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="添加" @add="openAddModal" />

    <scroll-view scroll-y class="content-scroll">
      <view class="scope-toggle">
        <view :class="['scope-btn', { active: scope === 'family' }]" @click="switchScope('family')"><text>家庭日期</text></view>
        <view :class="['scope-btn', { active: scope === 'mine' }]" @click="switchScope('mine')"><text>我的日期</text></view>
      </view>

      <!-- Upcoming -->
      <view class="section" v-if="upcoming.length > 0">
        <text class="section-title">即将到来</text>
        <view class="date-card upcoming" v-for="d in upcoming" :key="d.id" @click="openEditModal(d)">
          <view class="date-left">
            <view class="days-badge" :class="{ soon: d.daysLeft <= 7 }">
              <text class="days-num">{{ d.daysLeft }}</text>
              <text class="days-unit">天</text>
            </view>
          </view>
          <view class="date-info">
            <view class="date-title-row">
              <text class="date-title">{{ d.title }}</text>
              <text class="date-type">{{ d.dateTypeLabel }}</text>
            </view>
            <text class="date-sub">{{ d.occurrenceDate }}<text v-if="d.entity"> · {{ d.entity.name }}</text></text>
            <text class="date-hint" v-if="d.reminderCreated">✓ 已创建提醒任务</text>
          </view>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <!-- All dates -->
      <view class="section">
        <text class="section-title">全部日期</text>
        <view v-if="allDates.length === 0" class="empty-card">
          <text class="empty-text">还没有重要日期，点右上角 + 添加</text>
        </view>
        <view class="date-card" v-for="d in allDates" :key="d.id" @click="openEditModal(d)">
          <view class="date-emoji">{{ dateEmoji(d.dateType) }}</view>
          <view class="date-info">
            <view class="date-title-row">
              <text class="date-title">{{ d.title }}</text>
              <text class="date-type">{{ d.dateTypeLabel }}</text>
            </view>
            <text class="date-sub">{{ d.date }}<text v-if="d.repeatYearly"> · 每年重复</text><text v-if="d.entity"> · {{ d.entity.name }}</text></text>
          </view>
          <tm-icon name="arrow-right-s-line" size="16" color="#d1d5db"></tm-icon>
        </view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Add/Edit Modal -->
    <FHInputModal
      v-model:visible="showModal"
      :title="editId ? '编辑日期' : '添加重要日期'"
      :confirm-text="editId ? '保存' : '添加'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">名称</text>
        <input class="form-input" v-model="form.title" placeholder="如：妈妈的生日" />
      </view>
      <view class="form-group">
        <text class="form-label">类型</text>
        <view class="type-grid">
          <view v-for="t in dateTypes" :key="t.value" :class="['type-option', { active: form.dateType === t.value }]" @click="form.dateType = t.value">
            {{ t.label }}
          </view>
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">日期</text>
        <FHWheelDatePicker v-model="form.date" placeholder="选择日期" />
      </view>
      <view class="form-group" v-if="form.dateType === 'birthday'">
        <text class="form-label">关联成员</text>
        <FHEntitySelector v-model="form.entityId" single filter-type="person" placeholder="选择家庭成员（可选）" />
      </view>
      <view class="form-group">
        <view class="switch-row">
          <text class="form-label">每年重复</text>
          <tm-switch v-model="form.repeatYearly" color="#1fbe6b"></tm-switch>
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">提前提醒天数</text>
        <view class="type-grid">
          <view v-for="n in [3, 7, 14, 30]" :key="n" :class="['type-option', { active: form.remindDays === n }]" @click="form.remindDays = n">{{ n }}天</view>
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="form.notes" placeholder="可选，输入 @ 关联实体" height="120rpx" />
      </view>
      <view class="sheet-btn-delete-wrap" v-if="editId" @click="handleDelete">删除该日期</view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHEntitySelector from "../../components/FHEntitySelector.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import { api } from "../../utils/api";

const upcoming = ref<any[]>([]);
const allDates = ref<any[]>([]);
const showModal = ref(false);
const editId = ref<number | null>(null);
const scope = ref<"family" | "mine">("family");

function switchScope(s: "family" | "mine") {
  scope.value = s;
  loadAll();
}

const dateTypes = [
  { label: "生日", value: "birthday" },
  { label: "节日", value: "festival" },
  { label: "纪念日", value: "anniversary" },
  { label: "自定义", value: "custom" },
];

const form = ref<any>({
  title: "", date: "", dateType: "birthday", entityId: [],
  repeatYearly: true, remindDays: 7, notes: "",
});

function dateEmoji(type: string) {
  return { birthday: "🎂", festival: "🎉", anniversary: "💞", custom: "📌" }[type] || "📌";
}

async function loadAll() {
  try {
    const [upRes, allRes] = await Promise.allSettled([
      api.getUpcomingDates(30, scope.value),
      api.getDates(scope.value),
    ]);
    if (upRes.status === "fulfilled" && upRes.value.code === 200) upcoming.value = upRes.value.data || [];
    if (allRes.status === "fulfilled" && allRes.value.code === 200) allDates.value = allRes.value.data || [];
  } catch {}
}

function openAddModal() {
  editId.value = null;
  form.value = { title: "", date: "", dateType: "birthday", entityId: [], repeatYearly: true, remindDays: 7, notes: "" };
  showModal.value = true;
}

function openEditModal(d: any) {
  editId.value = d.id;
  form.value = {
    title: d.title, date: d.date, dateType: d.dateType, entityId: d.entityId ? [d.entityId] : [],
    repeatYearly: !!d.repeatYearly, remindDays: d.remindDays, notes: d.notes || "",
  };
  showModal.value = true;
}

async function submitForm() {
  if (!form.value.title.trim()) { uni.showToast({ title: "请输入名称", icon: "none" }); return; }
  if (!form.value.date) { uni.showToast({ title: "请选择日期", icon: "none" }); return; }
  const payload = {
    title: form.value.title.trim(),
    date: form.value.date,
    dateType: form.value.dateType,
    entityId: (Array.isArray(form.value.entityId) ? form.value.entityId[0] : form.value.entityId) || null,
    repeatYearly: form.value.repeatYearly ? 1 : 0,
    remindDays: form.value.remindDays,
    notes: form.value.notes,
  };
  try {
    const res = editId.value
      ? await api.updateDate(editId.value, payload)
      : await api.createDate(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "保存成功" : "添加成功", icon: "success" });
      showModal.value = false;
      await loadAll();
    } else {
      uni.showToast({ title: res.msg || "操作失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

function handleDelete() {
  uni.showModal({
    title: "删除日期",
    content: "删除后已创建的提醒任务会保留，确定删除该日期？",
    success: async (r) => {
      if (r.confirm) {
        try {
          const res = await api.deleteDate(editId.value!);
          if (res.code === 200) {
            uni.showToast({ title: "已删除", icon: "success" });
            showModal.value = false;
            await loadAll();
          }
        } catch {}
      }
    },
  });
}

onMounted(() => { loadAll(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }
.scope-toggle { display: flex; background: #fff; padding: 12rpx 24rpx; gap: 12rpx; margin-bottom: 16rpx; }
.scope-btn { flex: 1; text-align: center; padding: 14rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; background: #f2f3f5; }
.scope-btn.active { background: #1fbe6b; color: #fff; }
.section { margin-bottom: 32rpx; }
.section-title { font-size: 30rpx; font-weight: 600; color: #1a1a1a; display: block; margin-bottom: 16rpx; }

.date-card {
  background: #ffffff; border-radius: 24rpx; padding: 24rpx 28rpx;
  display: flex; align-items: center; gap: 24rpx; margin-bottom: 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
}
.date-card.upcoming { border-left: 8rpx solid #07c160; }
.date-emoji { font-size: 44rpx; }
.days-badge { width: 88rpx; height: 88rpx; border-radius: 24rpx; background: #e6f8ef; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.days-badge.soon { background: #fef2f2; }
.days-num { font-size: 32rpx; font-weight: 700; color: #07c160; line-height: 1.1; }
.days-badge.soon .days-num { color: #ef4444; }
.days-unit { font-size: 20rpx; color: #888888; }
.date-info { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.date-title-row { display: flex; align-items: center; gap: 12rpx; }
.date-title { font-size: 28rpx; font-weight: 600; color: #1a1a1a; }
.date-type { font-size: 20rpx; color: #576b95; background: #eef2f7; padding: 2rpx 12rpx; border-radius: 12rpx; }
.date-sub { font-size: 24rpx; color: #888888; }
.date-hint { font-size: 22rpx; color: #07c160; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }

.type-grid { display: flex; gap: 16rpx; flex-wrap: wrap; }
.type-option { padding: 14rpx 28rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 26rpx; color: #5f6368; background: #fafafa; }
.type-option.active { background: #e6f8ef; border-color: #07c160; color: #07c160; font-weight: 600; }
.switch-row { display: flex; align-items: center; justify-content: space-between; }
.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-textarea { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; min-height: 120rpx; }
.sheet-btn-delete-wrap { width: 100%; height: 80rpx; background: #fff; color: #ea5b5b; border: 2rpx solid #ea5b5b; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; margin-top: 24rpx; box-sizing: border-box; }
</style>
