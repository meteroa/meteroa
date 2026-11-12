import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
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
  imageUrl: string;
  temperature?: number;
}

// AI 外部请求默认超时（毫秒），防止无响应连接长期挂起拖垮事件循环
const AI_FETCH_TIMEOUT_MS = Number(process.env.AI_FETCH_TIMEOUT_MS) || 90_000;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = AI_FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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
    res = await fetchWithTimeout(url, {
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
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(504, 'AI 服务响应超时，请稍后重试');
    }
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
    res = await fetchWithTimeout(url, {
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
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(504, 'AI 服务响应超时，请稍后重试');
    }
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

// 解析 /uploads/ 相对路径时强制限制在 uploads 目录内，防止 ../ 路径穿越读取任意文件
function resolveUploadPath(relFile: string): string | null {
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  const absPath = path.resolve(uploadsRoot, relFile);
  if (absPath !== uploadsRoot && !absPath.startsWith(uploadsRoot + path.sep)) {
    return null;
  }
  return absPath;
}

/**
 * 将传入的图片地址（相对本地上传路径、本地文件、或者原始 Base64/外部 URL）
 * 规范化并等比压缩为适宜多模态视觉处理的 Base64 Data URL
 */
export async function resolveImageToDataUrl(imageUrl: string): Promise<string> {
  if (!imageUrl || typeof imageUrl !== 'string') {
    throw new AppError(422, '图片地址不能为空');
  }

  // 1. 如果已经是 Base64 Data URL
  if (imageUrl.startsWith('data:image/')) {
    const base64Content = imageUrl.replace(/^data:image\/[a-zA-Z0-9+-]+;base64,/, '');
    const rawBuf = Buffer.from(base64Content, 'base64');
    // 如果大于 350KB，利用 sharp 自动等比压缩至 1280px 以内
    if (rawBuf.length > 350 * 1024) {
      try {
        const compressed = await sharp(rawBuf)
          .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        return `data:image/jpeg;base64,${compressed.toString('base64')}`;
      } catch {
        return imageUrl;
      }
    }
    return imageUrl;
  }

  // 2. 如果包含本地上传路径 /uploads/
  const uploadMatch = imageUrl.match(/\/uploads\/(.+)$/);
  if (uploadMatch) {
    const absPath = resolveUploadPath(uploadMatch[1]);
    if (absPath && fs.existsSync(absPath)) {
      try {
        const compressed = await sharp(absPath)
          .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        return `data:image/jpeg;base64,${compressed.toString('base64')}`;
      } catch (err) {
        const raw = fs.readFileSync(absPath);
        return `data:image/jpeg;base64,${raw.toString('base64')}`;
      }
    }
  }

  // 3. 如果是本地绝对路径或当前目录下文件（同样限制在 uploads 目录内，防穿越）
  const withinUploads = resolveUploadPath(path.isAbsolute(imageUrl) ? path.relative(path.resolve(process.cwd(), 'uploads'), imageUrl) : imageUrl);
  if (withinUploads && fs.existsSync(withinUploads)) {
    try {
      const compressed = await sharp(withinUploads)
        .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
      return `data:image/jpeg;base64,${compressed.toString('base64')}`;
    } catch {
      const raw = fs.readFileSync(withinUploads);
      return `data:image/jpeg;base64,${raw.toString('base64')}`;
    }
  }

  // 4. 如果是外部公网 http/https URL
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    try {
      const fetchRes = await fetchWithTimeout(imageUrl, {}, 15_000);
      if (fetchRes.ok) {
        const arrayBuf = await fetchRes.arrayBuffer();
        const rawBuf = Buffer.from(arrayBuf);
        const compressed = await sharp(rawBuf)
          .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        return `data:image/jpeg;base64,${compressed.toString('base64')}`;
      }
    } catch {
      // ignore
    }
  }

  return imageUrl;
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

  const finalImageUrl = await resolveImageToDataUrl(opts.imageUrl);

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
          url: finalImageUrl,
        },
      },
    ],
  });

  let res: Response;
  try {
    res = await fetchWithTimeout(url, {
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
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(504, '视觉 AI 服务响应超时，请稍后重试');
    }
    throw new AppError(502, `视觉 AI 服务请求失败: ${err instanceof Error ? err.message : '网络错误'}`);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('[SenseNova Vision Error]', res.status, errText);
    throw new AppError(502, `视觉 AI 服务响应异常 (HTTP ${res.status}): ${errText.slice(0, 150)}`);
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
