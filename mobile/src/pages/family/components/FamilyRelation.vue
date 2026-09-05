<template>
  <view>
    <!-- 关系图谱 Canvas Card（置顶） -->
    <view class="rel-graph">
      <view class="rel-section-title" style="margin-bottom: 24rpx;">关系图谱</view>
      <canvas canvas-id="relationCanvas" class="graph-canvas" id="relationCanvas"
        @touchstart="onCanvasTouch" @touchmove="onCanvasMove" @touchend="onCanvasTouchEnd"></canvas>

      <!-- Selected node details -->
      <view v-if="selectedNode" style="margin-top: 24rpx; padding: 20rpx 24rpx; background: #f6f7f8; border-radius: 16rpx; border: 1rpx solid #e5e5e5; text-align: left;">
        <tm-text :label="selectedNode.name" font-size="28" color="#333" _style="font-weight: 600;"></tm-text>
        <view v-if="nodeRelations.length > 0" style="margin-top: 12rpx;">
          <view v-for="r in nodeRelations" :key="r.id" style="font-size: 24rpx; color: #5f6368; padding: 8rpx 0; display: flex; gap: 8rpx;">
            <text>{{ r.direction === 'outgoing' ? '→' : '←' }}</text>
            <text>{{ formatCanvasKinship(r) }}</text>
            <text>{{ r.otherName }}</text>
          </view>
        </view>
        <view v-else style="font-size: 24rpx; color: #8f9499; margin-top: 12rpx;"><text>暂无关系记录</text></view>
      </view>
    </view>

    <!-- 家庭成员 Grid -->
    <view class="rel-section" style="margin-top: 32rpx;">
      <view class="rel-section-title">👥 家庭成员</view>
      <view class="rel-grid">
        <view v-for="p in persons" :key="p.id" class="rel-person" @click="handlePersonClick(p)">
          <view class="avatar" :style="{ background: getGenderBg(p.gender) }">
            {{ getGenderEmoji(p.gender, p.name) }}
          </view>
          <view class="name">{{ p.name }}</view>
          <view class="relation">{{ p.icon || '家庭成员' }}</view>
        </view>
      </view>
    </view>

    <!-- 关系明细 -->
    <view class="rel-section" style="margin-top: 32rpx;">
      <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx;">
        <view class="rel-section-title" style="margin: 0;">关系明细</view>
      </view>
      <view v-for="rel in relations" :key="rel.id" class="record-card-wrap">
        <view class="relation-item-card" :style="{ transform: `translateX(${rel._swipeX || 0}rpx)` }"
          @touchstart="onTouchStart($event, rel)" @touchmove="onTouchMove($event, rel)" @touchend="onTouchEnd(rel)">
          <view style="display: flex; align-items: center; justify-content: space-between;">
            <tm-text :label="rel.source.name" font-size="28" color="#333" _style="font-weight: 500;"></tm-text>
            <view style="font-size: 24rpx; color: #1fbe6b; padding: 6rpx 20rpx; border-radius: 20rpx; background: rgba(31,190,107,0.1); font-weight: 600;">
              {{ formatKinship(rel) }}
            </view>
            <tm-text :label="rel.target.name" font-size="28" color="#333" _style="font-weight: 500;"></tm-text>
          </view>
        </view>
        <view class="swipe-actions">
          <view class="swipe-btn delete" @click="handleDeleteRelation(rel.id)">
            <text>删除</text>
          </view>
        </view>
      </view>
      <view v-if="relations.length === 0" style="text-align: center; padding: 60rpx 0;">
        <tm-text label="暂无关系记录" font-size="28" color="#8f9499"></tm-text>
      </view>
    </view>

    <!-- Bottom Sheet Form -->
    <FHInputModal
      v-model:visible="showAddDialog"
      title="添加家庭关系"
      @confirm="submitRelation"
    >
      <view v-if="persons.length === 0" style="text-align: center; padding: 40rpx 0;">
        <text style="font-size: 26rpx; color: #8f9499;">请先在家庭档案中创建家庭成员</text>
      </view>
      <view v-else>
        <view class="form-group">
          <text class="form-label">成员A</text>
          <picker @change="onSourceChange" :value="sourceIndex" :range="personOptions" range-key="label">
            <view class="form-picker">{{ personOptions[sourceIndex]?.label || '请选择' }}</view>
          </picker>
        </view>
        <view class="form-group">
          <text class="form-label">关系类型</text>
          <FHPickerGrid
            :options="[
              { value: 'parent', label: '父母', emoji: '👨‍👩‍👦' },
              { value: 'spouse', label: '夫妻', emoji: '👩‍❤️‍👨' },
              { value: 'child', label: '子女', emoji: '👶' },
              { value: 'other', label: '亲戚/其他', emoji: '🤝' }
            ]"
            v-model="relType"
            :cols="2"
          />
        </view>
        <view class="form-group">
          <text class="form-label">成员B</text>
          <picker @change="onTargetChange" :value="targetIndex" :range="personOptions" range-key="label">
            <view class="form-picker">{{ personOptions[targetIndex]?.label || '请选择' }}</view>
          </picker>
        </view>
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      title="确认删除关系？"
      sub-title="删除后双向关系也会移除"
      @confirm="confirmDelete"
    />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, getCurrentInstance } from 'vue';
