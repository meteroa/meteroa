<template>
  <view class="relation-module">
    <!-- 关系图谱区域 -->
    <view class="graph-section">
      <view class="fh-section-title">关系图谱</view>
      <canvas canvas-id="relationCanvas" class="graph-canvas" id="relationCanvas"
        @touchstart="onCanvasTouch" @touchmove="onCanvasMove" @touchend="onCanvasTouchEnd" />
      <view v-if="selectedNode" class="node-detail">
        <text class="node-name">{{ selectedNode.name }}</text>
        <view class="node-relations" v-if="nodeRelations.length > 0">
          <view v-for="r in nodeRelations" :key="r.id" class="relation-line">
            <text>{{ r.direction === 'outgoing' ? '→' : '←' }}</text>
            <text>{{ r.label }}</text>
            <text>{{ r.otherName }}</text>
          </view>
        </view>
        <view v-else class="no-relations"><text>暂无关系记录</text></view>
      </view>
    </view>

    <!-- 关系列表 -->
    <view class="fh-section-title" style="margin-top: 24rpx;">关系列表</view>
    <view v-for="rel in relations" :key="rel.id" class="relation-card" @longpress="handleDeleteRelation(rel.id)">
      <view class="relation-row">
        <text class="person-name">{{ rel.source.name }}</text>
        <text class="relation-arrow">{{ rel.label }}</text>
        <text class="person-name">{{ rel.target.name }}</text>
      </view>
    </view>
    <view v-if="relations.length === 0" class="empty-state"><text>暂无关系记录</text></view>

    <!-- 添加按钮 -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff" />
    </view>

    <!-- 添加关系弹窗 -->
    <uni-popup ref="addPopup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">添加家庭关系</text>
          <uni-icons type="closeempty" size="24" @click="closeAddDialog" />
        </view>

        <!-- 首先确认有 person 实体 -->
        <view v-if="persons.length === 0" class="empty-hint">
          <text>请先在实体管理中创建家庭成员（type=person）</text>
        </view>

        <view v-else>
          <view class="form-item">
            <text class="label">成员A</text>
            <picker @change="onSourceChange" :value="sourceIndex" :range="personOptions" range-key="label">
              <view class="uni-input">{{ personOptions[sourceIndex]?.label || '请选择' }}</view>
            </picker>
          </view>

          <view class="form-item">
            <text class="label">关系类型</text>
            <picker @change="onRelTypeChange" :value="relTypeIndex" :range="relTypeOptions" range-key="label">
              <view class="uni-input">{{ relTypeOptions[relTypeIndex]?.label }}</view>
            </picker>
          </view>

          <view class="form-item">
            <text class="label">成员B</text>
            <picker @change="onTargetChange" :value="targetIndex" :range="personOptions" range-key="label">
              <view class="uni-input">{{ personOptions[targetIndex]?.label || '请选择' }}</view>
            </picker>
          </view>

          <button class="submit-btn" @click="submitRelation">保存</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue';
import { api } from '../../../utils/api.js';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

const graphData = ref({ nodes: [], edges: [] });
const persons = ref([]);
const relations = ref([]);
const selectedNode = ref(null);
const nodeRelations = ref([]);
const addPopup = ref(null);

const sourceIndex = ref(0);
const targetIndex = ref(0);
const relTypeIndex = ref(0);

const relTypeOptions = [
  { value: 'spouse', label: '配偶' },
  { value: 'parent', label: '父母→子女' },
  { value: 'child', label: '子女→父母' },
  { value: 'sibling', label: '兄弟姐妹' },
  { value: 'friend', label: '朋友' },
];

const personOptions = computed(() => persons.value.map(p => ({ value: p.id, label: p.name })));

// 画布相关
let canvasCtx = null;
let canvasWidth = 0;
let canvasHeight = 0;
let nodePositions = [];

async function loadAll() {
  await Promise.all([loadGraph(), loadRelations(), loadPersons()]);
  await nextTick();
  drawGraph();
}

