<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <scroll-view scroll-y class="content-scroll">
      <view class="intro-card">
        <text class="intro-title">🌳 家族家谱</text>
        <text class="intro-desc">按代际展示家族成员关系，点击成员查看/编写人生传记。可在「家庭 · 关系」中维护成员关系</text>
      </view>

      <view v-if="loading" class="empty-card"><text class="empty-text">加载中...</text></view>
      <view v-else-if="generations.length === 0" class="empty-card">
        <text class="empty-text">还没有家庭成员，请先在「家庭档案」中添加成员</text>
      </view>

      <view v-else class="tree-wrap">
        <view v-for="(gen, gi) in generations" :key="gi" class="gen-row">
          <view class="gen-label" v-if="generations.length > 1">
            <text class="gen-label-text">{{ genLabel(gi) }}</text>
            <view class="gen-line"></view>
          </view>
          <view class="gen-cards">
            <view class="person-card" v-for="p in gen" :key="p.id" @click="openPerson(p)">
              <view class="avatar-circle">{{ avatarOf(p) }}</view>
              <text class="person-name">{{ p.name }}</text>
              <text class="relation-tag" v-for="(r, ri) in relationsOf(p).slice(0, 2)" :key="ri">{{ r }}</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Bottom Tabbar -->
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import { api } from "../../utils/api";

const loading = ref(true);
const nodes = ref<any[]>([]);
const edges = ref<any[]>([]);
const generations = ref<any[][]>([]);

function avatarOf(p: any) {
  if (p.avatar) return "🖼️";
  return p.gender === "female" ? "👩" : "👨";
}

function genLabel(gi: number) {
  const labels = ["第一代", "第二代", "第三代", "第四代", "第五代"];
  return labels[gi] || `第${gi + 1}代`;
}

const relationsOf = computed(() => (p: any) => {
  const out: string[] = [];
  for (const e of edges.value) {
    if (e.source === p.id && e.label && e.label !== "父母") out.push(`${e.label}: ${nodeName(e.target)}`);
    if (e.target === p.id && e.label && e.label !== "子女") out.push(`${e.label}: ${nodeName(e.source)}`);
  }
  return out;
});

function nodeName(id: number) {
  return nodes.value.find((n) => n.id === id)?.name || "成员";
}

function computeGenerations() {
  // 建 children 映射（relationType=parent 表示 source 是 target 的父母）
  const children = new Map<number, number[]>();
  const hasParent = new Set<number>();
  for (const e of edges.value) {
    if (e.relationType === "parent" || e.relationType === "grandparent") {
      const list = children.get(e.source) || [];
      list.push(e.target);
      children.set(e.source, list);
      hasParent.add(e.target);
    }
  }
  const depth = new Map<number, number>();
  const roots = nodes.value.filter((n) => !hasParent.has(n.id));

  const dfs = (id: number, d: number) => {
    if (depth.has(id) && depth.get(id)! <= d) return;
    depth.set(id, d);
    for (const c of children.get(id) || []) dfs(c, d + 1);
  };
  for (const r of roots) dfs(r.id, 0);
  // 孤立节点（无父无子）也归入第一代
  for (const n of nodes.value) {
    if (!depth.has(n.id)) depth.set(n.id, 0);
  }

  const maxD = Math.max(...depth.values(), 0);
  const gens: any[][] = [];
  for (let d = 0; d <= maxD; d++) {
    gens.push(nodes.value.filter((n) => depth.get(n.id) === d).sort((a, b) => a.name.localeCompare(b.name)));
  }
  generations.value = gens.filter((g) => g.length > 0);
}

function openPerson(p: any) {
  uni.navigateTo({ url: `/pages/genealogy/detail?entityId=${p.id}&name=${encodeURIComponent(p.name)}` });
}

async function loadGraph() {
  loading.value = true;
  try {
    const res = await api.getRelationGraph();
    if (res.code === 200 && res.data) {
      nodes.value = res.data.nodes || [];
      edges.value = res.data.edges || [];
      computeGenerations();
    }
  } catch {}
  loading.value = false;
}

onMounted(() => { loadGraph(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.intro-card { background: linear-gradient(135deg, #1a1d2e, #2a2f45); border-radius: 24rpx; padding: 28rpx 32rpx; margin-bottom: 24rpx; }
.intro-title { font-size: 30rpx; font-weight: 600; color: #fff; display: block; margin-bottom: 8rpx; }
.intro-desc { font-size: 22rpx; color: rgba(255,255,255,.72); line-height: 1.5; }

.tree-wrap { display: flex; flex-direction: column; gap: 12rpx; }
.gen-row { background: #ffffff; border-radius: 24rpx; padding: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.gen-label { display: flex; align-items: center; gap: 16rpx; margin-bottom: 16rpx; }
.gen-label-text { font-size: 24rpx; font-weight: 600; color: #576b95; }
.gen-line { flex: 1; height: 1rpx; background: #e5e5e5; }
.gen-cards { display: flex; flex-wrap: wrap; gap: 20rpx; }

.person-card {
  width: 156rpx; display: flex; flex-direction: column; align-items: center; gap: 8rpx;
  padding: 20rpx 12rpx; background: #f9fafb; border: 2rpx solid #f0f0f0; border-radius: 20rpx; cursor: pointer;
}
.person-card:active { background: #eef2f7; }
.avatar-circle { width: 72rpx; height: 72rpx; border-radius: 50%; background: #eefcf3; display: flex; align-items: center; justify-content: center; font-size: 36rpx; }
.person-name { font-size: 26rpx; font-weight: 600; color: #1a1a1a; }
.relation-tag { font-size: 18rpx; color: #576b95; background: #eef2f7; padding: 2rpx 10rpx; border-radius: 10rpx; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }
</style>
