<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="记录" @add="openMetricAdd" />

    <scroll-view scroll-y class="content-scroll">
      <view class="scope-toggle">
        <view :class="['scope-btn', { active: scope === 'family' }]" @click="switchScope('family')"><text>家庭健康</text></view>
        <view :class="['scope-btn', { active: scope === 'mine' }]" @click="switchScope('mine')"><text>我的健康</text></view>
      </view>
      <view v-if="scope === 'mine' && !myPersonEntityId" class="claim-hint">👇 点选你的成员档案，设为"我的健康"</view>

      <!-- Person chips -->
      <scroll-view scroll-x class="person-bar">
        <view v-if="persons.length === 0" class="empty-hint">请先在「家庭档案」中添加成员</view>
        <view
          v-for="p in displayPersons"
          :key="p.id"
          :class="['person-chip', { active: currentPerson?.id === p.id }]"
          @click="selectPerson(p)"
        >
          <text class="person-emoji">{{ p.icon === 'child' ? '🧒' : '👤' }}</text>
          <text class="person-name">{{ p.name }}</text>
        </view>
      </scroll-view>

      <view v-if="!currentPerson" class="empty-card">
        <text class="empty-text">选择一个成员查看健康数据</text>
      </view>

      <template v-else>
        <!-- Tabs -->
        <view class="tab-nav">
          <button v-for="(t, idx) in tabs" :key="idx" :class="['tab-btn', { active: activeTab === idx }]" @click="activeTab = idx">{{ t }}</button>
        </view>

        <!-- 指标 -->
        <view v-if="activeTab === 0">
          <scroll-view scroll-x class="metric-bar">
            <view v-for="t in metricTypes" :key="t.value" :class="['metric-chip', { active: currentMetric === t.value }]" @click="currentMetric = t.value">{{ t.label }}</view>
          </scroll-view>

          <view class="latest-card" v-if="latestMetric">
            <text class="latest-label">{{ currentMetricLabel }} · 最近记录</text>
            <view class="latest-value-row">
              <text class="latest-value">{{ latestMetric.value }}</text>
              <text class="latest-unit">{{ latestMetric.unit || metricUnit }}</text>
            </view>
            <text class="latest-date">{{ latestMetric.recordDate }}<text v-if="latestMetric.remark"> · {{ latestMetric.remark }}</text></text>
          </view>

          <view class="list-card" v-for="m in metricList" :key="m.id" @longpress="confirmDeleteMetric(m)">
            <view class="metric-item">
              <view class="metric-info">
                <text class="metric-value">{{ m.value }} {{ m.unit || metricUnit }}</text>
                <text class="metric-date">{{ m.recordDate }}</text>
              </view>
              <text class="metric-remark" v-if="m.remark"><FHMentionText :text="m.remark" /></text>
            </view>
          </view>
          <view v-if="metricList.length === 0" class="empty-card">
            <text class="empty-text">暂无记录，点右上角「记录」添加（长按可删除）</text>
          </view>
        </view>

        <!-- 档案 -->
        <view v-if="activeTab === 1">
          <view class="config-card">
            <view class="form-group">
              <text class="form-label">血型</text>
              <view class="type-grid">
                <view v-for="b in ['A', 'B', 'AB', 'O', '未知']" :key="b" :class="['type-option', { active: profile.bloodType === b }]" @click="profile.bloodType = b === '未知' ? '' : b">{{ b }}</view>
              </view>
            </view>
            <view class="form-group">
              <text class="form-label">过敏史</text>
              <input class="form-input" v-model="profile.allergies" placeholder="如：花生、青霉素" />
            </view>
            <view class="form-group">
              <text class="form-label">慢性疾病</text>
              <input class="form-input" v-model="profile.chronicConditions" placeholder="如：高血压" />
            </view>
            <view class="form-group">
              <text class="form-label">长期用药</text>
              <input class="form-input" v-model="profile.medicationInfo" placeholder="如：降压药 1片/天" />
            </view>
            <view class="form-group">
              <text class="form-label">备注</text>
              <FHMentionTextarea v-model="profile.notes" placeholder="其他健康信息，输入 @ 关联实体" height="140rpx" />
            </view>
            <view class="save-btn" @click="saveProfile">保存档案</view>
          </view>
        </view>

        <!-- 用药 -->
        <view v-if="activeTab === 2">
          <view class="add-row">
            <view class="add-inline-btn" @click="showMedAdd = true">＋ 添加用药提醒</view>
          </view>
          <view class="list-card" v-for="med in meds" :key="med.id" @longpress="confirmDeleteMed(med)">
            <view class="med-item">
              <view class="med-main">
                <text class="med-name">💊 {{ med.name }}</text>
                <text class="med-dose" v-if="med.dosage">{{ med.dosage }}</text>
              </view>
              <view class="med-sub">
                <text v-if="med.startDate || med.endDate">{{ med.startDate || '' }} ~ {{ med.endDate || '' }}</text>
                <text v-if="med.note" class="med-note">{{ med.note }}</text>
              </view>
            </view>
          </view>
          <view v-if="meds.length === 0" class="empty-card">
            <text class="empty-text">暂无用药提醒（长按可删除）</text>
          </view>
        </view>
      </template>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Metric Add Modal -->
    <FHInputModal v-model:visible="showMetricAdd" title="记录健康数据" confirm-text="保存" @confirm="submitMetric">
      <view class="form-group">
        <text class="form-label">类型</text>
        <view class="type-grid">
          <view v-for="t in metricTypes" :key="t.value" :class="['type-option', { active: metricForm.metricType === t.value }]" @click="metricForm.metricType = t.value">{{ t.label }}</view>
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">数值{{ metricForm.metricType === 'blood_pressure' ? '（收缩压/舒张压，如 120/80）' : '' }}</text>
        <input class="form-input" type="digit" v-model="metricForm.value" :placeholder="metricForm.metricType === 'blood_pressure' ? '120/80' : '数值'" />
      </view>
      <view class="form-group">
        <text class="form-label">日期</text>
        <FHWheelDatePicker v-model="metricForm.recordDate" placeholder="选择日期" />
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="metricForm.remark" placeholder="可选，输入 @ 关联实体" height="110rpx" />
      </view>
    </FHInputModal>

    <!-- Med Add Modal -->
    <FHInputModal v-model:visible="showMedAdd" title="添加用药提醒" confirm-text="保存" @confirm="submitMed">
      <view class="form-group">
        <text class="form-label">药品名称</text>
        <input class="form-input" v-model="medForm.name" placeholder="如：维生素D" />
      </view>
      <view class="form-group">
        <text class="form-label">剂量</text>
        <input class="form-input" v-model="medForm.dosage" placeholder="如：1片/天" />
      </view>
      <view class="form-group">
        <text class="form-label">开始日期</text>
        <FHWheelDatePicker v-model="medForm.startDate" placeholder="选择开始日期" />
      </view>
      <view class="form-group">
        <text class="form-label">结束日期</text>
        <FHWheelDatePicker v-model="medForm.endDate" placeholder="选择结束日期" />
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="medForm.note" placeholder="可选，输入 @ 关联实体" height="110rpx" />
      </view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { todayStr } from '../../utils/date';
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import { api } from "../../utils/api";

