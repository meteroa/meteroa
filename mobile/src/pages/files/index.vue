<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" add-label="上传" @add="startUpload" />

    <scroll-view scroll-y class="content-scroll">
      <!-- Filters -->
      <!-- Category filter（换行排列，去掉横向滚动） -->
      <view class="cat-bar">
        <view v-for="c in categories" :key="c.value" :class="['cat-chip', { active: currentCat === c.value }]" @click="currentCat = c.value; loadFiles()">{{ c.label }}</view>
        <view :class="['cat-chip', { active: onlyExpiring }]" @click="onlyExpiring = !onlyExpiring; loadFiles()">⏰ 将到期</view>
      </view>

      <view v-if="files.length === 0" class="empty-card">
        <text class="empty-text">证件库为空，点右上角「上传」添加文件照片</text>
      </view>

      <!-- 文件列表：两列网格 -->
      <view class="file-grid" v-else>
        <view class="file-card" v-for="f in files" :key="f.id" @click="onTap(f)" @longpress="onLongPress(f)">
          <view class="file-thumb" :style="{ background: catBg(f.category) }">
            <text class="file-emoji">{{ catEmoji(f.category) }}</text>
          </view>
          <view class="file-info">
            <view class="file-title-row">
              <text class="file-name">{{ f.name }}</text>
            </view>
            <view class="file-badges">
              <text v-if="f.isPrivate === 1" class="expiry-badge private">🔒私密</text>
              <text v-if="f.expired" class="expiry-badge expired">已到期</text>
              <text v-else-if="f.expiringSoon" class="expiry-badge soon">将到期</text>
            </view>
            <text class="file-sub">{{ f.categoryLabel }}<text v-if="f.expiryDate"> · {{ f.expiryDate }}</text></text>
            <view class="file-tags" v-if="f.tags?.length">
              <text class="file-tag" v-for="t in f.tags.slice(0, 3)" :key="t">#{{ t }}</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <!-- Preview Modal -->
    <tm-modal v-model:show="showPreview" title="文件详情" :show-cancel="false" confirm-text="关闭" :height="620">
      <view class="preview-body">
        <image v-if="isImage(fullUrl(current.fileUrl))" :src="fullUrl(current.fileUrl)" mode="aspectFit" class="preview-img" />
        <view v-else class="pdf-preview" @click="openPreview">
          <text class="pdf-icon">📄</text>
          <text class="pdf-text">{{ isPdf(current.fileUrl) ? '点击预览 PDF' : '点击打开文件' }}</text>
        </view>
        <view class="preview-info">
          <text class="preview-name">{{ current.name }}</text>
          <text class="preview-line">{{ current.categoryLabel }} · 添加人 {{ current.creatorName }}</text>
          <text class="preview-line" v-if="current.expiryDate">到期: {{ current.expiryDate }}</text>
        </view>
        <view class="preview-actions">
          <view class="preview-btn" @click="openPreview">预览</view>
          <view class="preview-btn" @click="downloadFile">下载</view>
        </view>
      </view>
    </tm-modal>

    <!-- Metadata Modal -->
    <FHInputModal v-model:visible="showMeta" title="完善文件信息" confirm-text="保存" @confirm="submitMeta">
      <view class="form-group"><text class="form-label">名称</text><input class="form-input" v-model="metaForm.name" placeholder="如：户口本扫描" /></view>
      <view class="form-group">
        <text class="form-label">分类</text>
        <view class="type-grid">
          <view v-for="c in categories.filter(c => c.value !== 'all')" :key="c.value" :class="['type-option', { active: metaForm.category === c.value }]" @click="metaForm.category = c.value">{{ c.label }}</view>
        </view>
      </view>
      <view class="form-group"><text class="form-label">标签（逗号分隔）</text><input class="form-input" v-model="metaForm.tags" placeholder="如：重要,证件" /></view>
      <view class="form-group"><text class="form-label">到期日期</text><FHWheelDatePicker v-model="metaForm.expiryDate" placeholder="选择到期日（可选）" /></view>
      <view class="form-group">
        <view class="switch-row"><text class="form-label">公开给家庭</text><tm-switch v-model="metaForm.isPublic" color="#0ea5e9"></tm-switch></view>
        <text class="form-hint">默认仅自己可见，开启后家庭成员可见</text>
      </view>
      <view class="form-group"><text class="form-label">备注</text><FHMentionTextarea v-model="metaForm.remark" placeholder="可选，输入 @ 关联实体" height="110rpx" /></view>
    </FHInputModal>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import { api } from "../../utils/api";
import config from "../../config/index.js";

// 服务端源（从 API baseUrl 推导，如 http://127.0.0.1:8001/api → http://127.0.0.1:8001）
const SERVER_ORIGIN = (config.baseUrl || "").replace(/\/api$/, "");

