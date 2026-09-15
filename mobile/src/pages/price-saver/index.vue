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
<<<<<<< HEAD
        <view class="receipt-card" v-for="r in receipts" :key="r.id" @click="openReceiptTicket(r)">
=======
        <view class="receipt-card" v-for="r in receipts" :key="r.id">
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
              <text class="rc-ticket-btn" @click.stop="openReceiptTicket(r)">🧾 电子小票</text>
              <text class="rc-edit-btn" @click.stop="editReceiptItem(r)">✏️ 编辑</text>
              <text class="rc-del-btn" @click.stop="deleteReceiptItem(r.id)">🗑️ 删除</text>
=======
              <text class="rc-edit-btn" @click="editReceiptItem(r)">✏️ 编辑</text>
              <text class="rc-del-btn" @click="deleteReceiptItem(r.id)">🗑️ 删除</text>
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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

<<<<<<< HEAD
    <!-- 商超电子小票风格弹窗 -->
    <view class="ticket-modal-mask" v-if="showTicketModal" @click.self="showTicketModal = false">
      <view class="ticket-modal-wrapper">
        <!-- Floating Close Button -->
        <view class="ticket-floating-close" @click="showTicketModal = false">✕</view>

        <!-- Paper Receipt -->
        <view class="paper-receipt">
          <!-- Sawtooth Top Edge -->
          <view class="sawtooth-edge top-sawtooth"></view>

          <!-- Receipt Content Body -->
          <scroll-view scroll-y class="receipt-inner-scroll">
            <!-- Store Header -->
            <view class="receipt-brand-section">
              <text class="receipt-brand-badge">🧾 电子小票明细</text>
              <text class="receipt-store-title">{{ activeTicket?.storeName || '商超小票' }}</text>
              <text class="receipt-welcome-text">*** 欢迎惠顾 · 凭证已归档 ***</text>
            </view>

            <view class="dashed-divider"></view>

            <!-- Metadata Details -->
            <view class="receipt-meta-grid">
              <view class="meta-row">
                <text class="meta-lbl">流水单号：</text>
                <text class="meta-val mono">RCP-{{ String(activeTicket?.id || 0).padStart(6, '0') }}</text>
              </view>
              <view class="meta-row">
                <text class="meta-lbl">交易日期：</text>
                <text class="meta-val mono">{{ activeTicket?.purchaseDate }}</text>
              </view>
              <view class="meta-row">
                <text class="meta-lbl">记账成员：</text>
                <text class="meta-val">{{ activeTicket?.user?.nickname || '家庭管家' }}</text>
              </view>
              <view class="meta-row" v-if="activeTicket?.remark">
                <text class="meta-lbl">备 注：</text>
                <text class="meta-val">{{ activeTicket?.remark }}</text>
              </view>
            </view>

            <view class="dashed-divider"></view>

            <!-- Table Header -->
            <view class="receipt-table-header">
              <text class="col-head-name">品名 / 明细</text>
              <view class="col-head-calc">
                <text class="th-price">单价</text>
                <text class="th-qty">数量</text>
                <text class="th-amount">金额</text>
              </view>
            </view>

            <view class="dotted-divider"></view>

            <!-- Items List (紧凑排布：类别 规格 比价名 保质期 排一行) -->
            <view class="receipt-items-table">
              <view class="receipt-item-block" v-for="(it, idx) in activeTicket?.items || []" :key="idx">
                <view class="item-main-line">
                  <view class="item-name-group">
                    <text class="row-num">{{ idx + 1 }}.</text>
                    <text class="item-text">{{ it.name }}</text>
                  </view>
                  <view class="item-calc-group">
                    <text class="col-unit-price mono">¥{{ it.unitPrice || it.actualPrice }}</text>
                    <text class="col-qty mono">x{{ it.quantity || 1 }}</text>
                    <text class="col-subtotal mono bold">¥{{ it.actualPrice }}</text>
                  </view>
                </view>

                <!-- 类别、规格、比价名、保质期 排在同一行 -->
                <view class="item-tags-inline">
                  <text class="tag-chip cat">
                    {{ getCategoryLabel(it.pantryItems?.[0]?.category || inferCategory(it.name).pantryCategory) }}
                  </text>
                  <text class="tag-chip spec" v-if="it.spec">规格: {{ it.spec }}</text>
                  <text class="tag-chip std" v-if="it.standardName && it.standardName !== it.name">比价: {{ it.standardName }}</text>
                  <text class="tag-chip shelf" v-if="it.isSyncedToPantry || it.pantryItems?.length > 0">
                    保质期: {{ it.pantryItems?.[0]?.shelfLifeDays || inferCategory(it.name).shelfLifeDays }}天
                  </text>
                </view>
              </view>
            </view>

            <view class="dashed-divider"></view>

            <!-- Summary Totals (实付合计下面无多余元素) -->
            <view class="receipt-total-section">
              <view class="total-line">
                <text class="total-lbl">商品品项数：</text>
                <text class="total-val mono">{{ activeTicket?.items?.length || 0 }} 种</text>
              </view>
              <view class="total-line grand-total">
                <text class="grand-lbl">实付合计 TOTAL：</text>
                <view class="grand-val mono">
                  <text class="currency-sym">¥</text>
                  <text class="grand-num">{{ activeTicket?.totalAmount }}</text>
                </view>
              </view>
            </view>
          </scroll-view>

          <!-- Sawtooth Bottom Edge -->
          <view class="sawtooth-edge bottom-sawtooth"></view>
        </view>

        <!-- Ticket Action Buttons -->
        <view class="ticket-action-bar">
          <button class="ticket-btn edit" @click="editReceiptItem(activeTicket)">
            <text class="btn-icon">✏️</text>
            <text class="btn-text">编辑小票</text>
          </button>
          <button class="ticket-btn delete" @click="handleDeleteFromTicket(activeTicket.id)">
            <text class="btn-icon">🗑️</text>
            <text class="btn-text">删除</text>
          </button>
          <button class="ticket-btn close" @click="showTicketModal = false">
            <text class="btn-text">✕ 关闭</text>
          </button>
        </view>
      </view>
    </view>

    <!-- OCR Edit & Confirm Drawer Modal (紧凑卡片排布) -->