import { api } from '../../../utils/api';
import FHInputModal from '../../../components/FHInputModal.vue';
import FHPickerGrid from '../../../components/FHPickerGrid.vue';
import FHDeleteModal from '../../../components/FHDeleteModal.vue';

const instance = getCurrentInstance();

const props = defineProps({
  members: { type: Array, default: () => [] }
});

defineExpose({ openAddDialog });

const graphData = ref<any>({ nodes: [], edges: [] });
const persons = ref<any[]>([]);
const relations = ref<any[]>([]);
const familyEntities = ref<any[]>([]);
const selectedNode = ref<any>(null);
const nodeRelations = ref<any[]>([]);
const showAddDialog = ref(false);

const sourceIndex = ref(0);
const targetIndex = ref(0);
const relTypeIndex = ref(0);

// Swipe gesture
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const typeIcons: Record<string, string> = { vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📋' };
const typeLabels: Record<string, string> = { vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他' };

function getGenderEmoji(gender: string | null, name: string) {
  if (gender === 'male' || gender === '男') return '👨';
  if (gender === 'female' || gender === '女') return '👩';
  if (name && (name.includes('宝') || name.includes('儿') || name.includes('小'))) return '👦';
  return '👤';
}

function getGenderBg(gender: string | null) {
  if (gender === 'male' || gender === '男') return '#1fbe6b';
  if (gender === 'female' || gender === '女') return '#4c8df6';
  return '#f5b942';
}

function getEntityEmoji(type: string) {
  return typeIcons[type] || '📋';
}

function getEntityLabel(type: string) {
  return typeLabels[type] || type;
}

function handlePersonClick(p: any) {
  uni.showToast({ title: p.name + ': ' + (p.icon || '家庭成员'), icon: 'none' });
}

function handleEntityClick(e: any) {
  uni.navigateTo({ url: '/pages/entity/index' });
}

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      const allList = res.data.items || res.data || [];
      familyEntities.value = allList.filter((item: any) => item.type !== 'person');
    }
  } catch (err) {
    console.error(err);
  }
}

const relTypeOptions = [
  { value: 'spouse', label: '配偶' },
  { value: 'parent', label: '父母→子女' },
  { value: 'child', label: '子女→父母' },
  { value: 'sibling', label: '兄弟姐妹' },
  { value: 'friend', label: '朋友' },
];

const personOptions = computed(() => persons.value.map((p: any) => ({ value: p.id, label: p.name })));

