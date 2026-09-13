<template>
  <view class="page-wrap">
    <FHHeader title="智惠采买" fallback-url="/pages/tabbar/home/index" />

    <!-- Top Tabbar -->
    <view class="tab-header">
      <view
        class="tab-item"
        :class="{ active: currentTab === 'compare' }"
        @click="currentTab = 'compare'"
      >
        <text class="tab-icon">🏷️</text>
        <text class="tab-title">跨店比价</text>
        <view class="tab-line" v-if="currentTab === 'compare'"></view>
      </view>
      <view
        class="tab-item"
        :class="{ active: currentTab === 'receipts' }"
        @click="currentTab = 'receipts'"
      >
        <text class="tab-icon">🧾</text>
        <text class="tab-title">小票库</text>
        <view class="tab-line" v-if="currentTab === 'receipts'"></view>
      </view>
    </view>

    <!-- TAB 1: 跨店比价 -->
    <scroll-view scroll-y class="content-scroll" v-if="currentTab === 'compare'">
      <!-- Search Input Box -->
      <view class="search-box-card">
        <view class="search-input-row">
          <text class="search-icon">🔍</text>
          <input
            class="search-input"
            v-model="searchKeyword"
            placeholder="搜索商品比价，如「纯牛奶」「鸡蛋」「五花肉」"
            confirm-type="search"
            @confirm="doSearch"
          />
          <view v-if="searchKeyword" class="clear-btn" @click="clearSearch">
            <text class="clear-icon">✕</text>
          </view>
          <button class="search-btn" @click="doSearch">比价</button>
        </view>

        <!-- Quick Tags -->
        <view class="quick-tags" v-if="popularKeywords.length > 0">
          <text class="quick-label">热门：</text>
          <view
            class="quick-tag-chip"
            v-for="kw in popularKeywords"
            :key="kw"
            @click="selectQuickTag(kw)"
          >
            {{ kw }}
          </view>
        </view>
      </view>

      <!-- Search Results -->
      <view v-if="searching" class="loading-box">
        <text class="loading-spinner">⏳</text>
        <text class="loading-text">正在分析各商超价格数据...</text>
      </view>

      <view v-else-if="compareResult">
        <!-- Best Store Banner -->
        <view class="best-store-card" v-if="compareResult.bestStore">
          <view class="best-badge">👑 最低价推荐</view>
          <view class="best-main">
            <view class="best-store-name">{{ compareResult.bestStore }}</view>
            <view class="best-price-box">
              <text class="currency">¥</text>
              <text class="price-val">{{ compareResult.minPrice }}</text>
              <text class="price-unit">起</text>
            </view>
          </view>
          <text class="best-tip">已综合对比 {{ compareResult.storeStats.length }} 家超市共 {{ compareResult.totalRecords }} 条小票记录</text>
        </view>

        <!-- Store Comparison List -->
        <view class="section-title">商超价格分布对比</view>
        <view class="store-grid">
          <view
            class="store-stat-card"
            v-for="(store, idx) in compareResult.storeStats"
            :key="store.storeName"
            :class="{ is_best: idx === 0 }"
          >
            <view class="store-top-row">
              <text class="store-name">{{ store.storeName }}</text>
              <text class="rank-tag" v-if="idx === 0">最划算</text>
            </view>
            <view class="store-price-row">
              <text class="price-label">最低：</text>
              <text class="price-num highlight">¥{{ store.minPrice }}</text>
            </view>
            <view class="store-sub-row">
              <text class="sub-label">均价：¥{{ store.avgPrice }}</text>
              <text class="sub-label">最新：{{ store.latestDate }}</text>
            </view>
            <view class="store-spec-hint" v-if="store.latestSpec">规格：{{ store.latestSpec }}</view>
          </view>
        </view>

        <!-- Historical Price Items -->
        <view class="section-title" style="margin-top: 32rpx;">历史购买明细</view>
        <view class="history-list">
          <view class="history-item-card" v-for="item in compareResult.items" :key="item.id">
            <view class="item-head">
              <text class="item-name">{{ item.name }}</text>
              <text class="item-price">¥{{ item.actualPrice }}</text>
            </view>
            <view class="item-meta">
              <text class="meta-store">🏪 {{ item.storeName }}</text>
              <text class="meta-date">📅 {{ item.purchaseDate }}</text>
              <text class="meta-spec" v-if="item.spec">📦 {{ item.spec }}</text>
            </view>
            <view class="item-bottom" v-if="item.unitCost || item.discountType">
              <text class="unit-cost-tag" v-if="item.unitCost">折合 {{ item.unitCost }}</text>
              <text class="discount-tag" v-if="item.discountType && item.discountType !== '无'">{{ item.discountType }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- Empty State -->
      <view v-else class="empty-guide-card">
        <text class="guide-icon">💡</text>
        <view class="guide-title">输入商品名称开始比价</view>
        <view class="guide-desc">
          系统会调取全家录入的所有购物小票，分析同一商品在盒马、山姆、永辉、美团买菜等商超的价格分布，并智能折算单位均价，帮您选出最划算的去处。
        </view>
        <button class="guide-btn" @click="currentTab = 'receipts'">📷 去拍照录入小票</button>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- TAB 2: 小票库 -->
    <scroll-view scroll-y class="content-scroll" v-if="currentTab === 'receipts'">
      <!-- Action Banners Group -->
      <view class="actions-banner-group">
        <view class="ocr-action-banner" @click="triggerOcr">
          <view class="banner-left">
            <view class="banner-title">📷 拍照识别小票</view>
            <view class="banner-sub">AI 自动识别明细并提取食材</view>
          </view>
          <view class="banner-btn">拍照录入</view>
        </view>
        <view class="manual-action-banner" @click="triggerManualAdd">
          <view class="banner-left">
            <view class="banner-title">✍️ 手动录入小票</view>
            <view class="banner-sub">无小票直接手动录入商品与价格</view>
          </view>
          <view class="banner-btn manual">手动录入</view>
        </view>
      </view>

      <!-- Receipts List -->
      <view class="receipt-section-header">
        <text class="section-title">小票归档记录 ({{ receipts.length }})</text>
        <text class="refresh-btn" @click="loadReceipts">刷新</text>
      </view>

      <view v-if="receiptsLoading" class="loading-box">
        <text class="loading-spinner">⏳</text>
        <text class="loading-text">正在加载小票记录...</text>
      </view>

      <view v-else-if="receipts.length === 0" class="empty-guide-card">
        <text class="guide-icon">🧾</text>
        <view class="guide-title">还没有录入小票</view>
        <view class="guide-desc">点击上方「拍照识别小票」或「手动录入小票」开始记录商超消费与比价吧！</view>
      </view>

      <view v-else class="receipts-list">
        <view class="receipt-card" v-for="r in receipts" :key="r.id">
          <view class="rc-header">
            <view class="rc-store">
              <text class="rc-store-icon">🏬</text>
              <text class="rc-store-name">{{ r.storeName }}</text>
            </view>
            <view class="rc-total">
              <text class="rc-amount-label">实付</text>
              <text class="rc-amount">¥{{ r.totalAmount }}</text>
            </view>
          </view>
          <view class="rc-meta">
            <text class="rc-date">📅 {{ r.purchaseDate }}</text>
            <text class="rc-items-count">共 {{ r.items ? r.items.length : 0 }} 件商品</text>
            <view class="rc-actions">
              <text class="rc-edit-btn" @click="editReceiptItem(r)">✏️ 编辑</text>
              <text class="rc-del-btn" @click="deleteReceiptItem(r.id)">🗑️ 删除</text>
            </view>
          </view>
          <!-- Item Chips Preview -->
          <view class="rc-preview" v-if="r.items && r.items.length > 0">
            <view class="rc-chip" v-for="it in r.items.slice(0, 5)" :key="it.id">
              {{ it.name }} ¥{{ it.actualPrice }}
            </view>
            <view class="rc-chip more" v-if="r.items.length > 5">+{{ r.items.length - 5 }} 件</view>
          </view>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- OCR Edit & Confirm Drawer Modal -->
    <view class="modal-mask" v-if="showOcrDrawer">
      <view class="modal-box">
        <view class="modal-header">
          <text class="modal-title">{{ isEditing ? '✏️ 编辑小票与商品明细' : (isManual ? '✍️ 手动录入小票' : '🧾 核对小票识别明细') }}</text>
          <text class="modal-close" @click="showOcrDrawer = false">✕</text>
        </view>

        <scroll-view scroll-y class="modal-scroll">
          <view class="form-item">
            <text class="form-label">商店名称</text>
            <input class="form-input" v-model="ocrForm.storeName" placeholder="如：盒马鲜生、山姆会员店" />
          </view>

          <view class="form-row-2">
            <view class="form-item flex-1">
              <text class="form-label">购买日期</text>
              <input class="form-input" v-model="ocrForm.purchaseDate" placeholder="YYYY-MM-DD" />
            </view>
            <view class="form-item flex-1">
              <text class="form-label">实付总额</text>
              <input class="form-input" v-model="ocrForm.totalAmount" type="digit" placeholder="¥ 0.00" />
            </view>
          </view>

          <view class="section-divider">
            <text class="divider-title">商品明细 ({{ ocrForm.items.length }})</text>
            <text class="add-item-link" @click="addManualItem">+ 加一行</text>
          </view>

          <view class="item-edit-list">
            <view class="item-edit-card" v-for="(it, idx) in ocrForm.items" :key="idx">
              <view class="item-edit-row">
                <input class="item-name-input" v-model="it.name" placeholder="商品原名称" />
                <input class="item-price-input" v-model="it.actualPrice" type="digit" placeholder="实付¥" />
                <text class="item-del-icon" @click="removeOcrItem(idx)">🗑️</text>
              </view>
              <view class="item-edit-row-sub">
                <input class="item-sub-input" v-model="it.standardName" placeholder="标准品名(用于比价)" />
                <input class="item-sub-input spec" v-model="it.spec" placeholder="规格如500g" />
                <input class="item-sub-input qty" v-model="it.quantity" placeholder="数量" />
              </view>
              <!-- Sync to pantry toggle -->
              <view class="item-sync-row">
                <label class="checkbox-label">
                  <checkbox :checked="it.syncToPantry" @click="it.syncToPantry = !it.syncToPantry" style="transform:scale(0.8)" />
                  <text class="checkbox-text">同步至食材库</text>
                </label>
                <view class="pantry-options" v-if="it.syncToPantry">
                  <picker
                    :range="categoryOptions"
                    range-key="label"
                    @change="(e: any) => onCategoryChange(it, e.detail.value)"
                  >
                    <view class="cat-picker-tag">{{ getCategoryLabel(it.pantryCategory) }} ▾</view>
                  </picker>
                  <text class="shelf-hint">保质期 {{ it.shelfLifeDays || 3 }}天</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="modal-footer">
          <button class="btn-cancel" @click="showOcrDrawer = false">取消</button>
          <button class="btn-confirm" :disabled="saving" @click="confirmSaveReceipt">
            {{ saving ? '保存中...' : (isEditing ? '确认修改' : '确认入库') }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import { api } from "../../utils/api";

const currentTab = ref<"compare" | "receipts">("compare");
const searchKeyword = ref("");
const searching = ref(false);
const compareResult = ref<any>(null);
const popularKeywords = ref<string[]>(["纯牛奶", "鸡蛋", "五花肉", "西红柿", "大米", "食用油"]);

const receipts = ref<any[]>([]);
const receiptsLoading = ref(false);

const showOcrDrawer = ref(false);
const saving = ref(false);
const isEditing = ref(false);
const isManual = ref(false);
const editingId = ref<number | null>(null);

const categoryOptions = [
  { key: "vegetable", label: "蔬菜类" },
  { key: "meat", label: "肉禽类" },
  { key: "seafood", label: "水产类" },
  { key: "dairy", label: "蛋奶类" },
  { key: "fruit", label: "水果类" },
  { key: "seasoning", label: "调料类" },
  { key: "staple", label: "粮油主食" },
  { key: "other", label: "其他" },
];

function getCategoryLabel(key: string) {
  const f = categoryOptions.find((c) => c.key === key);
  return f ? f.label : "蔬菜类";
}

function onCategoryChange(item: any, idx: number) {
  item.pantryCategory = categoryOptions[idx].key;
}

const ocrForm = ref<any>({
  storeName: "",
  purchaseDate: "",
  totalAmount: "",
  items: [],
});

async function doSearch() {
  const kw = searchKeyword.value.trim();
  if (!kw) return;
  searching.value = true;
  try {
    const res = await api.comparePrices(kw);
    if (res.code === 200) {
      compareResult.value = res.data;
      if (res.data.popularKeywords && res.data.popularKeywords.length > 0) {
        popularKeywords.value = res.data.popularKeywords;
      }
    } else {
      uni.showToast({ title: res.msg || "查询失败", icon: "none" });
    }
  } catch (e: any) {
    uni.showToast({ title: "网络异常", icon: "none" });
  } finally {
    searching.value = false;
  }
}

function selectQuickTag(kw: string) {
  searchKeyword.value = kw;
  doSearch();
}

function clearSearch() {
  searchKeyword.value = "";
  compareResult.value = null;
}

async function loadReceipts() {
  receiptsLoading.value = true;
  try {
    const res = await api.getReceipts({ page: 1, pageSize: 30 });
    if (res.code === 200) {
      receipts.value = res.data.list || [];
    }
  } catch {
    // ignore
  } finally {
    receiptsLoading.value = false;
  }
}

function triggerOcr() {
  isEditing.value = false;
  isManual.value = false;
  editingId.value = null;
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["camera", "album"],
    success: async (chooseRes) => {
      const tempPath = chooseRes.tempFilePaths[0];
      uni.showLoading({ title: "AI 识别中...", mask: true });
      try {
        const uploadRes = await api.upload(tempPath);
        let imageUrl = "";
        if (uploadRes && uploadRes.code === 200 && uploadRes.data) {
          imageUrl = uploadRes.data.url;
        }

        const ocrRes = await api.aiOcrReceipt({
          imageUrl: imageUrl || tempPath,
        });
        uni.hideLoading();

        if (ocrRes.code === 200 && ocrRes.data) {
          const d = ocrRes.data;
          ocrForm.value = {
            storeName: d.storeName || "商超小票",
            purchaseDate: d.purchaseDate || new Date().toISOString().slice(0, 10),
            totalAmount: d.totalAmount || "0.00",
            imageUrl: imageUrl || null,
            items: (d.items || []).map((it: any) => ({
              name: it.name || "",
              standardName: it.standardName || it.name || "",
              spec: it.spec || "",
              quantity: it.quantity || "1",
              unitPrice: it.unitPrice || it.actualPrice || "0",
              actualPrice: it.actualPrice || "0",
              discountType: it.discountType || "无",
              unitCost: it.unitCost || "",
              syncToPantry: !!it.isIngredient,
              pantryCategory: it.pantryCategory || "vegetable",
              shelfLifeDays: it.shelfLifeDays || 3,
            })),
          };
          showOcrDrawer.value = true;
        } else {
          uni.showToast({ title: ocrRes.msg || "小票识别异常", icon: "none" });
        }
      } catch (err: any) {
        uni.hideLoading();
        uni.showToast({ title: err.message || "上传或识别失败", icon: "none" });
      }
    },
  });
}

