<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="记积分" @add="openRecordAdd" />

    <scroll-view scroll-y class="content-scroll">
      <!-- Person chips -->
      <scroll-view scroll-x class="person-bar">
        <view v-if="persons.length === 0" class="empty-hint">请先在「家庭档案」中添加成员</view>
        <view
          v-for="p in persons"
          :key="p.id"
          :class="['person-chip', { active: currentPerson?.id === p.id }]"
          @click="selectPerson(p)"
        >
          <text class="person-emoji">{{ p.icon === 'child' ? '🧒' : '👤' }}</text>
          <text class="person-name">{{ p.name }}</text>
        </view>
      </scroll-view>

      <!-- Tabs -->
      <view class="tab-nav">
        <button v-for="(t, idx) in tabs" :key="idx" :class="['tab-btn', { active: activeTab === idx }]" @click="switchTab(idx)">{{ t }}<text v-if="idx === 2 && pendingCount > 0" class="tab-badge">{{ pendingCount }}</text></button>
      </view>

      <!-- 积分 -->
      <view v-if="activeTab === 0 && currentPerson">
        <view class="balance-card">
          <text class="balance-label">{{ currentPerson.name }} 的积分</text>
          <text :class="['balance-value', { neg: balance < 0 }]">{{ balance }}</text>
          <text class="balance-unit">分</text>
        </view>
        <view class="section-title">积分记录</view>
        <view class="list-card" v-for="r in myRecords" :key="r.id">
          <view class="record-item">
            <view class="record-info">
              <text class="record-title">{{ r.title }}</text>
              <text class="record-date">{{ formatTime(r.createdAt) }}<text v-if="r.remark" class="record-remark"><FHMentionText :text="r.remark" /></text></text>
            </view>
            <view class="record-right">
              <text :class="['record-points', r.type === 'consume' ? 'consume' : 'add', { pending: r.status === 0 }]">{{ r.status === 2 ? '' : (r.type === 'consume' ? '-' : '+') }}{{ r.points }}</text>
              <text class="record-status" :class="'s' + r.status">{{ statusLabel(r.status) }}</text>
            </view>
          </view>
        </view>
        <view v-if="myRecords.length === 0" class="empty-card"><text class="empty-text">暂无积分记录</text></view>
      </view>

      <!-- 规则 -->
      <view v-if="activeTab === 1">
        <view class="add-row"><view class="add-inline-btn" @click="openRuleAdd">＋ 添加奖励规则</view></view>
        <view v-if="rules.length === 0" class="empty-card"><text class="empty-text">暂无规则（长按可删除）</text></view>
        <view class="rule-group" v-if="addRules.length">
          <text class="rule-group-title">＋ 添加积分</text>
          <view class="list-card" v-for="r in addRules" :key="r.id" @longpress="confirmDeleteRule(r)">
            <view class="record-item">
              <view class="record-info">
                <text class="record-title">{{ r.title }}</text>
                <text class="record-date" v-if="r.description">{{ r.description }}</text>
              </view>
              <text class="record-points add">+{{ r.points }} 分</text>
            </view>
          </view>
        </view>
        <view class="rule-group" v-if="consumeRules.length">
          <text class="rule-group-title">－ 消耗积分</text>
          <view class="list-card" v-for="r in consumeRules" :key="r.id" @longpress="confirmDeleteRule(r)">
            <view class="record-item">
              <view class="record-info">
                <text class="record-title">{{ r.title }}</text>
                <text class="record-date" v-if="r.description">{{ r.description }}</text>
              </view>
              <text class="record-points consume">-{{ r.points }} 分</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 审核 -->
      <view v-if="activeTab === 2">
        <view v-if="pendingRecords.length === 0" class="empty-card"><text class="empty-text">没有待审核的积分</text></view>
        <view class="list-card" v-for="r in pendingRecords" :key="r.id">
          <view class="record-item">
            <view class="record-info">
              <text class="record-title">{{ r.title }}</text>
              <text class="record-date">{{ r.entity?.name }} · {{ r.type === 'consume' ? '-' : '+' }}{{ r.points }} 分 · {{ formatTime(r.createdAt) }}</text>
            </view>
            <view class="approve-row">
              <view class="approve-btn ok" @click="approve(r, 1)">通过</view>
              <view class="approve-btn no" @click="approve(r, 2)">驳回</view>
            </view>
          </view>
        </view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Rule Add Modal -->
    <FHInputModal v-model:visible="showRuleAdd" :title="ruleForm.type === 'consume' ? '添加消耗规则' : '添加奖励规则'" confirm-text="保存" @confirm="submitRule">
      <view class="form-group">
        <text class="form-label">规则类型</text>
        <view class="type-grid">
          <view :class="['type-option add', { active: ruleForm.type === 'add' }]" @click="ruleForm.type = 'add'">＋ 添加积分</view>
          <view :class="['type-option consume', { active: ruleForm.type === 'consume' }]" @click="ruleForm.type = 'consume'">－ 消耗积分</view>
        </view>
      </view>
      <view class="form-group"><text class="form-label">规则名称</text><input class="form-input" v-model="ruleForm.title" :placeholder="ruleForm.type === 'consume' ? '如：看电视半小时' : '如：洗碗'" /></view>
      <view class="form-group"><text class="form-label">积分</text><input class="form-input" type="number" v-model="ruleForm.points" :placeholder="ruleForm.type === 'consume' ? '如：5' : '如：10'" /></view>
      <view class="form-group"><text class="form-label">说明</text><input class="form-input" v-model="ruleForm.description" placeholder="可选" /></view>
    </FHInputModal>

    <!-- Record Add Modal -->
    <FHInputModal v-model:visible="showRecordAdd" title="记积分" confirm-text="保存" @confirm="submitRecord">
      <view class="form-group">
        <text class="form-label">成员（孩子）</text>
        <FHEntitySelector v-model="recordForm.entityId" single filter-type="person" placeholder="选择成员" />
      </view>

      <view class="form-group">
        <text class="form-label">选择规则</text>
        <view v-if="rules.length === 0" class="no-rule-hint">还没有规则，可先到「规则」页添加，或下方手动填写</view>
        <view v-if="addRules.length" class="rule-select-group">
          <text class="rule-select-label">添加积分</text>
          <view v-for="r in addRules" :key="r.id" :class="['rule-option', { active: recordForm.ruleId === r.id }]" @click="pickRule(r)">
            <text class="rule-option-title">{{ r.title }}</text>
            <text class="rule-option-pts add">+{{ r.points }}</text>
          </view>
        </view>
        <view v-if="consumeRules.length" class="rule-select-group">
          <text class="rule-select-label">消耗积分</text>
          <view v-for="r in consumeRules" :key="r.id" :class="['rule-option', { active: recordForm.ruleId === r.id }]" @click="pickRule(r)">
            <text class="rule-option-title">{{ r.title }}</text>
            <text class="rule-option-pts consume">-{{ r.points }}</text>
          </view>
        </view>
      </view>

      <view class="form-group" v-if="recordForm.ruleId">
        <view class="picked-rule-row">
          <text class="picked-rule-title">已选：{{ pickedRule?.title }}</text>
          <view class="picked-rule-clear" @click="recordForm.ruleId = null">重选</view>
        </view>
      </view>

      <template v-if="!recordForm.ruleId">
        <view class="form-group">
          <text class="form-label">积分类型</text>
          <view class="type-grid">
            <view :class="['type-option add', { active: recordForm.type === 'add' }]" @click="recordForm.type = 'add'">＋ 添加</view>
            <view :class="['type-option consume', { active: recordForm.type === 'consume' }]" @click="recordForm.type = 'consume'">－ 消耗</view>
          </view>
        </view>
        <view class="form-group"><text class="form-label">事项</text><input class="form-input" v-model="recordForm.title" placeholder="如：今天洗碗了" /></view>
        <view class="form-group"><text class="form-label">积分</text><input class="form-input" type="number" v-model="recordForm.points" placeholder="如：10" /></view>
      </template>

      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="recordForm.remark" placeholder="可选，输入 @ 关联实体" height="120rpx" />
      </view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHEntitySelector from "../../components/FHEntitySelector.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import { api } from "../../utils/api";

