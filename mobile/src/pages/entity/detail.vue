<template>
  <view class="page-wrap">
    <FHHeader :title="entity?.name || '实体详情'" fallback-url="/pages/family/index" />

    <scroll-view scroll-y class="content-scroll" v-if="entity">
      <!-- Entity Hero Card -->
      <view class="hero-card">
        <view class="hero-top">
          <view class="entity-avatar-box">
            <image v-if="isCustomImage(entity.icon)" :src="getEntityIconUrl(entity.icon, entity.type)" mode="aspectFill" class="avatar-img" />
            <text v-else class="avatar-emoji">{{ getEmoji(entity.type) }}</text>
          </view>
          <view class="hero-main-info">
            <text class="entity-title">{{ entity.name }}</text>
            <view class="entity-meta-row">
              <text class="type-pill">{{ getEmoji(entity.type) }} {{ getTypeLabel(entity.type) }}</text>
              <text v-if="entity.ownerName" class="owner-pill">👤 @{{ entity.ownerName }}</text>
            </view>
          </view>
        </view>

        <!-- Time Range Banner -->
        <view class="time-range-banner" @click="goToSettings">
          <text class="banner-icon">🕒</text>
          <text class="banner-text">当前展示数据时间：{{ timeRangeLabel }}</text>
          <text class="banner-link">系统设置 ›</text>
        </view>

        <!-- Stats Bar -->
        <view class="hero-stats-grid">
          <view class="stat-col">
            <text class="stat-num">{{ summary?.expense?.totalAmount || '0.00' }}</text>
            <text class="stat-lbl">关联支出 (元)</text>
          </view>
          <view class="stat-col">
            <text class="stat-num">{{ summary?.todo?.pendingCount || 0 }}</text>
            <text class="stat-lbl">进行中待办</text>
          </view>
          <view class="stat-col">
            <text class="stat-num">{{ entity.children?.length || 0 }}</text>
            <text class="stat-lbl">下级资产/设备</text>
          </view>
        </view>
      </view>

      <!-- Attributes Card -->
      <view class="info-card" v-if="hasMetaProps">
        <text class="card-title">📌 属性概览</text>
        <view class="attr-grid">
          <view v-for="(val, key) in displayMeta" :key="key" class="attr-item">
            <text class="attr-key">{{ formatKey(key) }}</text>
            <text class="attr-val">{{ val }}</text>
          </view>
        </view>
      </view>

      <!-- Timeline Events -->
      <view class="section-block">
        <view class="section-header">
          <text class="section-title">📅 事件日志</text>
        </view>
        <view v-if="timelineEvents.length === 0" class="empty-box">
          <text class="empty-text">暂无相关事件日志</text>
        </view>
        <view v-else class="timeline-list">
          <view v-for="ev in (expanded.timeline ? timelineEvents : timelineEvents.slice(0, 3))" :key="ev.id" class="timeline-item">
            <view class="node-dot"></view>
            <view class="ev-card">
              <view class="ev-header">
                <text class="ev-title">{{ ev.action || ev.title || '系统事件' }}</text>
                <text class="ev-date">{{ formatLogDate(ev) }}</text>
              </view>
              <view v-if="ev.content" class="ev-desc">
                <FHMentionText :text="ev.content" />
              </view>
            </view>
          </view>
          <view v-if="timelineEvents.length > 3" class="expand-btn" @click="expanded.timeline = !expanded.timeline">
            {{ expanded.timeline ? '收起' : '点击更多' }} <tm-icon :name="expanded.timeline ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#1fbe6b"></tm-icon>
          </view>
        </view>
      </view>

      <!-- Accounting Records -->
      <view class="section-block">
        <view class="section-header">
          <text class="section-title">💰 关联收支</text>
        </view>
        <view v-if="records.length === 0" class="empty-box">
          <text class="empty-text">暂无关联收支记录</text>
        </view>
        <view v-else class="records-list">
          <view v-for="rec in (expanded.records ? records : records.slice(0, 3))" :key="rec.id" class="rec-item">
            <view class="rec-left">
              <text class="rec-icon">{{ rec.type === 1 ? '💰' : '💸' }}</text>
              <view class="rec-info">
                <text class="rec-cat">{{ rec.categoryName || '日常记账' }}</text>
                <text class="rec-date">{{ rec.recordDate }}</text>
              </view>
            </view>
            <text :class="['rec-amount', rec.type === 1 ? 'income' : 'expense']">
              {{ rec.type === 1 ? '+' : '-' }}¥{{ rec.amount }}
            </text>
          </view>
          <view v-if="records.length > 3" class="expand-btn" @click="expanded.records = !expanded.records">
            {{ expanded.records ? '收起' : '点击更多' }} <tm-icon :name="expanded.records ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#1fbe6b"></tm-icon>
          </view>
        </view>
      </view>

      <!-- Todos -->
      <view class="section-block">
        <view class="section-header">
          <text class="section-title">☑️ 相关待办</text>
        </view>
        <view v-if="todos.length === 0" class="empty-box">
          <text class="empty-text">暂无关联待办事项</text>
        </view>
        <view v-else class="todos-list">
          <view v-for="td in (expanded.todos ? todos : todos.slice(0, 3))" :key="td.id" class="todo-card">
            <view class="todo-main">
              <text :class="['todo-title', { done: td.status === 1 }]">{{ td.title }}</text>
              <view class="todo-sub">
                <text class="todo-date" v-if="td.dueDate">📅 {{ td.dueDate }} 截止</text>
                <text class="todo-assignee" v-if="td.assignee">👤 {{ td.assignee.nickname }}</text>
              </view>
            </view>
          </view>
          <view v-if="todos.length > 3" class="expand-btn" @click="expanded.todos = !expanded.todos">
            {{ expanded.todos ? '收起' : '点击更多' }} <tm-icon :name="expanded.todos ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#1fbe6b"></tm-icon>
          </view>
        </view>
      </view>

      <!-- Children Entities -->
      <view class="section-block" v-if="entity.children && entity.children.length > 0">
        <view class="section-header">
          <text class="section-title">🔗 下级实体</text>
        </view>
        <view class="children-grid">
          <view
            v-for="child in (expanded.children ? entity.children : entity.children.slice(0, 4))"
            :key="child.id"
            class="child-card"
            @click="goToChild(child.id)"
          >
            <text class="child-emoji">{{ getEmoji(child.type) }}</text>
            <text class="child-name">{{ child.name }}</text>
            <text class="child-type">{{ getTypeLabel(child.type) }}</text>
          </view>
        </view>
        <view v-if="entity.children.length > 4" class="expand-btn" @click="expanded.children = !expanded.children">
          {{ expanded.children ? '收起' : '点击更多' }} <tm-icon :name="expanded.children ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#1fbe6b"></tm-icon>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { api } from '../../utils/api';
