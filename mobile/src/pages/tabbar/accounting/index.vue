<template>
  <view class="page-wrap">
    <!-- Background Trigger Page -->
    <view class="trigger-wrap-page" @click="openModal">
      <view class="page-header">
        <text class="page-title-text">📝 记账</text>
        <text class="badge">收支分类 · v1</text>
      </view>
      <text class="page-desc">上滑弹窗。先选支出/收入，再选大类，再选小类，最后填写时间、金额、备注、图片。</text>
      <view class="demo-btn">打开记账弹窗</view>
    </view>

    <!-- ════════════════════════════════════════════ -->
    <!-- Modal (Refined UX & Layout) -->
    <!-- ════════════════════════════════════════════ -->
    <view v-if="showModal" :class="['accounting-modal-overlay', { show: showModal }]" @click.self="closeModal">
      <view class="accounting-modal-sheet">
        <!-- Sheet Handle -->
        <view class="modal-handle"></view>

        <!-- Sheet Header -->
        <view class="modal-header">
          <text class="modal-title">📝 记一笔</text>
          <view class="modal-close" @click="closeModal">✕</view>
        </view>

        <!-- Sheet Body -->
        <scroll-view scroll-y class="modal-body">
          <!-- 1. Tab Bar (支出 / 收入) -->
          <view class="tab-bar">
            <button
              :class="['tab-btn', { active: currentTab === 'expense' }]"
              @click="switchTab('expense')"
            >
              💳 支出
            </button>
            <button
              :class="['tab-btn', { active: currentTab === 'income' }]"
              @click="switchTab('income')"
            >
              📥 收入
            </button>
          </view>

          <!-- 2. Top Amount Input Area (Moved to Very Top & Enlarged) -->
          <view class="amount-area-top">
            <view class="amount-input-box">
              <text
                class="amount-symbol"
                :style="{ color: currentTab === 'expense' ? 'var(--danger)' : 'var(--accent)' }"
              >
                {{ currentTab === 'expense' ? '− ¥' : '+ ¥' }}
              </text>
              <input
                type="digit"
                class="amount-field-large"
                v-model="amount"
                placeholder="0.00"
                inputmode="decimal"
                focus
              />
            </view>
          </view>

          <!-- 3. Major Category Grid (Smaller Icons) -->
          <view class="major-grid">
            <view
              v-for="cat in currentCategories"
              :key="cat.id"
              :class="['major-card', { selected: selectedMajorId === cat.id }]"
              @click="selectMajor(cat.id)"
            >
              <text class="major-emoji-small">{{ cat.emoji }}</text>
              <text class="major-label-small">{{ cat.name }}</text>
            </view>
          </view>

          <!-- 4. Sub Chips Section -->
          <view class="sub-section" v-if="selectedMajor">
            <view class="sub-section-label">
              {{ selectedMajor.emoji }} {{ selectedMajor.name }} · 细分类别
            </view>
            <view class="sub-list">
              <text
                v-for="s in selectedMajor.subs"
                :key="s"
                :class="['sub-chip', { selected: selectedSub === s }]"
                @click="selectSub(s)"
              >
                {{ s }}
              </text>
            </view>
          </view>

          <!-- 5. Detail Form (Appears when Sub Chip is Selected) -->
          <view class="detail-form-wrap" v-if="selectedSub">
            <view class="divider-text">📋 填写详情</view>

            <!-- Date Row -->
            <view class="form-group">
              <text class="form-label-text">日期</text>
              <FHWheelDatePicker v-model="recordDate" placeholder="选择日期" />
            </view>

            <!-- Entity Association Row (🏷️ 关联实体 Label + FHEntitySelector) -->
            <view class="form-group">
              <text class="form-label-text">🏷️ 关联实体</text>
              <FHEntitySelector v-model="selectedEntityIds" />
            </view>

            <!-- Remark Row (With Border Line & Mention Tip Inside) -->
            <view class="form-group">
              <text class="form-label-text">备注</text>
              <FHMentionTextarea
                v-model="remark"
                placeholder="输入@符号可以插入实体"
                height="100rpx"
                :show-shortcut="false"
                :custom-mention="true"
                :show-border="true"
                :show-tip="true"
                @trigger-mention="openMentionModal"
              />
            </view>

            <!-- Images Row -->
            <view class="form-group">
              <text class="form-label-text">图片（选填）</text>
              <view class="upload-area">
                <view v-for="(img, i) in images" :key="i" class="upload-thumb-wrap">
                  <image :src="getAbsoluteUrl(img)" mode="aspectFill" class="upload-thumb" />
                  <view class="upload-del" @click.stop="deleteImage(i)">✕</view>
                </view>
                <view v-if="images.length < 3" class="upload-btn" @click="chooseImage">+</view>
              </view>
            </view>
          </view>
        </scroll-view>

        <!-- Sheet Footer (Smaller & Positioned Further Down) -->
        <view class="modal-footer-compact">
          <button class="btn-cancel-small" @click="closeModal">取消</button>
          <button class="btn-confirm-small" :class="{ disabled: saving }" @click="saveRecord">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </view>

    <!-- Unified Entity Modal (Mention Only) -->
    <FHInputModal
      v-model:visible="showUnifiedEntityModal"
      title="选择要插入的实体 (@)"
      :show-footer="false"
      confirm-text="确定"
      :z-index="1100"
      @confirm="showUnifiedEntityModal = false"
    >
      <!-- Category Tabs (2 rows grid) -->
      <view class="category-area-unified">
        <view class="category-tabs-unified">
          <view
            v-for="cat in pickerCategories"
            :key="cat.key"
            :class="['cat-tab-unified', { active: activeCat === cat.key }]"
            @click="activeCat = cat.key"
          >
            {{ cat.emoji }} {{ cat.label }}
          </view>
        </view>
      </view>

      <!-- Entity Grid -->
      <scroll-view scroll-y class="entity-grid-scroll-unified">
        <view v-if="filteredEntities.length === 0" class="empty-tip">
          暂无相关实体
        </view>
        <view v-else class="entity-grid-unified">
          <view
            v-for="item in filteredEntities"
            :key="item.id"
            class="entity-card-unified"
            @click="onEntityCardClick(item)"
          >
            <text class="card-emoji-unified">{{ getEmoji(item.type) }}</text>
            <view class="card-info-unified">
              <text class="card-name-unified">{{ item.name }}</text>
              <text class="card-type-unified">{{ getTypeLabel(item.type) }}</text>
            </view>
          </view>
        </view>
      </scroll-view>
    </FHInputModal>

    <!-- Tabbar -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { api } from '../../../utils/api';
