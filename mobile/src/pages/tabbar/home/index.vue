<template>
  <view class="page-wrap">
    <FHHeader />

    <!-- Family Switcher Strip -->
    <view class="family-switch" @click="openSwitchModal" v-if="hasFamilyId">
      <text class="switch-home-icon">🏠</text>
      <text class="family-switch-text">{{ familyName || '幸福之家' }} · {{ members.length }} 位成员</text>
      <text class="switch-chevron">▾</text>
    </view>

    <!-- Content -->
    <scroll-view scroll-y class="content-scroll" :class="motionClass">

      <!-- Overview Card (左右滑动：收支概览 | 待办提醒) -->
      <view class="overview-wrap">
        <swiper class="overview-swiper" :current="overviewIndex" @change="onOverviewChange" :circular="false">
          <!-- Card 1: 收支概览 -->
          <swiper-item>
            <view class="hero-card" @click="goToStatistics">
              <view class="hero-circle-1"></view>
              <view class="hero-circle-2"></view>
              
              <!-- 顶部行：周期切换 + 农历/公历/天气 -->
              <view class="hero-top-row">
                <view class="hero-period-pill" @click.stop>
                  <view
                    v-for="p in periods"
                    :key="p.value"
                    :class="['hero-period-btn', { active: overviewPeriod === p.value }]"
                    @click.stop="overviewPeriod = p.value"
                  >{{ p.label }}</view>
                </view>
                <view class="hero-date-side">
                  <text class="hero-date-text">{{ todayLabel }}</text>
                  <text class="hero-lunar-text" v-if="lunarLabel">{{ lunarLabel }}</text>
                  <text class="hero-weather-text">{{ weather || '☀️' }}</text>
                </view>
              </view>

              <!-- 中部行：结余金额与健康度标签 -->
              <view class="hero-mid-row">
                <view class="hero-balance-wrap">
                  <text class="hero-balance-label">净结余</text>
                  <text class="hero-balance-val">¥{{ formatNum(overviewStats.balance) }}</text>
                </view>
                <view class="hero-status-pill" :class="{ negative: overviewStats.balance < 0 }">
                  <text class="hero-status-icon">{{ overviewStats.balance >= 0 ? '✨' : '⚠️' }}</text>
                  <text class="hero-status-text">
                    {{ overviewStats.balance >= 0 ? (savingsRate !== null ? `储蓄率 ${savingsRate}%` : '蓄水充盈') : '赤字超支' }}
                  </text>
                </view>
              </view>

              <!-- 支出使用进度条 -->
              <view class="hero-progress-wrap">
                <view class="hero-progress-bar">
                  <view class="hero-progress-fill" :style="{ width: expenseProgress + '%' }"></view>
                </view>
                <view class="hero-progress-meta">
                  <text class="hero-progress-txt">支出占比 {{ expenseProgress }}%</text>
                  <text class="hero-progress-txt">已记 {{ currentPeriodCount }} 笔</text>
                </view>
              </view>

              <!-- 底部三列洞察胶囊 -->
              <view class="hero-footer-pills">
                <view class="hero-pill-item">
                  <text class="hero-pill-label">收入</text>
                  <text class="hero-pill-val income">+¥{{ formatSimpleAmount(overviewStats.income) }}</text>
                </view>
                <view class="hero-pill-item">
                  <text class="hero-pill-label">支出</text>
                  <text class="hero-pill-val expense">-¥{{ formatSimpleAmount(overviewStats.expense) }}</text>
                </view>
                <view class="hero-pill-item">
                  <text class="hero-pill-label">{{ topExpenseCategory ? `主支·${topExpenseCategory.name}` : '日均支出' }}</text>
                  <text class="hero-pill-val highlight">¥{{ formatSimpleAmount(topExpenseCategory ? topExpenseCategory.amount : dailyAvgExpense) }}</text>
                </view>
              </view>
            </view>
          </swiper-item>

          <!-- Card 2: 待办提醒 -->
          <swiper-item>
            <view class="hero-card todo-hero" @click="goToTodo">
              <view class="hero-circle-1"></view>
              <view class="hero-circle-2"></view>

              <!-- 顶部行：待办标题 + 状态徽章 -->
              <view class="todo-header-row">
                <view class="todo-title-group">
                  <text class="todo-main-title">待办提醒</text>
                  <text class="todo-sub-count">{{ myPendingTodos.length }} 项待处理</text>
                </view>
                <view class="todo-badge-pills">
                  <view class="todo-badge-pill urgent" v-if="urgentTodoCount > 0">
                    <text class="todo-badge-dot red"></text>
                    <text class="todo-badge-text">{{ urgentTodoCount }} 紧急</text>
                  </view>
                  <view class="todo-badge-pill due-today" v-if="dueTodayTodoCount > 0">
                    <text class="todo-badge-dot yellow"></text>
                    <text class="todo-badge-text">{{ dueTodayTodoCount }} 今日</text>
                  </view>
                  <view class="todo-badge-pill completed" v-if="completedTodoCount > 0">
                    <text class="todo-badge-dot green"></text>
                    <text class="todo-badge-text">{{ completedTodoCount }} 已办</text>
                  </view>
                </view>
              </view>

              <!-- 列表或空状态 -->
              <view class="todo-rich-list" v-if="myPendingTodos.length > 0">
                <view v-for="t in myPendingTodos.slice(0, 3)" :key="t.id" class="todo-rich-item">
                  <view :class="['todo-p-dot', 'p' + t.priority]"></view>
                  <text class="todo-rich-title">{{ t.title }}</text>
                  <view v-if="getTodoUrgency(t)" :class="['todo-urgency-chip', getTodoUrgency(t).type]">
                    {{ getTodoUrgency(t).label }}
                  </view>
                </view>
              </view>
              <view class="todo-empty-state" v-else>
                <text class="todo-empty-emoji">✨</text>
                <view class="todo-empty-texts">
                  <text class="todo-empty-main">所有待办均已处理完毕</text>
                  <text class="todo-empty-sub">家庭时光，轻松享受每一刻</text>
                </view>
              </view>

              <!-- 底部：完成率统计与跳转 -->
              <view class="todo-footer-row">
                <text class="todo-footer-stat">
                  {{ myPendingTodos.length > 3 ? `还有 ${myPendingTodos.length - 3} 项待办 · ` : '' }}完成率 {{ todoCompletionRate }}%
                </text>
                <view class="todo-enter-btn">
                  <text class="todo-enter-text">待办中心</text>
                  <text class="todo-enter-arrow">›</text>
                </view>
              </view>
            </view>
          </swiper-item>
        </swiper>

        <!-- 轮播图圆点指示器 -->
        <view class="overview-dots">
          <view :class="['overview-dot', { active: overviewIndex === 0 }]" @click="overviewIndex = 0"></view>
          <view :class="['overview-dot', 'todo-dot', { active: overviewIndex === 1 }]" @click="overviewIndex = 1"></view>
        </view>
      </view>

      <!-- Quick Actions Grid (top 4 ordered modules + more) -->
      <view class="quick-actions-container">
        <FHModuleGrid
          :modules="homeModules"
          :more-tile="true"
          @open="onModuleOpen"
          @more="goToMore"
        />
      </view>

      <!-- 最近动态（个人 / 家庭 切换） -->
      <view class="section-header">
        <view class="feed-title-row">
          <text class="section-title">最近动态</text>
          <view class="feed-scope-toggle" @click.stop>
            <view :class="['scope-btn', { active: feedScope === 'mine' }]" @click="feedScope = 'mine'">个人</view>
            <view :class="['scope-btn', { active: feedScope === 'family' }]" @click="feedScope = 'family'">家庭</view>
          </view>
        </view>
      </view>

      <view class="empty-state-card" v-if="mergedFeed.length === 0">
        <text class="empty-text">{{ feedScope === 'mine' ? '暂无我的动态' : '暂无家庭动态' }}</text>
      </view>
      <view class="record-groups-list" v-else>
        <view class="record-group">
          <template v-for="item in mergedFeed">
            <view v-if="item.kind === 'record'" :key="'r' + item.id" class="record-item" @click="goToDetail(item)">
              <view class="record-left">
                <view class="record-icon-bg" :style="{ background: categoryConfig[item.categoryName]?.bg || '#f3f4f6' }">
                  <text class="record-emoji" v-if="categoryConfig[item.categoryName]">{{ categoryConfig[item.categoryName].emoji }}</text>
                  <tm-icon :name="getCategoryIcon(item.categoryName)" size="20" color="#5f6368" v-else></tm-icon>
                </view>
                <view class="record-info">
                  <text class="record-name">{{ item.categoryName }}</text>
                  <view class="record-note" v-if="item.remark"><FHMentionText :text="item.remark" /></view>
                  <text class="record-note">{{ formatRelativeTime(item.recordDate || item.createdAt) }}</text>
                </view>
              </view>
              <text :class="['record-amount', item.type === 1 ? 'amount-income' : 'amount-expense']">
                {{ item.type === 1 ? '+' : '-' }}¥{{ formatSimpleAmount(item.amount) }}
              </text>
            </view>
            <view v-else :key="'a' + item.id" class="activity-item" @click="goToMessageDetail(item)">
              <view class="activity-dot" :class="{ consumption: 'green', task_created: 'blue', task_completed: 'orange', log: 'purple' }[item.type] || 'gray'"></view>
              <view class="activity-body">
                <view class="activity-text">
                  <text class="normal-text"><FHBracketText :text="item.title" /></text>
                </view>
                <view class="activity-meta">
                  <text class="activity-time">{{ formatRelativeTime(item.createdAt || item.date) }}</text>
                  <text class="activity-assoc" v-if="activityAssoc(item)" @click.stop="navigateToName(activityAssoc(item))">{{ activityAssoc(item) }}</text>
                </view>
              </view>
            </view>
          </template>
        </view>
      </view>

      <!-- Family Prompt -->
      <view class="family-prompt" v-if="!loading && !hasFamilyId">
        <text class="prompt-title">还没有家庭</text>
        <text class="prompt-desc">创建或加入一个家庭后，就可以开始记账啦</text>
        <view class="prompt-actions">
          <view class="btn-primary" @click="showCreateFamily = true">创建家庭</view>
          <view class="btn-outlined" @click="showJoinFamily = true">加入家庭</view>
        </view>
      </view>

      <!-- Bottom Spacer -->
      <view style="height: calc(100rpx + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Create Family Modal -->
    <FHInputModal
      v-model:visible="showCreateFamily"
      title="创建家庭"
      confirm-text="创建"
      @confirm="handleCreateFamily"
    >
      <view class="form-group">
        <text class="form-label">家庭名称</text>
        <input class="form-input" v-model="newFamilyName" placeholder="输入家庭名称" />
      </view>
    </FHInputModal>

    <!-- Join Family Modal -->
    <FHInputModal
      v-model:visible="showJoinFamily"
      title="加入家庭"
      confirm-text="加入"
      @confirm="handleJoinFamily"
    >
      <view class="form-group">
        <text class="form-label">邀请码</text>
        <input class="form-input" v-model="inviteCode" placeholder="输入邀请码" />
      </view>
    </FHInputModal>

    <!-- Select Family Modal -->
    <tm-modal v-model:show="showSelectFamily" title="选择家庭" :show-cancel="false" confirm-text="关闭" :height="550">
      <view v-for="item in families" :key="item.id" @click="handleSwitchFamily(item.id)" class="switch-family-row">
        <text class="switch-family-name">{{ item.name }}</text>
        <text class="switch-family-current" v-if="item.isCurrent">当前</text>
      </view>
    </tm-modal>

    <!-- Accounting Edit Modal (编辑窗口) -->
    <FHInputModal
      v-model:visible="showEditModal"
      title="修改记账记录"
      confirm-text="保存修改"
      @confirm="submitEditRecord"
    >
      <view class="form-group">
        <text class="form-label">类型</text>
        <view style="display: flex; gap: 16rpx; margin-bottom: 12rpx;">
          <button :class="['tab-btn', { active: editForm.type === 2 }]" @click="editForm.type = 2">支出</button>
          <button :class="['tab-btn', { active: editForm.type === 1 }]" @click="editForm.type = 1">收入</button>
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">金额 (元)</text>
        <input class="form-input" type="digit" v-model="editForm.amount" placeholder="0.00" />
      </view>
      <view class="form-group">
        <text class="form-label">分类</text>
        <picker @change="onEditCategoryChange" :value="editCategoryIndex" :range="filteredCategories" range-key="name">
          <view class="form-picker">{{ filteredCategories[editCategoryIndex]?.name || '选择分类' }}</view>
        </picker>
      </view>
      <view class="form-group">
        <text class="form-label">日期</text>
        <FHWheelDatePicker v-model="editForm.recordDate" placeholder="选择日期" />
      </view>
      <view class="form-group">
        <text class="form-label">备注说明</text>
        <FHMentionTextarea v-model="editForm.remark" placeholder="请输入内容" />
      </view>
      
      <view class="sheet-btn-delete-wrap" @click="handleDeleteRecord">
        删除该笔记录
      </view>
    </FHInputModal>

    <FHTabbar :current="0" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { onPullDownRefresh, onShow, onUnload } from "@dcloudio/uni-app";
