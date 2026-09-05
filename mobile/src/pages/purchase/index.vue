<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" :show-back="true" @add="openAddDialog" />

    <scroll-view scroll-y class="content-scroll">
      <view class="plan-list">
        <view v-for="plan in plans" :key="plan.id" class="plan-card">
          <view class="plan-header" @click="toggleExpand(plan)">
            <view class="header-left" style="display: flex; flex-direction: column; align-items: flex-start; gap: 8rpx; flex: 1; min-width: 0;">
              <view style="display: flex; align-items: center; gap: 12rpx; width: 100%;">
                <text class="plan-title" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 250rpx;">{{ plan.title }}</text>
                <view class="plan-status" :class="{ completed: plan.status === 1 }">
                  {{ plan.status === 1 ? '已完成' : '待办' }}
                </view>
                <tm-icon :name="plan._expanded ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="20" color="#9ca3af"></tm-icon>
              </view>
              <text style="font-size: 20rpx; color: #9ca3af;">创建时间: {{ formatPlanDate(plan.createdAt) }}</text>
            </view>
            
            <view class="operation-bar" v-if="plan.status === 0">
              <view class="circle-btn btn-done" @click.stop="openCompleteDialog(plan)">
                <text class="btn-emoji">🛍️</text>
              </view>
              <view class="circle-btn btn-edit" @click.stop="openEditDialog(plan)">
                <text class="btn-emoji">✏️</text>
              </view>
              <view class="circle-btn btn-delete" @click.stop="deletePlan(plan)">
                <text class="btn-emoji">🗑️</text>
              </view>
            </view>
            <view class="operation-bar" v-else>
               <view class="circle-btn btn-delete" @click.stop="deletePlan(plan)">
                <text class="btn-emoji">🗑️</text>
              </view>
            </view>
          </view>
          
          <view v-if="plan._expanded">
            <view class="plan-items">
              <view v-for="(item, idx) in parseItems(plan.items)" :key="idx" class="item-row">
                <text class="item-name">{{ item.name }}</text>
                <text class="item-qty">x{{ item.quantity }}</text>
                <text class="item-price">¥{{ item.estimatedPrice }}</text>
              </view>
            </view>
            
            <view class="plan-footer-completed" v-if="plan.status === 1">
              <text class="completed-text">共消费: ¥{{ plan.totalAmount }}</text>
            </view>
          </view>
        </view>
        <view v-if="plans.length === 0" class="empty-state">暂无采购计划</view>
      </view>
      
      <view style="height: 40rpx;"></view>
    </scroll-view>

    <!-- Add/Edit Modal -->
    <FHInputModal
      v-model:visible="showForm"
      :title="isEdit ? '修改采购计划' : '新增采购计划'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">计划名称</text>
        <input class="form-input" v-model="form.title" placeholder="如: 周末超市采购" />
      </view>
      <view class="form-group">
        <text class="form-label">采购清单</text>
        <!-- Column headers -->
        <view class="item-edit-headers">
          <text style="flex: 2;">名称</text>
          <text style="flex: 1;">数量</text>
          <text style="flex: 1.5;">单价预估</text>
          <text style="width: 60rpx;"></text>
        </view>
        <view class="item-edit-list">
          <view v-for="(item, idx) in form.items" :key="idx" class="item-edit-row">
            <input class="form-input item-input" v-model="item.name" placeholder="物品名称" />
            <input class="form-input qty-input" v-model="item.quantity" type="digit" placeholder="数量" />
            <input class="form-input price-input" v-model="item.estimatedPrice" type="digit" placeholder="预估单价" />
            <view class="remove-item-btn" @click="removeItem(idx)">✖</view>
          </view>
        </view>
        <view class="add-item-btn" @click="addItem">+ 添加物品</view>
      </view>
    </FHInputModal>

    <!-- Complete Modal -->
    <FHInputModal
      v-model:visible="showComplete"
      title="确认完成采购"
      @confirm="submitComplete"
    >
      <view class="complete-summary">
        <text>请核对「{{ completingPlan?.title }}」的实际消费</text>
      </view>
      
      <!-- List items to allow modifying actual prices -->
      <view class="form-group">
        <view class="item-edit-headers">
          <text style="flex: 2;">物品名称</text>
          <text style="flex: 1;">实际数量</text>
          <text style="flex: 1.5;">实际单价</text>
        </view>
        <view class="item-edit-list">
          <view v-for="(item, idx) in completeForm.items" :key="idx" class="item-edit-row">
            <view class="item-input" style="display: flex; align-items: center; padding: 0 12rpx; font-size: 28rpx; color: #374151;">
              {{ item.name }}
            </view>
            <input class="form-input qty-input" v-model="item.quantity" type="digit" placeholder="数量" @input="recalcTotalAmount" />
            <input class="form-input price-input" v-model="item.estimatedPrice" type="digit" placeholder="单价" @input="recalcTotalAmount" />
          </view>
        </view>
      </view>

      <view class="form-group">
        <text class="form-label">最终消费总金额（元）</text>
        <input class="form-input" v-model="completeForm.totalAmount" type="digit" placeholder="请输入实际花费金额" />
      </view>
      <view class="form-info">
        <text class="info-text">💡 确认后，系统将自动生成一条对应的“事件记录”和“日常支出记账”。</text>
      </view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { api } from '../../utils/api';