const tabs = ["指标", "档案", "用药"];
const activeTab = ref(0);
const persons = ref<any[]>([]);
const currentPerson = ref<any>(null);
const scope = ref<'family' | 'mine'>('family');
const myPersonEntityId = ref<number | null>(null);
const displayPersons = computed(() => {
  if (scope.value === 'mine' && myPersonEntityId.value) {
    return persons.value.filter(p => p.id === myPersonEntityId.value);
  }
  return persons.value;
});

const metricTypes = [
  { label: "体重", value: "weight", unit: "kg" },
  { label: "血压", value: "blood_pressure", unit: "mmHg" },
  { label: "血糖", value: "blood_sugar", unit: "mmol/L" },
  { label: "心率", value: "heart_rate", unit: "次/分" },
  { label: "身高", value: "height", unit: "cm" },
];
const currentMetric = ref("weight");
const currentMetricLabel = computed(() => metricTypes.find(t => t.value === currentMetric.value)?.label || currentMetric.value);
const metricUnit = computed(() => metricTypes.find(t => t.value === currentMetric.value)?.unit || "");

const metricList = ref<any[]>([]);
const latestMetric = computed(() => metricList.value[metricList.value.length - 1] || null);

const profile = ref<any>({ bloodType: "", allergies: "", chronicConditions: "", medicationInfo: "", notes: "" });
const meds = ref<any[]>([]);

const showMetricAdd = ref(false);
const metricForm = ref<any>({ metricType: "weight", value: "", recordDate: "", remark: "" });
const showMedAdd = ref(false);
const medForm = ref<any>({ name: "", dosage: "", startDate: "", endDate: "", note: "" });

async function loadPersons() {
  try {
    const res = await api.getEntities("person");
    if (res.code === 200) {
      persons.value = res.data || [];
      if (persons.value.length > 0 && !currentPerson.value) {
        selectPerson(persons.value[0]);
      } else if (currentPerson.value) {
        await loadPersonData();
      }
    }
  } catch {}
}