=======
    <!-- OCR Edit & Confirm Drawer Modal -->
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
    <view class="modal-mask" v-if="showOcrDrawer">
      <view class="modal-box">
        <view class="modal-header">
          <text class="modal-title">{{ isEditing ? '✏️ 编辑小票与商品明细' : (isManual ? '✍️ 手动录入小票' : '🧾 核对小票识别明细') }}</text>
          <text class="modal-close" @click="showOcrDrawer = false">✕</text>
        </view>

        <scroll-view scroll-y class="modal-scroll">
<<<<<<< HEAD
          <!-- Store Name -->
          <view class="form-group">
            <text class="field-label required">商超 / 店铺名称</text>
            <input class="form-input" v-model="ocrForm.storeName" placeholder="如：盒马鲜生、山姆会员店、永辉超市" />
          </view>

          <!-- Date & Total -->
          <view class="form-row-2">
            <view class="form-group flex-1">
              <text class="field-label required">购买日期</text>
              <input class="form-input" v-model="ocrForm.purchaseDate" placeholder="YYYY-MM-DD" />
            </view>
            <view class="form-group flex-1">
              <text class="field-label required">实付总金额 (¥)</text>
              <input class="form-input price-highlight" v-model="ocrForm.totalAmount" type="digit" placeholder="¥ 0.00" />
            </view>
          </view>

          <!-- Section Divider with Add Item -->
          <view class="section-divider">
            <view class="divider-left">
              <text class="divider-title">商品明细</text>
              <text class="divider-count">({{ ocrForm.items.length }} 件)</text>
            </view>
            <button class="add-item-btn" @click="addManualItem">+ 添加一件商品</button>
          </view>

          <!-- Item Edit Cards List -->
          <view class="item-edit-list">
            <view class="item-edit-card" v-for="(it, idx) in ocrForm.items" :key="idx">
              <!-- Card Header -->
              <view class="card-top-bar">
                <view class="item-badge-group">
                  <text class="item-idx-badge">#{{ idx + 1 }}</text>
                  <text class="item-cat-badge">{{ getCategoryLabel(it.pantryCategory) }}</text>
                </view>
                <text class="card-del-btn" @click="removeOcrItem(idx)" v-if="ocrForm.items.length > 1">🗑️ 移除</text>
              </view>

              <!-- Row 1: 商品名称 & 实付金额 (明确 Label 提示) -->
              <view class="form-row-2">
                <view class="form-group flex-2">
                  <text class="field-label required">商品原名称</text>
                  <input
                    class="form-input item-name-field"
                    v-model="it.name"
                    placeholder="如：五花肉、鲜鸡蛋、纯牛奶、菠菜"
                    @input="onItemNameInput(it)"
                    @blur="onItemNameBlur(it)"
                  />
                </view>
                <view class="form-group flex-1">
                  <text class="field-label required">实付金额 (¥)</text>
                  <input
                    class="form-input price-field"
                    v-model="it.actualPrice"
                    type="digit"
                    placeholder="0.00"
                  />
                </view>
              </view>

              <!-- Row 2: 比价标准名、规格、数量、单价 -->
              <view class="form-grid-4">
                <view class="form-group">
                  <text class="field-label">标准品名(比价)</text>
                  <input class="form-input sub-field" v-model="it.standardName" placeholder="如 五花肉" />
                </view>
                <view class="form-group">
                  <text class="field-label">规格 / 单位</text>
                  <input class="form-input sub-field" v-model="it.spec" placeholder="如 500g/盒" />
                </view>
                <view class="form-group">
                  <text class="field-label">购买数量</text>
                  <input class="form-input sub-field" v-model="it.quantity" type="digit" placeholder="1" />
                </view>
                <view class="form-group">
                  <text class="field-label">单价 (¥)</text>
                  <input class="form-input sub-field" v-model="it.unitPrice" type="digit" placeholder="单价" />
                </view>
              </view>

              <!-- Row 3: 食材库与保质期管理（食材分类和保质期排一行） -->
              <view class="item-sync-box">
                <view class="sync-switch-row" @click="it.syncToPantry = !it.syncToPantry">
                  <switch
                    :checked="it.syncToPantry"
                    color="#07c160"
                    style="transform: scale(0.7);"
                    @change="(e: any) => it.syncToPantry = e.detail.value"
                  />
                  <text class="sync-switch-label">同步至食材库进行保质期管理</text>
                </view>

                <!-- 食材分类 和 保质期 排在同一行 -->
                <view class="sync-inline-row" v-if="it.syncToPantry">
                  <!-- 食材类别 -->
                  <view class="inline-field flex-1">
                    <text class="field-label">食材分类</text>
                    <picker
                      :range="categoryOptions"
                      range-key="label"
                      @change="(e: any) => onCategoryChange(it, e.detail.value)"
                    >
                      <view class="cat-select-btn">
                        {{ getCategoryLabel(it.pantryCategory) }} ▾
                      </view>
                    </picker>
                  </view>

                  <!-- 保质期天数 -->
                  <view class="inline-field flex-1">
                    <text class="field-label">保质期 (天)</text>
                    <view class="days-input-wrap">
                      <input
                        class="days-input"
                        type="number"
                        v-model="it.shelfLifeDays"
                        placeholder="天数"
                      />
                      <text class="days-unit-text">天</text>
                    </view>
                  </view>
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
<<<<<<< HEAD
import FHTabbar from "../../components/FHTabbar.vue";
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
import { api } from "../../utils/api";

