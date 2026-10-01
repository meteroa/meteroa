<template>
  <view class="page-wrap">
    <FHHeader
      fallback-url="/pages/tabbar/home/index"
      title="人情礼薄"
      :show-add="true"
      :add-label="currentTab === 'records' ? '记一笔' : '加亲友'"
      @add="handleTopAdd"
    />

    <!-- 顶部四项人情指标卡 -->
    <view class="header-stats-card">
      <view class="stats-grid">
        <view class="stat-col">
          <text class="stat-label">随礼支出(送出)</text>
          <text class="stat-value give">¥{{ stats.totalGiveAmount || 0 }}</text>
          <text class="stat-sub">送出 {{ stats.totalGiveCount || 0 }} 笔</text>
        </view>
        <view class="stat-col divider">
          <text class="stat-label">收礼进账(收到)</text>
          <text class="stat-value receive">¥{{ stats.totalReceiveAmount || 0 }}</text>
          <text class="stat-sub">收到 {{ stats.totalReceiveCount || 0 }} 笔</text>
        </view>
        <view class="stat-col">
          <text class="stat-label">人情往来净值</text>
          <text class="stat-value" :class="stats.netBalance >= 0 ? 'receive' : 'give'">
            {{ stats.netBalance >= 0 ? '+' : '' }}¥{{ stats.netBalance || 0 }}
          </text>
          <text class="stat-sub">
            {{ stats.unreturnedGiveCount ? '待对方回礼 ' + stats.unreturnedGiveCount : '人情往来平衡' }}
          </text>
        </view>
      </view>
    </view>

    <!-- 一级 Tab：往来记录 vs 亲友名录 -->
    <view class="tab-switch">
      <view
        class="tab-item"
        :class="{ active: currentTab === 'records' }"
        @click="currentTab = 'records'"
      >
        <text class="tab-text">往来礼薄</text>
      </view>
      <view
        class="tab-item"
        :class="{ active: currentTab === 'persons' }"
        @click="currentTab = 'persons'"
      >
        <text class="tab-text">亲友账本 ({{ persons.length }})</text>
      </view>
    </view>

    <!-- 主体滚动区 -->
    <scroll-view scroll-y class="content-scroll" @scrolltolower="onReachBottom">
      <!-- ── 1. 往来明细视图 ── -->
      <view v-if="currentTab === 'records'" class="records-container">
        <!-- 筛选胶囊 -->
        <view class="filter-bar">
          <view
            v-for="f in filterOptions"
            :key="f.value"
            :class="['filter-chip', { active: filterDirection === f.value }]"
            @click="switchFilter(f.value)"
          >
            <text>{{ f.label }}</text>
          </view>
        </view>

        <!-- 列表为空 -->
        <view v-if="records.length === 0 && !loading" class="empty-box">
          <text class="empty-icon">🧧</text>
          <text class="empty-title">暂无往来记录</text>
          <text class="empty-sub">点击右上角「记一笔」记录随礼或收礼</text>
        </view>

        <!-- 时间轴卡片列表 -->
        <view class="timeline-wrap" v-else>
          <view
            class="timeline-item"
            v-for="r in records"
            :key="r.id"
            @click="openEditRecord(r)"
          >
            <!-- 左侧时间线轴点 -->
            <view class="timeline-axis">
              <view
                class="timeline-dot"
                :class="r.direction === 'give' ? 'dot-give' : 'dot-receive'"
              >
                <text class="dot-icon">{{ r.direction === 'give' ? '送' : '收' }}</text>
              </view>
              <view class="timeline-line"></view>
            </view>

            <!-- 右侧卡片内容 -->
            <view class="record-card">
              <view class="card-head">
                <view class="head-left">
                  <text class="event-tag" :class="r.direction === 'give' ? 'tag-give' : 'tag-receive'">
                    {{ r.eventType }}
                  </text>
                  <text class="person-name">{{ r.person?.name || '未知亲友' }}</text>
                  <text class="person-rel">{{ r.person?.relationship || '亲友' }}</text>
                </view>
                <view class="head-right">
                  <text
                    class="amount-text"
                    :class="r.direction === 'give' ? 'amount-give' : 'amount-receive'"
                  >
                    {{ r.direction === 'give' ? '-' : '+' }}¥{{ r.amount }}
                  </text>
                </view>
              </view>

              <view class="card-date-row">
                <text class="date-text">{{ r.date }}</text>
                <text v-if="r.lunarDate" class="lunar-text">{{ r.lunarDate }}</text>
              </view>

              <!-- 实物礼物 -->
              <view v-if="r.giftItem" class="gift-item-row">
                <text class="gift-label">附赠礼物：</text>
                <text class="gift-content">{{ r.giftItem }}</text>
              </view>

              <!-- 回礼追踪 -->
              <view class="return-status-row">
                <view v-if="r.isReturned" class="return-pill returned">
                  <text>✓ 已回礼</text>
                  <text v-if="r.returnAmount > 0"> (¥{{ r.returnAmount }})</text>
                  <text v-if="r.returnItem"> · {{ r.returnItem }}</text>
                </view>
                <view v-else class="return-pill unreturned">
                  <text>⏳ 待回礼</text>
                </view>
                <text v-if="r.notes" class="notes-snippet">{{ r.notes }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- ── 2. 亲友档案视图 ── -->
      <view v-else class="persons-container">
        <!-- 搜索栏 -->
        <view class="search-box">
          <input
            class="search-input"
            v-model="personKeyword"
            placeholder="搜索亲友姓名、电话或关系"
            @input="filterPersons"
          />
        </view>

        <!-- 亲友卡片列表 -->
        <view class="persons-grid">
          <view
            class="person-card"
            v-for="p in filteredPersons"
            :key="p.id"
            @click="openEditPerson(p)"
          >
            <view class="person-card-top">
              <view class="p-avatar">
                <text class="p-avatar-text">{{ p.name.slice(0, 1) }}</text>
              </view>
              <view class="p-main-info">
                <view class="p-name-row">
                  <text class="p-name">{{ p.name }}</text>
                  <text class="p-relation-badge">{{ p.relationship || '亲友' }}</text>
                </view>
                <view class="p-contact-row">
                  <text
                    v-if="p.phone"
                    class="contact-action-btn phone"
                    @click.stop="callPhone(p.phone)"
                  >
                    📞 {{ p.phone }}
                  </text>
                  <text
                    v-if="p.wechat"
                    class="contact-action-btn wechat"
                    @click.stop="copyWechat(p.wechat)"
                  >
                    💬 {{ p.wechat }} (复制)
                  </text>
                </view>
              </view>
            </view>

            <view class="person-card-bottom">
              <view class="flow-stat">
                <text class="flow-label">随礼支出</text>
                <text class="flow-val give">¥{{ p.giveAmount || 0 }}</text>
              </view>
              <view class="flow-stat">
                <text class="flow-label">收礼进账</text>
                <text class="flow-val receive">¥{{ p.receiveAmount || 0 }}</text>
              </view>
              <view class="flow-stat">
                <text class="flow-label">人情往来净值</text>
                <text class="flow-val" :class="(p.balance || 0) >= 0 ? 'receive' : 'give'">
                  {{ (p.balance || 0) >= 0 ? '+' : '' }}¥{{ p.balance || 0 }}
                </text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- ── 记一笔 / 编辑礼薄弹窗 ── -->
    <FHInputModal
      v-model:visible="showRecordModal"
      :title="editRecordId ? '编辑人情记录' : '记一笔人情'"
      :confirm-text="editRecordId ? '保存' : '确定记录'"
      @confirm="submitRecord"
    >
      <!-- 办事方切换 -->
      <view class="form-group">
        <text class="form-label">办事方</text>
        <view class="direction-switch">
          <view
            class="direction-btn"
            :class="{ active: recordForm.direction === 'give' }"
            @click="recordForm.direction = 'give'"
          >
            <text>随礼支出 (对方办事)</text>
          </view>
          <view
            class="direction-btn"
            :class="{ active: recordForm.direction === 'receive' }"
            @click="recordForm.direction = 'receive'"
          >
            <text>收礼进账 (我方办事)</text>
          </view>
        </view>
      </view>

      <!-- 亲友姓名与称谓 -->
      <view class="form-group">
        <text class="form-label">亲友对象</text>
        <view class="row-inputs">
          <input
            class="form-input flex-2"
            v-model="recordForm.personName"
            placeholder="输入姓名 (如 张建国)"
          />
          <input
            class="form-input flex-1"
            v-model="recordForm.relationship"
            placeholder="关系 (如 表哥)"
          />
        </view>
      </view>

      <!-- 事由选择 -->
      <view class="form-group">
        <text class="form-label">事由</text>
        <view class="event-chips">
          <view
            v-for="e in commonEvents"
            :key="e"
            :class="['event-chip', { active: recordForm.eventType === e }]"
            @click="recordForm.eventType = e"
          >
            <text>{{ e }}</text>
          </view>
        </view>
      </view>

      <!-- 发生日期 -->
      <view class="form-group">
        <text class="form-label">发生日期</text>
        <FHWheelDatePicker v-model="recordForm.date" placeholder="选择公历日期" />
      </view>

      <!-- 礼金金额与礼物 -->
      <view class="form-group">
        <text class="form-label">礼金金额 (元)</text>
        <input
          class="form-input"
          type="number"
          v-model="recordForm.amount"
          placeholder="如 500"
        />
      </view>

      <view class="form-group">
        <text class="form-label">实物礼物 (可选)</text>
        <input
          class="form-input"
          v-model="recordForm.giftItem"
          placeholder="如 两瓶五粮液、金锁吊坠"
        />
      </view>

      <!-- 农历说明 -->
      <view class="form-group">
        <text class="form-label">农历说明 (可选)</text>
        <input
          class="form-input"
          v-model="recordForm.lunarDate"
          placeholder="如 农历八月十六"
        />
      </view>

      <!-- 联动待办赴宴提醒（仅随礼对方办事时显示） -->
      <view class="form-group" v-if="recordForm.direction === 'give' && !editRecordId">
        <view class="switch-row">
          <text class="form-label">自动生成赴宴待办提醒</text>
          <tm-switch v-model="recordForm.createTodo" color="#e11d48"></tm-switch>
        </view>
        <text class="help-text">在赴宴当天自动在首页待办中提醒参加宴席</text>
      </view>

      <!-- 回礼情况 -->
      <view class="form-group return-section">
        <view class="switch-row">
          <text class="form-label">是否已回礼</text>
          <tm-switch v-model="recordForm.isReturned" color="#10b981"></tm-switch>
        </view>
        <view v-if="recordForm.isReturned" class="return-fields">
          <input
            class="form-input"
            type="number"
            v-model="recordForm.returnAmount"
            placeholder="回礼礼金金额 (元)"
          />
          <input
            class="form-input mt-2"
            v-model="recordForm.returnItem"
            placeholder="回礼实物描述"
          />
        </view>
      </view>

      <!-- 备注 -->
      <view class="form-group">
        <text class="form-label">备注</text>
        <input
          class="form-input"
          v-model="recordForm.notes"
          placeholder="宴会席位、随行亲友说明等..."
        />
      </view>

      <view
        class="sheet-btn-delete-wrap"
        v-if="editRecordId"
        @click="handleDeleteCurrentRecord"
      >
        <text class="delete-btn-text">删除该笔记录</text>
      </view>
    </FHInputModal>

    <!-- ── 新增/编辑亲友弹窗 ── -->
    <FHInputModal
      v-model:visible="showPersonModal"
      :title="editPersonId ? '编辑亲友档案' : '新增亲友档案'"
      :confirm-text="editPersonId ? '保存' : '添加亲友'"
      @confirm="submitPerson"
    >
      <view class="form-group">
        <text class="form-label">亲友姓名</text>
        <input class="form-input" v-model="personForm.name" placeholder="姓名" />
      </view>
      <view class="form-group">
        <text class="form-label">关系称谓</text>
        <input class="form-input" v-model="personForm.relationship" placeholder="如 堂兄、姑妈、同学" />
      </view>
      <view class="form-group">
        <text class="form-label">联系电话</text>
        <input class="form-input" v-model="personForm.phone" placeholder="电话号码" />
      </view>
      <view class="form-group">
        <text class="form-label">微信号</text>
        <input class="form-input" v-model="personForm.wechat" placeholder="微信账号" />
      </view>
      <view class="form-group">
        <text class="form-label">备注说明</text>
        <input class="form-input" v-model="personForm.notes" placeholder="常住地、个人偏好等" />
      </view>
      <view
        class="sheet-btn-delete-wrap"
        v-if="editPersonId"
        @click="handleDeleteCurrentPerson"
      >
        <text class="delete-btn-text">删除亲友档案</text>
      </view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import FHHeader from '../../components/FHHeader.vue';
import FHTabbar from '../../components/FHTabbar.vue';
import FHInputModal from '../../components/FHInputModal.vue';
import FHWheelDatePicker from '../../components/FHWheelDatePicker.vue';
import { api } from '../../utils/api';

const currentTab = ref<'records' | 'persons'>('records');
const filterDirection = ref<'all' | 'give' | 'receive' | 'unreturned'>('all');
const filterOptions = [
  { label: '全部往来', value: 'all' },
  { label: '随礼支出', value: 'give' },
  { label: '收礼进账', value: 'receive' },
  { label: '待回礼', value: 'unreturned' },
];

const commonEvents = [
  '结婚', '满月', '周岁', '做寿', '乔迁', '升学', '开业', '白事', '探病', '过节', '其他'
];

const records = ref<any[]>([]);
const persons = ref<any[]>([]);
const filteredPersons = ref<any[]>([]);
const personKeyword = ref('');
const loading = ref(false);

const stats = reactive({
  totalGiveAmount: 0,
  totalReceiveAmount: 0,
  netBalance: 0,
  totalGiveCount: 0,
  totalReceiveCount: 0,
  unreturnedGiveCount: 0,
  unreturnedReceiveCount: 0,
});

// ── 记录表单 ──
const showRecordModal = ref(false);
const editRecordId = ref<number | null>(null);
const recordForm = reactive({
  personId: 0,
  personName: '',
  relationship: '亲友',
  direction: 'give' as 'give' | 'receive',
  eventType: '结婚',
  date: new Date().toISOString().slice(0, 10),
  lunarDate: '',
  amount: '500',
  giftItem: '',
  returnAmount: '',
  returnItem: '',
  isReturned: false,
  notes: '',
  createTodo: true,
});

// ── 亲友表单 ──
const showPersonModal = ref(false);
const editPersonId = ref<number | null>(null);
const personForm = reactive({
  name: '',
  relationship: '亲友',
  phone: '',
  wechat: '',
  notes: '',
});

// ── 数据加载 ──
async function loadStats() {
  try {
    const res: any = await api.getGiftStats();
    if (res.code === 200 && res.data) {
      Object.assign(stats, res.data);
    }
  } catch (err) {
    console.error('加载统计失败', err);
  }
}

async function loadRecords() {
  loading.value = true;
  try {
    const params: any = {};
    if (filterDirection.value === 'give' || filterDirection.value === 'receive') {
      params.direction = filterDirection.value;
    } else if (filterDirection.value === 'unreturned') {
      params.isReturned = false;
    }
    const res: any = await api.getGiftRecords(params);
    if (res.code === 200 && res.data) {
      records.value = res.data.items || [];
    }
  } catch (err) {
    console.error('加载礼薄记录失败', err);
  } finally {
    loading.value = false;
  }
}

async function loadPersons() {
  try {
    const res: any = await api.getGiftPersons();
    if (res.code === 200 && res.data) {
      persons.value = res.data.list || [];
      filterPersons();
    }
  } catch (err) {
    console.error('加载亲友名录失败', err);
  }
}

function filterPersons() {
  const kw = personKeyword.value.trim().toLowerCase();
  if (!kw) {
    filteredPersons.value = persons.value;
    return;
  }
  filteredPersons.value = persons.value.filter(
    (p) =>
      p.name?.toLowerCase().includes(kw) ||
      p.relationship?.toLowerCase().includes(kw) ||
      p.phone?.includes(kw)
  );
}

function switchFilter(val: any) {
  filterDirection.value = val;
  loadRecords();
}

function handleTopAdd() {
  if (currentTab.value === 'records') {
    openAddRecordModal();
  } else {
    openAddPersonModal();
  }
}

// ── 记录弹窗逻辑 ──
function openAddRecordModal() {
  editRecordId.value = null;
  Object.assign(recordForm, {
    personId: 0,
    personName: '',
    relationship: '亲友',
    direction: 'give',
    eventType: '结婚',
    date: new Date().toISOString().slice(0, 10),
    lunarDate: '',
    amount: '500',
    giftItem: '',
    returnAmount: '',
    returnItem: '',
    isReturned: false,
    notes: '',
    createTodo: true,
  });
  showRecordModal.value = true;
}

function openEditRecord(r: any) {
  editRecordId.value = r.id;
  Object.assign(recordForm, {
    personId: r.personId,
    personName: r.person?.name || '',
    relationship: r.person?.relationship || '亲友',
    direction: r.direction,
    eventType: r.eventType,
    date: r.date,
    lunarDate: r.lunarDate || '',
    amount: String(r.amount || 0),
    giftItem: r.giftItem || '',
    returnAmount: r.returnAmount ? String(r.returnAmount) : '',
    returnItem: r.returnItem || '',
    isReturned: !!r.isReturned,
    notes: r.notes || '',
    createTodo: false,
  });
  showRecordModal.value = true;
}

async function submitRecord() {
  if (!recordForm.personName.trim()) {
    uni.showToast({ title: '请输入亲友姓名', icon: 'none' });
    return;
  }
  if (!recordForm.date) {
    uni.showToast({ title: '请选择发生日期', icon: 'none' });
    return;
  }

  const payload: any = {
    personName: recordForm.personName.trim(),
    relationship: recordForm.relationship.trim(),
    direction: recordForm.direction,
    eventType: recordForm.eventType,
    date: recordForm.date,
    lunarDate: recordForm.lunarDate,
    amount: parseFloat(recordForm.amount) || 0,
    giftItem: recordForm.giftItem,
    returnAmount: parseFloat(recordForm.returnAmount) || 0,
    returnItem: recordForm.returnItem,
    isReturned: recordForm.isReturned,
    notes: recordForm.notes,
    createTodo: recordForm.createTodo,
  };

  try {
    if (editRecordId.value) {
      await api.updateGiftRecord(editRecordId.value, payload);
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await api.createGiftRecord(payload);
      uni.showToast({ title: '记录已保存', icon: 'success' });
    }
    showRecordModal.value = false;
    loadRecords();
    loadStats();
    loadPersons();
  } catch (err: any) {
    uni.showToast({ title: err.message || '操作失败', icon: 'none' });
  }
}

async function handleDeleteCurrentRecord() {
  if (!editRecordId.value) return;
  uni.showModal({
    title: '删除确认',
    content: '确定删除本条人情往来记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteGiftRecord(editRecordId.value);
          uni.showToast({ title: '已删除', icon: 'success' });
          showRecordModal.value = false;
          loadRecords();
          loadStats();
          loadPersons();
        } catch {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    },
  });
}

