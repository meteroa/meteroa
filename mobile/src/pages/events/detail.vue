<template>
  <view class="page-wrap">
    <FHHeader :title="log?.title || '事件详情'" fallback-url="/pages/events/index" :show-back="true" />

    <scroll-view scroll-y class="content-scroll" v-if="log">
      <!-- Hero -->
      <view class="hero-card">
        <view class="hero-emoji">🎉</view>
        <view class="hero-main">
          <view class="hero-title"><FHBracketText :text="log.title" /></view>
          <view class="hero-meta">
            <text class="hero-date">📅 {{ log.logDate }}</text>
            <text class="hero-author" v-if="log.creator">👤 {{ log.creator.nickname }}</text>
            <text class="hero-assoc" v-if="detailAssoc" @click.stop="navigateToName(detailAssoc)">{{ detailAssoc }}</text>
          </view>
        </view>
      </view>

      <!-- Content -->
      <view class="info-card" v-if="log.content">
        <text class="card-title">📝 描述</text>
        <view class="content-text">
          <FHMentionText :text="log.content" />
        </view>
      </view>

      <!-- Related entities -->
      <view class="info-card" v-if="relatedList.length > 0">
        <text class="card-title">🏷️ 关联实体</text>
        <view class="rel-chips">
          <view class="rel-chip" v-for="re in relatedList" :key="re.id" @click="goEntity(re.id)">
            {{ getEmoji(re.type) }} {{ re.name }}
          </view>
        </view>
      </view>

      <!-- Pics -->
      <view class="info-card" v-if="picsList.length > 0">
        <text class="card-title">🖼️ 图片</text>
        <view class="pics-grid">
          <image v-for="(p, i) in picsList" :key="i" :src="fullUrl(p)" mode="aspectFill" class="pic" @click="preview(i)"></image>
        </view>
      </view>

      <view class="created-at">创建于 {{ formatDate(log.createdAt) }}</view>
    </scroll-view>

    <!-- Footer actions -->
    <view class="footer-actions" v-if="log">
      <view class="btn-outlined" @click="goEdit">
        <text class="btn-text">✏️ 编辑</text>
      </view>
      <view class="btn-danger" @click="confirmDelete">
        <text class="btn-text">🗑️ 删除</text>
      </view>
    </view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import FHBracketText from "../../components/FHBracketText.vue";
import { navigateToName, extractAssocName } from "../../utils/navigate";
import config from "../../config/index";
import { api } from "../../utils/api";

const log = ref<any>(null);
const logId = ref<number | null>(null);

const typeEmojiMap: Record<string, string> = { person: "👨", vehicle: "🚗", house: "🏠", pet: "🐾", device: "📱", other: "📦" };
function getEmoji(type: string) { return typeEmojiMap[type] || "📦"; }

const relatedList = computed(() => {
  if (!log.value) return [];
  const list: any[] = [];
  const seen = new Set<number>();
  if (log.value.entity) { list.push(log.value.entity); seen.add(log.value.entity.id); }
  (log.value.relatedEntities || []).forEach((re: any) => {
    if (!seen.has(re.id)) { list.push(re); seen.add(re.id); }
  });
  return list;
});

const picsList = computed(() => {
  if (!log.value?.pics) return [];
  return String(log.value.pics).split(",").filter(Boolean);
});

const detailAssoc = computed(() => extractAssocName(log.value?.title || ''));

function fullUrl(p: string) {
  if (!p) return "";
  if (p.startsWith("http") || p.startsWith("data:")) return p;
  return `${config.baseUrl.replace(/\/api$/, '')}${p.startsWith('/') ? '' : '/'}${p}`;
}

function preview(idx: number) {
  uni.previewImage({ urls: picsList.value.map(fullUrl), current: fullUrl(picsList.value[idx]) });
}

function formatDate(t: string) {
  if (!t || t === "CURRENT_TIMESTAMP") return "";
  return String(t).substring(0, 16).replace("T", " ");
}