let canvasCtx: any = null;
let canvasWidth = 0;
let canvasHeight = 0;
let nodePositions: any[] = [];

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
      relations.value = (res.data || []).map((r: any) => ({ ...r, _swipeX: 0 }));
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

function getGenderById(id: number): string | null {
  const p = persons.value.find(person => person.id === id);
  if (!p) return null;
  if (p.gender === 'male' || p.gender === '男') return 'male';
  if (p.gender === 'female' || p.gender === '女') return 'female';
  return null;
}

function formatKinship(rel: any): string {
  const sourceId = rel.source.id;
  const targetId = rel.target.id;
  const relationType = rel.relationType;

  const sourceGender = getGenderById(sourceId);
  const targetGender = getGenderById(targetId);

  if (relationType === 'spouse') {
    return '夫妻';
  }

  if (relationType === 'parent') {
    if (sourceGender === 'male') {
      if (targetGender === 'male') return '父子';
      if (targetGender === 'female') return '父女';
      return '父子/女';
    } else if (sourceGender === 'female') {
      if (targetGender === 'male') return '母子';
      if (targetGender === 'female') return '母女';
      return '母子/女';
    }
    return '父母';
  }

  if (relationType === 'child') {
    if (targetGender === 'male') {
      if (sourceGender === 'male') return '父子';
      if (sourceGender === 'female') return '父女';
      return '父子/女';
    } else if (targetGender === 'female') {
      if (sourceGender === 'male') return '母子';
      if (sourceGender === 'female') return '母女';
      return '母子/女';
    }
    return '子女';
  }

  if (relationType === 'sibling') {
    if (sourceGender === 'male') {
      if (targetGender === 'male') return '兄弟';
      if (targetGender === 'female') return '兄妹';
      return '兄弟姐妹';
    } else if (sourceGender === 'female') {
      if (targetGender === 'male') return '姐弟';
      if (targetGender === 'female') return '姐妹';
      return '兄弟姐妹';
    }
    return '兄弟姐妹';
  }

  return rel.label || relationType;
}

function formatCanvasKinship(r: any): string {
  const sourceGender = getGenderById(r.source);
  const targetGender = getGenderById(r.target);

  if (r.relationType === 'spouse') {
    return '配偶';
  }

  if (r.relationType === 'parent') {
    if (r.direction === 'outgoing') {
      if (sourceGender === 'male') return '父亲';
      if (sourceGender === 'female') return '母亲';
      return '父母';
    } else {
      if (sourceGender === 'male') return '儿子';
      if (sourceGender === 'female') return '女儿';
      return '子女';
    }
  }

  if (r.relationType === 'child') {
    if (r.direction === 'outgoing') {
      if (sourceGender === 'male') return '儿子';
      if (sourceGender === 'female') return '女儿';
      return '子女';
    } else {
      if (sourceGender === 'male') return '父亲';
      if (sourceGender === 'female') return '母亲';
      return '父母';
    }
  }

  if (r.relationType === 'sibling') {
    if (r.direction === 'outgoing') {
      if (sourceGender === 'male' && targetGender === 'male') return '哥哥/弟弟';
      if (sourceGender === 'male' && targetGender === 'female') return '哥哥';
      if (sourceGender === 'female' && targetGender === 'male') return '姐姐';
      if (sourceGender === 'female' && targetGender === 'female') return '姐姐/妹妹';
      return '兄弟姐妹';
    } else {
      if (sourceGender === 'male') return '兄弟';
      if (sourceGender === 'female') return '姐妹';
      return '兄弟姐妹';
    }
  }

  return r.label || r.relationType;
}