import FHHeader from '../../components/FHHeader.vue';
import FHInputModal from '../../components/FHInputModal.vue';
import FHTabbar from '../../components/FHTabbar.vue';

const plans = ref<any[]>([]);
const showForm = ref(false);
const isEdit = ref(false);
const editId = ref(0);

const form = ref({
  title: '日常采购',
  items: [] as any[]
});

const showComplete = ref(false);
const completingPlan = ref<any>(null);
const completeForm = ref({ totalAmount: "", items: [] as any[] });

function parseItems(itemsStr: string) {
  if (!itemsStr) return [];
  try {
    return JSON.parse(itemsStr);
  } catch {
    return [];
  }
}

async function loadPlans() {
  try {
    const res = await api.getPurchasePlans();
    if (res.code === 200) {
      plans.value = (res.data || []).map((p: any) => ({ ...p, _expanded: false }));
    }
  } catch {}
}

function toggleExpand(plan: any) {
  plan._expanded = !plan._expanded;
}

function openAddDialog() {
  isEdit.value = false;
  form.value = {
    title: '日常采购',
    items: [{ name: '', quantity: '1', estimatedPrice: '' }]
  };
  showForm.value = true;
}

function openEditDialog(plan: any) {
  isEdit.value = true;
  editId.value = plan.id;
  form.value = {
    title: plan.title,
    items: parseItems(plan.items)
  };
  showForm.value = true;
}

function addItem() {
  form.value.items.push({ name: '', quantity: '1', estimatedPrice: '' });
}

function removeItem(idx: number) {
  form.value.items.splice(idx, 1);
}