import config from '../../../config/index';
import FHTabbar from '../../../components/FHTabbar.vue';
import FHWheelDatePicker from '../../../components/FHWheelDatePicker.vue';
import FHMentionTextarea from '../../../components/FHMentionTextarea.vue';
import FHEntitySelector from '../../../components/FHEntitySelector.vue';
import FHInputModal from '../../../components/FHInputModal.vue';

const showModal = ref(true);
const currentTab = ref<'expense' | 'income'>('expense');
const selectedMajorId = ref<string | null>(null);
const selectedSub = ref<string | null>(null);

const amount = ref('');
const remark = ref('');
const images = ref<string[]>([]);
const saving = ref(false);

const now = new Date();
const recordDate = ref(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);

const entities = ref<any[]>([]);
const selectedEntityId = ref<number | null>(null);

// Category Data
const ACCT = {
  expense: {
    cats: [
      { id: 'food', emoji: '🍜', name: '餐饮美食', subs: ['三餐外卖', '咖啡奶茶', '聚餐请客', '食品采购'] },
      { id: 'trans', emoji: '🚗', name: '交通出行', subs: ['公交地铁', '打车', '加油充电', '停车费', '长途出行', '车辆维保'] },
      { id: 'living', emoji: '🏠', name: '居住生活', subs: ['房租房贷', '水电燃气', '物业费用', '网络宽带', '家政维修', '人情往来'] },
      { id: 'shop', emoji: '🛍️', name: '购物娱乐', subs: ['生活杂物', '服饰鞋包', '数码家居', '美妆护肤', '电影游戏', '旅游运动'] },
      { id: 'health', emoji: '💊', name: '健康教育', subs: ['看病买药', '牙科眼科', '学费培训', '书籍网课', '考试辅导', '体检'] }
    ]
  },
  income: {
    cats: [
      { id: 'salary', emoji: '💰', name: '工资薪资', subs: ['基本工资', '奖金绩效', '补贴津贴', '年终奖'] },
      { id: 'freelance', emoji: '💼', name: '兼职副业', subs: ['自由职业接单', '兼职劳务', '咨询服务', '内容创作'] },
      { id: 'invest', emoji: '📈', name: '投资理财', subs: ['股票基金', '利息分红', '租金收入', '理财收益'] },
      { id: 'gift', emoji: '🎁', name: '其他收入', subs: ['红包礼物', '退款报销', '二手出售', '意外收入'] }
    ]
  }
};