// ── 亲友弹窗逻辑 ──
function openAddPersonModal() {
  editPersonId.value = null;
  Object.assign(personForm, {
    name: '',
    relationship: '亲友',
    phone: '',
    wechat: '',
    notes: '',
  });
  showPersonModal.value = true;
}

function openEditPerson(p: any) {
  editPersonId.value = p.id;
  Object.assign(personForm, {
    name: p.name,
    relationship: p.relationship,
    phone: p.phone || '',
    wechat: p.wechat || '',
    notes: p.notes || '',
  });
  showPersonModal.value = true;
}

async function submitPerson() {
  if (!personForm.name.trim()) {
    uni.showToast({ title: '请输入亲友姓名', icon: 'none' });
    return;
  }
  try {
    if (editPersonId.value) {
      await api.updateGiftPerson(editPersonId.value, personForm);
      uni.showToast({ title: '亲友已更新', icon: 'success' });
    } else {
      await api.createGiftPerson(personForm);
      uni.showToast({ title: '亲友已添加', icon: 'success' });
    }
    showPersonModal.value = false;
    loadPersons();
  } catch (err: any) {
    uni.showToast({ title: err.message || '操作失败', icon: 'none' });
  }
}

async function handleDeleteCurrentPerson() {
  if (!editPersonId.value) return;
  uni.showModal({
    title: '警告',
    content: '删除亲友将连同该亲友名下的全部往来账目一起删除，确定吗？',
    confirmColor: '#e11d48',
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteGiftPerson(editPersonId.value);
          uni.showToast({ title: '已删除', icon: 'success' });
          showPersonModal.value = false;
          loadPersons();
          loadRecords();
          loadStats();
        } catch {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    },
  });
}

