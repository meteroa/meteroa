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

// AI 外部请求默认超时（毫秒）：默认 180s，兼容长文本与推理模型思考耗时
const AI_FETCH_TIMEOUT_MS = Math.max(15_000, Number(process.env.AI_FETCH_TIMEOUT_MS) || 180_000);
const AI_MAX_RETRIES = 2;

/**
 * 清理文本中可能破坏上游 JSON 解析的孤立 UTF-16 代理对与 NUL 字符
 */
function sanitizeText(input: string): string {
  if (typeof input !== 'string') return '';
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 0) continue;
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue;
    }
    out += input[i];
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sanitizePayloadValue(val: any): any {
  if (typeof val === 'string') return sanitizeText(val);
  if (Array.isArray(val)) return val.map(sanitizePayloadValue);
  if (val && typeof val === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      // 不向接口透传 null/undefined 可选参数，防止部分网关报 400
      if (v === undefined || v === null) continue;
      cleaned[k] = sanitizePayloadValue(v);
    }
    return cleaned;
  }
  return val;
}

/**
 * 判断是否为不支持自定义 temperature 的推理模型（o1/o3/o4/gpt-5/deepseek-r1 等）
 */
function isReasoningModel(model: string): boolean {
  return /(?:^|\/)(?:o1|o3|o4|gpt-5|deepseek-r1)(?:[-_.\s]|$)/i.test(model || '');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = AI_FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface CompletionRequestOptions {
  ai: { baseUrl: string; apiKey: string; model: string };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  messages: any[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  serviceLabel?: string;
}

/**
 * 统一的 OpenAI 兼容 /chat/completions 调用封装：
 * - 自动过滤孤立 UTF-16 代理对与 null 可选参数
 * - 推理模型自动省略 temperature
 * - 429 / 5xx 指数退避重试；400/422 时剔除 temperature 降级重试一次
 * - 校验 HTTP 200 体内嵌套的 error 对象与 finish_reason === 'length' 截断
 */
async function requestChatCompletions(opts: CompletionRequestOptions): Promise<string> {
  const label = opts.serviceLabel || 'AI 服务';
  const base = (opts.ai.baseUrl || '').replace(/\/+$/, '');
  if (!base) {
    throw new AppError(503, `${label}未配置 API 地址`);
  }
  const url = `${base}/chat/completions`;

  const buildBody = (omitOptional: boolean): string => {
    const payload: Record<string, unknown> = {
      model: opts.ai.model,
      messages: opts.messages,
    };
    if (!omitOptional && opts.temperature !== undefined && !isReasoningModel(opts.ai.model)) {
      payload.temperature = opts.temperature;
    }
    if (opts.maxTokens !== undefined && opts.maxTokens > 0) {
      payload.max_tokens = opts.maxTokens;
    }
    return JSON.stringify(sanitizePayloadValue(payload));
  };

  let omitOptional = false;
  let res: Response | null = null;
  let lastErrBody = '';

  for (let attempt = 0; attempt <= AI_MAX_RETRIES; attempt++) {
    try {
      res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${opts.ai.apiKey}`,
          },
          body: buildBody(omitOptional),
        },
        opts.timeoutMs ?? AI_FETCH_TIMEOUT_MS
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AppError(504, `${label}响应超时，请稍后重试`);
      }
      if (attempt < AI_MAX_RETRIES) {
        await sleep(600 * Math.pow(2, attempt));
        continue;
      }
      throw new AppError(502, `${label}请求失败: ${err instanceof Error ? err.message : '网络错误'}`);
    }

    if (res.ok) break;

    lastErrBody = await res.text().catch(() => '');

    // 400 / 422 且携带了 temperature 时，剔除可选参数降级重试一次（兼容不接受 temperature 的代理/模型）
    if ((res.status === 400 || res.status === 422) && !omitOptional && opts.temperature !== undefined) {
      omitOptional = true;
      continue;
    }

    // 429 或 5xx 指数退避重试
    if ((res.status === 429 || res.status >= 500) && attempt < AI_MAX_RETRIES) {
      const retryAfterSec = Number(res.headers.get('retry-after'));
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 10
          ? retryAfterSec * 1000
          : 600 * Math.pow(2, attempt);
      await sleep(delayMs);
      continue;
    }

    const snippet = lastErrBody.replace(/\s+/g, ' ').slice(0, 160);
    throw new AppError(502, `${label}响应异常 (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}`);
  }

  if (!res || !res.ok) {
    throw new AppError(502, `${label}响应异常`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => null);
  if (!data || typeof data !== 'object') {
    throw new AppError(502, `${label}返回非 JSON 响应`);
  }

  // 部分中转网关在 HTTP 200 体内返回 { error: { message } }
  if (data.error) {
    const errMsg = typeof data.error === 'string' ? data.error : data.error.message || JSON.stringify(data.error);
    throw new AppError(502, `${label}返回错误: ${String(errMsg).slice(0, 180)}`);
  }

  const choice = data.choices?.[0];
  if (choice?.finish_reason === 'length') {
    throw new AppError(502, `${label}输出因达到长度上限被截断，请缩短输入后重试`);
  }

  const content = choice?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new AppError(502, `${label}返回为空`);
  }
  return content.trim();
}

/**
 * 调用通用 OpenAI 兼容 /chat/completions 接口。
 * 密钥只存在服务端 .env 或 DB，不暴露给客户端。
 */
export async function callChatCompletion(opts: ChatOptions): Promise<string> {
  const ai = await getAiConfig();
  if (!ai.apiKey) {
    throw new AppError(503, 'AI 未配置：请在服务端 .env 或管理后台设置 API Key');
  }
  return requestChatCompletions({
    ai,
    messages: [
      { role: 'system', content: opts.system },
      { role: 'user', content: opts.user },
    ],
    temperature: opts.temperature ?? 0.3,
  });
}

/**
 * 支持多轮对话消息的 /chat/completions 调用
 */
export async function callChatMessages(messages: ChatMessage[], temperature = 0.3): Promise<string> {
  const ai = await getAiConfig();
  if (!ai.apiKey) {
    throw new AppError(503, 'AI 未配置：请在服务端 .env 或管理后台设置 API Key');
  }
  return requestChatCompletions({
    ai,
    messages,
    temperature,
  });
}

/**
 * 探测 AI 配置连通性（用于管理后台「测试连通性」按钮，支持测试未保存的表单值）。
 */
export async function testAiConnection(override?: {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}): Promise<{ ok: true; latencyMs: number; model: string; replyPreview: string }> {
  const stored = await getAiConfig();
  const nextApiKey =
    override?.apiKey && override.apiKey.trim() && !override.apiKey.includes('****')
      ? override.apiKey.trim()
      : stored.apiKey;
  const ai = {
    baseUrl: override?.baseUrl?.trim() || stored.baseUrl,
    apiKey: nextApiKey,
    model: override?.model?.trim() || stored.model,
  };
  if (!ai.apiKey) {
    throw new AppError(400, '尚未填写 API Key，无法测试连通性');
  }
  const startedAt = Date.now();
  const reply = await requestChatCompletions({
    ai,
    messages: [{ role: 'user', content: 'Reply with OK only.' }],
    maxTokens: 16,
    timeoutMs: 25_000,
    serviceLabel: 'AI 连通性测试',
  });
  return {
    ok: true,
    latencyMs: Date.now() - startedAt,
    model: ai.model,
    replyPreview: reply.slice(0, 60),
  };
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
      } catch {
        const raw = fs.readFileSync(absPath);
        return `data:image/jpeg;base64,${raw.toString('base64')}`;
      }
    }
  }

  // 3. 如果是本地绝对路径或当前目录下文件（同样限制在 uploads 目录内，防穿越）
  const withinUploads = resolveUploadPath(
    path.isAbsolute(imageUrl) ? path.relative(path.resolve(process.cwd(), 'uploads'), imageUrl) : imageUrl
  );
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

  const finalImageUrl = await resolveImageToDataUrl(opts.imageUrl);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  return requestChatCompletions({
    ai,
    messages,
    temperature: opts.temperature ?? 0.2,
    serviceLabel: '视觉 AI 服务',
  });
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