async function submitForm() {
  if (!form.value.title) {
    uni.showToast({ title: '请输入名称', icon: 'none' });
    return;
  }
  const cleanItems = form.value.items.filter(i => i.name.trim() !== '');
  if (cleanItems.length === 0) {
    uni.showToast({ title: '请至少添加一个物品', icon: 'none' });
    return;
  }

  try {
    if (isEdit.value) {
      await api.updatePurchasePlan(editId.value, { title: form.value.title, items: cleanItems });
    } else {
      await api.createPurchasePlan({ title: form.value.title, items: cleanItems });
    }
    uni.showToast({ title: '保存成功', icon: 'success' });
    showForm.value = false;
    loadPlans();
  } catch {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

function recalcTotalAmount() {
  let est = 0;
  completeForm.value.items.forEach((i: any) => {
    est += (parseFloat(i.estimatedPrice) || 0) * (parseFloat(i.quantity) || 1);
  });
  completeForm.value.totalAmount = est > 0 ? est.toFixed(2).replace(/\.00$/, '') : "";
}

function openCompleteDialog(plan: any) {
  completingPlan.value = plan;
  completeForm.value.items = JSON.parse(JSON.stringify(parseItems(plan.items)));
  recalcTotalAmount();
  showComplete.value = true;
}

async function submitComplete() {
  if (!completeForm.value.totalAmount) {
    uni.showToast({ title: '请输入最终消费金额', icon: 'none' });
    return;
  }

  try {
    await api.completePurchasePlan(completingPlan.value.id, { 
      totalAmount: completeForm.value.totalAmount,
      items: completeForm.value.items
    });
    uni.showToast({ title: '完成成功', icon: 'success' });
    showComplete.value = false;
    loadPlans();
  } catch {
    uni.showToast({ title: '完成失败', icon: 'none' });
  }
}

function deletePlan(plan: any) {
  uni.showModal({
    title: '确认删除',
    content: `确定要删除计划「${plan.title}」吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deletePurchasePlan(plan.id);
          uni.showToast({ title: '删除成功', icon: 'success' });
          loadPlans();
        } catch {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

function formatPlanDate(dateStr: string): string {
  if (!dateStr || dateStr === "CURRENT_TIMESTAMP") {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  try {
    let cleanStr = dateStr;
    if (cleanStr.includes(' ') && !cleanStr.includes('T')) {
      cleanStr = cleanStr.replace(' ', 'T');
    }
    const d = new Date(cleanStr);
    if (isNaN(d.getTime())) {
      const altDate = new Date(dateStr.replace(/-/g, '/'));
      if (isNaN(altDate.getTime())) {
        const fallback = new Date();
        return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
      }
      return `${altDate.getFullYear()}-${String(altDate.getMonth() + 1).padStart(2, '0')}-${String(altDate.getDate()).padStart(2, '0')}`;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  } catch {
    const fallback = new Date();
    return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
  }
}

onMounted(() => {
  loadPlans();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; }
.content-scroll { flex: 1; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.plan-list { display: flex; flex-direction: column; gap: 20rpx; }
.plan-card { background: #fff; border-radius: 24rpx; padding: 32rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.plan-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; padding-bottom: 20rpx; border-bottom: 2rpx solid #f9fafb; }
.header-left { display: flex; align-items: center; gap: 12rpx; }
.plan-title { font-size: 32rpx; font-weight: 700; color: #1f2937; }
.plan-status { font-size: 20rpx; padding: 4rpx 12rpx; border-radius: 8rpx; background: #fef3c7; color: #d97706; font-weight: 600; }
.plan-status.completed { background: #dcfce7; color: #16a34a; }

.operation-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-shrink: 0;
}
.circle-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 100%;
  border: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: 0.2s all;
  flex-shrink: 0;
}
.circle-btn:active {
  transform: scale(0.96);
}
.btn-done { background: #dcfce7; }
.btn-edit { background: #dbeafe; }
.btn-delete { background: #fee2e2; }
.btn-emoji { font-size: 26rpx; line-height: 1; margin-top: -2rpx; }

.plan-items { margin-bottom: 24rpx; display: flex; flex-direction: column; gap: 12rpx; }
.item-row { display: flex; justify-content: space-between; align-items: center; background: #f9fafb; padding: 16rpx 24rpx; border-radius: 16rpx; }
.item-name { font-size: 28rpx; color: #374151; font-weight: 500; flex: 1; }
.item-qty { font-size: 26rpx; color: #9ca3af; margin: 0 24rpx; }
.item-price { font-size: 26rpx; color: #3b82f6; font-weight: 600; width: 120rpx; text-align: right; }

.plan-footer-completed { padding-top: 16rpx; border-top: 2rpx dashed #f3f4f6; text-align: right; }
.completed-text { font-size: 26rpx; font-weight: 700; color: #10b981; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }

.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }

.item-edit-list { display: flex; flex-direction: column; gap: 16rpx; margin-bottom: 16rpx; }
.item-edit-headers { display: flex; gap: 12rpx; padding: 0 8rpx 8rpx; font-size: 24rpx; color: #6b7280; font-weight: 500; }
.item-edit-row { display: flex; gap: 12rpx; align-items: center; }
.item-input { flex: 2; }
.qty-input { flex: 1; }
.price-input { flex: 1.5; }
.remove-item-btn { width: 60rpx; height: 60rpx; display: flex; align-items: center; justify-content: center; color: #ea5b5b; font-size: 28rpx; background: #fef2f2; border-radius: 12rpx; }
.add-item-btn { display: flex; justify-content: center; align-items: center; padding: 20rpx; background: #f0fdf4; color: #16a34a; font-size: 26rpx; border-radius: 20rpx; font-weight: 600; }

.complete-summary { margin-bottom: 24rpx; font-size: 28rpx; color: #1f2937; text-align: center; font-weight: 500; }
.form-info { padding: 20rpx; background: #f8fafc; border-radius: 16rpx; margin-top: 16rpx; }
.info-text { font-size: 24rpx; color: #64748b; line-height: 1.5; }
</style>