const currentCategories = computed(() => {
  return currentTab.value === 'expense' ? ACCT.expense.cats : ACCT.income.cats;
});

const selectedMajor = computed(() => {
  return currentCategories.value.find(c => c.id === selectedMajorId.value) || null;
});

// 远端真实记账分类（把本地大类映射到后端 categoryId，避免硬编码 1 导致收入必然保存失败）
const remoteCats = ref<any[]>([]);
async function loadRemoteCategories() {
  try {
    const res = await api.getAccountingCategories();
    if (res.code === 200 && Array.isArray(res.data)) {
      remoteCats.value = res.data;
    }
  } catch (e) {
    console.error('加载记账分类失败', e);
  }
}

const resolvedCategoryId = computed<number | null>(() => {
  if (!remoteCats.value.length) return null;
  const type = currentTab.value === 'expense' ? 2 : 1;
  const typed = remoteCats.value.filter((c: any) => c.type === type);
  if (!typed.length) return null;
  const majorName = selectedMajor.value?.name || '';
  if (majorName) {
    const exact = typed.find((c: any) => c.name === majorName);
    if (exact) return exact.id;
    const fuzzy = typed.find((c: any) => majorName.includes(c.name) || c.name.includes(majorName));
    if (fuzzy) return fuzzy.id;
  }
  const other = typed.find((c: any) => c.name === '其他');
  return other ? other.id : typed[0].id;
});

const selectedEntityIds = ref<number[]>([]);
const showUnifiedEntityModal = ref(false);
const unifiedModalMode = ref<'mention' | 'associate'>('associate');
const activeCat = ref('all');

const pickerCategories = [
  { key: 'all', label: '全部', emoji: '🌟' },
  { key: 'person', label: '成员', emoji: '👨' },
  { key: 'vehicle', label: '车辆', emoji: '🚗' },
  { key: 'house', label: '房产', emoji: '🏠' },
  { key: 'pet', label: '宠物', emoji: '🐾' },
  { key: 'account', label: '账户', emoji: '💰' },
  { key: 'device', label: '设备', emoji: '📱' },
  { key: 'other', label: '其他', emoji: '📦' }
];

const filteredEntities = computed(() => {
  if (activeCat.value === 'all') return entities.value;
  return entities.value.filter(e => e.type === activeCat.value);
});

function openMentionModal() {
  unifiedModalMode.value = 'mention';
  showUnifiedEntityModal.value = true;
}

function onEntityCardClick(entity: any) {
  let currentVal = remark.value || '';
  if (currentVal.endsWith('@')) {
    currentVal = currentVal.slice(0, -1);
  }
  remark.value = `${currentVal}@${entity.name} `;
  showUnifiedEntityModal.value = false;
}

