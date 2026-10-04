<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as vectorApi from '@/api/vector'
import * as adminApi from '@/api/admin'

const status = ref<vectorApi.VectorStatus>({
  engine: 'Alibaba Zvec (In-Process Proxima)',
  collectionName: 'family_knowledge',
  storagePath: 'server/data/zvec/family_knowledge',
  docCount: 0,
  dimension: 1024,
  metric: 'COSINE',
  isReady: false,
})

const families = ref<adminApi.AdminFamilyRow[]>([])
const selectedFamilyId = ref<number | undefined>(undefined)
const syncing = ref(false)
const syncResult = ref<{ totalIndexed: number; types: Record<string, number> } | null>(null)

// ── 语义检索试验台 ──
const searchQuery = ref('')
const searchDocType = ref('')
const searchTopK = ref(5)
const searching = ref(false)
const searchResults = ref<vectorApi.VectorSearchResultItem[]>([])
const searchProvider = ref<'cloud' | 'local'>('local')
const searched = ref(false)

// ── RAG 智能问答试验台 ──
const ragQuestion = ref('')
const asking = ref(false)
const ragAnswer = ref('')
const ragRetrieved = ref<vectorApi.VectorSearchResultItem[]>([])

const docTypeMap: Record<string, { label: string; color: string }> = {
  log: { label: '家庭日志', color: 'primary' },
  note: { label: '备忘笔记', color: 'warning' },
  recipe: { label: '灵感厨房', color: 'success' },
  gift: { label: '人情礼薄', color: 'danger' },
  asset: { label: '家庭资产', color: 'info' },
}

async function loadStatus() {
  try {
    const res = await vectorApi.getVectorStatus()
    if (res.code === 200 && res.data) {
      status.value = res.data
    }
  } catch (err) {
    console.error('加载向量库状态失败', err)
  }
}

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200 && res.data) {
      families.value = res.data.items || []
      if (families.value.length > 0 && !selectedFamilyId.value) {
        selectedFamilyId.value = families.value[0].id
      }
    }
  } catch (err) {
    console.error('加载家庭失败', err)
  }
}

async function handleSync() {
  syncing.value = true
  syncResult.value = null
  try {
    const res = await vectorApi.syncVectorKnowledge(selectedFamilyId.value)
    if (res.code === 200 && res.data) {
      ElMessage.success(res.msg || '全量同步索引成功')
      syncResult.value = res.data
      loadStatus()
    }
  } catch (err: any) {
    ElMessage.error(err.response?.data?.msg || '同步失败')
  } finally {
    syncing.value = false
  }
}

async function handleSearch() {
  if (!selectedFamilyId.value) {
    ElMessage.warning('请选择目标家庭')
    return
  }
  if (!searchQuery.value.trim()) {
    ElMessage.warning('请输入搜索关键词或意图句子')
    return
  }

  searching.value = true
  searched.value = true
  try {
    const res = await vectorApi.searchVector({
      familyId: selectedFamilyId.value,
      query: searchQuery.value.trim(),
      docType: searchDocType.value || undefined,
      topK: searchTopK.value,
    })
    if (res.code === 200 && res.data) {
      searchResults.value = res.data.items || []
      searchProvider.value = res.data.provider || 'local'
    }
  } catch (err: any) {
    ElMessage.error(err.response?.data?.msg || '语义搜索失败')
  } finally {
    searching.value = false
  }
}

async function handleAsk() {
  if (!selectedFamilyId.value) {
    ElMessage.warning('请选择目标家庭')
    return
  }
  if (!ragQuestion.value.trim()) {
    ElMessage.warning('请输入提问问题')
    return
  }

  asking.value = true
  ragAnswer.value = ''
  ragRetrieved.value = []
  try {
    const res = await vectorApi.askVectorRag({
      familyId: selectedFamilyId.value,
      question: ragQuestion.value.trim(),
    })
    if (res.code === 200 && res.data) {
      ragAnswer.value = res.data.answer || ''
      ragRetrieved.value = res.data.retrievedChunks || []
    }
  } catch (err: any) {
    ElMessage.error(err.response?.data?.msg || 'RAG 问答请求失败')
  } finally {
    asking.value = false
  }
}