const categories = [
  { label: "全部", value: "all" },
  { label: "证件", value: "id_card" },
  { label: "合同", value: "contract" },
  { label: "保险", value: "insurance" },
  { label: "教育", value: "education" },
  { label: "健康", value: "health" },
  { label: "其他", value: "other" },
];
const currentCat = ref("all");
const onlyExpiring = ref(false);
const files = ref<any[]>([]);

const showPreview = ref(false);
const current = ref<any>({});
const showMeta = ref(false);
const metaForm = ref<any>({ name: "", category: "id_card", tags: "", expiryDate: "", remark: "", url: "", isPublic: false });

function catEmoji(cat: string) {
  return { id_card: "🪪", contract: "📄", insurance: "🛡️", education: "🎓", health: "🏥", other: "📁" }[cat] || "📁";
}
function catBg(cat: string) {
  return { id_card: "#fef3c7", contract: "#e0e7ff", insurance: "#dcfce7", education: "#fae8ff", health: "#fce7f3", other: "#f3f4f6" }[cat] || "#f3f4f6";
}

async function loadFiles() {
  try {
    const params: any = {};
    if (currentCat.value !== "all") params.category = currentCat.value;
    if (onlyExpiring.value) params.expiring = 30;
    const res = await api.getFiles(params);
    if (res.code === 200) files.value = res.data || [];
  } catch {}
}

function isImage(url: string) {
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(url) || url.startsWith("data:image");
}

function isPdf(url: string) {
  return /\.pdf$/i.test(url);
}

function fullUrl(url: string) {
  if (!url) return "";
  return url.startsWith("http") ? url : SERVER_ORIGIN + url;
}

function onTap(f: any) {
  current.value = f;
  showPreview.value = true;
}

// 预览：图片相册预览；PDF 打开（H5 新窗口，App 用 openDocument）
function openPreview() {
  const url = fullUrl(current.value.fileUrl);
  if (isImage(url)) {
    uni.previewImage({ urls: [url] });
    return;
  }
  if (isPdf(url)) {
    // #ifdef H5
    window.open(url, "_blank");
    // #endif
    // #ifndef H5
    uni.downloadFile({
      url,
      success: (res) => {
        uni.openDocument({ filePath: res.tempFilePath, showMenu: true });
      },
      fail: () => uni.showToast({ title: "下载失败", icon: "none" }),
    });
    // #endif
    return;
  }
  // 其他类型：直接打开
  // #ifdef H5
  window.open(url, "_blank");
  // #endif
}

// 下载 / 保存到本地
function downloadFile() {
  const url = fullUrl(current.value.fileUrl);
  // #ifdef H5
  const a = document.createElement("a");
  a.href = url;
  a.download = current.value.name || "file";
  a.click();
  uni.showToast({ title: "已开始下载", icon: "success" });
  // #endif
  // #ifndef H5
  uni.downloadFile({
    url,
    success: (res) => {
      uni.openDocument({ filePath: res.tempFilePath, showMenu: true });
    },
    fail: () => uni.showToast({ title: "下载失败", icon: "none" }),
  });
  // #endif
}

function onLongPress(f: any) {
  uni.showActionSheet({
    itemList: ["删除"],
    success: async (r) => {
      if (r.tapIndex === 0) {
        uni.showModal({
          title: "删除文件",
          content: `删除「${f.name}」？`,
          success: async (res) => {
            if (res.confirm) {
              try { await api.deleteFile(f.id); await loadFiles(); } catch {}
            }
          },
        });
      }
    },
  });
}

function startUpload() {
  // #ifdef H5
  // H5 使用原生 file input，稳定支持图片 + PDF
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,.pdf,.jpg,.jpeg,.png,.gif,.webp";
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    await doUpload(file);
    input.value = "";
  };
  input.click();
  // #endif

  // #ifndef H5
  // App / 小程序：chooseFile（图片+PDF），不支持则降级 chooseImage
  const cf: any = (uni as any).chooseFile;
  if (typeof cf === "function") {
    try {
      cf({
        count: 1,
        extension: [".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf"],
        success: (r: any) => {
          const path = r.tempFiles?.[0]?.path || r.tempFilePaths?.[0];
          if (path) doUpload({ uri: path, name: path.split("/").pop() || "file" });
        },
        fail: () => fallbackImage(),
      });
      return;
    } catch {
      /* 降级 */
    }
  }
  fallbackImage();
  // #endif
}

function fallbackImage() {
  uni.chooseImage({
    count: 1,
    success: (r) => {
      const p = r.tempFilePaths?.[0];
      if (p) doUpload({ uri: p, name: p.split("/").pop() || "file" });
    },
  });
}