import FHHeader from "../../../components/FHHeader.vue";
import FHTabbar from "../../../components/FHTabbar.vue";
import FHInputModal from "../../../components/FHInputModal.vue";
import FHWheelDatePicker from "../../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../../components/FHMentionTextarea.vue";
import FHMentionText from "../../../components/FHMentionText.vue";
import FHBracketText from "../../../components/FHBracketText.vue";
import FHModuleGrid from "../../../components/FHModuleGrid.vue";
import { api } from "../../../utils/api";
import config from "../../../config/index";
import { useModuleOrder } from "../../../composables/useModuleOrder";
import { openModule } from "../../../config/modules";
import { navigateToName, extractAssocName } from "../../../utils/navigate";
import { useTabPageMotion } from "../../../composables/useTabMotion";

const { motionClass } = useTabPageMotion(0);

const { currentModules, loadOrder } = useModuleOrder();
const homeModules = ref<any[]>([]);

const familyName = ref("");
const hasFamilyId = ref(false);
const stats = ref({ income: 0, expense: 0, balance: 0 });
const records = ref<any[]>([]);
const activityFeed = ref<any[]>([]);
const todos = ref<any[]>([]);
const currentUserId = ref<number | null>(null);

const overviewIndex = ref(0);
const myPendingTodos = computed(() => todos.value.filter((t: any) => t.status === 0));