const currentTab = ref<"compare" | "receipts">("compare");
const searchKeyword = ref("");
const searching = ref(false);
const compareResult = ref<any>(null);
const popularKeywords = ref<string[]>(["纯牛奶", "鸡蛋", "五花肉", "西红柿", "大米", "食用油"]);

const receipts = ref<any[]>([]);
const receiptsLoading = ref(false);

<<<<<<< HEAD
// 模拟纸质小票弹窗
const showTicketModal = ref(false);
const activeTicket = ref<any>(null);

// 录入/编辑抽屉
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
const showOcrDrawer = ref(false);
const saving = ref(false);
const isEditing = ref(false);
const isManual = ref(false);
const editingId = ref<number | null>(null);

const categoryOptions = [
<<<<<<< HEAD
  { key: "vegetable", label: "🥬 蔬菜类" },
  { key: "meat", label: "🥩 肉禽类" },
  { key: "seafood", label: "🐟 水产类" },
  { key: "dairy", label: "🥚 蛋奶类" },
  { key: "fruit", label: "🍎 水果类" },
  { key: "seasoning", label: "🧂 调味类" },
  { key: "staple", label: "🍚 粮油主食" },
  { key: "other", label: "📦 其他" },
=======
  { key: "vegetable", label: "蔬菜类" },
  { key: "meat", label: "肉禽类" },
  { key: "seafood", label: "水产类" },
  { key: "dairy", label: "蛋奶类" },
  { key: "fruit", label: "水果类" },
  { key: "seasoning", label: "调料类" },
  { key: "staple", label: "粮油主食" },
  { key: "other", label: "其他" },
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
];

function getCategoryLabel(key: string) {
  const f = categoryOptions.find((c) => c.key === key);
<<<<<<< HEAD
  return f ? f.label : "🥬 蔬菜类";
}