// 上传单个文件到 /api/upload（H5 用 FormData，App 用 uni.uploadFile）
async function doUpload(file: any) {
  uni.showLoading({ title: "上传中..." });
  try {
    const token = uni.getStorageSync("familyhub_token");
    let res: any = null;
    // #ifdef H5
    const fd = new FormData();
    fd.append("file", file);
    const resp = await fetch(SERVER_ORIGIN + "/api/upload", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    res = await resp.json();
    // #endif
    // #ifndef H5
    res = await new Promise((resolve, reject) => {
      uni.uploadFile({
        url: `${SERVER_ORIGIN}/api/upload`,
        filePath: file.uri,
        name: "file",
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success: (u) => { try { resolve(JSON.parse(u.data)); } catch (e) { reject(e); } },
        fail: reject,
      });
    });
    // #endif
    uni.hideLoading();
    if (res && res.code === 200 && res.data?.url) {
      const fileName = (file && file.name) || res.data.name || "";
      metaForm.value = { name: fileName, category: "id_card", tags: "", expiryDate: "", remark: "", url: res.data.url, isPublic: false };
      showMeta.value = true;
    } else {
      uni.showToast({ title: (res && res.msg) || "上传失败", icon: "none" });
    }
  } catch {
    uni.hideLoading();
    uni.showToast({ title: "上传失败", icon: "none" });
  }
}

async function submitMeta() {
  if (!metaForm.value.name.trim()) { uni.showToast({ title: "请输入名称", icon: "none" }); return; }
  try {
    const res = await api.createFile({
      name: metaForm.value.name.trim(),
      category: metaForm.value.category,
      tags: metaForm.value.tags,
      fileUrl: metaForm.value.url,
      expiryDate: metaForm.value.expiryDate || null,
      remark: metaForm.value.remark,
      isPrivate: metaForm.value.isPublic ? 0 : 1,
    });
    if (res.code === 200) {
      uni.showToast({ title: "已保存到证件库", icon: "success" });
      showMeta.value = false;
      await loadFiles();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch {}
}

onMounted(() => { loadFiles(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; min-height: 100vh; background: #f6f7f8; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; padding: 24rpx; box-sizing: border-box; }

.cat-bar { display: flex; flex-wrap: wrap; gap: 12rpx; margin-bottom: 20rpx; }
.cat-chip { padding: 10rpx 24rpx; background: #ffffff; border: 2rpx solid #e5e5e5; border-radius: 24rpx; font-size: 24rpx; color: #5f6368; }
.cat-chip.active { background: #0ea5e9; border-color: #0ea5e9; color: #fff; }

.file-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16rpx; }
.file-card { background: #ffffff; border-radius: 20rpx; padding: 20rpx; display: flex; flex-direction: column; gap: 12rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.file-thumb { width: 100%; height: 140rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; font-size: 48rpx; flex-shrink: 0; }
.file-info { display: flex; flex-direction: column; gap: 4rpx; min-width: 0; }
.file-title-row { display: flex; align-items: center; }
.file-name { font-size: 26rpx; font-weight: 600; color: #1a1a1a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-badges { display: flex; gap: 8rpx; margin-top: 2rpx; }
.expiry-badge { font-size: 18rpx; padding: 2rpx 12rpx; border-radius: 10rpx; }
.expiry-badge.expired { background: #f3f4f6; color: #9ca3af; }
.expiry-badge.soon { background: #fef2f2; color: #ef4444; }
.expiry-badge.private { background: #f3f4f6; color: #6b7280; }
.switch-row { display: flex; align-items: center; justify-content: space-between; }
.form-hint { font-size: 20rpx; color: #9ca3af; margin-top: 8rpx; display: block; }
.file-sub { font-size: 22rpx; color: #888888; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-tags { display: flex; flex-wrap: wrap; gap: 8rpx; }
.file-tag { font-size: 18rpx; color: #0ea5e9; }

.empty-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; }
.empty-text { font-size: 26rpx; color: #888888; }

.preview-body { display: flex; flex-direction: column; gap: 24rpx; }
.preview-img { width: 100%; height: 360rpx; background: #f3f4f6; border-radius: 20rpx; }
.pdf-preview { width: 100%; height: 360rpx; background: #f8fafc; border: 2rpx dashed #d1d5db; border-radius: 20rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12rpx; cursor: pointer; }
.pdf-icon { font-size: 72rpx; }
.pdf-text { font-size: 24rpx; color: #576b95; }
.preview-info { display: flex; flex-direction: column; gap: 8rpx; }
.preview-name { font-size: 30rpx; font-weight: 700; color: #1a1a1a; }
.preview-line { font-size: 24rpx; color: #6b7280; }
.preview-actions { display: flex; gap: 16rpx; }
.preview-btn { flex: 1; height: 80rpx; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 600; }
.preview-btn:nth-child(1) { background: #0ea5e9; color: #fff; }
.preview-btn:nth-child(2) { background: #1a1d2e; color: #fff; }

.form-group { margin-bottom: 24rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.type-grid { display: flex; gap: 16rpx; flex-wrap: wrap; }
.type-option { padding: 12rpx 26rpx; border: 2rpx solid #e5e5e5; border-radius: 16rpx; font-size: 24rpx; color: #5f6368; background: #fafafa; }
.type-option.active { background: #e0f2fe; border-color: #0ea5e9; color: #0369a1; font-weight: 600; }
</style>