function formatEdgeLabel(edge: any): string {
  const sourceGender = getGenderById(edge.source);
  const targetGender = getGenderById(edge.target);

  if (edge.relationType === 'spouse') return '配偶';
  if (edge.relationType === 'parent') {
    if (sourceGender === 'male') return '父亲';
    if (sourceGender === 'female') return '母亲';
    return '父母';
  }
  if (edge.relationType === 'child') {
    if (sourceGender === 'male') return '儿子';
    if (sourceGender === 'female') return '女儿';
    return '子女';
  }
  if (edge.relationType === 'sibling') {
    if (sourceGender === 'male') return '兄弟';
    if (sourceGender === 'female') return '姐妹';
    return '兄弟姐妹';
  }
  return edge.label || edge.relationType;
}

function drawGraph() {
  const nodes = graphData.value.nodes;
  const edges = graphData.value.edges;
  if (nodes.length === 0) return;

  canvasCtx = uni.createCanvasContext('relationCanvas', instance?.proxy);
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query.select('.graph-canvas').boundingClientRect((rect: any) => {
    if (!rect) return;
    canvasWidth = rect.width;
    canvasHeight = rect.height;

    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const radius = Math.min(canvasWidth, canvasHeight) / 2 - 60;

    nodePositions = nodes.map((node: any, i: number) => {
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

    canvasCtx.clearRect(0, 0, canvasWidth, canvasHeight);

    for (const edge of edges) {
      const source = nodePositions.find((n: any) => n.id === edge.source);
      const target = nodePositions.find((n: any) => n.id === edge.target);
      if (!source || !target) continue;

      canvasCtx.beginPath();
      canvasCtx.moveTo(source.x, source.y);
      canvasCtx.lineTo(target.x, target.y);
      canvasCtx.setStrokeStyle('#ccc');
      canvasCtx.setLineWidth(2);
      canvasCtx.stroke();

      const midX = (source.x + target.x) / 2;
      const midY = (source.y + target.y) / 2;
      canvasCtx.setFontSize(12);
      canvasCtx.setFillStyle('#1fbe6b');
      canvasCtx.fillText(formatEdgeLabel(edge), midX - 15, midY - 5);
    }

    for (const node of nodePositions) {
      canvasCtx.beginPath();
      canvasCtx.arc(node.x, node.y, 30, 0, 2 * Math.PI);
      canvasCtx.setFillStyle('#1fbe6b');
      canvasCtx.fill();
      canvasCtx.setStrokeStyle('#fff');
      canvasCtx.setLineWidth(2);
      canvasCtx.stroke();

      canvasCtx.setFontSize(12);
      canvasCtx.setFillStyle('#333');
      canvasCtx.fillText(node.name, node.x - 20, node.y + 45);
    }

    canvasCtx.draw();
  }).exec();
}

function onCanvasTouch(e: any) {
  if (!nodePositions.length) return;
  const touch = e.touches[0];
  const x = touch.x;
  const y = touch.y;

  let found: any = null;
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
    nodeRelations.value = graphData.value.edges
      .filter((e: any) => e.source === found.id || e.target === found.id)
      .map((e: any) => ({
        id: e.id,
        direction: e.source === found.id ? 'outgoing' : 'incoming',
        label: e.label,
        relationType: e.relationType,
        source: e.source,
        target: e.target,
        otherName: e.source === found.id
          ? graphData.value.nodes.find((n: any) => n.id === e.target)?.name || ''
          : graphData.value.nodes.find((n: any) => n.id === e.source)?.name || '',
      }));
  } else {
    selectedNode.value = null;
    nodeRelations.value = [];
  }
}

function onCanvasMove() {}
function onCanvasTouchEnd() {}

// Swipe gesture handlers
function onTouchStart(e: any, item: any) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  if (swipedItem && swipedItem !== item) {
    swipedItem._swipeX = 0;
  }
}

function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.abs(dx) < Math.abs(dy)) return;
  if (dx < -30) {
    item._swipeX = -160;
    swipedItem = item;
  } else if (dx > 30) {
    item._swipeX = 0;
    if (swipedItem === item) swipedItem = null;
  }
}

