import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import {
  getVectorStats,
  searchKnowledge,
  syncFamilyKnowledge,
} from '../services/vector.service';
import { callChatCompletion, getAiConfig } from '../services/ai.service';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, '请先创建或加入一个家庭');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, '无权访问当前家庭');
  }
  return currentFamilyId;
}

/**
 * GET /api/vector/status - 获取向量数据库运行状态
 */
router.get(
  '/status',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const stats = getVectorStats();
    res.json(success(stats));
  })
);

/**
 * POST /api/vector/search - 语义相似度向量搜索
 */
router.post(
  '/search',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { query, docType, topK } = req.body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      throw new AppError(422, '搜索内容不能为空');
    }

    const result = await searchKnowledge({
      familyId,
      query: query.trim(),
      docType: docType || undefined,
      topK: Math.max(1, Math.min(20, parseInt(topK) || 5)),
    });

    res.json(success(result));
  })
);

/**
 * POST /api/vector/sync - 一键全量同步家庭数据到向量数据库
 */
router.post(
  '/sync',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const result = await syncFamilyKnowledge(familyId);
    res.json(success(result, `知识库同步完成，已索引 ${result.indexedCount} 条记录`));
  })
);

/**
 * POST /api/vector/ask - 基于 Zvec 向量检索的家庭专属 RAG 智能问答
 */
router.post(
  '/ask',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { question } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      throw new AppError(422, '提问内容不能为空');
    }

    // 1. 先通过 Zvec 进行向量语义召回 Top-5 相关片段
    const retrieval = await searchKnowledge({
      familyId,
      query: question.trim(),
      topK: 5,
    });

    // 2. 组装 RAG 上下文
    const contextChunks = retrieval.items
      .filter((item) => item.score > 0.05) // 过滤无意义低分
      .map(
        (item, index) =>
          `[知识片段 ${index + 1}] (${item.docType} | 来源日期: ${item.date || '未知'})\n标题: ${item.title}\n内容: ${item.content}`
      );

    const contextText =
      contextChunks.length > 0
        ? contextChunks.join('\n\n')
        : '未检索到与该问题高度相关的家庭档案或记录。';

    const systemPrompt = `你是一站式家庭综合管理系统「觅途家 (meteroa)」的智能AI管家。
你拥有基于阿里向量数据库 Zvec 构建的家庭本地知识库。
以下是通过向量检索为您召回的与用户问题最相关的家庭真实记录：
--------------------
${contextText}
--------------------
请严格基于上述召回的真实家庭数据回答用户的问题。
要求：
1. 语言自然亲切、准确客观，若召回数据明确有答案，请直接给出关键信息（如具体日期、金额、亲友、处理方法）；
2. 若召回数据中没有提到该事项，请礼貌告知用户家庭记录中暂无相关登记，切勿胡编乱造；
3. 可以适当引用召回信息的标题和时间说明出处。`;

    let answer = '';
    const aiConfig = await getAiConfig();

    if (aiConfig.apiKey) {
      try {
        answer = await callChatCompletion({
          system: systemPrompt,
          user: question.trim(),
          temperature: 0.3,
        });
      } catch (err: any) {
        answer = `【本地语义召回成功】为您检索到 ${contextChunks.length} 条关联家庭记录：\n\n` +
          contextChunks.slice(0, 3).join('\n---\n') +
          `\n\n(提示: AI 模型请求暂不可用: ${err.message || '网络连接异常'})`;
      }
    } else {
      // 未配置云端 API Key 时直接基于召回数据生成结构化摘要
      if (contextChunks.length > 0) {
        answer = `【家庭知识库语义检索结果 (Zvec 本地召回)】\n为您精准匹配到以下 ${contextChunks.length} 条相关家庭记录：\n\n` +
          contextChunks.join('\n\n--------------------\n\n') +
          `\n\n💡 提示：在【管理后台 - 大模型配置】中配置 API Key 后，AI 管家可为您进行智能总结与多轮对话。`;
      } else {
        answer = `未在家庭日志、备忘笔记、灵感菜谱或人情礼簿中检索到与「${question}」相关的记录。建议录入相关信息后再试。`;
      }
    }

    res.json(
      success({
        question: question.trim(),
        answer,
        retrievedChunks: retrieval.items,
        provider: retrieval.provider,
      })
    );
  })
);

export default router;