const tabs = ["积分", "规则", "审核"];
const activeTab = ref(0);
const persons = ref<any[]>([]);
const currentPerson = ref<any>(null);
const balance = ref(0);
const myRecords = ref<any[]>([]);
const rules = ref<any[]>([]);
const pendingRecords = ref<any[]>([]);

const showRuleAdd = ref(false);
const ruleForm = ref<any>({ title: "", type: "add", points: "", description: "" });
const showRecordAdd = ref(false);
const recordForm = ref<any>({ entityId: [], ruleId: null, type: "add", title: "", points: "", remark: "" });

const addRules = computed(() => rules.value.filter((r) => r.type !== "consume"));
const consumeRules = computed(() => rules.value.filter((r) => r.type === "consume"));
const pickedRule = computed(() => rules.value.find((r) => r.id === recordForm.value.ruleId));
const pendingCount = computed(() => pendingRecords.value.length);

function statusLabel(s: number) {
  return s === 0 ? "待审核" : s === 1 ? "已通过" : "已驳回";
}

function formatTime(t: string) {
  if (!t || t === "CURRENT_TIMESTAMP") return "";
  const d = new Date(String(t).replace(" ", "T"));
  if (isNaN(d.getTime())) return String(t).slice(0, 10);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

async function loadPersons() {
  try {
    const res = await api.getEntities("person");
    if (res.code === 200) {
      persons.value = res.data || [];
      if (persons.value.length > 0 && !currentPerson.value) selectPerson(persons.value[0]);
      else if (currentPerson.value) await loadPersonData();
    }
  } catch {}
}

function selectPerson(p: any) {
  currentPerson.value = p;
  loadPersonData();
}

async function loadPersonData() {
  if (!currentPerson.value) return;
  const eid = currentPerson.value.id;
  const [balRes, recRes] = await Promise.allSettled([
    api.getRewardBalance(eid),
    api.getRewardRecords(eid),
  ]);
  if (balRes.status === "fulfilled" && balRes.value.code === 200) balance.value = balRes.value.data?.points || 0;
  if (recRes.status === "fulfilled" && recRes.value.code === 200) myRecords.value = recRes.value.data || [];
}

function switchTab(idx: number) {
  activeTab.value = idx;
  if (idx === 1) loadRules();
  if (idx === 2) loadPending();
}

async function loadRules() {
  try {
    const res = await api.getRewardRules();
    if (res.code === 200) rules.value = res.data || [];
  } catch {}
}

async function loadPending() {
  try {
    const res = await api.getRewardRecords("", 0);
    if (res.code === 200) pendingRecords.value = res.data || [];
  } catch {}
}

function openRuleAdd() {
  ruleForm.value = { title: "", type: "add", points: "", description: "" };
  showRuleAdd.value = true;
}

async function submitRule() {
  if (!ruleForm.value.title.trim()) { uni.showToast({ title: "请输入规则名", icon: "none" }); return; }
  const points = parseInt(ruleForm.value.points);
  if (isNaN(points) || points <= 0) { uni.showToast({ title: "请输入有效积分", icon: "none" }); return; }
  try {
    const res = await api.createRewardRule({ title: ruleForm.value.title.trim(), type: ruleForm.value.type, points, description: ruleForm.value.description });
    if (res.code === 200) { uni.showToast({ title: "已添加", icon: "success" }); showRuleAdd.value = false; await loadRules(); }
    else uni.showToast({ title: res.msg || "添加失败", icon: "none" });
  } catch {}
}

function confirmDeleteRule(r: any) {
  uni.showModal({
    title: "删除规则",
    content: `删除「${r.title}」？`,
    success: async (res) => {
      if (res.confirm) { try { await api.deleteRewardRule(r.id); await loadRules(); } catch {} }
    },
  });
}

function openRecordAdd() {
  recordForm.value = { entityId: currentPerson.value ? [currentPerson.value.id] : [], ruleId: null, type: "add", title: "", points: "", remark: "" };
  loadRules(); // 每次打开都刷新规则，确保添加/消耗规则都可选
  showRecordAdd.value = true;
}

function pickRule(r: any) {
  recordForm.value.ruleId = r.id;
  recordForm.value.type = r.type;
}

async function submitRecord() {
  const entityId = Array.isArray(recordForm.value.entityId) ? recordForm.value.entityId[0] : recordForm.value.entityId;
  if (!entityId) { uni.showToast({ title: "请选择成员", icon: "none" }); return; }
  const payload: any = { entityId };
  if (recordForm.value.ruleId) {
    payload.ruleId = recordForm.value.ruleId;
  } else {
    if (!recordForm.value.title.trim()) { uni.showToast({ title: "请输入事项", icon: "none" }); return; }
    const points = parseInt(recordForm.value.points);
    if (isNaN(points) || points <= 0) { uni.showToast({ title: "请输入有效积分", icon: "none" }); return; }
    payload.title = recordForm.value.title.trim();
    payload.points = points;
    payload.type = recordForm.value.type;
  }
  if (recordForm.value.remark) payload.remark = recordForm.value.remark;
  try {
    const res = await api.createRewardRecord(payload);
    if (res.code === 200) {
      uni.showToast({ title: "已记录，待家长审核", icon: "success" });
      showRecordAdd.value = false;
      await loadPersonData();
    } else uni.showToast({ title: res.msg || "添加失败", icon: "none" });
  } catch {}
}

async function approve(r: any, v: number) {
  try {
    const res = await api.approveRewardRecord(r.id, v);
    if (res.code === 200) {
      uni.showToast({ title: v === 1 ? "已通过" : "已驳回", icon: "success" });
      await loadPending();
      if (currentPerson.value) await loadPersonData();
    }
  } catch {}
}

onMounted(() => { loadPersons(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.person-bar { white-space: nowrap; margin-bottom: 24rpx; }
.person-chip { display: inline-flex; align-items: center; gap: 8rpx; padding: 12rpx 28rpx; margin-right: 16rpx; background: #ffffff; border: 2rpx solid #e5e5e5; border-radius: 32rpx; }
.person-chip.active { background: #fff7ed; border-color: #f59e0b; }
.person-emoji { font-size: 28rpx; }
.person-name { font-size: 26rpx; font-weight: 500; color: #374151; }
.person-chip.active .person-name { color: #f59e0b; }
.empty-hint { font-size: 24rpx; color: #888888; padding: 12rpx 0; }

.tab-nav { display: flex; background: #ffffff; border-radius: 20rpx; padding: 8rpx; margin-bottom: 24rpx; }
.tab-btn { flex: 1; padding: 16rpx 0; border: none; border-radius: 16rpx; background: transparent; color: #5f6368; font-size: 26rpx; font-weight: 600; text-align: center; position: relative; }
.tab-btn.active { background: #f59e0b; color: #fff; }
.tab-btn::after { border: none; }
.tab-badge { position: absolute; top: 4rpx; right: 30rpx; background: #ef4444; color: #fff; font-size: 18rpx; min-width: 28rpx; height: 28rpx; line-height: 28rpx; border-radius: 14rpx; text-align: center; padding: 0 6rpx; }

.balance-card { background: linear-gradient(135deg, #f59e0b, #d97706); border-radius: 24rpx; padding: 36rpx 40rpx; color: #fff; margin-bottom: 28rpx; display: flex; align-items: baseline; gap: 10rpx; }
.balance-label { font-size: 24rpx; opacity: 0.85; flex: 1; }
.balance-value { font-size: 72rpx; font-weight: 800; }
.balance-value.neg { color: #fee2e2; }
.balance-unit { font-size: 26rpx; opacity: 0.85; }

.section-title { font-size: 28rpx; font-weight: 600; color: #1a1a1a; display: block; margin-bottom: 16rpx; }
.list-card { background: #ffffff; border-radius: 20rpx; margin-bottom: 16rpx; }
.record-item { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 28rpx; }
.record-info { display: flex; flex-direction: column; gap: 4rpx; }
.record-title { font-size: 28rpx; font-weight: 600; color: #1a1a1a; }
.record-date { font-size: 22rpx; color: #888888; }
.record-right { display: flex; align-items: center; gap: 16rpx; }
.record-points { font-size: 32rpx; font-weight: 700; }
.record-points.add { color: #07c160; }
.record-points.consume { color: #ef4444; }
.record-points.pending { color: #9ca3af; }
.record-status { font-size: 20rpx; padding: 4rpx 14rpx; border-radius: 12rpx; background: #f3f4f6; color: #6b7280; }

.add-row { margin-bottom: 16rpx; }
.add-inline-btn { display: inline-block; padding: 14rpx 32rpx; background: #07c160; color: #fff; border-radius: 32rpx; font-size: 26rpx; font-weight: 600; }

.rule-group { margin-bottom: 24rpx; }
.rule-group-title { font-size: 24rpx; font-weight: 600; color: #576b95; display: block; margin-bottom: 12rpx; }

.approve-row { display: flex; gap: 12rpx; }
.approve-btn { padding: 12rpx 28rpx; border-radius: 16rpx; font-size: 24rpx; font-weight: 600; }
.approve-btn.ok { background: #e6f8ef; color: #07c160; }
.approve-btn.no { background: #fef2f2; color: #ef4444; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }

.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.type-grid { display: flex; gap: 16rpx; }
.type-option { flex: 1; padding: 16rpx 0; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 26rpx; color: #5f6368; background: #fafafa; text-align: center; }
.type-option.add.active { background: #e6f8ef; border-color: #07c160; color: #07c160; font-weight: 600; }
.type-option.consume.active { background: #fef2f2; border-color: #ef4444; color: #ef4444; font-weight: 600; }

.no-rule-hint { font-size: 22rpx; color: #9ca3af; margin-bottom: 8rpx; }
.rule-select-group { margin-bottom: 12rpx; }
.rule-select-label { font-size: 22rpx; color: #888888; display: block; margin-bottom: 8rpx; }
.rule-option { display: flex; align-items: center; justify-content: space-between; padding: 18rpx 24rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; margin-bottom: 8rpx; background: #fafafa; }
.rule-option.active { border-color: #f59e0b; background: #fff7ed; }
.rule-option-title { font-size: 26rpx; color: #374151; }
.rule-option-pts { font-size: 26rpx; font-weight: 700; }
.rule-option-pts.add { color: #07c160; }
.rule-option-pts.consume { color: #ef4444; }
.picked-rule-row { display: flex; align-items: center; justify-content: space-between; background: #fff7ed; border: 2rpx solid #f59e0b; border-radius: 16rpx; padding: 16rpx 24rpx; }
.picked-rule-title { font-size: 26rpx; color: #b45309; font-weight: 600; }
.picked-rule-clear { font-size: 24rpx; color: #f59e0b; }
</style>