function triggerManualAdd() {
  isEditing.value = false;
  isManual.value = true;
  editingId.value = null;
  ocrForm.value = {
    storeName: "",
    purchaseDate: new Date().toISOString().slice(0, 10),
    totalAmount: "",
    imageUrl: null,
    items: [
      {
        name: "",
        standardName: "",
        spec: "",
        quantity: "1",
        unitPrice: "",
        actualPrice: "",
        discountType: "无",
        unitCost: "",
        syncToPantry: true,
        pantryCategory: "vegetable",
        shelfLifeDays: 3,
      },
    ],
  };
  showOcrDrawer.value = true;
}

function editReceiptItem(r: any) {
  isEditing.value = true;
  isManual.value = false;
  editingId.value = r.id;
  ocrForm.value = {
    storeName: r.storeName || "",
    purchaseDate: r.purchaseDate || "",
    totalAmount: r.totalAmount || "",
    imageUrl: r.imageUrl || null,
    items: (r.items || []).map((it: any) => ({
      id: it.id,
      name: it.name || "",
      standardName: it.standardName || it.name || "",
      spec: it.spec || "",
      quantity: it.quantity || "1",
      unitPrice: it.unitPrice || it.actualPrice || "",
      actualPrice: it.actualPrice || "",
      discountType: it.discountType || "无",
      unitCost: it.unitCost || "",
      syncToPantry: !!it.isSyncedToPantry,
      pantryCategory: "vegetable",
      shelfLifeDays: 3,
    })),
  };
  if (ocrForm.value.items.length === 0) {
    addManualItem();
  }
  showOcrDrawer.value = true;
}

