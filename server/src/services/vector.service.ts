import fs from 'fs';
import path from 'path';
import {
  ZVecCreateAndOpen,
  ZVecOpen,
  ZVecCollectionSchema,
  ZVecDataType,
  ZVecIndexType,
  ZVecMetricType,
  type ZVecCollection,
} from '@zvec/zvec';
import { prisma } from '../lib/prisma';
import { getEmbedding, EMBEDDING_DIM } from './embedding.service';

// 向量数据库本地持久化目录（位于 server/database/zvec 下，与 meteroa.db 同级隔离）
const ZVEC_BASE_DIR = path.resolve(__dirname, '../../database/zvec');
const COLLECTION_NAME = 'family_knowledge';
const COLLECTION_PATH = path.join(ZVEC_BASE_DIR, COLLECTION_NAME);

let collectionInstance: ZVecCollection | null = null;

/**
 * 获取或初始化 Zvec 向量数据库集合
 */
export function getVectorCollection(): ZVecCollection {
  if (collectionInstance) {
    return collectionInstance;
  }

  // 确保目录存在
  if (!fs.existsSync(ZVEC_BASE_DIR)) {
    fs.mkdirSync(ZVEC_BASE_DIR, { recursive: true });
  }

  const schema = new ZVecCollectionSchema({
    name: COLLECTION_NAME,
    vectors: [
      {
        name: 'embedding',
        dataType: ZVecDataType.VECTOR_FP32,
        dimension: EMBEDDING_DIM,
      },
    ],
    fields: [
      { name: 'familyId', dataType: ZVecDataType.INT32 },
      { name: 'docType', dataType: ZVecDataType.STRING },
      { name: 'sourceId', dataType: ZVecDataType.INT32 },
      { name: 'title', dataType: ZVecDataType.STRING },
      { name: 'content', dataType: ZVecDataType.STRING },
      { name: 'date', dataType: ZVecDataType.STRING },
    ],
  });

  try {
    if (fs.existsSync(COLLECTION_PATH)) {
      collectionInstance = ZVecOpen(COLLECTION_PATH);
    } else {
      collectionInstance = ZVecCreateAndOpen(COLLECTION_PATH, schema);
    }
  } catch (err) {
    console.warn('[Zvec] 集合打开失败，尝试重新创建集合:', err);
    collectionInstance = ZVecCreateAndOpen(COLLECTION_PATH, schema);
  }

  return collectionInstance;
}

export interface KnowledgeDocument {
  id: string; // e.g. "log_12", "note_5", "gift_8", "recipe_3", "asset_1"
  familyId: number;
  docType: 'log' | 'note' | 'recipe' | 'gift' | 'asset';
  sourceId: number;
  title: string;
  content: string;
  date?: string;
}

export interface SearchResultItem {
  id: string;
  score: number;
  docType: string;
  sourceId: number;
  title: string;
  content: string;
  date: string;
}

/**
 * 索引或更新单个知识文档
 */
export async function indexDocument(doc: KnowledgeDocument): Promise<void> {
  const col = getVectorCollection();
  const textToEmbed = `${doc.title}\n${doc.content}`.trim();
  const { vector } = await getEmbedding(textToEmbed);

  col.upsertSync({
    id: doc.id,
    vectors: { embedding: vector },
    fields: {
      familyId: doc.familyId,
      docType: doc.docType,
      sourceId: doc.sourceId,
      title: (doc.title || '').slice(0, 200),
      content: (doc.content || '').slice(0, 2000),
      date: doc.date || '',
    },
  });
}

/**
 * 删除单个文档
 */
export function removeDocument(id: string): void {
  try {
    const col = getVectorCollection();
    col.deleteSync(id);
  } catch (err) {
    console.warn('[Zvec] 删除文档失败:', id, err);
  }
}

/**
 * 基于自然语言意图进行向量相似度搜索
 */
export async function searchKnowledge(params: {
  familyId: number;
  query: string;
  docType?: string;
  topK?: number;
}): Promise<{ items: SearchResultItem[]; query: string; provider: string }> {
  const col = getVectorCollection();
  const { vector, provider } = await getEmbedding(params.query);

  let filter = `familyId = ${params.familyId}`;
  if (params.docType && ['log', 'note', 'recipe', 'gift', 'asset'].includes(params.docType)) {
    filter += ` AND docType = '${params.docType}'`;
  }

  const topk = Math.max(1, Math.min(20, params.topK || 5));

  const rawResults = col.querySync({
    fieldName: 'embedding',
    vector,
    filter,
    topk,
  });

  const items: SearchResultItem[] = rawResults.map((r) => ({
    id: r.id,
    score: Math.round(r.score * 1000) / 1000,
    docType: r.fields?.docType || '',
    sourceId: Number(r.fields?.sourceId || 0),
    title: r.fields?.title || '',
    content: r.fields?.content || '',
    date: r.fields?.date || '',
  }));

  return { items, query: params.query, provider };
}

/**
 * 一键全量扫描同步家庭知识库到 Zvec
 */