function getEmoji(type: string) {
  const map: Record<string, string> = { person: '👨', vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📦' };
  return map[type] || '📦';
}

function getTypeLabel(type: string) {
  const map: Record<string, string> = {
    person: '成员', vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他'
  };
  return map[type] || '其他';
}

function openModal() {
  currentTab.value = 'expense';
  selectedMajorId.value = null;
  selectedSub.value = null;
  amount.value = '';
  remark.value = '';
  images.value = [];
  selectedEntityIds.value = [];
  showUnifiedEntityModal.value = false;
  showModal.value = true;
}

function closeModal() {
  showModal.value = false;
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: '/pages/tabbar/home/index' });
  }
}

function switchTab(tab: 'expense' | 'income') {
  currentTab.value = tab;
  selectedMajorId.value = null;
  selectedSub.value = null;
}

function selectMajor(id: string) {
  selectedMajorId.value = id;
  selectedSub.value = null;
}

function selectSub(sub: string) {
  selectedSub.value = sub;
}

function chooseImage() {
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      for (const tempPath of res.tempFilePaths) {
        try {
          const uploadRes = await api.upload(tempPath);
          if (uploadRes.code === 200 && uploadRes.data?.url) {
            images.value.push(uploadRes.data.url);
          }
        } catch (e) {
          uni.showToast({ title: '图片上传失败', icon: 'none' });
        }
      }
    }
  });
}

function deleteImage(i: number) {
  images.value.splice(i, 1);
}

function getAbsoluteUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${config.baseUrl.replace(/\/api$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      entities.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

async function saveRecord() {
  const val = parseFloat(amount.value);
  if (!val || isNaN(val) || val <= 0) {
    uni.showToast({ title: '请输入金额', icon: 'none' });
    return;
  }

  saving.value = true;
  try {
    if (!resolvedCategoryId.value) {
      uni.showToast({ title: '记账分类未加载，请稍后重试', icon: 'none' });
      saving.value = false;
      return;
    }
    const payload = {
      type: currentTab.value === 'expense' ? 2 : 1,
      categoryId: resolvedCategoryId.value,
      amount: val,
      remark: `${selectedMajor.value?.name || ''} · ${selectedSub.value || ''} ${remark.value.trim()}`.trim(),
      recordDate: recordDate.value,
      pics: images.value,
      entityIds: selectedEntityIds.value
    };

    const res = await api.createRecord(payload);
    if (res.code === 200) {
      const typeLabel = currentTab.value === 'expense' ? '支出' : '收入';
      uni.showToast({ title: `✔ ${typeLabel} ${selectedSub.value} ¥${val} 已保存`, icon: 'none' });
      showModal.value = false;
      setTimeout(() => {
        closeModal();
      }, 800);
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '网络失败', icon: 'none' });
  } finally {
    saving.value = false;
  }
}

onLoad(() => {
  openModal();
});

onMounted(() => {
  loadEntities();
  loadRemoteCategories();
});
</script>

<style scoped>
.page-wrap {
  --accent: #1fbe6b;
  --bg: #f6f7f8;
  --surface: #ffffff;
  --fg: #111111;
  --muted: #5f6368;
  --meta: #8f9499;
  --danger: #ea5b5b;
  --border: #e5e5e5;
  --font: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font);
  overflow: hidden;
  box-sizing: border-box;
}

.trigger-wrap-page {
  padding: 32rpx;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 12rpx;
}

.page-title-text {
  font-size: 40rpx;
  font-weight: 700;
}

.badge {
  font-size: 22rpx;
  color: var(--meta);
  background: var(--border);
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
}

.page-desc {
  font-size: 26rpx;
  color: var(--muted);
  line-height: 1.6;
  margin-bottom: 32rpx;
}

.demo-btn {
  width: 100%;
  padding: 28rpx;
  border-radius: 24rpx;
  background: var(--accent);
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  text-align: center;
  box-shadow: 0 6rpx 20rpx rgba(31, 190, 107, 0.3);
}