function onCategoryChange(item: any, idx: number) {
  if (categoryOptions[idx]) {
    item.pantryCategory = categoryOptions[idx].key;
  }
}

// ── 智能品名推导食材分类与保质期天数 ──────────────────────────────
function inferPantryCategoryAndShelfLife(name: string): { isIngredient: boolean; pantryCategory: string; shelfLifeDays: number } {
  const n = (name || "").trim().toLowerCase();
  if (!n) {
    return { isIngredient: true, pantryCategory: "vegetable", shelfLifeDays: 5 };
  }

  // 1. 非食材/日用百货
  if (/纸|巾|洗发|沐浴|牙膏|牙刷|洗衣|洗洁|香皂|清洁|电池|垃圾袋|塑料袋|保鲜袋|拖把|抹布|洗碗|工具/.test(n)) {
    return { isIngredient: false, pantryCategory: "other", shelfLifeDays: 365 };
  }

  // 2. 蔬菜类（叶菜3天，其他果蔬7天）
  if (/菜|西红柿|番茄|黄瓜|苦瓜|丝瓜|南瓜|冬瓜|玉米|土豆|洋葱|莲藕|生菜|油麦|油菜|白菜|菠菜|芹菜|西兰花|花菜|胡萝卜|萝卜|辣椒|青椒|尖椒|红椒|青豆|毛豆|四季豆|荷兰豆|豆角|扁豆|茄子|香菇|蘑菇|金针菇|菌|木耳|竹笋|芦笋|豆腐|豆皮|豆芽|海带|紫菜/.test(n)) {
    const isLeaf = /菜|菠菜|生菜|油麦|油菜|白菜/.test(n);
    return { isIngredient: true, pantryCategory: "vegetable", shelfLifeDays: isLeaf ? 3 : 7 };
  }

  // 3. 蛋奶类（蛋30天，奶7天；烘焙点心归主食）
  if (/蛋|奶|酸奶|奶酪|乳|芝士|黄油|奶油/.test(n)) {
    if (/蛋卷|蛋糕|蛋挞|点心|饼干/.test(n)) {
      return { isIngredient: true, pantryCategory: "staple", shelfLifeDays: 14 };
    }
    const isEgg = /蛋/.test(n);
    return { isIngredient: true, pantryCategory: "dairy", shelfLifeDays: isEgg ? 30 : 7 };
  }

  // 4. 水产海鲜（3天）
  if (/鱼|虾|蟹|贝|蛤|蚝|鱿|鲍|海鲜|三文鱼|鳕鱼|带鱼|鲈鱼|鲫鱼|黄鱼|秋刀鱼|墨鱼|皮皮虾|基围虾|生蚝|花甲|扇贝/.test(n)) {
    return { isIngredient: true, pantryCategory: "seafood", shelfLifeDays: 3 };
  }

  // 5. 肉禽类（5天）
  if (/肉|牛|羊|猪|鸡|鸭|鹅|排骨|龙骨|酥肉|火腿|培根|香肠|腊肉|肉丸|肉丝|肉馅|肉片|肉块|肉丁|卤肉|酱肉|烧肉|肘子|猪头|肥肠|鸭掌|鸡翅|鸡爪|牛腱|牛排|羊排|羊腿/.test(n)) {
    return { isIngredient: true, pantryCategory: "meat", shelfLifeDays: 5 };
  }

  // 6. 水果类（7天）
  if (/苹果|香蕉|梨|橘|橙|西瓜|葡萄|桃|草莓|蓝莓|芒果|柠檬|猕猴桃|荔枝|龙眼|柚|樱桃|哈密瓜|菠萝|木瓜|火龙果|水果|椰子|榴莲|杨梅|枇杷/.test(n)) {
    return { isIngredient: true, pantryCategory: "fruit", shelfLifeDays: 7 };
  }

  // 7. 调料与葱姜蒜（葱姜蒜14天，干调料180天）
  if (/盐|糖|酱油|生抽|老抽|料酒|香醋|陈醋|白醋|蚝油|豆瓣|芝麻油|老姜|生姜|姜|蒜|蒜仔|大蒜|香葱|大葱|小葱|胡椒|花椒|八角|桂皮|咖喱|鸡精|味精|十三香/.test(n)) {
    const isAlliums = /姜|蒜|葱/.test(n);
    return { isIngredient: true, pantryCategory: "seasoning", shelfLifeDays: isAlliums ? 14 : 180 };
  }

  // 8. 粮油主食面点烘焙干货（生鲜面点5天，粮油干货90天）
  if (/米|面|粉|麦|油|馒头|包子|水饺|饺子|烧麦|手抓饼|饼|油条|面包|吐司|蛋糕|蛋挞|芝麻球|年糕|花生|瓜子|坚果|核桃|腰果|挂面|意面|粉丝|米线|点心|饼干/.test(n)) {
    const isFresh = /馒头|包子|烧麦|手抓饼|面包|蛋糕|蛋挞|芝麻球/.test(n);
    return { isIngredient: true, pantryCategory: "staple", shelfLifeDays: isFresh ? 5 : 90 };
  }

  return { isIngredient: true, pantryCategory: "vegetable", shelfLifeDays: 5 };
}