function addManualItem() {
  ocrForm.value.items.push({
    name: "",
    standardName: "",
    spec: "",
    quantity: "1",
    unitPrice: "",
    actualPrice: "",
    discountType: "无",
    unitCost: "",
    syncToPantry: true,
    pantryCategory: "vegetable",
    shelfLifeDays: 3,
  });
}

function removeOcrItem(idx: number) {
  ocrForm.value.items.splice(idx, 1);
}

async function confirmSaveReceipt() {
  if (!ocrForm.value.storeName.trim()) {
    uni.showToast({ title: "请输入商店名称", icon: "none" });
    return;
  }
  if (ocrForm.value.items.length === 0) {
    uni.showToast({ title: "至少保留一项商品", icon: "none" });
    return;
  }

  saving.value = true;
  try {
    const res = isEditing.value && editingId.value
      ? await api.updateReceipt(editingId.value, ocrForm.value)
      : await api.saveReceipt(ocrForm.value);

    if (res.code === 200) {
      uni.showToast({ title: isEditing.value ? "修改成功！" : "保存成功！", icon: "success" });
      showOcrDrawer.value = false;
      loadReceipts();
      if (searchKeyword.value) {
        doSearch();
      }
    } else {
      uni.showToast({ title: res.msg || "操作失败", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "网络错误", icon: "none" });
  } finally {
    saving.value = false;
  }
}

async function deleteReceiptItem(id: number) {
  uni.showModal({
    title: "确认删除",
    content: "删除小票将同步移除其商品明细（已同步至食材库的记录保留），确认删除吗？",
    success: async (m) => {
      if (m.confirm) {
        try {
          const res = await api.deleteReceipt(id);
          if (res.code === 200) {
            uni.showToast({ title: "已删除", icon: "success" });
            loadReceipts();
          }
        } catch {
          uni.showToast({ title: "删除失败", icon: "none" });
        }
      }
    },
  });
}

onMounted(() => {
  loadReceipts();
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f8fafc;
  box-sizing: border-box;
}

/* Tabs */
.tab-header {
  display: flex;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 24rpx 0;
  position: relative;
}

.tab-icon {
  font-size: 32rpx;
}

.tab-title {
  font-size: 28rpx;
  color: #64748b;
  font-weight: 500;
}

.tab-item.active .tab-title {
  color: #07c160;
  font-weight: 600;
}

.tab-line {
  position: absolute;
  bottom: 0;
  width: 64rpx;
  height: 4rpx;
  background: #07c160;
  border-radius: 2rpx;
}

.content-scroll {
  flex: 1;
  height: 0;
  padding: 24rpx;
  box-sizing: border-box;
}

/* Search Box */
.search-box-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.search-input-row {
  display: flex;
  align-items: center;
  background: #f1f5f9;
  border-radius: 16rpx;
  padding: 12rpx 20rpx;
  gap: 16rpx;
}

.search-icon {
  font-size: 30rpx;
}

.search-input {
  flex: 1;
  font-size: 26rpx;
  color: #1e293b;
}

.clear-btn {
  padding: 6rpx 10rpx;
}

.clear-icon {
  font-size: 24rpx;
  color: #94a3b8;
}

.search-btn {
  background: #07c160;
  color: #ffffff;
  font-size: 26rpx;
  padding: 0 28rpx;
  height: 64rpx;
  line-height: 64rpx;
  border-radius: 12rpx;
  margin: 0;
}

.quick-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
}

.quick-label {
  font-size: 24rpx;
  color: #94a3b8;
}

.quick-tag-chip {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 24rpx;
  padding: 6rpx 20rpx;
  font-size: 24rpx;
  color: #475569;
}

/* Best Store Card */
.best-store-card {
  background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
  border: 1px solid #a7f3d0;
  border-radius: 20rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
}

.best-badge {
  display: inline-block;
  background: #059669;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}

.best-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.best-store-name {
  font-size: 34rpx;
  font-weight: 700;
  color: #064e3b;
}

.best-price-box {
  display: flex;
  align-items: baseline;
}

.currency {
  font-size: 26rpx;
  font-weight: 600;
  color: #059669;
}

.price-val {
  font-size: 44rpx;
  font-weight: 800;
  color: #059669;
}

.price-unit {
  font-size: 22rpx;
  color: #047857;
  margin-left: 4rpx;
}

.best-tip {
  display: block;
  font-size: 22rpx;
  color: #047857;
  margin-top: 12rpx;
}

/* Store Stats Grid */
.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 16rpx;
}

.store-grid {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.store-stat-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx;
  border: 1px solid #e2e8f0;
}

.store-stat-card.is_best {
  border-color: #34d399;
  background: #f0fdf4;
}

.store-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.store-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1e293b;
}