function callPhone(phone: string) {
  uni.makePhoneCall({ phoneNumber: phone });
}

function copyWechat(wechat: string) {
  uni.setClipboardData({
    data: wechat,
    success: () => uni.showToast({ title: '微信已复制', icon: 'none' }),
  });
}

function onReachBottom() {
  // 加载更多
}

onMounted(() => {
  loadStats();
  loadRecords();
  loadPersons();
});
</script>

<style scoped>
.page-wrap {
  min-height: 100vh;
  background-color: #f8fafc;
  display: flex;
  flex-direction: column;
}

/* 顶部统计卡 */
.header-stats-card {
  margin: 20rpx 24rpx 16rpx;
  background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
  border-radius: 20rpx;
  padding: 24rpx;
  color: #fff;
  box-shadow: 0 8rpx 20rpx rgba(15, 23, 42, 0.15);
}

.stats-grid {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stat-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.stat-col.divider {
  border-left: 1rpx solid rgba(255, 255, 255, 0.12);
  border-right: 1rpx solid rgba(255, 255, 255, 0.12);
}

.stat-label {
  font-size: 22rpx;
  color: #94a3b8;
  margin-bottom: 8rpx;
}

.stat-value {
  font-size: 32rpx;
  font-weight: 700;
  font-family: monospace;
}

.stat-value.give {
  color: #fb7185;
}

.stat-value.receive {
  color: #34d399;
}

.stat-sub {
  font-size: 20rpx;
  color: #64748b;
  margin-top: 6rpx;
}

/* 一级 Tab */
.tab-switch {
  display: flex;
  margin: 0 24rpx 16rpx;
  background-color: #e2e8f0;
  border-radius: 16rpx;
  padding: 6rpx;
}

.tab-item {
  flex: 1;
  padding: 14rpx 0;
  text-align: center;
  border-radius: 12rpx;
  transition: all 0.2s;
}

.tab-item.active {
  background-color: #ffffff;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.08);
}

.tab-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #475569;
}