function inferCategory(name: string) {
  return inferPantryCategoryAndShelfLife(name);
}

// 动态输入品名时自动推导类别和保质期
function onItemNameInput(it: any) {
  if (!it.name) return;
  const inf = inferPantryCategoryAndShelfLife(it.name);
  if (!it.standardName || it.standardName === it.name.slice(0, -1)) {
    it.standardName = it.name;
  }
  it.pantryCategory = inf.pantryCategory;
  it.shelfLifeDays = inf.shelfLifeDays;
  it.syncToPantry = inf.isIngredient;
}

function onItemNameBlur(it: any) {
  if (!it.name) return;
  const inf = inferPantryCategoryAndShelfLife(it.name);
  if (!it.standardName) {
    it.standardName = it.name;
  }
  if (!it.pantryCategory || it.pantryCategory === "vegetable") {
    it.pantryCategory = inf.pantryCategory;
    it.shelfLifeDays = inf.shelfLifeDays;
  }
=======
  return f ? f.label : "蔬菜类";
}

function onCategoryChange(item: any, idx: number) {
  item.pantryCategory = categoryOptions[idx].key;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

const ocrForm = ref<any>({
  storeName: "",
  purchaseDate: "",
  totalAmount: "",
  items: [],
});

<<<<<<< HEAD
// 打开模拟纸质小票
function openReceiptTicket(r: any) {
  activeTicket.value = r;
  showTicketModal.value = true;
}

// 从小票弹窗中删除
function handleDeleteFromTicket(id: number) {
  deleteReceiptItem(id);
}

=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
      // 如果正在预览的小票被更新了，同步更新 activeTicket
      if (activeTicket.value) {
        const found = receipts.value.find((x) => x.id === activeTicket.value.id);
        if (found) {
          activeTicket.value = found;
        }
      }
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
            items: (d.items || []).map((it: any) => {
              const inf = inferPantryCategoryAndShelfLife(it.name || it.standardName || "");
              return {
                name: it.name || "",
                standardName: it.standardName || it.name || "",
                spec: it.spec || "",
                quantity: it.quantity || "1",
                unitPrice: it.unitPrice || it.actualPrice || "0",
                actualPrice: it.actualPrice || "0",
                discountType: it.discountType || "无",
                unitCost: it.unitCost || "",
                syncToPantry: it.isIngredient !== undefined ? !!it.isIngredient : inf.isIngredient,
                pantryCategory: it.pantryCategory || inf.pantryCategory,
                shelfLifeDays: it.shelfLifeDays || inf.shelfLifeDays,
              };
            }),
          };
          showTicketModal.value = false;
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
        shelfLifeDays: 5,
      },
    ],
  };
  showTicketModal.value = false;
=======
        shelfLifeDays: 3,
      },
    ],
  };
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  showOcrDrawer.value = true;
}