.rank-tag {
  background: #10b981;
  color: #ffffff;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.store-price-row {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-bottom: 8rpx;
}

.price-label {
  font-size: 24rpx;
  color: #64748b;
}

.price-num.highlight {
  font-size: 32rpx;
  font-weight: 700;
  color: #e11d48;
}

.store-sub-row {
  display: flex;
  gap: 24rpx;
  font-size: 22rpx;
  color: #94a3b8;
}

.store-spec-hint {
  font-size: 22rpx;
  color: #64748b;
  margin-top: 8rpx;
}

/* Historical List */
.history-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.history-item-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx;
  border: 1px solid #f1f5f9;
}

.item-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8rpx;
}

.item-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1e293b;
}

.item-price {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}

.item-meta {
  display: flex;
  gap: 20rpx;
  font-size: 22rpx;
  color: #64748b;
  margin-bottom: 8rpx;
}

.item-bottom {
  display: flex;
  gap: 12rpx;
}

.unit-cost-tag {
  background: #f1f5f9;
  color: #475569;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.discount-tag {
  background: #ffe4e6;
  color: #e11d48;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

/* Action Banners Group */
.actions-banner-group {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.ocr-action-banner {
  background: linear-gradient(135deg, #07c160 0%, #059669 100%);
  border-radius: 20rpx;
  padding: 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #ffffff;
  box-shadow: 0 6rpx 20rpx rgba(7, 193, 96, 0.2);
}

.manual-action-banner {
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  border-radius: 20rpx;
  padding: 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #ffffff;
  box-shadow: 0 6rpx 20rpx rgba(37, 99, 235, 0.2);
}

.banner-left {
  flex: 1;
  margin-right: 20rpx;
}

.banner-title {
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 6rpx;
}

.banner-sub {
  font-size: 22rpx;
  opacity: 0.9;
  line-height: 1.4;
}

.banner-btn {
  background: #ffffff;
  color: #059669;
  font-size: 24rpx;
  font-weight: 700;
  padding: 12rpx 24rpx;
  border-radius: 32rpx;
}

.banner-btn.manual {
  color: #2563eb;
}

.rc-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-left: auto;
}

.rc-edit-btn {
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 600;
}

/* Receipts List */
.receipt-section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.refresh-btn {
  font-size: 24rpx;
  color: #07c160;
}

.receipts-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.receipt-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.rc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.rc-store {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.rc-store-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #1e293b;
}

.rc-total {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
}

.rc-amount-label {
  font-size: 22rpx;
  color: #64748b;
}

.rc-amount {
  font-size: 32rpx;
  font-weight: 800;
  color: #e11d48;
}

.rc-meta {
  display: flex;
  align-items: center;
  font-size: 24rpx;
  color: #94a3b8;
  gap: 24rpx;
  margin-bottom: 16rpx;
}

.rc-del-btn {
  margin-left: auto;
  color: #ef4444;
  font-size: 22rpx;
}

.rc-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding-top: 16rpx;
  border-top: 1px dashed #f1f5f9;
}

.rc-chip {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8rpx;
  font-size: 22rpx;
  color: #475569;
  padding: 4rpx 12rpx;
}

.rc-chip.more {
  background: #e2e8f0;
  color: #64748b;
}

/* Empty Card */
.empty-guide-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 48rpx 32rpx;
  text-align: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.guide-icon {
  font-size: 64rpx;
  display: block;
  margin-bottom: 16rpx;
}

.guide-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 12rpx;
}