function selectPerson(p: any) {
  if (scope.value === 'mine' && !myPersonEntityId.value) {
    claimPerson(p.id);
  }
  currentPerson.value = p;
  loadPersonData();
}

async function loadMyProfile() {
  try {
    const res = await api.getUserInfo();
    if (res.code === 200) myPersonEntityId.value = res.data.personEntityId || null;
  } catch {}
}

function switchScope(s: 'family' | 'mine') {
  scope.value = s;
  if (s === 'mine' && myPersonEntityId.value) {
    const me = persons.value.find(p => p.id === myPersonEntityId.value);
    if (me) { currentPerson.value = me; loadPersonData(); }
  }
}

async function claimPerson(eid: number) {
  try {
    const res = await api.updateUser({ personEntityId: eid });
    if (res.code === 200) {
      myPersonEntityId.value = eid;
      uni.showToast({ title: '已设为我的档案', icon: 'success' });
    } else {
      uni.showToast({ title: res.msg || '设置失败', icon: 'none' });
    }
  } catch { uni.showToast({ title: '网络异常', icon: 'none' }); }
}

async function loadPersonData() {
  if (!currentPerson.value) return;
  const eid = currentPerson.value.id;
  const [mRes, pRes, medRes] = await Promise.allSettled([
    api.getHealthMetrics({ entityId: eid, metricType: currentMetric.value }),
    api.getHealthProfiles(eid),
    api.getMedications(eid),
  ]);
  if (mRes.status === "fulfilled" && mRes.value.code === 200) metricList.value = mRes.value.data || [];
  if (pRes.status === "fulfilled" && pRes.value.code === 200 && pRes.value.data?.length) {
    const p = pRes.value.data[0];
    profile.value = {
      bloodType: p.bloodType || "", allergies: p.allergies || "",
      chronicConditions: p.chronicConditions || "", medicationInfo: p.medicationInfo || "", notes: p.notes || "",
    };
  }
  if (medRes.status === "fulfilled" && medRes.value.code === 200) meds.value = medRes.value.data || [];
}

async function reloadMetrics() {
  if (!currentPerson.value) return;
  try {
    const res = await api.getHealthMetrics({ entityId: currentPerson.value.id, metricType: currentMetric.value });
    if (res.code === 200) metricList.value = res.data || [];
  } catch {}
}

function openMetricAdd() {
  metricForm.value = { metricType: currentMetric.value, value: "", recordDate: "", remark: "" };
  showMetricAdd.value = true;
}

async function submitMetric() {
  if (!currentPerson.value) { uni.showToast({ title: "请先选择成员", icon: "none" }); return; }
  if (!metricForm.value.value) { uni.showToast({ title: "请输入数值", icon: "none" }); return; }
  try {
    const res = await api.createHealthMetric({
      entityId: currentPerson.value.id,
      metricType: metricForm.value.metricType,
      value: metricForm.value.value,
      recordDate: metricForm.value.recordDate || todayStr(),
      remark: metricForm.value.remark,
    });
    if (res.code === 200) {
      uni.showToast({ title: "已记录", icon: "success" });
      showMetricAdd.value = false;
      currentMetric.value = metricForm.value.metricType;
      await reloadMetrics();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); }
}

function confirmDeleteMetric(m: any) {
  uni.showModal({
    title: "删除记录",
    content: `删除 ${m.recordDate} 的 ${m.value}${m.unit || ''} 记录？`,
    success: async (r) => {
      if (r.confirm) {
        try {
          await api.deleteHealthMetric(m.id);
          await reloadMetrics();
        } catch {}
      }
    },
  });
}

