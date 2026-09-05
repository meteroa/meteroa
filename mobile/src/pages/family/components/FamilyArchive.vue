<template>
  <view class="family-archive">
    <view v-if="loading" class="empty-card"><text class="empty-text">加载中...</text></view>
    <view v-else-if="groups.length === 0" class="empty-card">
      <text class="empty-text">还没有档案，点右上角「添加」创建成员 / 车辆 / 房屋 / 宠物等</text>
    </view>

    <!-- 实体分布饼图 -->
    <view v-if="groups.length > 0" class="dist-card">
      <text class="dist-title">📊 实体分布</text>
      <view class="dist-chart" v-if="pieCategories.length > 0">
        <FHChart type="pie" :categories="pieCategories" :series="pieSeries" :height="220" />
      </view>
      <view class="dist-legend">
        <view v-for="g in groups" :key="'lg' + g.type" class="legend-row">
          <text class="legend-emoji">{{ g.emoji }}</text>
          <text class="legend-label">{{ g.label }}</text>
          <text class="legend-count">{{ g.items.length }} 个</text>
          <text class="legend-percent">{{ percentOf(g) }}%</text>
        </view>
      </view>
    </view>

    <view class="type-section" v-for="g in groups" :key="g.type">
      <view class="type-header">
        <text class="type-icon">{{ g.emoji }}</text>
        <text class="type-name">{{ g.label }}</text>
        <text class="type-count">{{ g.items.length }} 个</text>
      </view>
      <view class="entity-grid">
        <view class="entity-card" v-for="e in g.items" :key="e.id" @click="goDetail(e)">
          <view class="entity-avatar">{{ e.icon === 'child' ? '🧒' : g.emoji }}</view>
          <text class="entity-name">{{ e.name }}</text>
          <view class="entity-ops">
            <view class="circle-btn btn-edit" @click.stop="openEdit(e)">
              <text class="btn-emoji">✏️</text>
            </view>
            <view class="circle-btn btn-delete" @click.stop="confirmDelete(e)">
              <text class="btn-emoji">🗑️</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- Add/Edit Entity Modal -->
    <FHInputModal v-model:visible="showAdd" :title="editId ? '编辑档案' : '添加档案'" :confirm-text="editId ? '保存' : '添加'" @confirm="submitAdd">
      <view class="form-group">
        <text class="form-label">名称</text>
        <input class="form-input" v-model="addForm.name" placeholder="如：爸爸、爱车、小狗旺财" />
      </view>
      <view class="form-group">
        <text class="form-label">类型</text>
        <view class="type-grid">
          <view v-for="t in typeMeta" :key="t.value" :class="['type-option', { active: addForm.type === t.value }]" @click="addForm.type = t.value">
            {{ t.emoji }} {{ t.label }}
          </view>
        </view>
        <text class="type-tip" v-if="addForm.type === 'vehicle' || addForm.type === 'house'">💡 {{ addForm.type === 'vehicle' ? '车辆' : '房屋' }}会自动同步到「资产」的{{ addForm.type === 'vehicle' ? '实物资产' : '不动产' }}</text>
      </view>
    </FHInputModal>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import FHInputModal from "../../../components/FHInputModal.vue";
import FHChart from "../../../components/FHChart.vue";
import { api } from "../../../utils/api";

const entities = ref<any[]>([]);
const loading = ref(false);

const showAdd = ref(false);
const editId = ref<number | null>(null);
const addForm = ref({ name: "", type: "person" });

const typeMeta = [
  { value: "person", label: "成员", emoji: "👨" },
  { value: "vehicle", label: "车辆", emoji: "🚗" },
  { value: "pet", label: "宠物", emoji: "🐾" },
  { value: "house", label: "房屋", emoji: "🏠" },
  { value: "other", label: "其它", emoji: "📦" },
];

const groups = computed(() => {
  return typeMeta
    .map((t) => ({ ...t, items: entities.value.filter((e) => e.type === t.value) }))
    .filter((g) => g.items.length > 0);
});

// 饼图数据：按类型数量分布
const pieCategories = computed(() => groups.value.map((g) => g.label));
const pieSeries = computed(() => groups.value.map((g) => ({ name: g.label, data: [g.items.length] })));

function percentOf(g: any) {
  if (entities.value.length === 0) return 0;
  return Math.round((g.items.length / entities.value.length) * 100);
}

function openAdd() {
  editId.value = null;
  addForm.value = { name: "", type: "person" };
  showAdd.value = true;
}

