import { getAiConfig } from './ai.service';

export const EMBEDDING_DIM = 1024;

/**
 * 局部确定性高维语义 N-Gram 嵌入（用于离线或无 API Key 场景作为兜底保证系统始终可用）
 */
export function generateLocalEmbedding(text: string, dim: number = EMBEDDING_DIM): number[] {
  const vec = new Float32Array(dim);
  const clean = text.toLowerCase().trim();
  if (!clean) return Array.from(vec);

  // 提取 1-gram, 2-gram, 3-gram 特征
  for (let i = 0; i < clean.length; i++) {
    for (let len = 1; len <= 3 && i + len <= clean.length; len++) {
      const gram = clean.substring(i, i + len);
      // FNV-1a Hash
      let hash = 2166136261;
      for (let j = 0; j < gram.length; j++) {
        hash ^= gram.charCodeAt(j);
        hash = Math.imul(hash, 16777619);
      }
      const idx = Math.abs(hash) % dim;
      vec[idx] += 1.0;
    }
  }

  // L2 范数归一化
  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dim; i++) vec[i] /= norm;
  }

  return Array.from(vec);
}

/**
 * 获取文本向量嵌入：
 * 优先调用已配置的大模型 Embeddings 接口（如通义千问 text-embedding-v3 或 OpenAI 兼容接口）；
 * 若未配置或网络故障，自动平滑回退至本地 1024 维特征向量，保证系统零故障。
 */
export async function getEmbedding(text: string): Promise<{ vector: number[]; provider: 'cloud' | 'local' }> {
  const clean = text.trim();
  if (!clean) {
    return { vector: new Array(EMBEDDING_DIM).fill(0), provider: 'local' };
  }

  try {
    const ai = await getAiConfig();
    if (ai.apiKey && ai.baseUrl) {
      const base = (ai.baseUrl || '').replace(/\/+$/, '');
      const url = `${base}/embeddings`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ai.apiKey}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-v3',
          input: clean,
          dimensions: EMBEDDING_DIM,
        }),
      });

      if (res.ok) {
        const data: any = await res.json().catch(() => null);
        const embedding = data?.data?.[0]?.embedding;
        if (Array.isArray(embedding) && embedding.length > 0) {
          // 如果云端维度不一致，做简单补齐或截断为 1024
          let finalVec = embedding;
          if (finalVec.length !== EMBEDDING_DIM) {
            if (finalVec.length > EMBEDDING_DIM) {
              finalVec = finalVec.slice(0, EMBEDDING_DIM);
            } else {
              finalVec = finalVec.concat(new Array(EMBEDDING_DIM - finalVec.length).fill(0));
            }
          }
          return { vector: finalVec, provider: 'cloud' };
        }
      }
    }
  } catch (err) {
    console.warn('[EmbeddingService] 云端嵌入调用失败，回退本地嵌入:', err);
  }

  // 回退至本地语义特征嵌入
  return { vector: generateLocalEmbedding(clean, EMBEDDING_DIM), provider: 'local' };
}

/**
 * 批量获取嵌入
 */
export async function getBatchEmbeddings(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];
  for (const t of texts) {
    const res = await getEmbedding(t);
    results.push(res.vector);
  }
  return results;
}