.tab-item.active .tab-text {
  color: #0f172a;
}

/* 滚动区 */
.content-scroll {
  flex: 1;
  padding: 0 24rpx;
  box-sizing: border-box;
}

/* 筛选芯片 */
.filter-bar {
  display: flex;
  gap: 14rpx;
  margin-bottom: 20rpx;
  overflow-x: auto;
}

.filter-chip {
  padding: 10rpx 22rpx;
  background-color: #ffffff;
  border: 1rpx solid #cbd5e1;
  border-radius: 30rpx;
  font-size: 24rpx;
  color: #475569;
}

.filter-chip.active {
  background-color: #e11d48;
  border-color: #e11d48;
  color: #ffffff;
  font-weight: 600;
}

/* 空状态 */
.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 100rpx 0;
}

.empty-icon {
  font-size: 80rpx;
  margin-bottom: 20rpx;
}

.empty-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 8rpx;
}

.empty-sub {
  font-size: 24rpx;
  color: #94a3b8;
}

/* 时间轴 */
.timeline-wrap {
  display: flex;
  flex-direction: column;
}

.timeline-item {
  display: flex;
  position: relative;
  margin-bottom: 24rpx;
}

.timeline-axis {
  width: 60rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.timeline-dot {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}

.dot-give {
  background-color: #ffe4e6;
  color: #e11d48;
}

.dot-receive {
  background-color: #d1fae5;
  color: #059669;
}

.dot-icon {
  font-size: 22rpx;
  font-weight: 700;
}

.timeline-line {
  flex: 1;
  width: 2rpx;
  background-color: #e2e8f0;
  margin-top: 8rpx;
}

.record-card {
  flex: 1;
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 22rpx 24rpx;
  border: 1rpx solid #e2e8f0;
  box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.03);
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.event-tag {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-weight: 600;
}

.tag-give {
  background-color: #fff1f2;
  color: #e11d48;
}

.tag-receive {
  background-color: #ecfdf5;
  color: #059669;
}

.person-name {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}

.person-rel {
  font-size: 22rpx;
  color: #64748b;
  background-color: #f1f5f9;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
}

.amount-text {
  font-size: 32rpx;
  font-weight: 700;
  font-family: monospace;
}

.amount-give {
  color: #e11d48;
}

.amount-receive {
  color: #059669;
}

.card-date-row {
  display: flex;
  gap: 14rpx;
  margin-bottom: 10rpx;
}

.date-text {
  font-size: 22rpx;
  color: #94a3b8;
}

.lunar-text {
  font-size: 22rpx;
  color: #b45309;
  background-color: #fef3c7;
  padding: 0 8rpx;
  border-radius: 6rpx;
}

.gift-item-row {
  font-size: 24rpx;
  margin-bottom: 10rpx;
  color: #475569;
}

.gift-label {
  color: #94a3b8;
}

.return-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed #f1f5f9;
}