export async function syncFamilyKnowledge(familyId: number): Promise<{
  indexedCount: number;
  types: Record<string, number>;
}> {
  const types: Record<string, number> = {
    logs: 0,
    notes: 0,
    recipes: 0,
    gifts: 0,
    assets: 0,
  };

  // 1. 同步家庭日志 (FamilyLog)
  const logs = await prisma.familyLog.findMany({
    where: { familyId },
  });
  for (const log of logs) {
    await indexDocument({
      id: `log_${log.id}`,
      familyId,
      docType: 'log',
      sourceId: log.id,
      title: log.title || '家庭日志',
      content: log.content || '',
      date: log.logDate || '',
    });
    types.logs++;
  }

  // 2. 同步备忘笔记 (FamilyNote)
  const notes = await prisma.familyNote.findMany({
    where: { familyId },
  });
  for (const note of notes) {
    await indexDocument({
      id: `note_${note.id}`,
      familyId,
      docType: 'note',
      sourceId: note.id,
      title: note.title || '备忘笔记',
      content: note.content || '',
      date: note.createdAt?.slice(0, 10) || '',
    });
    types.notes++;
  }

  // 3. 同步灵感厨房菜谱 (FamilyRecipe)
  const recipes = await prisma.familyRecipe.findMany({
    where: { familyId },
  });
  for (const r of recipes) {
    let ingStr = '';
    try {
      const ings = JSON.parse(r.ingredients);
      ingStr = Array.isArray(ings) ? ings.map((i: any) => `${i.name} ${i.amount || ''}`).join('、') : '';
    } catch {
      ingStr = r.ingredients;
    }
    const fullText = `难度:${r.difficulty || '常规'} | 耗时:${r.cookingTime || '未知'}\n食材:${ingStr}\n技巧:${r.tips || ''}`;
    await indexDocument({
      id: `recipe_${r.id}`,
      familyId,
      docType: 'recipe',
      sourceId: r.id,
      title: r.title,
      content: fullText,
      date: r.createdAt?.slice(0, 10) || '',
    });
    types.recipes++;
  }

  // 4. 同步人情礼薄 (GiftRecord)
  const gifts = await prisma.giftRecord.findMany({
    where: { familyId },
    include: { person: true },
  });
  for (const g of gifts) {
    const personName = g.person ? `${g.person.name}(${g.person.relationship})` : '亲友';
    const directionStr = g.direction === 'give' ? '随礼支出(对方办)' : '收礼进账(我方办)';
    const text = `${personName} · ${g.eventType} · ${directionStr}\n金额: ¥${g.amount}元${g.giftItem ? '，随礼礼物:' + g.giftItem : ''}${g.returnItem ? '，回礼:' + g.returnItem : ''}${g.notes ? '。备注:' + g.notes : ''}`;
    await indexDocument({
      id: `gift_${g.id}`,
      familyId,
      docType: 'gift',
      sourceId: g.id,
      title: `人情礼簿：${personName} · ${g.eventType}`,
      content: text,
      date: g.date,
    });
    types.gifts++;
  }

  // 5. 同步家庭资产 (FamilyAsset)
  const assets = await prisma.familyAsset.findMany({
    where: { familyId },
  });
  for (const a of assets) {
    const text = `分类:${a.assetType} | 存放位置:${a.location || '家庭'} | 估值:¥${a.value}元\n说明:${a.description || ''}`;
    await indexDocument({
      id: `asset_${a.id}`,
      familyId,
      docType: 'asset',
      sourceId: a.id,
      title: `资产：${a.name}`,
      content: text,
      date: a.createdAt?.slice(0, 10) || '',
    });
    types.assets++;
  }

  const total = Object.values(types).reduce((a, b) => a + b, 0);
  return { indexedCount: total, types };
}

/**
 * 获取当前向量数据库总体状态
 */
export function getVectorStats(): {
  engine: string;
  collectionName: string;
  storagePath: string;
  docCount: number;
  dimension: number;
  metric: string;
  isReady: boolean;
} {
  try {
    const col = getVectorCollection();
    const stats = col.stats;
    return {
      engine: 'Alibaba Zvec (In-Process Proxima Engine)',
      collectionName: COLLECTION_NAME,
      storagePath: COLLECTION_PATH,
      docCount: stats.docCount || 0,
      dimension: EMBEDDING_DIM,
      metric: 'COSINE',
      isReady: true,
    };
  } catch (err: any) {
    return {
      engine: 'Alibaba Zvec (In-Process Proxima Engine)',
      collectionName: COLLECTION_NAME,
      storagePath: COLLECTION_PATH,
      docCount: 0,
      dimension: EMBEDDING_DIM,
      metric: 'COSINE',
      isReady: false,
    };
  }
}

/**
 * 清空向量知识库集合及持久化文件
 */
export function clearVectorCollection(): void {
  try {
    if (collectionInstance) {
      try {
        (collectionInstance as any).destroy?.();
      } catch {}
      collectionInstance = null;
    }
    if (fs.existsSync(COLLECTION_PATH)) {
      fs.rmSync(COLLECTION_PATH, { recursive: true, force: true });
    }
  } catch (err) {
    console.warn('[Zvec] 清空向量库目录失败:', err);
  }
}