function onOverviewChange(e: any) {
  overviewIndex.value = e.detail.current;
}

// ── 概览卡：收支周期切换（本月/本周/今日）+ 日期 + 天气 + 农历 ──
const overviewPeriod = ref("month");
const periods = [
  { label: "今日", value: "today" },
  { label: "本周", value: "week" },
  { label: "本月", value: "month" },
];
const overviewLabel = computed(() => (periods.find((p) => p.value === overviewPeriod.value)?.label || "本月") + "收支");

const currentPeriodRecords = computed(() => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const day = now.getDay() || 7;
  const ws = new Date(now);
  ws.setDate(now.getDate() - day + 1);
  const weekStart = `${ws.getFullYear()}-${pad(ws.getMonth() + 1)}-${pad(ws.getDate())}`;
  const monthPrefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  return records.value.filter((r: any) => {
    const d = r.recordDate || "";
    if (overviewPeriod.value === "today" && d !== today) return false;
    if (overviewPeriod.value === "week" && d < weekStart) return false;
    if (overviewPeriod.value === "month" && !d.startsWith(monthPrefix)) return false;
    return true;
  });
});

const overviewStats = computed(() => {
  if (overviewPeriod.value === "month" && stats.value.income !== undefined) {
    // If stats has month summary, we can use it or compute from records
    if (stats.value.income > 0 || stats.value.expense > 0) {
      return stats.value;
    }
  }
  let income = 0;
  let expense = 0;
  for (const r of currentPeriodRecords.value) {
    const amt = Number(r.amount) || 0;
    if (r.type === 1) income += amt;
    else expense += amt;
  }
  return { income, expense, balance: income - expense };
});

const currentPeriodCount = computed(() => currentPeriodRecords.value.length);

const dailyAvgExpense = computed(() => {
  const exp = overviewStats.value.expense;
  if (exp <= 0) return 0;
  const now = new Date();
  if (overviewPeriod.value === "today") return exp;
  if (overviewPeriod.value === "week") {
    const day = now.getDay() || 7;
    return Math.round(exp / day);
  }
  const dayOfMonth = Math.max(1, now.getDate());
  return Math.round(exp / dayOfMonth);
});

const topExpenseCategory = computed(() => {
  const map: Record<string, number> = {};
  for (const r of currentPeriodRecords.value) {
    if (r.type === 2) {
      const name = r.categoryName || "其他";
      map[name] = (map[name] || 0) + (Number(r.amount) || 0);
    }
  }
  let topName = "";
  let topAmt = 0;
  for (const [k, v] of Object.entries(map)) {
    if (v > topAmt) {
      topAmt = v;
      topName = k;
    }
  }
  return topName ? { name: topName, amount: topAmt } : null;
});

const savingsRate = computed(() => {
  const inc = overviewStats.value.income;
  const exp = overviewStats.value.expense;
  if (inc <= 0) return null;
  return Math.round(((inc - exp) / inc) * 100);
});

const expenseProgress = computed(() => {
  const inc = overviewStats.value.income;
  const exp = overviewStats.value.expense;
  if (inc <= 0) {
    return exp > 0 ? 100 : 0;
  }
  return Math.min(100, Math.max(0, Math.round((exp / inc) * 100)));
});

const todayDateStr = computed(() => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
});

const todayLabel = computed(() => {
  const now = new Date();
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  return `${now.getMonth() + 1}月${now.getDate()}日 周${weekdays[now.getDay()]}`;
});

const lunarLabel = computed(() => {
  try {
    const d = new Date();
    const formatter = new Intl.DateTimeFormat('zh-Hans-CN-u-ca-chinese', {
      month: 'long',
      day: 'numeric'
    });
    return '农历' + formatter.format(d);
  } catch {
    return '';
  }
});

// 待办相关指标
const urgentTodoCount = computed(() => myPendingTodos.value.filter((t: any) => t.priority === 2).length);
const dueTodayTodoCount = computed(() => {
  return myPendingTodos.value.filter((t: any) => t.dueDate && t.dueDate.startsWith(todayDateStr.value)).length;
});
const completedTodoCount = computed(() => todos.value.filter((t: any) => t.status === 1).length);
const todoCompletionRate = computed(() => {
  const total = todos.value.length;
  if (total === 0) return 100;
  return Math.round((completedTodoCount.value / total) * 100);
});

