<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="添加" @add="goAdd" />

    <scroll-view scroll-y class="content-scroll">
      <!-- 个人/家庭 切换 -->
      <view class="scope-toggle">
        <view :class="['scope-btn', { active: scope === 'family' }]" @click="switchScope('family')"><text>家庭事件</text></view>
        <view :class="['scope-btn', { active: scope === 'mine' }]" @click="switchScope('mine')"><text>我的事件</text></view>
      </view>

      <!-- Search（简便清晰） -->
      <view class="search-bar">
        <tm-icon name="search-line" size="20" color="#9ca3af"></tm-icon>
        <input class="search-input custom-input" v-model="keyword" placeholder="搜索事件标题或内容" placeholder-style="color:#9ca3af;font-size:26rpx" confirm-type="search" @confirm="onSearch" />
        <view class="search-clear" v-if="keyword" @click="clearKeyword">✕</view>
      </view>

      <!-- 筛选：发起者 / 关联者 / 类型（一行占满） -->
      <view class="filter-row">
        <view class="filter-item"><FHDropdown v-model="filters.creatorId" :options="creatorOptions" title="按发起者筛选" placeholder="发起者" @change="reload(1)" /></view>
        <view class="filter-item"><FHDropdown v-model="filters.entityId" :options="entityOptions" title="按关联实体筛选" placeholder="关联者" @change="reload(1)" /></view>
        <view class="filter-item"><FHDropdown v-model="filters.logType" :options="typeOptions" title="按类型筛选" placeholder="类型" @change="reload(1)" /></view>
      </view>

      <!-- Sort + count -->
      <view class="tool-row">
        <text class="count-text">共 {{ total }} 条事件</text>
        <view class="sort-toggle" @click="sortDesc = !sortDesc">
          <tm-icon :name="sortDesc ? 'arrow-down-line' : 'arrow-up-line'" size="14" color="#5f6368"></tm-icon>
          <text>{{ sortDesc ? '最新优先' : '最早优先' }}</text>
        </view>
      </view>

      <!-- Events list -->
      <view v-if="events.length === 0" class="empty-card">
        <text class="empty-text">暂无事件记录</text>
      </view>
      <view class="event-card" v-for="item in displayEvents" :key="item.id" @click="goDetail(item)">
        <view class="event-emoji">{{ getEventEmoji(item.logType) }}</view>
        <view class="event-body">
          <view class="event-title-row">
            <view class="event-title"><FHBracketText :text="item.title" /></view>
          </view>
          <view class="event-content" v-if="item.content"><FHMentionText :text="item.content" /></view>
          <view class="event-meta">
            <text class="event-date">{{ item.logDate }}</text>
            <text class="event-author" v-if="item.creator">· {{ item.creator.nickname }}</text>
            <view class="event-assoc" v-if="assocList(item).length">
              <view class="rel-chip" v-for="re in assocList(item)" :key="re.key" @click.stop="goAssoc(re)">
                {{ re.label }}
              </view>
            </view>
          </view>
        </view>
      </view>

      <view class="feed-more" v-if="events.length < total" @click="reload(page + 1)">加载更多</view>
      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import FHBracketText from "../../components/FHBracketText.vue";
import FHDropdown from "../../components/FHDropdown.vue";
import { api } from "../../utils/api";
import { extractAssocName, navigateToName } from "../../utils/navigate";
import config from "../../config";

const events = ref<any[]>([]);
const total = ref(0);
const page = ref(1);
const keyword = ref("");
const sortDesc = ref(true);
const currentUserId = ref<number | null>(null);

// ── 下拉筛选数据 ──
const members = ref<any[]>([]);
const allEntities = ref<any[]>([]);

const filters = ref<{ creatorId: any; entityId: any; logType: any }>({
  creatorId: "",
  entityId: "",
  logType: "",
});

const scope = computed<'family' | 'mine'>(() =>
  currentUserId.value !== null && filters.value.creatorId === currentUserId.value ? 'mine' : 'family'
);