import config from '../../config/index';
import FHHeader from '../../components/FHHeader.vue';
import FHTabbar from '../../components/FHTabbar.vue';
import FHMentionText from '../../components/FHMentionText.vue';

const timeRangeLabel = ref('最近 1 个月');
const dateParams = ref<{ startDate?: string; endDate?: string }>({});

function setupTimeRange() {
  const stored = uni.getStorageSync('familyhub_detail_time_range');
  const months = stored !== undefined && stored !== '' ? Number(stored) : 1;
  if (months === 0) {
    timeRangeLabel.value = '全部时间';
    dateParams.value = {};
    return;
  }
  if (months === 1) timeRangeLabel.value = '最近 1 个月';
  else if (months === 3) timeRangeLabel.value = '最近 3 个月';
  else if (months === 6) timeRangeLabel.value = '最近 6 个月';
  else if (months === 12) timeRangeLabel.value = '最近 1 年';
  else timeRangeLabel.value = `最近 ${months} 个月`;

  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const start = new Date(now.getFullYear(), now.getMonth() - months, now.getDate(), 0, 0, 0);

  const format = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  dateParams.value = {
    startDate: format(start),
    endDate: format(end)
  };
}

function goToSettings() {
  uni.navigateTo({ url: '/pages/settings/index' });
}

const entity = ref<any>(null);
const summary = ref<any>(null);
const timelineEvents = ref<any[]>([]);
const records = ref<any[]>([]);
const todos = ref<any[]>([]);

const expanded = ref({
  timeline: false,
  records: false,
  todos: false,
  children: false
});

const typeEmojis: Record<string, string> = {
  person: '👨', vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📦'
};

const typeLabels: Record<string, string> = {
  person: '家庭成员', vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他'
};

function getEmoji(type: string) { return typeEmojis[type] || '📦'; }
function getTypeLabel(type: string) { return typeLabels[type] || '实体'; }

function isCustomImage(icon: string) {
  return icon && (icon.startsWith('http') || icon.startsWith('/') || icon.includes('.'));
}

function getEntityIconUrl(icon: string, type: string) {
  if (!icon || icon === 'default') return '';
  if (icon.startsWith('http')) return icon;
  return `${config.baseUrl.replace(/\/api$/, '')}${icon.startsWith('/') ? '' : '/'}${icon}`;
}

const displayMeta = computed(() => {
  if (!entity.value) return {};
  const res: Record<string, any> = {};
  if (entity.value.meta) {
    for (const [k, v] of Object.entries(entity.value.meta)) {
      // 跳过空值与数组/对象（如 customProperties: []）
      if (v !== '' && v !== null && v !== undefined && typeof v !== 'object') {
        res[k] = v;
      }
    }
  }
  if (entity.value.vehicleDetail) {
    const ignoreKeys = ['id', 'entityId', 'createdAt', 'updatedAt', 'status'];
    for (const [k, v] of Object.entries(entity.value.vehicleDetail)) {
      if (!ignoreKeys.includes(k) && v !== '' && v !== null && v !== undefined && typeof v !== 'object') {
        res[k] = v;
      }
    }
  }
  return res;
});