function getTodoUrgency(todo: any) {
  if (!todo.dueDate) return null;
  const dueDay = todo.dueDate.slice(0, 10);
  if (dueDay < todayDateStr.value) {
    return { label: "已逾期", type: "danger" };
  }
  if (dueDay === todayDateStr.value) {
    return { label: "今日到期", type: "warning" };
  }
  const parts = dueDay.split("-");
  return { label: `${Number(parts[1])}月${Number(parts[2])}日`, type: "normal" };
}
const weather = ref("");
async function loadWeather() {
  try {
    const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=31.23&longitude=121.47&current_weather=true");
    const data = await res.json();
    const cw = data?.current_weather;
    if (cw) {
      const temp = Math.round(cw.temperature);
      const icon = { 0: "☀️", 1: "🌤", 2: "⛅", 3: "☁️", 45: "🌫", 48: "🌫", 51: "🌦", 61: "🌧", 71: "🌨", 80: "🌦", 95: "⛈" }[cw.weathercode || 0] || "🌤";
      weather.value = `${icon} ${temp}°C`;
    }
  } catch {
    weather.value = "";
  }
}

// ── 最近动态：个人 / 家庭 切换 ──
const feedScope = ref("family");
const mergedFeed = computed(() => {
  const list: any[] = [];
  const isMine = (r: any) => r.userId === currentUserId.value;

  // 收集已有的事件动态信息（用于去重关联的账目记录）
  const hasRefuelActivity = activityFeed.value.some((a: any) => a.type === 'refuel' || (a.title && a.title.includes('加油记录')));
  const hasVehicleExpenseActivity = activityFeed.value.some((a: any) => a.type === 'expense');

  for (const r of records.value) {
    if (feedScope.value === "mine" && !isMine(r)) continue;

    // 去重：如果当前已经展示了更详细的【加油事件动态】，则不再重复展示后台自动联动的【油费记账条目】
    if (hasRefuelActivity && (r.fuelRecordId || (r.categoryName === '油费' && r.remark && r.remark.includes('加油')))) {
      continue;
    }
    // 同理，如果已有车辆费用事件动态，跳过重复的车辆记账条目
    if (hasVehicleExpenseActivity && r.vehicleExpenseId) {
      continue;
    }

    list.push({ kind: "record", ...r, _time: r.recordDate || r.createdAt || "" });
  }
  for (const a of activityFeed.value) {
    if (feedScope.value === "mine" && !isMine(a)) continue;
    list.push({ kind: "activity", ...a, _time: a.createdAt || a.date || "" });
  }
  return list
    .sort((a, b) => String(b._time).localeCompare(String(a._time)))
    .slice(0, 5);
});
const members = ref<any[]>([]);
const families = ref<any[]>([]);
const loading = ref(false);

const showCreateFamily = ref(false);
const showJoinFamily = ref(false);
const showSelectFamily = ref(false);
const newFamilyName = ref("");
const inviteCode = ref("");

const now = new Date();
const yearMonth = ref(
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
);
const monthLabel = ref(`${now.getFullYear()} 年 ${now.getMonth() + 1} 月`);

const categoryConfig: Record<string, { emoji: string; bg: string; color: string }> = {
  "餐饮": { emoji: "🍜", bg: "#fff3e0", color: "#e65100" },
  "交通": { emoji: "🚇", bg: "#e3f2fd", color: "#1565c0" },
  "购物": { emoji: "🛒", bg: "#fce4ec", color: "#c2185b" },
  "娱乐": { emoji: "🎬", bg: "#e8f5e9", color: "#2e7d32" },
  "住房": { emoji: "🏠", bg: "#f3e5f5", color: "#6a1b9a" },
  "医疗": { emoji: "🏥", bg: "#e0f7fa", color: "#00838f" },
  "教育": { emoji: "📚", bg: "#fff8e1", color: "#f57f17" },
  "工资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "薪资": { emoji: "💼", bg: "#e8f5e9", color: "#2e7d32" },
  "其他": { emoji: "📦", bg: "#f5f5f5", color: "#616161" },
  "理财": { emoji: "📈", bg: "#fff3e0", color: "#e65100" },
  "红包": { emoji: "🧧", bg: "#fce4ec", color: "#c2185b" },
  "兼职": { emoji: "💻", bg: "#e3f2fd", color: "#1565c0" },
  "租金": { emoji: "🏘️", bg: "#f3e5f5", color: "#6a1b9a" }
};