function editReceiptItem(r: any) {
<<<<<<< HEAD
  if (!r) return;
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  isEditing.value = true;
  isManual.value = false;
  editingId.value = r.id;
  ocrForm.value = {
    storeName: r.storeName || "",
    purchaseDate: r.purchaseDate || "",
    totalAmount: r.totalAmount || "",
    imageUrl: r.imageUrl || null,
<<<<<<< HEAD
    items: (r.items || []).map((it: any) => {
      const pantry = it.pantryItems?.[0];
      const inf = inferPantryCategoryAndShelfLife(it.name || it.standardName || "");
      return {
        id: it.id,
        name: it.name || "",
        standardName: it.standardName || it.name || "",
        spec: it.spec || "",
        quantity: it.quantity || "1",
        unitPrice: it.unitPrice || it.actualPrice || "",
        actualPrice: it.actualPrice || "",
        discountType: it.discountType || "无",
        unitCost: it.unitCost || "",
        syncToPantry: it.isSyncedToPantry !== undefined ? !!it.isSyncedToPantry : (pantry ? true : inf.isIngredient),
        pantryCategory: pantry?.category || it.pantryCategory || inf.pantryCategory,
        shelfLifeDays: pantry?.shelfLifeDays || it.shelfLifeDays || inf.shelfLifeDays,
      };
    }),
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  };
  if (ocrForm.value.items.length === 0) {
    addManualItem();
  }
<<<<<<< HEAD
  showTicketModal.value = false;
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
    shelfLifeDays: 5,
=======
    shelfLifeDays: 3,
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
      await loadReceipts();
=======
      loadReceipts();
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
            if (activeTicket.value && activeTicket.value.id === id) {
              showTicketModal.value = false;
              activeTicket.value = null;
            }
            loadReceipts();
          } else {
            uni.showToast({ title: res.msg || "删除失败", icon: "none" });
=======
            loadReceipts();
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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

<<<<<<< HEAD
.rc-ticket-pill {
  font-size: 20rpx;
  color: #059669;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 20rpx;
  padding: 2rpx 12rpx;
  margin-left: 8rpx;
}

.rc-ticket-btn {
  color: #059669;
  font-size: 24rpx;
  font-weight: 600;
  background: #ecfdf5;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
  border: 1px solid #a7f3d0;
}

.rc-edit-btn {
  color: #2563eb;
  font-size: 24rpx;
  font-weight: 600;
  background: #eff6ff;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
  border: 1px solid #bfdbfe;
}

.rc-del-btn {
  color: #ef4444;
  font-size: 24rpx;
  font-weight: 600;
  background: #fef2f2;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
  border: 1px solid #fecaca;
=======
.rc-edit-btn {
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 600;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
  background: #e8f8f0;
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.receipts-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.receipt-card {
  background: #ffffff;
<<<<<<< HEAD
  border-radius: 24rpx;
  padding: 24rpx 28rpx;
  box-shadow: 0 4rpx 18rpx rgba(0, 0, 0, 0.05);
  border: 1px solid #f1f5f9;
  transition: transform 0.15s ease;
}

.receipt-card:active {
  transform: scale(0.99);
=======
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
  font-size: 34rpx;
=======
  font-size: 32rpx;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  font-weight: 800;
  color: #e11d48;
}

.rc-meta {
  display: flex;
  align-items: center;
  font-size: 24rpx;
  color: #94a3b8;
<<<<<<< HEAD
  gap: 20rpx;
  margin-bottom: 16rpx;
}

=======
  gap: 24rpx;
  margin-bottom: 16rpx;
}

.rc-del-btn {
  margin-left: auto;
  color: #ef4444;
  font-size: 22rpx;
}

>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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

<<<<<<< HEAD
/* ═════════════════════════════════════════════════════════════
   模拟纸质小票风格弹窗 (Simulated Paper Receipt Modal)
══════════════════════════════════════════════════════════════ */
.ticket-modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  backdrop-filter: blur(4px);
  padding: 30rpx 20rpx;
  box-sizing: border-box;
}

.ticket-modal-wrapper {
  width: 100%;
  max-width: 680rpx;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  position: relative;
}

.ticket-floating-close {
  position: absolute;
  top: -40rpx;
  right: 0;
  width: 56rpx;
  height: 56rpx;
  background: rgba(255, 255, 255, 0.85);
  color: #1e293b;
  font-size: 32rpx;
  font-weight: 700;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.2);
  z-index: 10;
}