function onTouchEnd(item: any) {
  if ((item._swipeX || 0) > -80) {
    item._swipeX = 0;
  } else {
    item._swipeX = -160;
  }
}

// Modal overlay click
function onOverlayClick() {
  showAddDialog.value = false;
}

const relType = ref('parent');
const showDeleteModal = ref(false);
const deletingRelationId = ref<number | null>(null);

function openAddDialog() {
  sourceIndex.value = 0;
  targetIndex.value = 0;
  relType.value = 'parent';
  showAddDialog.value = true;
}

function onSourceChange(e: any) { sourceIndex.value = e.detail.value; }
function onTargetChange(e: any) { targetIndex.value = e.detail.value; }

async function submitRelation() {
  const sourceEntityId = personOptions.value[sourceIndex.value]?.value;
  const targetEntityId = personOptions.value[targetIndex.value]?.value;
  const relationType = relType.value;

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
      showAddDialog.value = false;
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '添加失败', icon: 'none' });
  }
}

function handleDeleteRelation(id: number) {
  deletingRelationId.value = id;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingRelationId.value) return;
  try {
    const r = await api.deleteFamilyRelation(deletingRelationId.value);
    if (r.code === 200) {
      uni.showToast({ title: '删除成功', icon: 'success' });
      showDeleteModal.value = false;
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

onMounted(() => loadAll());
</script>

<style scoped>
.rel-section { margin-bottom: 32rpx; }
.rel-section-title { font-size: 28rpx; font-weight: 700; color: #8f9499; margin-bottom: 16rpx; display: block; }

.rel-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16rpx; }
.rel-person { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 24rpx 16rpx; text-align: center; cursor: pointer; box-sizing: border-box; }
.rel-person:active { background: #f9fafb; }
.rel-person .avatar { width: 80rpx; height: 80rpx; border-radius: 50%; margin: 0 auto 12rpx; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 36rpx; }
.rel-person .name { font-size: 26rpx; font-weight: 600; color: #000000; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rel-person .relation { font-size: 22rpx; color: #8f9499; margin-top: 4rpx; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.rel-graph { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 32rpx; text-align: center; margin-bottom: 32rpx; box-sizing: border-box; }
.graph-canvas {
  width: 100%;
  height: 400rpx;
  background: #ffffff;
}

/* Record Cards with Swipe */
.record-card-wrap { position: relative; margin-bottom: 16rpx; overflow: hidden; border-radius: 24rpx; }
.relation-item-card { background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 32rpx; position: relative; z-index: 1; transition: transform 0.2s ease; box-sizing: border-box; }
.relation-item-card:active { background-color: #f9fafb; }

/* Swipe Actions */
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }

/* Bottom Sheet Modal */
.modal-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 101; align-items: flex-end; justify-content: center; }
.modal-overlay.show { display: flex; }
.modal-sheet { background: #fff; border-radius: 40rpx 40rpx 0 0; width: 100%; max-height: 85vh; display: flex; flex-direction: column; animation: sheetUp .25s ease; }
@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
.modal-handle { width: 72rpx; height: 8rpx; background: #e5e5e5; border-radius: 4rpx; margin: 20rpx auto 0; }
.modal-header { display: flex; justify-content: space-between; align-items: center; padding: 28rpx 32rpx 16rpx; }
.modal-title { font-size: 34rpx; font-weight: 700; color: #000; }
.modal-close { font-size: 36rpx; color: #8f9499; padding: 8rpx; }
.modal-body { padding: 0 32rpx 16rpx; flex: 1; overflow-y: auto; }
.form-group { margin-bottom: 28rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-picker { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.modal-footer { padding: 16rpx 32rpx calc(16rpx + env(safe-area-inset-bottom)); display: flex; gap: 20rpx; border-top: 1rpx solid #f0f0f0; }
.modal-btn { flex: 1; padding: 28rpx; border-radius: 24rpx; font-size: 30rpx; font-weight: 600; text-align: center; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }
</style>