/* Modal Overlay & Sheet */
.accounting-modal-overlay {
  display: none;
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 1000;
  align-items: flex-end;
  justify-content: center;
}

.accounting-modal-overlay.show {
  display: flex;
}

.accounting-modal-sheet {
  background: var(--surface);
  border-radius: 40rpx 40rpx 0 0;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  padding-bottom: 40rpx;
  animation: accountingSheetUp 0.25s cubic-bezier(0.2, 0, 0, 1);
}

@keyframes accountingSheetUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.modal-handle {
  width: 72rpx;
  height: 8rpx;
  background: var(--border);
  border-radius: 4rpx;
  margin: 16rpx auto 0;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 32rpx 12rpx;
}

.modal-header .modal-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--fg);
}

.modal-header .modal-close {
  font-size: 34rpx;
  color: var(--meta);
  cursor: pointer;
  padding: 8rpx;
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 0 32rpx 24rpx;
  box-sizing: border-box;
}

/* 1. Tab Bar */
.tab-bar {
  display: flex;
  background: var(--bg);
  border-radius: 20rpx;
  padding: 6rpx;
  margin-bottom: 20rpx;
}

.tab-btn {
  flex: 1;
  padding: 14rpx;
  text-align: center;
  border: none;
  background: transparent;
  font-size: 28rpx;
  font-weight: 500;
  color: var(--muted);
  cursor: pointer;
  border-radius: 16rpx;
  transition: all 0.15s;
  line-height: 1.4;
}

.tab-btn.active {
  background: var(--surface);
  color: var(--accent);
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.08);
  font-weight: 600;
}

/* 2. Top Amount Input Area (Enlarged at Top) */
.amount-area-top {
  background: #f0faf4;
  border: 2rpx solid rgba(31, 190, 107, 0.3);
  border-radius: 28rpx;
  padding: 24rpx 32rpx;
  margin-bottom: 24rpx;
}

.amount-input-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}

.amount-symbol {
  font-size: 52rpx;
  font-weight: 800;
}

.amount-field-large {
  font-size: 64rpx;
  font-weight: 800;
  border: none;
  outline: none;
  text-align: center;
  flex: 1;
  background: transparent;
  color: var(--fg);
  height: 80rpx;
}

/* 3. Major Grid (Smaller Icons & Padding) */
.major-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.major-card {
  padding: 12rpx 8rpx;
  border: 2rpx solid var(--border);
  border-radius: 20rpx;
  text-align: center;
  cursor: pointer;
  transition: all 0.15s;
  background: var(--surface);
}

.major-card:active {
  transform: scale(0.95);
}

.major-card .major-emoji-small {
  font-size: 30rpx;
  display: block;
  margin-bottom: 2rpx;
}

.major-card .major-label-small {
  font-size: 20rpx;
  font-weight: 500;
  color: var(--muted);
  line-height: 1.3;
  display: block;
}

.major-card.selected {
  border-color: var(--accent);
  background: #f0faf4;
}

.major-card.selected .major-label-small {
  color: var(--accent);
  font-weight: 600;
}

/* 4. Sub Chips */
.sub-section {
  margin-bottom: 28rpx;
}

.sub-section-label {
  font-size: 24rpx;
  color: var(--meta);
  margin-bottom: 12rpx;
}

.sub-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.sub-chip {
  padding: 12rpx 28rpx;
  border-radius: 32rpx;
  border: 2rpx solid var(--border);
  background: var(--surface);
  font-size: 24rpx;
  color: var(--fg);
  cursor: pointer;
  transition: all 0.15s;
}

.sub-chip.selected {
  border-color: var(--accent);
  background: #e8f8ef;
  color: var(--accent);
  font-weight: 500;
}

/* 5. Detail Form */
.divider-text {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 0 0 24rpx;
  font-size: 22rpx;
  color: var(--meta);
}