async function loadDetail() {
  if (!logId.value) return;
  try {
    const res = await api.getFamilyLogDetail(logId.value);
    if (res.code === 200 && res.data) log.value = res.data;
    else uni.showToast({ title: res.msg || "加载失败", icon: "none" });
  } catch {
    uni.showToast({ title: "加载失败", icon: "none" });
  }
}

function goEntity(entityId: number) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${entityId}` });
}

function goEdit() {
  if (!logId.value) return;
  uni.navigateTo({ url: `/pages/family/log-add?id=${logId.value}` });
}

function confirmDelete() {
  uni.showModal({
    title: "删除事件",
    content: `确定要删除「${log.value?.title || ''}」吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyLog(logId.value!);
          if (r.code === 200) {
            uni.showToast({ title: "已删除", icon: "success" });
            setTimeout(() => uni.navigateBack(), 800);
          } else {
            uni.showToast({ title: r.msg || "删除失败", icon: "none" });
          }
        } catch {
          uni.showToast({ title: "删除失败", icon: "none" });
        }
      }
    },
  });
}

onLoad((options: any) => {
  if (options?.id) {
    logId.value = Number(options.id);
    loadDetail();
  }
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; padding: 24rpx; box-sizing: border-box; }

.hero-card { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 32rpx; padding: 32rpx; margin-bottom: 24rpx; display: flex; gap: 24rpx; align-items: center; box-shadow: 0 4rpx 16rpx rgba(0,0,0,0.03); }
.hero-emoji { width: 96rpx; height: 96rpx; border-radius: 28rpx; background: #fff7ed; display: flex; align-items: center; justify-content: center; font-size: 44rpx; flex-shrink: 0; }
.hero-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10rpx; }
.hero-title { font-size: 34rpx; font-weight: 800; color: #000; }
.hero-meta { display: flex; flex-wrap: wrap; gap: 16rpx; font-size: 24rpx; color: #8f9499; }
.hero-assoc { font-size: 22rpx; color: #7c3aed; background: #f5f3ff; border: 1rpx solid rgba(124,58,237,0.3); padding: 2rpx 14rpx; border-radius: 12rpx; font-weight: 600; }

.info-card { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 28rpx; padding: 28rpx; margin-bottom: 24rpx; }
.card-title { font-size: 28rpx; font-weight: 700; color: #000; margin-bottom: 16rpx; display: block; }
.content-text { font-size: 28rpx; color: #374151; line-height: 1.6; }

.rel-chips { display: flex; flex-wrap: wrap; gap: 12rpx; }
.rel-chip { padding: 10rpx 24rpx; background: #f0faf4; border: 1rpx solid rgba(31,190,107,0.3); color: #1fbe6b; border-radius: 20rpx; font-size: 24rpx; font-weight: 600; }
.rel-chip:active { background: #1fbe6b; color: #fff; }

.pics-grid { display: flex; flex-wrap: wrap; gap: 16rpx; }
.pic { width: 200rpx; height: 200rpx; border-radius: 16rpx; border: 1rpx solid #e5e5e5; }

.created-at { text-align: center; font-size: 22rpx; color: #b0b6bf; padding: 8rpx 0 24rpx; }

.footer-actions { display: flex; gap: 20rpx; padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); background: #ffffff; border-top: 1rpx solid #e5e5e5; flex-shrink: 0; }
.footer-actions .btn-outlined, .footer-actions .btn-danger { flex: 1; height: 84rpx; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; }
.btn-outlined { background: #f6f7f8; border: 2rpx solid #1fbe6b; }
.btn-danger { background: #fee2e2; border: 2rpx solid #ea5b5b; }
.btn-text { font-size: 28rpx; font-weight: 600; }
.btn-outlined .btn-text { color: #1fbe6b; }
.btn-danger .btn-text { color: #ea5b5b; }
</style>