.return-pill {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.return-pill.returned {
  background-color: #ecfdf5;
  color: #059669;
}

.return-pill.unreturned {
  background-color: #fef3c7;
  color: #d97706;
}

.notes-snippet {
  font-size: 22rpx;
  color: #94a3b8;
  max-width: 50%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 亲友名录视图 */
.search-box {
  margin-bottom: 20rpx;
}

.search-input {
  background-color: #ffffff;
  border: 1rpx solid #cbd5e1;
  border-radius: 16rpx;
  padding: 16rpx 24rpx;
  font-size: 26rpx;
}

.persons-grid {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.person-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  border: 1rpx solid #e2e8f0;
}

.person-card-top {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 18rpx;
}

.p-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.p-avatar-text {
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
}

.p-main-info {
  flex: 1;
}

.p-name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.p-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}

.p-relation-badge {
  font-size: 20rpx;
  background-color: #f1f5f9;
  color: #475569;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
}

.p-contact-row {
  display: flex;
  gap: 16rpx;
  flex-wrap: wrap;
}

.contact-action-btn {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.contact-action-btn.phone {
  background-color: #eff6ff;
  color: #2563eb;
}

.contact-action-btn.wechat {
  background-color: #f0fdf4;
  color: #16a34a;
}

.person-card-bottom {
  display: flex;
  justify-content: space-between;
  background-color: #f8fafc;
  border-radius: 12rpx;
  padding: 14rpx 18rpx;
}

.flow-stat {
  display: flex;
  flex-direction: column;
}

.flow-label {
  font-size: 20rpx;
  color: #64748b;
  margin-bottom: 4rpx;
}

.flow-val {
  font-size: 24rpx;
  font-weight: 700;
  font-family: monospace;
}

.flow-val.give {
  color: #e11d48;
}

.flow-val.receive {
  color: #059669;
}

/* 弹窗通用表单样式 */
.form-group {
  margin-bottom: 24rpx;
}

.form-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 12rpx;
}

.form-input {
  width: 100%;
  height: 76rpx;
  background-color: #f8fafc;
  border: 1rpx solid #cbd5e1;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}

.row-inputs {
  display: flex;
  gap: 16rpx;
}

.flex-1 {
  flex: 1;
}

.flex-2 {
  flex: 2;
}

.direction-switch {
  display: flex;
  background-color: #e2e8f0;
  border-radius: 12rpx;
  padding: 6rpx;
}

.direction-btn {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  font-size: 26rpx;
  border-radius: 8rpx;
  color: #64748b;
}

.direction-btn.active {
  background-color: #ffffff;
  color: #e11d48;
  font-weight: 700;
  box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.06);
}

.event-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.event-chip {
  padding: 10rpx 20rpx;
  border-radius: 10rpx;
  background-color: #f1f5f9;
  font-size: 24rpx;
  color: #475569;
}

.event-chip.active {
  background-color: #e11d48;
  color: #ffffff;
  font-weight: 600;
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.help-text {
  font-size: 22rpx;
  color: #94a3b8;
  margin-top: 8rpx;
}

.return-section {
  background-color: #f8fafc;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  padding: 16rpx;
}

.return-fields {
  margin-top: 16rpx;
}

.mt-2 {
  margin-top: 14rpx;
}

.sheet-btn-delete-wrap {
  text-align: center;
  padding: 20rpx 0;
  margin-top: 10rpx;
  border-top: 1rpx solid #fee2e2;
}

.delete-btn-text {
  color: #ef4444;
  font-size: 26rpx;
  font-weight: 600;
}
</style>