.guide-desc {
  font-size: 24rpx;
  color: #64748b;
  line-height: 1.6;
  margin-bottom: 32rpx;
}

.guide-btn {
  background: #07c160;
  color: #ffffff;
  font-size: 28rpx;
  border-radius: 12rpx;
  width: 60%;
}

.loading-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48rpx;
  gap: 16rpx;
}

.loading-spinner {
  font-size: 48rpx;
}

.loading-text {
  font-size: 26rpx;
  color: #64748b;
}

/* Modal Drawer */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  z-index: 9999;
}

.modal-box {
  width: 100%;
  max-height: 85vh;
  background: #ffffff;
  border-radius: 32rpx 32rpx 0 0;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 32rpx 32rpx 20rpx;
  border-bottom: 1px solid #f1f5f9;
}

.modal-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1e293b;
}

.modal-close {
  font-size: 36rpx;
  color: #94a3b8;
  padding: 8rpx;
}

.modal-scroll {
  flex: 1;
  max-height: 60vh;
  padding: 24rpx 32rpx;
  box-sizing: border-box;
}

.form-item {
  margin-bottom: 20rpx;
}

.form-row-2 {
  display: flex;
  gap: 20rpx;
}

.flex-1 {
  flex: 1;
}

.form-label {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: #475569;
  margin-bottom: 8rpx;
}