const hasMetaProps = computed(() => {
  return Object.keys(displayMeta.value).length > 0;
});

function formatKey(key: string) {
  const map: Record<string, string> = {
    role: '角色', phone: '电话', birthday: '生日', sysPermission: '权限',
    bloodType: '血型', allergyHistory: '过敏史', emergencyContact: '紧急联系人',
    brand: '品牌', series: '车系', plate: '车牌', vin: '车架号', fuelType: '动力类型',
    modelYear: '年份/款型', model: '详细车型', currentMileage: '当前里程',
    defaultPrice: '默认油底价/过路费', batteryCapacity: '电池容量', tankCapacity: '油箱容量',
    purchaseDate: '购置日期', purchaseAmount: '购置金额', insuranceExpiry: '保险到期日', inspectionExpiry: '年检到期日',
    address: '地址', area: '面积', propertyInfo: '物业信息', breed: '品种', age: '年龄',
    vaccineInfo: '疫苗记录', ipAddress: 'IP地址', macAddress: 'MAC地址', description: '说明/备注'
  };
  return map[key] || key;
}

function formatLogDate(ev: any) {
  if (ev.logDate) return ev.logDate;
  if (!ev.createdAt || ev.createdAt === 'CURRENT_TIMESTAMP') {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return ev.createdAt.substring(0, 10);
}

async function loadEntityData(idOrName: { id?: number; name?: string }) {
  try {
    setupTimeRange();
    let targetId = idOrName.id;

    if (!targetId && idOrName.name) {
      const res = await api.getEntities();
      if (res.code === 200 && res.data) {
        const list = res.data.items || res.data || [];
        const match = list.find((e: any) => e.name === idOrName.name);
        if (match) targetId = match.id;
      }
    }

    if (!targetId) {
      uni.showToast({ title: '未找到对应实体', icon: 'none' });
      return;
    }

    const [detRes, sumRes] = await Promise.all([
      api.getEntity(targetId),
      api.getEntitySummary(targetId, true, dateParams.value)
    ]);

    if (detRes.code === 200 && detRes.data) {
      entity.value = detRes.data;
    }
    if (sumRes.code === 200 && sumRes.data) {
      summary.value = sumRes.data;
    }

    // Load timeline, records & todos for entity
    loadTimeline(targetId);
    loadRecords(targetId);
    loadTodos(targetId);
  } catch (e) {
    console.error(e);
  }
}

async function loadTimeline(entityId: number) {
  try {
    const [tlRes, flRes] = await Promise.allSettled([
      api.getEventTimeline({ entityId, ...dateParams.value }),
      api.getFamilyLogs('', '', 1, 30, entityId)
    ]);
    let list: any[] = [];
    if (tlRes.status === "fulfilled" && tlRes.value.code === 200) {
      list = list.concat(tlRes.value.data?.items || []);
    }
    if (flRes.status === "fulfilled" && flRes.value.code === 200) {
      list = list.concat(flRes.value.data?.items || []);
    }
    list.sort((a, b) => String(b.createdAt || b.logDate || '').localeCompare(String(a.createdAt || a.logDate || '')));
    timelineEvents.value = list;
  } catch (e) {
    console.error(e);
  }
}

async function loadRecords(entityId: number) {
  try {
    const res = await api.getRecords(undefined, 1, 50, { entityId, ...dateParams.value });
    if (res.code === 200 && res.data) {
      records.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadTodos(entityId: number) {
  try {
    const res = await api.getTodos({ entityId, ...dateParams.value });
    if (res.code === 200 && res.data) {
      todos.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

function goToChild(childId: number) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${childId}` });
}

onLoad((options: any) => {
  if (options?.id) {
    loadEntityData({ id: Number(options.id) });
  } else if (options?.name) {
    loadEntityData({ name: decodeURIComponent(options.name) });
  }
});

onShow(() => {
  if (entity.value?.id) {
    loadEntityData({ id: entity.value.id });
  }
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f6f7f8;
  overflow: hidden;
  box-sizing: border-box;
}

.content-scroll {
  flex: 1;
  height: 0;
  padding: 24rpx;
  box-sizing: border-box;
}

/* Hero Card */
.hero-card {
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 32rpx;
  padding: 32rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.03);
}

.hero-top {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-bottom: 24rpx;
}

.time-range-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
  border: 1rpx solid #e2e8f0;
  padding: 14rpx 20rpx;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
  cursor: pointer;
}
.banner-icon { font-size: 26rpx; margin-right: 12rpx; }
.banner-text { font-size: 24rpx; color: #475569; flex: 1; font-weight: 500; }
.banner-link { font-size: 22rpx; color: #1fbe6b; font-weight: 600; }

.entity-avatar-box {
  width: 112rpx;
  height: 112rpx;
  border-radius: 32rpx;
  background: #f0faf4;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1rpx solid rgba(31, 190, 107, 0.3);
}

.avatar-img {
  width: 100%;
  height: 100%;
}

.avatar-emoji {
  font-size: 56rpx;
}

.hero-main-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.entity-title {
  font-size: 36rpx;
  font-weight: 800;
  color: #000000;
}

.entity-meta-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 10rpx;
}

.type-pill {
  font-size: 22rpx;
  font-weight: 600;
  color: #1fbe6b;
  background: #f0faf4;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}

.owner-pill {
  font-size: 22rpx;
  color: #5f6368;
  background: #f6f7f8;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}

.hero-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid #f0f0f0;
}

.stat-col {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-num {
  font-size: 30rpx;
  font-weight: 700;
  color: #000000;
}

.stat-lbl {
  font-size: 20rpx;
  color: #8f9499;
  margin-top: 4rpx;
}

/* Info Card */
.info-card {
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 32rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
}

.card-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #000000;
  margin-bottom: 20rpx;
  display: block;
}

.attr-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.attr-item {
  background: #f6f7f8;
  padding: 16rpx 20rpx;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
}

.attr-key {
  font-size: 20rpx;
  color: #8f9499;
}

.attr-val {
  font-size: 26rpx;
  font-weight: 600;
  color: #000000;
  margin-top: 4rpx;
}

/* Section Block */
.section-block {
  margin-bottom: 32rpx;
}

.section-header {
  margin-bottom: 20rpx;
  padding: 0 8rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #000;
}

.expand-btn {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8rpx;
  padding: 20rpx;
  margin-top: 16rpx;
  background: #f0faf4;
  border-radius: 20rpx;
  color: #1fbe6b;
  font-size: 24rpx;
  font-weight: 600;
}

.empty-box {
  background: #ffffff;
  border-radius: 28rpx;
  border: 1rpx solid #e5e5e5;
  padding: 60rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 26rpx;
  color: #8f9499;
}

/* Timeline */
.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.timeline-item {
  position: relative;
  padding-left: 36rpx;
}

.node-dot {
  position: absolute;
  left: 6rpx;
  top: 14rpx;
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #1fbe6b;
}

.ev-card {
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 24rpx;
  padding: 24rpx;
}

.ev-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ev-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #000000;
}

.ev-date {
  font-size: 22rpx;
  color: #8f9499;
}

.ev-desc {
  font-size: 26rpx;
  color: #5f6368;
  margin-top: 10rpx;
}

/* 关联收支 */
.records-list { display: flex; flex-direction: column; gap: 16rpx; }
.rec-item { display: flex; align-items: center; justify-content: space-between; background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 20rpx; padding: 20rpx 24rpx; }
.rec-left { display: flex; align-items: center; gap: 16rpx; }
.rec-icon { width: 64rpx; height: 64rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; background: #f3f4f6; font-size: 28rpx; }
.rec-info { display: flex; flex-direction: column; gap: 2rpx; }
.rec-cat { font-size: 28rpx; font-weight: 600; color: #1a1a1a; }
.rec-date { font-size: 22rpx; color: #9ca3af; }
.rec-amount { font-size: 30rpx; font-weight: 700; }
.rec-amount.income { color: #07c160; }
.rec-amount.expense { color: #ea5b5b; }

/* 相关待办 */
.todos-list { display: flex; flex-direction: column; gap: 16rpx; }
.todo-card { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 20rpx; padding: 20rpx 24rpx; }
.todo-main { display: flex; flex-direction: column; gap: 8rpx; }
.todo-title { font-size: 28rpx; font-weight: 600; color: #1a1a1a; }
.todo-title.done { text-decoration: line-through; color: #9ca3af; }
.todo-sub { display: flex; gap: 20rpx; font-size: 22rpx; color: #9ca3af; }

.expand-btn { display: flex; align-items: center; justify-content: center; gap: 6rpx; margin-top: 16rpx; font-size: 26rpx; color: #1fbe6b; font-weight: 600; padding: 12rpx; }


/* Children Grid */
.children-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.child-card {
  background: #ffffff;
  border: 1rpx solid #e5e5e5;
  border-radius: 24rpx;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
}

.child-emoji {
  font-size: 48rpx;
}

.child-name {
  font-size: 26rpx;
  font-weight: 700;
  color: #000000;
  margin-top: 8rpx;
}

.child-type {
  font-size: 20rpx;
  color: #8f9499;
  margin-top: 4rpx;
}
</style>