onMounted(() => {
  loadStatus()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶部核心引擎与状态指标卡 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">向量检索核心引擎</div>
            <div class="text-lg font-bold text-slate-800">阿里 Zvec (Proxima)</div>
            <div class="text-xs text-emerald-600 font-medium mt-1">● In-Process 嵌入式运行</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-2xl text-orange-500">
            ⚡
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">已建立向量索引</div>
            <div class="text-2xl font-bold text-indigo-600 font-mono">{{ status.docCount }} 条</div>
            <div class="text-xs text-slate-400 mt-1">集合: {{ status.collectionName }}</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-2xl text-indigo-500">
            📚
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">向量维度与度量</div>
            <div class="text-xl font-bold text-slate-800">{{ status.dimension }} 维</div>
            <div class="text-xs text-slate-500 mt-1">距离度量: {{ status.metric }} (余弦)</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-2xl text-blue-500">
            📐
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">持久化存储路径</div>
            <div class="text-xs font-mono text-slate-700 font-medium truncate max-w-[180px]" :title="status.storagePath">
              {{ status.storagePath }}
            </div>
            <div class="text-xs text-slate-400 mt-1">本地挂载 · 零外部网络依赖</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-2xl text-emerald-500">
            💾
          </div>
        </div>
      </el-card>
    </div>

    <!-- 向量库管理与同步工具栏 -->
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between flex-wrap gap-3">
        <div class="flex items-center gap-3">
          <span class="text-sm font-medium text-slate-700">目标家庭：</span>
          <el-select v-model="selectedFamilyId" placeholder="选择家庭" class="w-48">
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <span class="text-xs text-slate-400">将把该家庭的日志、笔记、菜谱、人情账、资产全面向量化</span>
        </div>

        <div class="flex items-center gap-2">
          <el-button
            type="primary"
            :loading="syncing"
            @click="handleSync"
          >
            {{ syncing ? '正在构建向量索引...' : '一键全量构建向量索引' }}
          </el-button>
          <el-button @click="loadStatus">刷新状态</el-button>
        </div>
      </div>

      <!-- 同步结果反馈卡 -->
      <div v-if="syncResult" class="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between">
        <div>
          🎉 成功索引 <strong>{{ syncResult.totalIndexed }}</strong> 条业务数据！
          其中日志: {{ syncResult.types?.logs || 0 }}，
          笔记: {{ syncResult.types?.notes || 0 }}，
          菜谱: {{ syncResult.types?.recipes || 0 }}，
          人情礼簿: {{ syncResult.types?.gifts || 0 }}，
          资产: {{ syncResult.types?.assets || 0 }}
        </div>
        <div class="text-emerald-600 font-mono">Zvec Indexing Done</div>
      </div>
    </el-card>

    <!-- 核心功能交互 Tab：语义检索实验台 & RAG 问答试验台 -->
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <el-tabs>
        <!-- ── Tab 1: 语义检索试验台 ── -->
        <el-tab-pane label="🔍 向量语义检索试验台">
          <div class="space-y-4 pt-2">
            <!-- 搜索工具栏 -->
            <div class="flex items-center gap-3 flex-wrap">
              <el-input
                v-model="searchQuery"
                placeholder="输入自然语言意图搜索，如：“宝宝接种发烧怎么处理”、“乔迁喜事随礼多少”、“下雨天喝的暖胃汤”..."
                clearable
                class="flex-1 min-w-[320px]"
                @keyup.enter="handleSearch"
              />

              <el-select v-model="searchDocType" placeholder="业务类型" clearable class="w-36">
                <el-option label="全部类型" value="" />
                <el-option label="家庭日志" value="log" />
                <el-option label="备忘笔记" value="note" />
                <el-option label="灵感厨房" value="recipe" />
                <el-option label="人情礼薄" value="gift" />
                <el-option label="家庭资产" value="asset" />
              </el-select>

              <div class="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Top-K:</span>
                <el-input-number v-model="searchTopK" :min="1" :max="20" size="small" class="w-24" />
              </div>

              <el-button type="primary" :loading="searching" @click="handleSearch">
                语义检索
              </el-button>
            </div>

            <!-- 搜索信息栏 -->
            <div v-if="searched" class="flex items-center justify-between text-xs text-slate-500 px-1">
              <div>
                检索用时毫秒级，召回 <strong>{{ searchResults.length }}</strong> 条最相关片段
              </div>
              <div>
                嵌入向量提供方：
                <el-tag size="small" :type="searchProvider === 'cloud' ? 'success' : 'info'">
                  {{ searchProvider === 'cloud' ? '云端神经网络嵌入 (text-embedding-v3)' : '本地高维特征嵌入 (离线引擎)' }}
                </el-tag>
              </div>
            </div>

            <!-- 检索结果列表 -->
            <div v-if="searchResults.length > 0" class="space-y-3">
              <div
                v-for="item in searchResults"
                :key="item.id"
                class="p-4 rounded-xl border border-slate-200/90 bg-white hover:border-indigo-300 transition-all shadow-sm"
              >
                <div class="flex items-center justify-between mb-2">
                  <div class="flex items-center gap-2">
                    <el-tag size="small" :type="(docTypeMap[item.docType]?.color as any) || 'info'">
                      {{ docTypeMap[item.docType]?.label || item.docType }}
                    </el-tag>
                    <span class="font-bold text-slate-800 text-sm">{{ item.title }}</span>
                    <span v-if="item.date" class="text-xs text-slate-400">📅 {{ item.date }}</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs text-slate-400">相似度评分:</span>
                    <span class="font-mono font-bold text-sm text-indigo-600">
                      {{ (item.score * 100).toFixed(1) }}%
                    </span>
                  </div>
                </div>

                <div class="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 whitespace-pre-wrap leading-relaxed font-sans">
                  {{ item.content }}
                </div>
              </div>
            </div>

            <div v-else-if="searched && !searching" class="text-center py-12 text-slate-400">
              <div class="text-3xl mb-2">🍃</div>
              <div>未找到与该意图高度匹配的内容，请尝试点击上方【一键全量构建向量索引】后重试</div>
            </div>
          </div>
        </el-tab-pane>

        <!-- ── Tab 2: RAG 智能问答试验台 ── -->
        <el-tab-pane label="🧠 Zvec + RAG 智能生活管家问答">
          <div class="space-y-4 pt-2">
            <div class="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3.5 text-xs text-indigo-900 leading-relaxed">
              💡 <strong>RAG 工作原理</strong>：系统先使用阿里 Zvec 向量数据库在毫米级内检索出与提问最相关的真实家庭记录（日志、账目、菜谱、礼薄），随后将客观证据注入 Prompt 喂给大模型，彻底杜绝 AI 幻觉，精准回答家庭生活事实。
            </div>

            <div class="flex items-center gap-3">
              <el-input
                v-model="ragQuestion"
                placeholder="向家庭管家提问，如：“上次谁结婚我们随了多少礼？”、“我们家有谁海鲜过敏？”、“宝宝最近一次量体温多少度？”..."
                class="flex-1"
                clearable
                @keyup.enter="handleAsk"
              />
              <el-button type="success" :loading="asking" @click="handleAsk">
                {{ asking ? '管家思考中...' : '向管家提问' }}
              </el-button>
            </div>

            <!-- 问答回答卡片 -->
            <div v-if="ragAnswer" class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <span class="text-lg">🤖</span>
                  <span class="font-bold text-slate-800 text-sm">AI 生活管家解答</span>
                </div>
                <div class="text-xs text-slate-400">基于 Zvec 召回客观家庭档案生成</div>
              </div>

              <div class="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {{ ragAnswer }}
              </div>

              <!-- 召回证据源展开面板 -->
              <div v-if="ragRetrieved.length > 0" class="pt-2 border-t border-slate-100">
                <el-collapse>
                  <el-collapse-item title="查看检索依据的家庭知识片段 (Zvec Top-K Chunks)">
                    <div class="space-y-2 mt-2">
                      <div
                        v-for="(chunk, idx) in ragRetrieved"
                        :key="chunk.id"
                        class="p-2.5 rounded bg-slate-50 border border-slate-200/60 text-xs text-slate-600"
                      >
                        <div class="flex justify-between font-medium text-slate-700 mb-1">
                          <span>#{{ idx + 1 }} {{ chunk.title }} ({{ chunk.docType }})</span>
                          <span class="font-mono text-indigo-600">相似度: {{ (chunk.score * 100).toFixed(1) }}%</span>
                        </div>
                        <div class="text-slate-500 whitespace-pre-wrap">{{ chunk.content }}</div>
                      </div>
                    </div>
                  </el-collapse-item>
                </el-collapse>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>