function formatNum(val: any) {
  return (Number(val) || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatSimpleAmount(val: any) {
  const a = Number(val) || 0;
  return a % 1 === 0 ? a.toFixed(0) : a.toFixed(2);
}

function getCategoryIcon(cat: string) {
  return {
    "餐饮": "bowl-line",
    "购物": "shopping-cart-line",
    "交通": "car-line",
    "娱乐": "headphone-line",
    "住房": "home-line",
    "医疗": "heart-pulse-line",
    "教育": "book-3-line",
    "薪资": "bank-card-line",
    "其他": "more-line"
  }[cat] || "wallet-line";
}

function formatRelativeTime(timeStr: string) {
  if (!timeStr || timeStr === "CURRENT_TIMESTAMP") return "刚刚";
  try {
    let cleanStr = timeStr;
    if (cleanStr.includes(' ') && !cleanStr.includes('T')) {
      cleanStr = cleanStr.replace(' ', 'T');
    }
    let d = new Date(cleanStr);
    if (isNaN(d.getTime())) {
      d = new Date(timeStr.replace(/-/g, "/"));
      if (isNaN(d.getTime())) return timeStr;
    }
    const diff = (new Date()).getTime() - d.getTime();
    if (diff < 0) return "刚刚";
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "昨天";
    if (days === 2) return "前天";
    if (days < 7) return `${days}天前`;
    return timeStr.substring(5, 16);
  } catch {
    return timeStr;
  }
}

function formatGroupDate(date: string) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const formatDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (date === formatDateStr(today)) return "今天";
  if (date === formatDateStr(yesterday)) return "昨天";
  try {
    const parts = date.split("-");
    if (parts.length === 3) {
      return `${parseInt(parts[1])}月${parseInt(parts[2])}日`;
    }
  } catch {}
  return date;
}

function getMemberInfo(userId: number) {
  return members.value.find(m => m.userId === userId)?.user || null;
}

const goBack = () => {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
};

function goToRefuel() { uni.navigateTo({ url: "/pages/vehicle/refuel" }); }
function goToTodo() { uni.navigateTo({ url: "/pages/todo/index" }); }
function goToFamily() { uni.switchTab({ url: "/pages/family/index" }); }
function goToStatistics() { uni.navigateTo({ url: "/pages/statistics/index" }); }
function goToFamilyLogs() {
  uni.setStorageSync("family_pending_tab", "0");
  uni.switchTab({ url: "/pages/family/index" });
}
function goToMessageDetail(item: any) {
  if (item.id) {
    uni.navigateTo({ url: `/pages/events/detail?id=${item.id}` });
  } else {
    uni.switchTab({ url: "/pages/family/index" });
  }
}

function activityAssoc(item: any) {
  return item.targetName || extractAssocName(item.title) || '';
}
function goToMore() { uni.navigateTo({ url: "/pages/modules/index" }); }
function onModuleOpen(m: any) { openModule(m); }

async function refreshModules() {
  await loadOrder();
  homeModules.value = currentModules().slice(0, 9);
}
const showEditModal = ref(false);
const categories = ref<any[]>([]);
const editForm = ref({
  id: null as number | null,
  type: 2,
  amount: "",
  categoryId: 0,
  recordDate: "",
  remark: ""
});

// Category filtering based on current selected edit type
const filteredCategories = computed(() => {
  return categories.value.filter((c: any) => c.type === editForm.value.type);
});

const editCategoryIndex = computed(() => {
  const idx = filteredCategories.value.findIndex((c: any) => c.id === editForm.value.categoryId);
  return idx >= 0 ? idx : 0;
});

function onEditCategoryChange(e: any) {
  const selected = filteredCategories.value[e.detail.value];
  if (selected) {
    editForm.value.categoryId = selected.id;
  }
}

// Watch editForm.type to auto-reset category when switching between income/expense
watch(() => editForm.value.type, (newType) => {
  const matched = categories.value.filter((c: any) => c.type === newType);
  if (matched.length > 0) {
    editForm.value.categoryId = matched[0].id;
  }
});

async function loadCategories() {
  try {
    const res = await api.getAccountingCategories();
    if (res.code === 200) {
      categories.value = res.data || [];
    }
  } catch {}
}

async function goToDetail(record: any) {
  if (record.entityId) {
    if (record.entityType === 'vehicle') {
      // 1. Vehicle records: route to their specific edit pages
      if (record.fuelRecordId) {
        uni.navigateTo({
          url: `/pages/vehicle/refuel-add?id=${record.fuelRecordId}&vehicleId=${record.entityId}`
        });
      } else if (record.vehicleExpenseId) {
        uni.navigateTo({
          url: `/pages/vehicle/expense-add?id=${record.vehicleExpenseId}&vehicleId=${record.entityId}`
        });
      } else {
        uni.navigateTo({
          url: `/pages/vehicle/operations?vehicleId=${record.entityId}`
        });
      }
    } else {
      // 2. Asset/Entity detail page/drawer
      uni.navigateTo({
        url: `/pages/entity/detail?id=${record.entityId}`
      });
    }
  } else {
    // 3. Standard record -> Open the edit window (modal popup) directly!
    editForm.value = {
      id: record.id,
      type: record.type,
      amount: String(record.amount || ''),
      categoryId: record.categoryId,
      recordDate: record.recordDate,
      remark: record.remark || ""
    };
    if (categories.value.length === 0) {
      await loadCategories();
    }
    showEditModal.value = true;
  }
}

async function submitEditRecord() {
  if (!editForm.value.amount || Number(editForm.value.amount) <= 0) {
    uni.showToast({ title: '请输入有效金额', icon: 'none' });
    return;
  }
  if (!editForm.value.categoryId) {
    uni.showToast({ title: '请选择分类', icon: 'none' });
    return;
  }
  try {
    const res = await api.updateRecord(editForm.value.id!, {
      type: editForm.value.type,
      amount: editForm.value.amount,
      categoryId: editForm.value.categoryId,
      recordDate: editForm.value.recordDate,
      remark: editForm.value.remark
    });
    if (res.code === 200) {
      uni.showToast({ title: '修改成功', icon: 'success' });
      showEditModal.value = false;
      await loadData();
    } else {
      uni.showToast({ title: res.msg || '修改失败', icon: 'none' });
    }
  } catch {
    uni.showToast({ title: '修改失败', icon: 'none' });
  }
}

function handleDeleteRecord() {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除这笔记录吗？此操作无法撤销。',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteRecord(editForm.value.id!);
          if (r.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            showEditModal.value = false;
            await loadData();
          } else {
            uni.showToast({ title: r.msg || '删除失败', icon: 'none' });
          }
        } catch {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

async function openSwitchModal() {
  try {
    const res = await api.getFamilies();
    if (res.code === 200 && res.data) {
      families.value = res.data;
    }
  } catch {}
  showSelectFamily.value = true;
}

async function handleSwitchFamily(familyId: number) {
  try {
    const res = await api.switchFamily(familyId);
    if (res.code === 200) {
      uni.showToast({ title: "已切换家庭", icon: "success" });
      showSelectFamily.value = false;
      await loadData();
    } else {
      uni.showToast({ title: "切换失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "切换失败", icon: "none" });
  }
}

async function handleCreateFamily() {
  if (!newFamilyName.value) {
    uni.showToast({ title: "请输入家庭名称", icon: "none" });
    return;
  }
  try {
    const res = await api.createFamily({ name: newFamilyName.value });
    if (res.code === 200) {
      uni.showToast({ title: "创建成功", icon: "success" });
      showCreateFamily.value = false;
      newFamilyName.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "创建失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

async function handleJoinFamily() {
  if (!inviteCode.value) {
    uni.showToast({ title: "请输入邀请码", icon: "none" });
    return;
  }
  try {
    const res = await api.joinFamily(inviteCode.value);
    if (res.code === 200) {
      uni.showToast({ title: "加入成功", icon: "success" });
      showJoinFamily.value = false;
      inviteCode.value = "";
      await loadData();
    } else {
      uni.showToast({ title: res.msg || "加入失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

onPullDownRefresh(async () => {
  await loadData();
  uni.stopPullDownRefresh();
});

let hasLoadedOnce = false;

async function loadData(silent = false) {
  const token = uni.getStorageSync("familyhub_token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
    return;
  }
  
  if (!silent && !hasLoadedOnce) loading.value = true;
  try {
    const userRes = await api.getUserInfo();
    if (userRes.code === 200 && userRes.data) {
      hasFamilyId.value = !!userRes.data.currentFamilyId;
      currentUserId.value = userRes.data.id || null;
      uni.setStorageSync("familyhub_user", JSON.stringify(userRes.data));
    }
  } catch {} finally {
    if (!silent && !hasLoadedOnce) loading.value = false;
  }
  
  if (!hasFamilyId.value) return;
  
  if (!silent && !hasLoadedOnce) loading.value = true;
  try {
    const [familyRes, statsRes, recordsRes, timelineRes, todosRes] = await Promise.allSettled([
      api.getCurrentFamily(),
      api.getMonthlyStats(yearMonth.value),
      // 首页"今日/本周"概览由前端聚合记录计算，size 太小会漏算（后端单页上限 100）
      api.getRecords(yearMonth.value, 1, 100),
      api.getEventTimeline({ page: 1, size: 5 }),
      api.getTodos()
    ]);

    if (familyRes.status === "fulfilled" && familyRes.value.code === 200 && familyRes.value.data) {
      familyName.value = familyRes.value.data.name;
      members.value = familyRes.value.data.members || [];
    }

    if (statsRes.status === "fulfilled" && statsRes.value.code === 200 && statsRes.value.data) {
      stats.value = {
        income: statsRes.value.data.income || 0,
        expense: statsRes.value.data.expense || 0,
        balance: statsRes.value.data.balance || 0
      };
    }

    if (recordsRes.status === "fulfilled" && recordsRes.value.code === 200 && recordsRes.value.data) {
      records.value = recordsRes.value.data.items || [];
    }

    if (timelineRes.status === "fulfilled" && timelineRes.value.code === 200 && timelineRes.value.data) {
      activityFeed.value = timelineRes.value.data.items || [];
    }

    if (todosRes.status === "fulfilled" && todosRes.value.code === 200 && todosRes.value.data) {
      const todoData = todosRes.value.data;
      const todoList = Array.isArray(todoData) ? todoData : (todoData.items || []);
      // Filter to recent one month
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const monthStr = `${oneMonthAgo.getFullYear()}-${String(oneMonthAgo.getMonth() + 1).padStart(2, '0')}-${String(oneMonthAgo.getDate()).padStart(2, '0')}`;
      todos.value = todoList
        .filter((t: any) => {
          const d = t.dueDate || t.createdAt || '';
          return d >= monthStr;
        });
    }
  } catch {} finally {
    hasLoadedOnce = true;
    loading.value = false;
  }
}

// ── 消息推送：轮询未读，收到新消息时提示 ──
let notifTimer: any = null;
let lastNotifId = 0;

async function pollNotifications() {
  // 统一使用 config.tokenKey（修复此前误用 'fh_token' 导致轮询永远空转的问题）
  const token = uni.getStorageSync(config.tokenKey) || uni.getStorageSync('familyhub_token');
  if (!token) return;
  try {
    const res = await api.getNotifications();
    if (res && res.code === 200) {
      const list = res.data || [];
      const latest = list.reduce((m: number, n: any) => (n.id > m ? n.id : m), 0);
      if (lastNotifId > 0 && latest > lastNotifId) {
        uni.showToast({ title: "📣 收到新消息", icon: "none" });
      }
      lastNotifId = latest;
    }
  } catch {
    /* ignore network errors during reconnection */
  }
}

onShow(() => {
  refreshModules();
  if (hasLoadedOnce) {
    loadData(true);
  }
});

onMounted(() => {
  loadData();
  loadWeather();
  pollNotifications();
  notifTimer = setInterval(pollNotifications, 30000);
});

onUnload(() => {
  if (notifTimer) clearInterval(notifTimer);
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f3f5f4;
  padding-bottom: 0;
  box-sizing: border-box;
}

.family-switch {
  background: rgba(255, 255, 255, 0.92);
  padding: 16rpx 32rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 26rpx;
  color: #465851;
  border-bottom: 1rpx solid rgba(20, 33, 28, 0.06);
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.family-switch:active {
  background: #eefaf4;
}

.family-switch-text {
  font-weight: 600;
  color: #14211c;
}

.switch-home-icon {
  font-size: 28rpx;
  line-height: 1;
}

.switch-chevron {
  margin-left: auto;
  font-size: 28rpx;
  color: #63756e;
  line-height: 1;
}

.content-scroll {
  flex: 1;
  height: 0;
  overflow-y: auto;
  padding: 24rpx;
  box-sizing: border-box;
}

.overview-wrap {
  width: 100%;
  margin-top: 8rpx;
  animation: fadeIn 0.36s cubic-bezier(0.23, 1, 0.32, 1);
}
.overview-swiper {
  height: 392rpx;
  border-radius: 36rpx;
  overflow: hidden;
  box-shadow: 0 14rpx 36rpx -10rpx rgba(5, 150, 105, 0.24);
}

.feed-title-row { display: flex; align-items: center; justify-content: space-between; width: 100%; }
.feed-scope-toggle { display: flex; background: #ebefed; border: 1rpx solid rgba(20, 33, 28, 0.06); border-radius: 18rpx; padding: 4rpx; }
.scope-btn { padding: 8rpx 22rpx; font-size: 22rpx; color: #63756e; font-weight: 500; border-radius: 14rpx; transition: all 0.2s cubic-bezier(0.23, 1, 0.32, 1); }
.scope-btn.active { background: #ffffff; color: #047857; font-weight: 700; box-shadow: 0 2rpx 8rpx rgba(16, 30, 24, 0.08); }
.activity-dot { width: 16rpx; height: 16rpx; border-radius: 50%; margin-top: 10rpx; flex-shrink: 0; }
.activity-dot.green { background: #059669; box-shadow: 0 0 0 6rpx rgba(5, 150, 105, 0.14); }
.activity-dot.blue { background: #2563eb; box-shadow: 0 0 0 6rpx rgba(37, 99, 235, 0.14); }
.activity-dot.orange { background: #d97706; box-shadow: 0 0 0 6rpx rgba(217, 119, 6, 0.14); }
.activity-dot.purple { background: #0d9488; box-shadow: 0 0 0 6rpx rgba(13, 148, 136, 0.14); }
.activity-dot.gray { background: #99a8a2; }
.hero-card {
  position: relative;
  overflow: hidden;
  height: 100%;
  box-sizing: border-box;
  background: linear-gradient(145deg, #0ea76b 0%, #059669 55%, #047857 100%);
  border-radius: 36rpx;
  padding: 26rpx 30rpx 22rpx;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  box-shadow: inset 0 2rpx 0 rgba(255, 255, 255, 0.28);
  transition: transform 0.16s cubic-bezier(0.23, 1, 0.32, 1);
}
.hero-card:active {
  transform: scale(0.99);
}

.hero-card.todo-hero {
  background: linear-gradient(145deg, #134e4a 0%, #0f766e 52%, #065f46 100%);
}

.hero-circle-1 {
  position: absolute;
  top: -80rpx;
  right: -40rpx;
  width: 400rpx;
  height: 400rpx;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 50%;
  pointer-events: none;
}

.hero-circle-2 {
  position: absolute;
  bottom: -60rpx;
  right: -20rpx;
  width: 280rpx;
  height: 280rpx;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 50%;
  pointer-events: none;
}

/* ── Card 1: 顶部行 ── */
.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 1;
}

.hero-period-pill {
  display: flex;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 24rpx;
  padding: 4rpx;
  backdrop-filter: blur(8px);
}

.hero-period-btn {
  padding: 4rpx 16rpx;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.9);
  border-radius: 20rpx;
  transition: all 0.2s ease;
}

.hero-period-btn.active {
  background: #ffffff;
  color: #07c160;
  font-weight: 700;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.hero-date-side {
  display: flex;
  align-items: center;
  gap: 10rpx;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.92);
}

.hero-date-text {
  font-weight: 600;
}

.hero-lunar-text {
  opacity: 0.8;
  font-size: 20rpx;
}

.hero-weather-text {
  font-weight: 500;
  background: rgba(255, 255, 255, 0.18);
  padding: 2rpx 12rpx;
  border-radius: 12rpx;
}

/* ── Card 1: 结余与状态 ── */
.hero-mid-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  position: relative;
  z-index: 1;
  margin-top: 4rpx;
}

.hero-balance-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.hero-balance-label {
  font-size: 22rpx;
  opacity: 0.82;
}

.hero-balance-val {
  font-size: 52rpx;
  font-weight: 800;
  letter-spacing: -1rpx;
  line-height: 1;
  font-variant-numeric: tabular-nums lining-nums;
}

.hero-status-pill {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: rgba(255, 255, 255, 0.22);
  padding: 6rpx 16rpx;
  border-radius: 24rpx;
  font-size: 22rpx;
  font-weight: 600;
  backdrop-filter: blur(8px);
}

.hero-status-pill.negative {
  background: rgba(239, 68, 68, 0.35);
}

.hero-status-icon {
  font-size: 20rpx;
}

.hero-status-text {
  color: #ffffff;
}

/* ── Card 1: 进度条 ── */
.hero-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  position: relative;
  z-index: 1;
}

.hero-progress-bar {
  width: 100%;
  height: 8rpx;
  background: rgba(255, 255, 255, 0.22);
  border-radius: 4rpx;
  overflow: hidden;
}

.hero-progress-fill {
  height: 100%;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 4rpx;
  transition: width 0.35s ease;
}

.hero-progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 20rpx;
  opacity: 0.82;
}

.hero-progress-txt {
  font-size: 20rpx;
}

/* ── Card 1: 底部三项洞察胶囊 ── */
.hero-footer-pills {
  display: flex;
  gap: 12rpx;
  position: relative;
  z-index: 1;
}

.hero-pill-item {
  flex: 1;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 16rpx;
  padding: 10rpx 14rpx;
  display: flex;
  flex-direction: column;
  gap: 2rpx;
  backdrop-filter: blur(6px);
}

.hero-pill-label {
  font-size: 20rpx;
  opacity: 0.82;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-pill-val {
  font-size: 26rpx;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-pill-val.income {
  color: #d1fae5;
}

.hero-pill-val.expense {
  color: #fee2e2;
}

.hero-pill-val.highlight {
  color: #fef08a;
}

/* ── Card 2: 待办卡片 ── */
.todo-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 1;
}

.todo-title-group {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.todo-main-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #ffffff;
}

.todo-sub-count {
  font-size: 22rpx;
  opacity: 0.82;
}

.todo-badge-pills {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.todo-badge-pill {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: rgba(255, 255, 255, 0.18);
  padding: 4rpx 12rpx;
  border-radius: 16rpx;
  font-size: 20rpx;
  font-weight: 600;
}

.todo-badge-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
}

.todo-badge-dot.red { background: #f87171; }
.todo-badge-dot.yellow { background: #facc15; }
.todo-badge-dot.green { background: #4ade80; }

.todo-rich-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  position: relative;
  z-index: 1;
}

.todo-rich-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
  background: rgba(255, 255, 255, 0.14);
  border-radius: 16rpx;
  padding: 10rpx 18rpx;
  backdrop-filter: blur(6px);
}

.todo-p-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.todo-p-dot.p2 { background: #f87171; box-shadow: 0 0 6rpx rgba(248, 113, 113, 0.6); }
.todo-p-dot.p1 { background: #fbbf24; }
.todo-p-dot.p0 { background: #93c5fd; }
.todo-p-dot.p-1 { background: #d1d5db; }

.todo-rich-title {
  flex: 1;
  font-size: 24rpx;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.todo-urgency-chip {
  flex-shrink: 0;
  font-size: 18rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  font-weight: 600;
}

.todo-urgency-chip.danger {
  background: rgba(239, 68, 68, 0.4);
  color: #fee2e2;
}

.todo-urgency-chip.warning {
  background: rgba(245, 158, 11, 0.4);
  color: #fef3c7;
}

.todo-urgency-chip.normal {
  background: rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.9);
}

.todo-empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 20rpx;
  padding: 24rpx;
  position: relative;
  z-index: 1;
}

.todo-empty-emoji {
  font-size: 40rpx;
}

.todo-empty-texts {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.todo-empty-main {
  font-size: 26rpx;
  font-weight: 600;
  color: #ffffff;
}

.todo-empty-sub {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.75);
}

.todo-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 1;
}

.todo-footer-stat {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.82);
}

.todo-enter-btn {
  display: flex;
  align-items: center;
  gap: 4rpx;
  background: rgba(255, 255, 255, 0.2);
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  color: #ffffff;
  font-weight: 600;
  transition: opacity 0.2s;
}

.todo-enter-arrow {
  font-size: 32rpx;
  line-height: 1;
  color: #ffffff;
}

/* ── 轮播图圆点指示器 ── */
.overview-dots {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12rpx;
  margin-top: 16rpx;
  margin-bottom: 4rpx;
}

.overview-dot {
  width: 14rpx;
  height: 10rpx;
  border-radius: 5rpx;
  background: #cbd5e1;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
}

.overview-dot.active {
  width: 36rpx;
  background: #059669;
}

.overview-dot.todo-dot.active {
  background: #0d9488;
}

.quick-actions-container {
  width: 100%;
  margin-top: 28rpx;
  padding: 24rpx 12rpx 16rpx;
  background: #ffffff;
  border-radius: 34rpx;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 2rpx 6rpx rgba(16, 30, 24, 0.03), 0 8rpx 22rpx -4rpx rgba(16, 30, 24, 0.06), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  box-sizing: border-box;
  animation: fadeIn 0.36s cubic-bezier(0.23, 1, 0.32, 1) 0.06s both;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 36rpx 0 18rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #14211c;
}

.section-more {
  font-size: 25rpx;
  color: #047857;
  font-weight: 600;
}

.record-groups-list {
  animation: fadeIn 0.36s cubic-bezier(0.23, 1, 0.32, 1) 0.12s both;
}

.record-group {
  background: #ffffff;
  border-radius: 34rpx;
  padding: 12rpx 28rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 2rpx 6rpx rgba(16, 30, 24, 0.03), 0 8rpx 22rpx -4rpx rgba(16, 30, 24, 0.06), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
}

.record-date {
  font-size: 24rpx;
  color: #63756e;
  font-weight: 500;
  margin-bottom: 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.record-date-total {
  color: #465851;
  font-weight: 400;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 0;
  border-bottom: 1rpx solid rgba(20, 33, 28, 0.06);
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), opacity 0.14s ease;
}
.record-item:active {
  transform: scale(0.985);
  opacity: 0.85;
}

.record-item:last-child {
  border-bottom: none;
}

.record-left {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.record-icon-bg {
  width: 82rpx;
  height: 82rpx;
  border-radius: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.record-emoji {
  font-size: 36rpx;
  line-height: 1;
}

.record-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.record-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #14211c;
}

.record-note {
  font-size: 22rpx;
  color: #63756e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320rpx;
}

.record-amount {
  font-size: 30rpx;
  font-weight: 700;
  white-space: nowrap;
  font-variant-numeric: tabular-nums lining-nums;
}

.amount-expense {
  color: #e5484d;
}

.amount-income {
  color: #059669;
}

.empty-state-card {
  background: #ffffff;
  border-radius: 34rpx;
  padding: 64rpx 0;
  text-align: center;
  border: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 2rpx 6rpx rgba(16, 30, 24, 0.03), 0 8rpx 22rpx -4rpx rgba(16, 30, 24, 0.06);
}

.empty-text {
  font-size: 26rpx;
  color: #63756e;
}

.activity-card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 12rpx 28rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
  animation: fadeIn 0.35s ease 0.22s both;
}

.activity-feed {
  display: flex;
  flex-direction: column;
}

.activity-item {
  display: flex;
  gap: 16rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #e0e0e0;
  align-items: flex-start;
}

.activity-item:last-child {
  border-bottom: none;
}

.dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-top: 12rpx;
  flex-shrink: 0;
}

.dot.green { background: #07c160; }
.dot.blue { background: #576b95; }
.dot.orange { background: #fab702; }
.dot.purple { background: #8b5cf6; }
.dot.gray { background: #888888; }

.activity-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.activity-text {
  font-size: 26rpx;
  line-height: 1.4;
  color: #1a1a1a;
}

.normal-text {
  color: #555555;
}

.activity-meta { display: flex; align-items: center; gap: 12rpx; margin-top: 4rpx; }
.activity-time {
  font-size: 22rpx;
  color: #888888;
}
.activity-assoc { font-size: 20rpx; color: #7c3aed; background: #f5f3ff; border: 1rpx solid rgba(124,58,237,0.3); padding: 2rpx 12rpx; border-radius: 12rpx; font-weight: 600; }

.family-prompt {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  margin-top: 24rpx;
  text-align: center;
}

.prompt-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1a1a1a;
  display: block;
  margin-bottom: 8rpx;
}

.prompt-desc {
  font-size: 22rpx;
  color: #888888;
  display: block;
  margin-bottom: 24rpx;
}

.prompt-actions {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.btn-primary {
  height: 72rpx;
  background: #07c160;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn-primary:active {
  background: #059050;
}

.btn-outlined {
  height: 72rpx;
  border: 2rpx solid #07c160;
  color: #07c160;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.switch-family-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 20rpx;
  border-bottom: 1rpx solid #e0e0e0;
}

.switch-family-row:active {
  background: #f7f7f7;
}

.switch-family-name {
  font-size: 28rpx;
  color: #1a1a1a;
  font-weight: 500;
}

.switch-family-current {
  font-size: 22rpx;
  color: #07c160;
  font-weight: 600;
}

@keyframes fadeIn {
  0% { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.todo-done {
  text-decoration: line-through;
  color: #9ca3af !important;
}
.todo-pri-badge {
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}
.todo-pri-badge.urgent {
  background: #fef2f2;
  color: #ef4444;
}
.todo-pri-badge.high {
  background: #dbeafe;
  color: #3b82f6;
}
.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-picker { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.tab-btn { flex: 1; padding: 16rpx 0; border: 2rpx solid #e5e5e5; border-radius: 16rpx; background: #fafafa; color: #5f6368; font-size: 26rpx; font-weight: 600; text-align: center; }
.tab-btn.active { background: #07c160; color: #fff; border-color: #07c160; }
.sheet-btn-delete-wrap { width: 100%; height: 80rpx; background: #fff; color: #ea5b5b; border: 2rpx solid #ea5b5b; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; margin-top: 24rpx; box-sizing: border-box; }
.sheet-btn-delete-wrap:active { background: #fef2f2; }
</style>