async function submitAdd() {
  if (!addForm.value.name.trim()) { uni.showToast({ title: "请输入名称", icon: "none" }); return; }
  const payload = { type: addForm.value.type, name: addForm.value.name.trim(), icon: "default" };
  try {
    const res = editId.value ? await api.updateEntity(editId.value, payload) : await api.createEntity(payload);
    if (res.code === 200) {
      uni.showToast({ title: editId.value ? "已保存" : "已添加", icon: "success" });
      showAdd.value = false;
      await loadEntities();
    } else {
      uni.showToast({ title: res.msg || "操作失败", icon: "none" });
    }
  } catch {}
}

function goDetail(e: any) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${e.id}` });
}

function openEdit(e: any) {
  editId.value = e.id;
  addForm.value = { name: e.name || "", type: e.type || "person" };
  showAdd.value = true;
}

function confirmDelete(e: any) {
  uni.showModal({
    title: "删除档案",
    content: `删除「${e.name}」？其关联数据不会删除`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const del = await api.deleteEntity(e.id);
          if (del.code === 200) { uni.showToast({ title: "已删除", icon: "success" }); await loadEntities(); }
          else uni.showToast({ title: del.msg || "删除失败", icon: "none" });
        } catch {}
      }
    },
  });
}

async function loadEntities() {
  loading.value = true;
  try {
    const res = await api.getEntities("");
    if (res.code === 200) entities.value = res.data || [];
  } catch {}
  loading.value = false;
}

onMounted(() => { loadEntities(); });

defineExpose({ openAdd, refresh: loadEntities });
</script>

<style scoped>
.family-archive { padding: 0 4rpx; }
.archive-toolbar { margin-bottom: 20rpx; }
.add-btn { display: inline-block; padding: 14rpx 32rpx; background: #07c160; color: #fff; border-radius: 32rpx; font-size: 26rpx; font-weight: 600; }

/* 分布饼图卡片 */
.dist-card { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 28rpx 24rpx 20rpx; margin-bottom: 24rpx; }
.dist-title { font-size: 28rpx; font-weight: 700; color: #1f2937; display: block; margin-bottom: 16rpx; }
.dist-chart { width: 100%; height: 220px; }
.dist-legend { margin-top: 8rpx; }
.legend-row { display: flex; align-items: center; gap: 12rpx; padding: 8rpx 0; font-size: 24rpx; }
.legend-emoji { font-size: 26rpx; }
.legend-label { color: #333; min-width: 80rpx; font-weight: 500; }
.legend-count { color: #666; }
.legend-percent { margin-left: auto; color: #1fbe6b; font-weight: 600; }

.type-section { margin-bottom: 24rpx; }
.type-header { display: flex; align-items: center; gap: 12rpx; margin-bottom: 16rpx; }
.type-icon { font-size: 30rpx; }
.type-name { font-size: 26rpx; font-weight: 600; color: #1f2937; }
.type-count { margin-left: auto; font-size: 22rpx; color: #9ca3af; }

.entity-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16rpx; }
.entity-card { background: #ffffff; border-radius: 20rpx; padding: 20rpx 8rpx 16rpx; display: flex; flex-direction: column; align-items: center; gap: 10rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); cursor: pointer; position: relative; }
.entity-card:active { background: #f9fafb; }
.entity-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; background: #eefcf3; display: flex; align-items: center; justify-content: center; font-size: 30rpx; }
.entity-name { font-size: 24rpx; color: #374151; font-weight: 500; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 编辑/删除图标按钮（参考购物计划） */
.entity-ops { display: flex; align-items: center; gap: 16rpx; margin-top: 4rpx; }
.circle-btn { width: 52rpx; height: 52rpx; border-radius: 100%; border: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.2s all; flex-shrink: 0; }
.circle-btn:active { transform: scale(0.94); }
.btn-edit { background: #dbeafe; }
.btn-delete { background: #fee2e2; }
.btn-emoji { font-size: 22rpx; line-height: 1; margin-top: -2rpx; }

.empty-card { background: #ffffff; border-radius: 20rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #9ca3af; line-height: 1.6; }

.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.type-grid { display: flex; gap: 12rpx; flex-wrap: wrap; }
.type-option { padding: 14rpx 24rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 26rpx; color: #5f6368; background: #fafafa; }
.type-option.active { background: #e6f8ef; border-color: #07c160; color: #07c160; font-weight: 600; }
.type-tip { display: block; margin-top: 12rpx; font-size: 22rpx; color: #8f9499; background: #f0faf4; padding: 12rpx 16rpx; border-radius: 12rpx; }
</style>