.paper-receipt {
  background: #fffefb;
  border-radius: 8rpx;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.sawtooth-edge {
  width: 100%;
  height: 16rpx;
  background-color: transparent;
  flex-shrink: 0;
  position: relative;
  z-index: 3;
}

.sawtooth-edge.top-sawtooth {
  background: radial-gradient(circle at 10rpx 0rpx, transparent 8rpx, #fffefb 9rpx);
  background-size: 20rpx 16rpx;
  background-repeat: repeat-x;
}

.sawtooth-edge.bottom-sawtooth {
  background: radial-gradient(circle at 10rpx 16rpx, transparent 8rpx, #fffefb 9rpx);
  background-size: 20rpx 16rpx;
  background-repeat: repeat-x;
}

.receipt-inner-scroll {
  max-height: 64vh;
  padding: 16rpx 28rpx;
  box-sizing: border-box;
}

.receipt-brand-section {
  text-align: center;
  padding: 12rpx 0 8rpx;
}

.receipt-brand-badge {
  display: inline-block;
  font-size: 20rpx;
  color: #059669;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  font-weight: 600;
  margin-bottom: 8rpx;
}

.receipt-store-title {
  display: block;
  font-size: 40rpx;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: 1rpx;
  margin-bottom: 4rpx;
}

.receipt-welcome-text {
  display: block;
  font-size: 20rpx;
  color: #64748b;
  letter-spacing: 2rpx;
}

.dashed-divider {
  width: 100%;
  height: 0;
  border-bottom: 2rpx dashed #94a3b8;
  margin: 16rpx 0;
}

.dotted-divider {
  width: 100%;
  height: 0;
  border-bottom: 2rpx dotted #cbd5e1;
  margin: 10rpx 0;
}

.receipt-meta-grid {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: 22rpx;
  line-height: 1.4;
}

.meta-lbl {
  color: #64748b;
}

.meta-val {
  color: #1e293b;
  font-weight: 600;
}

.mono {
  font-family: 'SF Mono', Consolas, Menlo, Monaco, monospace;
}

.bold {
  font-weight: 700;
}

.receipt-table-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 22rpx;
  font-weight: 700;
  color: #475569;
  padding: 6rpx 0;
}

.col-head-name {
  font-size: 22rpx;
}

.col-head-calc {
  display: flex;
  gap: 16rpx;
  font-size: 22rpx;
}

.th-price { width: 90rpx; text-align: right; }
.th-qty { width: 70rpx; text-align: center; }
.th-amount { width: 90rpx; text-align: right; }

.receipt-items-table {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.receipt-item-block {
  display: flex;
  flex-direction: column;
  padding: 8rpx 0;
  border-bottom: 1px dashed #f1f5f9;
}

.item-main-line {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  width: 100%;
}

.item-name-group {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
  flex: 1;
  margin-right: 16rpx;
}

.row-num {
  font-size: 22rpx;
  color: #94a3b8;
  font-weight: 600;
}

.item-text {
  font-size: 26rpx;
  font-weight: 700;
  color: #0f172a;
}

.item-calc-group {
  display: flex;
  align-items: baseline;
  gap: 16rpx;
  flex-shrink: 0;
}

.col-unit-price {
  width: 90rpx;
  text-align: right;
  font-size: 22rpx;
  color: #64748b;
}

.col-qty {
  width: 70rpx;
  text-align: center;
  font-size: 22rpx;
  color: #64748b;
}

.col-subtotal {
  width: 90rpx;
  text-align: right;
  font-size: 24rpx;
  color: #0f172a;
}

.item-tags-inline {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 4rpx;
}

.tag-chip {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  background: #f1f5f9;
  color: #475569;
  line-height: 1.3;
}

.tag-chip.cat {
  background: #ecfdf5;
  color: #059669;
  font-weight: 600;
  border: 1px solid #d1fae5;
}

.tag-chip.spec {
  color: #64748b;
}

.tag-chip.std {
  color: #0284c7;
  background: #f0f9ff;
}

.tag-chip.shelf {
  color: #047857;
  background: #f0fdf4;
  font-weight: 600;
}

.receipt-total-section {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding-bottom: 28rpx;
}

.total-line {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.total-lbl {
  font-size: 24rpx;
  color: #64748b;
}

.total-val {
  font-size: 26rpx;
  font-weight: 600;
  color: #1e293b;
}

.grand-total {
  margin-top: 6rpx;
}

.grand-lbl {
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
}

.grand-val {
  display: flex;
  align-items: baseline;
  color: #e11d48;
}

.currency-sym {
  font-size: 26rpx;
  font-weight: 800;
  margin-right: 2rpx;
}

.grand-num {
  font-size: 42rpx;
  font-weight: 900;
  letter-spacing: -1rpx;
}

/* Modal Bottom Action Bar */
.ticket-action-bar {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.ticket-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  height: 80rpx;
  border-radius: 20rpx;
  font-size: 26rpx;
  font-weight: 600;
  border: none;
  white-space: nowrap;
  padding: 0 16rpx;
}

.ticket-btn.edit {
  flex: 1.8;
  background: #07c160;
  color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(7, 193, 96, 0.3);
}

.ticket-btn.delete {
  flex: 1;
  background: #fef2f2;
  color: #ef4444;
  border: 1px solid #fecaca;
}

.ticket-btn.close {
  flex: 1;
  background: rgba(255, 255, 255, 0.95);
  color: #475569;
}

/* ═════════════════════════════════════════════════════════════
   录入与编辑抽屉 (OCR Edit Drawer & Card Forms)
══════════════════════════════════════════════════════════════ */
=======
/* Modal Drawer */
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
  max-height: 88vh;
=======
  max-height: 85vh;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
<<<<<<< HEAD
  max-height: 65vh;
=======
  max-height: 60vh;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  padding: 24rpx 32rpx;
  box-sizing: border-box;
}

<<<<<<< HEAD
.form-group {
  margin-bottom: 14rpx;
=======
.form-item {
  margin-bottom: 20rpx;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.form-row-2 {
  display: flex;
<<<<<<< HEAD
  gap: 16rpx;
}

.form-grid-4 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12rpx;
  margin-top: 10rpx;
=======
  gap: 20rpx;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.flex-1 {
  flex: 1;
}

<<<<<<< HEAD
.flex-2 {
  flex: 2;
}

.field-label {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  color: #475569;
  margin-bottom: 6rpx;
}

.field-label.required::after {
  content: " *";
  color: #ef4444;
=======
.form-label {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: #475569;
  margin-bottom: 8rpx;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.form-input {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
<<<<<<< HEAD
  padding: 12rpx 16rpx;
  font-size: 25rpx;
  color: #1e293b;
  box-sizing: border-box;
  width: 100%;
}

.price-highlight {
  color: #e11d48;
  font-weight: 700;
  font-size: 28rpx;
=======
  padding: 14rpx 20rpx;
  font-size: 26rpx;
  color: #1e293b;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.section-divider {
  display: flex;
  justify-content: space-between;
  align-items: center;
<<<<<<< HEAD
  margin: 20rpx 0 14rpx;
  padding-bottom: 10rpx;
  border-bottom: 2rpx dashed #e2e8f0;
}

.divider-left {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
=======
  margin: 24rpx 0 16rpx;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.divider-title {
  font-size: 28rpx;
<<<<<<< HEAD
  font-weight: 800;
  color: #0f172a;
}

.divider-count {
  font-size: 22rpx;
  color: #64748b;
}

.add-item-btn {
  font-size: 22rpx;
  color: #ffffff;
  background: #07c160;
  font-weight: 600;
  padding: 8rpx 20rpx;
  border-radius: 30rpx;
  border: none;
  line-height: normal;
=======
  font-weight: 700;
  color: #1e293b;
}

.add-item-link {
  font-size: 24rpx;
  color: #07c160;
  font-weight: 600;
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
}

.item-edit-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.item-edit-card {
<<<<<<< HEAD
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 16rpx;
  padding: 18rpx 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
}

.card-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10rpx;
  padding-bottom: 8rpx;
  border-bottom: 1px solid #f1f5f9;
}

.item-badge-group {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.item-idx-badge {
  background: #e2e8f0;
  color: #334155;
  font-size: 20rpx;
  font-weight: 700;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
}

.item-cat-badge {
  background: #ecfdf5;
  color: #059669;
  border: 1px solid #a7f3d0;
  font-size: 20rpx;
  font-weight: 600;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
}

.card-del-btn {
  font-size: 20rpx;
  color: #ef4444;
  font-weight: 600;
  padding: 2rpx 10rpx;
  background: #fef2f2;
  border-radius: 8rpx;
}

.item-name-field {
  background: #ffffff;
  border-color: #94a3b8;
  font-weight: 600;
}

.price-field {
  background: #ffffff;
  border-color: #94a3b8;
  color: #e11d48;
  font-weight: 700;
}

.sub-field {
  background: #ffffff;
  font-size: 23rpx;
}

.item-sync-box {
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1px dashed #e2e8f0;
}

.sync-switch-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.sync-switch-label {
  font-size: 22rpx;
  color: #059669;
  font-weight: 600;
}

.sync-inline-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 10rpx;
  padding: 10rpx 14rpx;
  background: #f8fafc;
  border-radius: 12rpx;
}

.inline-field {
  display: flex;
  flex-direction: column;
}

.cat-select-btn {
  background: #ffffff;
  border: 1px solid #059669;
  color: #059669;
  font-size: 22rpx;
  font-weight: 600;
  padding: 8rpx 16rpx;
  border-radius: 10rpx;
}

.days-input-wrap {
  display: flex;
  align-items: center;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10rpx;
  padding: 6rpx 14rpx;
}

.days-input {
  width: 80rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: #0f172a;
  text-align: center;
}

.days-unit-text {
  font-size: 22rpx;
  color: #64748b;
  margin-left: 4rpx;
=======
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
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
