import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AppError } from '../middleware/error';

// 生效的 AI 配置：优先取 DB 中管理后台保存的 AiConfig，否则回退 .env
export async function getAiConfig(): Promise<{ baseUrl: string; apiKey: string; model: string }> {
  const row = await prisma.aiConfig.findFirst();
  if (row && row.apiKey) {
    return { baseUrl: row.baseUrl, apiKey: row.apiKey, model: row.model };
  }
  return { baseUrl: config.ai.baseUrl, apiKey: config.ai.apiKey, model: config.ai.model };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatOptions {
  system: string;
  user: string;
  temperature?: number;
}

interface VisionOptions {
  system?: string;
  userPrompt: string;
  imageUrl: string; // 支持 http(s) URL 或 data:image/...;base64,...
  temperature?: number;
}

/**
 * 调用通用 OpenAI 兼容 /chat/completions 接口。
 * 密钥只存在服务端 .env，不暴露给客户端。
 */
export async function callChatCompletion(opts: ChatOptions): Promise<string> {
  const ai = await getAiConfig();
  if (!ai.apiKey) {
    throw new AppError(503, 'AI 未配置：请在服务端 .env 或管理后台设置 API Key');
  }
  const base = (ai.baseUrl || '').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ai.apiKey}`,
      },
      body: JSON.stringify({
        model: ai.model,
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
        temperature: opts.temperature ?? 0.3,
      }),
    });
  } catch (err) {
    throw new AppError(502, `AI 服务请求失败: ${err instanceof Error ? err.message : '网络错误'}`);
  }

  if (!res.ok) {
    throw new AppError(502, `AI 服务响应异常 (HTTP ${res.status})`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => null);
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new AppError(502, 'AI 服务返回为空');
  }
  return content.trim();
}

/**
 * 支持多轮对话消息的 /chat/completions 调用
 */
export async function callChatMessages(messages: ChatMessage[], temperature = 0.3): Promise<string> {
  const ai = await getAiConfig();
  if (!ai.apiKey) {
    throw new AppError(503, 'AI 未配置：请在服务端 .env 或管理后台设置 API Key');
  }
  const base = (ai.baseUrl || '').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ai.apiKey}`,
      },
      body: JSON.stringify({
        model: ai.model,
        messages,
        temperature,
      }),
    });
  } catch (err) {
    throw new AppError(502, `AI 服务请求失败: ${err instanceof Error ? err.message : '网络错误'}`);
  }

  if (!res.ok) {
    throw new AppError(502, `AI 服务响应异常 (HTTP ${res.status})`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => null);
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new AppError(502, 'AI 服务返回为空');
  }
  return content.trim();
}

/**
 * 调用通用多模态视觉 Vision 接口（用于小票识别、拍照识物等）
 */
export async function callVisionCompletion(opts: VisionOptions): Promise<string> {
  const ai = await getAiConfig();
  if (!ai.apiKey) {
    throw new AppError(503, 'AI 未配置：请在服务端 .env 或管理后台设置 API Key');
  }
  const base = (ai.baseUrl || '').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  const messages: any[] = [];
  if (opts.system) {
    messages.push({ role: 'system', content: opts.system });
  }
  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: opts.userPrompt },
      {
        type: 'image_url',
        image_url: {
          url: opts.imageUrl,
        },
      },
    ],
  });

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ai.apiKey}`,
      },
      body: JSON.stringify({
        model: ai.model,
        messages,
        temperature: opts.temperature ?? 0.2,
      }),
    });
  } catch (err) {
    throw new AppError(502, `视觉 AI 服务请求失败: ${err instanceof Error ? err.message : '网络错误'}`);
  }

  if (!res.ok) {
    throw new AppError(502, `视觉 AI 服务响应异常 (HTTP ${res.status})`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => null);
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new AppError(502, '视觉 AI 服务返回为空');
  }
  return content.trim();
}

/**
 * 从 LLM 返回文本中稳健解析 JSON（支持对象 {} 与数组 []，容忍 ```json 围栏）。
 */
export function parseLooseJson<T>(text: string): T | null {
  if (!text || typeof text !== 'string') return null;
  let cleaned = text.trim();
  // 去掉 ```json ... ``` 围栏
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) cleaned = fence[1].trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // 忽略直接解析失败，尝试切片提取
  }

  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');

  let start = -1;
  let end = -1;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
    end = cleaned.lastIndexOf('}');
  } else if (firstBracket !== -1) {
    start = firstBracket;
    end = cleaned.lastIndexOf(']');
  }

  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