function switchScope(s: 'family' | 'mine') {
  filters.value.creatorId = s === 'mine' ? currentUserId.value : "";
  reload(1);
}

const creatorOptions = computed(() => [
  { label: "全部发起者", value: "", emoji: "👥" },
  ...members.value.map((m: any) => ({ label: m.nickname || m.user?.nickname || `成员${m.userId}`, value: m.userId, emoji: "👤" })),
]);

const entityOptions = computed(() => [
  { label: "全部关联者", value: "", emoji: "🌟" },
  ...allEntities.value.map((e: any) => ({ label: e.name, value: e.id, emoji: getEmoji(e.type) })),
]);

// 事件内容类型（按系统可能产生的事件种类）
const typeOptions = [
  { label: "全部类型", value: "", emoji: "🌟" },
  { label: "记账消费", value: "consumption", emoji: "💰" },
  { label: "待办任务", value: "task", emoji: "📋" },
  { label: "资产变动", value: "asset_change", emoji: "🏠" },
  { label: "加油记录", value: "refuel", emoji: "⛽" },
  { label: "费用记录", value: "expense", emoji: "🧾" },
  { label: "车辆日志", value: "vehicle_log", emoji: "🚗" },
  { label: "生活事件", value: "general", emoji: "📝" },
];

const displayEvents = computed(() => {
  const list = [...events.value];
  list.sort((a, b) => {
    const cmp = String(a.logDate || "").localeCompare(String(b.logDate || ""));
    return sortDesc.value ? -cmp : cmp;
  });
  return list;
});

const eventTypeEmojiMap: Record<string, string> = {
  refuel: "⛽",
  expense: "🧾",
  vehicle_log: "🚗",
  consumption: "💰",
  task: "📋",
  task_created: "📋",
  task_completed: "✅",
  asset_change: "🏠",
  general: "📝",
  event: "🎉",
  milestone: "🏆",
  memory: "📸",
};
function getEventEmoji(type: string) {
  return eventTypeEmojiMap[type] || "🎉";
}

const typeEmojiMap: Record<string, string> = { person: "👨", vehicle: "🚗", house: "🏠", pet: "🐾", device: "📱", other: "📦" };
function getEmoji(type: string) { return typeEmojiMap[type] || "📦"; }

// 关联者：优先用返回的实体数据，否则从标题提取
function assocList(item: any) {
  const list: any[] = [];
  if (item.relatedEntities && item.relatedEntities.length > 0) {
    item.relatedEntities.forEach((re: any) => {
      list.push({ key: 'id' + re.id, label: `${getEmoji(re.type)} ${re.name}`, id: re.id });
    });
    return list;
  }
  if (item.entity) {
    list.push({ key: 'id' + item.entity.id, label: `${getEmoji(item.entity.type)} ${item.entity.name}`, id: item.entity.id });
    return list;
  }
  const name = extractAssocName(item.title);
  if (name) list.push({ key: 'name' + name, label: name, name });
  return list;
}

function goAssoc(re: any) {
  if (re.id) uni.navigateTo({ url: `/pages/entity/detail?id=${re.id}` });
  else navigateToName(re.name);
}

function onSearch() { reload(1); }
function clearKeyword() { keyword.value = ""; reload(1); }

async function loadMembers() {
  try {
    const res = await api.getFamilyMembers();
    if (res.code === 200 && Array.isArray(res.data)) members.value = res.data;
  } catch {}
}

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) allEntities.value = res.data.items || res.data || [];
  } catch {}
}

async function reload(p: number = 1) {
  page.value = p;
  const params: Record<string, any> = { page: p, size: 20, keyword: keyword.value, allTypes: true };
  if (filters.value.creatorId !== "") params.creatorId = filters.value.creatorId;
  if (filters.value.entityId !== "") params.associatedEntityId = filters.value.entityId;
  if (filters.value.logType !== "") params.logType = filters.value.logType;
  try {
    const res = await api.getFamilyLogsAdvanced(params);
    if (res.code === 200 && res.data) {
      if (p === 1) events.value = res.data.items || [];
      else events.value = events.value.concat(res.data.items || []);
      total.value = res.data.total || 0;
    }
  } catch {}
}