async function loadGraph() {
  try {
    const res = await api.getRelationGraph();
    if (res.code === 200 && res.data) {
      graphData.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadRelations() {
  try {
    const res = await api.getFamilyRelations();
    if (res.code === 200) {
      relations.value = res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadPersons() {
  try {
    const res = await api.getFamilyPersons();
    if (res.code === 200) {
      persons.value = res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

// 绘制图谱
function drawGraph() {
  const nodes = graphData.value.nodes;
  const edges = graphData.value.edges;
  if (nodes.length === 0) return;

  // 使用uni.createCanvasContext
  canvasCtx = uni.createCanvasContext('relationCanvas', this);
  const query = uni.createSelectorQuery().in(this);
  query.select('.graph-canvas').boundingClientRect(rect => {
    if (!rect) return;
    canvasWidth = rect.width;
    canvasHeight = rect.height;

    // 计算节点位置 - 圆形布局
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const radius = Math.min(canvasWidth, canvasHeight) / 2 - 60;

    nodePositions = nodes.map((node, i) => {
      if (nodes.length === 1) {
        return { ...node, x: centerX, y: centerY };
      }
      const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2;
      return {
        ...node,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    // 清空画布
    canvasCtx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 绘制连线
    for (const edge of edges) {
      const source = nodePositions.find(n => n.id === edge.source);
      const target = nodePositions.find(n => n.id === edge.target);
      if (!source || !target) continue;

      canvasCtx.beginPath();
      canvasCtx.moveTo(source.x, source.y);
      canvasCtx.lineTo(target.x, target.y);
      canvasCtx.setStrokeStyle('#ccc');
      canvasCtx.setLineWidth(2);
      canvasCtx.stroke();

      // 绘制关系标签
      const midX = (source.x + target.x) / 2;
      const midY = (source.y + target.y) / 2;
      canvasCtx.setFontSize(12);
      canvasCtx.setFillStyle('#1fbe6b');
      canvasCtx.fillText(edge.label, midX - 15, midY - 5);
    }

    // 绘制节点
    for (const node of nodePositions) {
      canvasCtx.beginPath();
      canvasCtx.arc(node.x, node.y, 30, 0, 2 * Math.PI);
      canvasCtx.setFillStyle('#1fbe6b');
      canvasCtx.fill();
      canvasCtx.setStrokeStyle('#fff');
      canvasCtx.setLineWidth(2);
      canvasCtx.stroke();

      // 绘制名称
      canvasCtx.setFontSize(12);
      canvasCtx.setFillStyle('#333');
      canvasCtx.fillText(node.name, node.x - 20, node.y + 45);
    }

    canvasCtx.draw();
  }).exec();
}

// 点击节点
function onCanvasTouch(e) {
  if (!nodePositions.length) return;
  const touch = e.touches[0];
  // 估算坐标（需要根据canvas实际位置计算）
  const x = touch.x;
  const y = touch.y;

  let found = null;
  for (const node of nodePositions) {
    const dx = x - node.x;
    const dy = y - node.y;
    if (Math.sqrt(dx * dx + dy * dy) < 35) {
      found = node;
      break;
    }
  }

  if (found) {
    selectedNode.value = found;
    // 计算该节点的所有关系
    nodeRelations.value = graphData.value.edges
      .filter(e => e.source === found.id || e.target === found.id)
      .map(e => ({
        id: e.id,
        direction: e.source === found.id ? 'outgoing' : 'incoming',
        label: e.label,
        otherName: e.source === found.id
          ? graphData.value.nodes.find(n => n.id === e.target)?.name || ''
          : graphData.value.nodes.find(n => n.id === e.source)?.name || '',
      }));
  } else {
    selectedNode.value = null;
    nodeRelations.value = [];
  }
}

function onCanvasMove() {}
function onCanvasTouchEnd() {}

function openAddDialog() {
  sourceIndex.value = 0;
  targetIndex.value = 0;
  relTypeIndex.value = 0;
  addPopup.value.open();
}

function closeAddDialog() {
  addPopup.value.close();
}

function onSourceChange(e) { sourceIndex.value = e.detail.value; }
function onTargetChange(e) { targetIndex.value = e.detail.value; }
function onRelTypeChange(e) { relTypeIndex.value = e.detail.value; }

async function submitRelation() {
  const sourceEntityId = personOptions.value[sourceIndex.value]?.value;
  const targetEntityId = personOptions.value[targetIndex.value]?.value;
  const relationType = relTypeOptions[relTypeIndex.value]?.value;

  if (!sourceEntityId || !targetEntityId) return uni.showToast({ title: '请选择两个成员', icon: 'none' });
  if (sourceEntityId === targetEntityId) return uni.showToast({ title: '不能选择相同成员', icon: 'none' });

  try {
    const res = await api.createFamilyRelation({
      sourceEntityId,
      targetEntityId,
      relationType,
    });
    if (res.code === 200) {
      uni.showToast({ title: '关系已添加', icon: 'success' });
      closeAddDialog();
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '添加失败', icon: 'none' });
  }
}

function handleDeleteRelation(id) {
  uni.showModal({
    title: '确认删除',
    content: '删除后双向关系也会移除，确定？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyRelation(id);
          if (r.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadAll();
          }
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

onMounted(() => loadAll());
</script>

<style scoped>
.graph-section {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.graph-canvas {
  width: 100%;
  height: 400rpx;
  margin-top: 16rpx;
}

.node-detail {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  background: #f5f7f6;
  border-radius: 12rpx;
}

.node-name {
  font-size: 28rpx;
  font-weight: 500;
  color: #333;
}

.node-relations {
  margin-top: 12rpx;
}

.relation-line {
  font-size: 24rpx;
  color: #666;
  padding: 6rpx 0;
  display: flex;
  gap: 8rpx;
}

.no-relations {
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
}

.relation-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 20rpx 28rpx;
  margin-bottom: 12rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.relation-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.person-name {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.relation-arrow {
  font-size: 26rpx;
  color: var(--fh-green);
  padding: 4rpx 16rpx;
  border-radius: 6rpx;
  background: var(--fh-green-soft);
}

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 60rpx;
  width: 100rpx;
  height: 100rpx;
  background: var(--fh-green);
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(31, 190, 107, 0.4);
}

.popup-content { padding: 40rpx; }
.popup-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40rpx; }
.popup-title { font-size: 32rpx; font-weight: bold; }
.form-item { margin-bottom: 30rpx; }
.form-item .label { display: block; font-size: 28rpx; color: #666; margin-bottom: 10rpx; }
.uni-input {
  width: 100%; height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx;
  font-size: 28rpx; box-sizing: border-box; display: flex; align-items: center;
}
.submit-btn { background: var(--fh-green); color: white; border-radius: 40rpx; margin-top: 40rpx; font-size: 32rpx; }
.empty-state { text-align: center; padding: 60rpx 0; color: #999; font-size: 28rpx; }
.empty-hint { text-align: center; padding: 40rpx 0; color: #999; font-size: 26rpx; }
</style>