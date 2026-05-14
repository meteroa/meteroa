<template>
  <view class="container">
    <!-- Header Summary -->
    <view class="summary-card">
      <view class="title">总资产 (元)</view>
      <view class="amount">{{ totalBalance.toFixed(2) }}</view>
    </view>

    <!-- Asset List -->
    <view class="asset-list">
      <view v-for="item in assets" :key="item.id" class="asset-item" @longpress="handleDelete(item.id)">
        <view class="asset-icon">
          <uni-icons :type="getIconByType(item.type)" size="30" color="#1fbe6b"></uni-icons>
        </view>
        <view class="asset-info">
          <view class="name">{{ item.name }}</view>
          <view class="remark" v-if="item.remark">{{ item.remark }}</view>
        </view>
        <view class="asset-amount">
          {{ item.balance }}
        </view>
      </view>

      <view v-if="assets.length === 0" class="empty-state">
        <text>暂无资产数据</text>
      </view>
    </view>

    <!-- Add Button -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff"></uni-icons>
    </view>

    <!-- Add/Edit Popup -->
    <uni-popup ref="popup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">添加资产</text>
          <uni-icons type="closeempty" size="24" @click="closeDialog"></uni-icons>
        </view>
        
        <view class="form-item">
          <text class="label">资产名称</text>
          <input class="input" v-model="form.name" placeholder="请输入资产名称(如：招商银行储蓄卡)" />
        </view>
        
        <view class="form-item">
          <text class="label">资产类型</text>
          <picker class="picker" @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
            <view class="uni-input">{{ typeOptions[typeIndex]?.label || '请选择类型' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">当前余额</text>
          <input class="input" type="digit" v-model="form.balance" placeholder="请输入当前余额" />
        </view>

        <view class="form-item">
          <text class="label">备注说明</text>
          <input class="input" v-model="form.remark" placeholder="选填" />
        </view>

        <button class="submit-btn" @click="submitForm">保存</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/utils/api';

const assets = ref([]);
const popup = ref(null);

const typeOptions = [
  { value: 'cash', label: '现金' },
  { value: 'bank_card', label: '银行卡' },
  { value: 'credit_card', label: '信用卡' },
  { value: 'alipay', label: '支付宝' },
  { value: 'wechat', label: '微信零钱' },
  { value: 'real_estate', label: '房产' },
  { value: 'stock', label: '股票/基金' },
  { value: 'other', label: '其他' }
];

const typeIndex = ref(1);

const form = ref({
  name: '',
  type: 'bank_card',
  balance: '',
  remark: ''
});

const totalBalance = computed(() => {
  return assets.value.reduce((sum, item) => {
    // subtract if credit card? usually assets just sum up, or we can handle liability
    let amount = parseFloat(item.balance) || 0;
    if (item.type === 'credit_card') {
      // Credit cards balances could be negative or we treat them as liabilities
      amount = -Math.abs(amount); 
    }
    return sum + amount;
  }, 0);
});

const getIconByType = (type) => {
  switch(type) {
    case 'cash': return 'wallet';
    case 'bank_card': return 'vipcard';
    case 'credit_card': return 'vipcard';
    case 'alipay': return 'shop';
    case 'wechat': return 'chat';
    case 'real_estate': return 'home';
    case 'stock': return 'trending-up';
    default: return 'folder';
  }
};

const loadAssets = async () => {
  try {
    const res = await api.getAssets();
    if (res.code === 200) {
      assets.value = res.data;
    }
  } catch (error) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
};

const openAddDialog = () => {
  form.value = { name: '', type: typeOptions[typeIndex.value].value, balance: '', remark: '' };
  popup.value.open();
};

const closeDialog = () => {
  popup.value.close();
};

const onTypeChange = (e) => {
  typeIndex.value = e.detail.value;
  form.value.type = typeOptions[typeIndex.value].value;
};

const submitForm = async () => {
  if (!form.value.name) {
    return uni.showToast({ title: '请输入资产名称', icon: 'none' });
  }
  
  try {
    const res = await api.createAsset({
      name: form.value.name,
      type: form.value.type,
      balance: form.value.balance || '0',
      remark: form.value.remark
    });
    
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      closeDialog();
      loadAssets();
    } else {
      uni.showToast({ title: res.message || '添加失败', icon: 'none' });
    }
  } catch (error) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
};

const handleDelete = (id) => {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除该资产记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const res2 = await api.deleteAsset(id);
          if (res2.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadAssets();
          }
        } catch (error) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
};

onMounted(() => {
  loadAssets();
});
</script>

<style scoped>
.container {
  padding: 20rpx;
  min-height: 100vh;
  background-color: #f5f7f6;
}

.summary-card {
  background: linear-gradient(135deg, #1fbe6b, #159b56);
  border-radius: 20rpx;
  padding: 40rpx;
  color: white;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 12rpx rgba(31, 190, 107, 0.3);
}

.summary-card .title {
  font-size: 28rpx;
  opacity: 0.9;
  margin-bottom: 10rpx;
}

.summary-card .amount {
  font-size: 60rpx;
  font-weight: bold;
}

.asset-list {
  padding-bottom: 120rpx;
}

.asset-item {
  background-color: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  display: flex;
  align-items: center;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.asset-icon {
  width: 80rpx;
  height: 80rpx;
  background-color: rgba(31, 190, 107, 0.1);
  border-radius: 50%;
  display: flex;
  justify-items: center;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
}

.asset-info {
  flex: 1;
}

.asset-info .name {
  font-size: 32rpx;
  color: #333;
  margin-bottom: 6rpx;
}

.asset-info .remark {
  font-size: 24rpx;
  color: #999;
}

.asset-amount {
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
}

.empty-state {
  text-align: center;
  padding: 60rpx 0;
  color: #999;
  font-size: 28rpx;
}

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 60rpx;
  width: 100rpx;
  height: 100rpx;
  background-color: #1fbe6b;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.4);
}

.popup-content {
  padding: 40rpx;
  border-radius: 24rpx 24rpx 0 0;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 40rpx;
}

.popup-title {
  font-size: 32rpx;
  font-weight: bold;
}

.form-item {
  margin-bottom: 30rpx;
}

.form-item .label {
  display: block;
  font-size: 28rpx;
  color: #666;
  margin-bottom: 10rpx;
}

.form-item .input, .picker {
  width: 100%;
  height: 80rpx;
  background-color: #f5f7f6;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.picker {
  display: flex;
  align-items: center;
}

.submit-btn {
  background-color: #1fbe6b;
  color: white;
  border-radius: 40rpx;
  margin-top: 50rpx;
  font-size: 32rpx;
}

.submit-btn:active {
  opacity: 0.8;
}
</style>