function goAdd() {
  uni.navigateTo({ url: "/pages/family/log-add" });
}

function goDetail(item: any) {
  uni.navigateTo({ url: `/pages/events/detail?id=${item.id}` });
}

function goEntity(entityId: number) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${entityId}` });
}

onLoad((options: any) => {
  try { const userData = JSON.parse(uni.getStorageSync(config.userKey) || "{}"); currentUserId.value = userData.id || null; } catch { currentUserId.value = null; }
  if (options?.keyword) {
    keyword.value = decodeURIComponent(options.keyword);
  }
  loadMembers();
  loadEntities();
  reload(1);
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.scope-toggle { display: flex; background: #fff; padding: 12rpx 24rpx; gap: 12rpx; margin-bottom: 16rpx; }
.scope-btn { flex: 1; text-align: center; padding: 14rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; background: #f2f3f5; }
.scope-btn.active { background: #1fbe6b; color: #fff; }

.search-bar { display: flex; align-items: center; gap: 12rpx; background: #f2f3f5; border-radius: 40rpx; padding: 6rpx 28rpx; margin-bottom: 16rpx; box-sizing: border-box; min-height: 64rpx; }
.search-bar:focus-within { background: #ffffff; box-shadow: 0 0 0 2rpx #1fbe6b inset; }
.search-input { flex: 1; font-size: 26rpx; color: #1a1a1a; height: 52rpx !important; line-height: 52rpx; border: none !important; background: transparent !important; outline: none; }
/* 规避 App.vue 全局 uni-input 表单样式（会给内层 input 套白底边框，导致搜索框出现两层） */
.search-input :deep(.uni-input-wrapper) { height: 52rpx !important; background: transparent !important; border: none !important; }
.search-input :deep(.uni-input-input) { height: 52rpx !important; line-height: 52rpx !important; border: none !important; background: transparent !important; border-radius: 0 !important; padding: 0 !important; font-size: 26rpx !important; color: #1a1a1a !important; }
.search-input :deep(.uni-input-placeholder) { color: #9ca3af !important; font-size: 26rpx !important; height: 52rpx !important; line-height: 52rpx !important; }
.search-clear { font-size: 24rpx; color: #9ca3af; padding: 0 8rpx; }

.filter-row { display: flex; gap: 12rpx; margin-bottom: 16rpx; }
.filter-item { flex: 1; min-width: 0; }

.tool-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16rpx; padding: 0 4rpx; }
.count-text { font-size: 24rpx; color: #9ca3af; }
.sort-toggle { display: flex; align-items: center; gap: 6rpx; font-size: 24rpx; color: #5f6368; }

.event-card { display: flex; gap: 16rpx; background: #ffffff; border-radius: 20rpx; padding: 24rpx; margin-bottom: 16rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); cursor: pointer; }
.event-emoji { width: 72rpx; height: 72rpx; border-radius: 20rpx; background: #fff7ed; display: flex; align-items: center; justify-content: center; font-size: 34rpx; flex-shrink: 0; }
.event-body { flex: 1; min-width: 0; }
.event-title-row { display: flex; align-items: center; gap: 12rpx; }
.event-title { font-size: 28rpx; font-weight: 600; color: #1f2937; flex: 1; min-width: 0; }
.event-content { font-size: 24rpx; color: #6b7280; margin-top: 6rpx; line-height: 1.5; }
.event-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 10rpx; margin-top: 10rpx; font-size: 20rpx; color: #9ca3af; }
.event-assoc { display: inline-flex; flex-wrap: wrap; gap: 8rpx; }
.rel-chip { padding: 4rpx 14rpx; background: #f5f3ff; border: 1rpx solid rgba(124,58,237,0.3); color: #7c3aed; border-radius: 14rpx; font-size: 20rpx; font-weight: 600; }
.rel-chip:active { background: #7c3aed; color: #fff; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #9ca3af; }
.feed-more { text-align: center; padding: 20rpx 0; font-size: 24rpx; color: #576b95; }
</style>