.form-input {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
  padding: 14rpx 20rpx;
  font-size: 26rpx;
  color: #1e293b;
}

.section-divider {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 24rpx 0 16rpx;
}

.divider-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1e293b;
}

.add-item-link {
  font-size: 24rpx;
  color: #07c160;
  font-weight: 600;
}

.item-edit-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.item-edit-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16rpx;
  padding: 16rpx;
}

.item-edit-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.item-name-input {
  flex: 1;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8rpx;
  padding: 8rpx 14rpx;
  font-size: 26rpx;
}

.item-price-input {
  width: 140rpx;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8rpx;
  padding: 8rpx 14rpx;
  font-size: 26rpx;
  color: #e11d48;
  font-weight: 600;
}

.item-del-icon {
  font-size: 28rpx;
  padding: 8rpx;
}

.item-edit-row-sub {
  display: flex;
  gap: 10rpx;
  margin-bottom: 12rpx;
}

.item-sub-input {
  flex: 1;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8rpx;
  padding: 6rpx 12rpx;
  font-size: 22rpx;
}

.item-sub-input.spec {
  width: 130rpx;
  flex: none;
}

.item-sub-input.qty {
  width: 80rpx;
  flex: none;
}

.item-sync-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10rpx;
  border-top: 1px dashed #e2e8f0;
}

.checkbox-label {
  display: flex;
  align-items: center;
}

.checkbox-text {
  font-size: 22rpx;
  color: #10b981;
  font-weight: 600;
}

.pantry-options {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.cat-picker-tag {
  background: #d1fae5;
  color: #065f46;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.shelf-hint {
  font-size: 20rpx;
  color: #64748b;
}

.modal-footer {
  display: flex;
  padding: 24rpx 32rpx;
  border-top: 1px solid #f1f5f9;
  gap: 20rpx;
}

.btn-cancel {
  flex: 1;
  background: #f1f5f9;
  color: #64748b;
  font-size: 28rpx;
  border-radius: 16rpx;
}

.btn-confirm {
  flex: 2;
  background: #07c160;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 16rpx;
}
</style>