async function saveProfile() {
  if (!currentPerson.value) return;
  try {
    const res = await api.saveHealthProfile(currentPerson.value.id, profile.value);
    if (res.code === 200) {
      uni.showToast({ title: "档案已保存", icon: "success" });
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch { uni.showToast({ title: "网络异常", icon: "none" }); }
}

async function submitMed() {
  if (!currentPerson.value) { uni.showToast({ title: "请先选择成员", icon: "none" }); return; }
  if (!medForm.value.name.trim()) { uni.showToast({ title: "请输入药品名", icon: "none" }); return; }
  try {
    const res = await api.createMedication({
      entityId: currentPerson.value.id,
      name: medForm.value.name.trim(),
      dosage: medForm.value.dosage,
      startDate: medForm.value.startDate || null,
      endDate: medForm.value.endDate || null,
      note: medForm.value.note,
    });
    if (res.code === 200) {
      uni.showToast({ title: "已添加", icon: "success" });
      showMedAdd.value = false;
      await loadPersonData();
    }
  } catch {}
}

function confirmDeleteMed(med: any) {
  uni.showModal({
    title: "删除用药",
    content: `删除「${med.name}」的用药提醒？`,
    success: async (r) => {
      if (r.confirm) {
        try {
          await api.deleteMedication(med.id);
          await loadPersonData();
        } catch {}
      }
    },
  });
}

onMounted(() => { loadMyProfile(); loadPersons(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.scope-toggle { display: flex; background: #fff; padding: 12rpx 24rpx; gap: 12rpx; margin-bottom: 16rpx; }
.scope-btn { flex: 1; text-align: center; padding: 14rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; background: #f2f3f5; }
.scope-btn.active { background: #07c160; color: #fff; }
.claim-hint { font-size: 24rpx; color: #07c160; margin-bottom: 12rpx; padding: 0 8rpx; }

.person-bar { white-space: nowrap; margin-bottom: 24rpx; }
.person-chip { display: inline-flex; align-items: center; gap: 8rpx; padding: 12rpx 28rpx; margin-right: 16rpx; background: #ffffff; border: 2rpx solid #e5e5e5; border-radius: 32rpx; }
.person-chip.active { background: #e6f8ef; border-color: #07c160; }
.person-emoji { font-size: 28rpx; }
.person-name { font-size: 26rpx; font-weight: 500; color: #374151; }
.person-chip.active .person-name { color: #07c160; }
.empty-hint { font-size: 24rpx; color: #888888; padding: 12rpx 0; }

.tab-nav { display: flex; background: #ffffff; border-radius: 20rpx; padding: 8rpx; margin-bottom: 24rpx; }
.tab-btn { flex: 1; padding: 16rpx 0; border: none; border-radius: 16rpx; background: transparent; color: #5f6368; font-size: 26rpx; font-weight: 600; text-align: center; }
.tab-btn.active { background: #07c160; color: #fff; }
.tab-btn::after { border: none; }

.metric-bar { white-space: nowrap; margin-bottom: 20rpx; }
.metric-chip { display: inline-block; padding: 10rpx 24rpx; margin-right: 12rpx; background: #ffffff; border: 2rpx solid #e5e5e5; border-radius: 24rpx; font-size: 24rpx; color: #5f6368; }
.metric-chip.active { background: #e0f2fe; border-color: #0ea5e9; color: #0369a1; }

.latest-card { background: linear-gradient(135deg, #0ea5e9, #0284c7); border-radius: 24rpx; padding: 32rpx; color: #fff; margin-bottom: 20rpx; }
.latest-label { font-size: 24rpx; opacity: 0.85; }
.latest-value-row { display: flex; align-items: baseline; gap: 8rpx; margin: 12rpx 0; }
.latest-value { font-size: 64rpx; font-weight: 700; }
.latest-unit { font-size: 26rpx; opacity: 0.85; }
.latest-date { font-size: 22rpx; opacity: 0.75; }

.list-card { background: #ffffff; border-radius: 20rpx; margin-bottom: 16rpx; overflow: hidden; }
.metric-item { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 28rpx; }
.metric-info { display: flex; flex-direction: column; gap: 4rpx; }
.metric-value { font-size: 30rpx; font-weight: 600; color: #1a1a1a; }
.metric-date { font-size: 22rpx; color: #888888; }
.metric-remark { font-size: 24rpx; color: #576b95; }

.config-card { background: #ffffff; border-radius: 24rpx; padding: 32rpx; }
.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-textarea { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; min-height: 120rpx; }
.type-grid { display: flex; gap: 16rpx; flex-wrap: wrap; }
.type-option { padding: 12rpx 26rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 24rpx; color: #5f6368; background: #fafafa; }
.type-option.active { background: #e6f8ef; border-color: #07c160; color: #07c160; font-weight: 600; }
.save-btn { height: 88rpx; background: #1fbe6b; color: #fff; font-size: 30rpx; font-weight: 700; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }

.add-row { margin-bottom: 16rpx; }
.add-inline-btn { display: inline-block; padding: 14rpx 32rpx; background: #07c160; color: #fff; border-radius: 32rpx; font-size: 26rpx; font-weight: 600; }
.med-item { padding: 24rpx 28rpx; }
.med-main { display: flex; align-items: center; gap: 16rpx; }
.med-name { font-size: 30rpx; font-weight: 600; color: #1a1a1a; }
.med-dose { font-size: 24rpx; color: #576b95; background: #eef2f7; padding: 2rpx 12rpx; border-radius: 12rpx; }
.med-sub { margin-top: 8rpx; display: flex; flex-direction: column; gap: 4rpx; }
.med-sub text { font-size: 22rpx; color: #888888; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }
</style>