.divider-text::before,
.divider-text::after {
  content: '';
  flex: 1;
  height: 2rpx;
  background: var(--border);
}

.form-group {
  margin-bottom: 24rpx;
}

.form-label-text {
  font-size: 26rpx;
  color: var(--muted);
  font-weight: 600;
  margin-bottom: 12rpx;
  display: block;
}

/* Upload Area */
.upload-area {
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
}

.upload-btn {
  width: 112rpx;
  height: 112rpx;
  border: 3rpx dashed var(--border);
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: var(--bg);
  font-size: 36rpx;
  color: var(--meta);
}

.upload-thumb-wrap {
  position: relative;
  width: 112rpx;
  height: 112rpx;
}

.upload-thumb {
  width: 112rpx;
  height: 112rpx;
  border-radius: 20rpx;
  border: 2rpx solid var(--border);
}

.upload-del {
  position: absolute;
  top: -8rpx;
  right: -8rpx;
  width: 32rpx;
  height: 32rpx;
  background: var(--danger);
  color: #ffffff;
  border-radius: 50%;
  font-size: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 6. Footer Buttons (Smaller & Pushed Down) */
.modal-footer-compact {
  padding: 16rpx 32rpx 16rpx;
  display: flex;
  gap: 16rpx;
  margin-top: 12rpx;
}

.modal-footer-compact button {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 20rpx;
  font-size: 28rpx;
  font-weight: 600;
  cursor: pointer;
  font-family: var(--font);
  border: none;
  text-align: center;
}

.btn-cancel-small {
  background: #f6f7f8;
  color: var(--muted);
}

.btn-confirm-small {
  background: var(--accent);
  color: #ffffff;
}

.modal-footer-compact button:active {
  transform: scale(0.97);
}

/* (z-index is now controlled via the :z-index prop on FHInputModal) */

/* Category grid & tabs in picker */
.category-area-unified {
  padding: 16rpx 20rpx 16rpx;
  border-bottom: 1rpx solid #f6f7f8;
}

.category-tabs-unified {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16rpx 12rpx;
}

.cat-tab-unified {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12rpx 0;
  border-radius: 32rpx;
  background: #f6f7f8;
  font-size: 24rpx;
  color: #5f6368;
  cursor: pointer;
  text-align: center;
}

.cat-tab-unified.active {
  background: #f0faf4;
  color: #1fbe6b;
  border: 1rpx solid #1fbe6b;
  font-weight: 600;
}

/* Entity list scroll & grid in picker */
.entity-grid-scroll-unified {
  max-height: 50vh;
  padding: 24rpx 20rpx;
  box-sizing: border-box;
}

.empty-tip {
  text-align: center;
  font-size: 26rpx;
  color: #8f9499;
  padding: 60rpx 0;
}

.entity-grid-unified {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.entity-card-unified {
  display: flex;
  align-items: center;
  padding: 20rpx 24rpx;
  background: #f6f7f8;
  border: 2rpx solid #e5e5e5;
  border-radius: 20rpx;
  cursor: pointer;
  transition: all 0.15s;
}

.entity-card-unified:active {
  background: #f0faf4;
  border-color: #1fbe6b;
}

.entity-card-unified.selected {
  background: #f0faf4;
  border-color: #1fbe6b;
}

.card-emoji-unified {
  font-size: 40rpx;
  margin-right: 16rpx;
}

.card-info-unified {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-name-unified {
  font-size: 26rpx;
  font-weight: 600;
  color: #000000;
}

.card-type-unified {
  font-size: 20rpx;
  color: #8f9499;
  margin-top: 4rpx;
}

/* Checkbox inside cards */
.checkbox-box-unified {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 2rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  transition: all 0.15s;
}

.entity-card-unified.selected .checkbox-box-unified {
  background: #1fbe6b;
  border-color: #1fbe6b;
}

.checkbox-tick-unified {
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 700;
}
</style>
