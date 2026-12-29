import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// 未配置 JWT_SECRET_KEY 时自动生成强随机密钥并持久化到 data 目录：
// - docker compose 不再强制要求该变量（缺失时不会启动失败）
// - 也不会退回到仓库内公开的默认值（否则任何人都能伪造 token）
// 部署在只读文件系统上时会退化为进程内临时密钥，重启后旧 token 失效。
function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET_KEY?.trim();
  if (fromEnv) return fromEnv;

  const secretFile = path.resolve(__dirname, '../../database/.jwt-secret');
  try {
    const saved = fs.readFileSync(secretFile, 'utf8').trim();
    if (saved) return saved;
  } catch {
    // 首次启动，文件还不存在
  }

  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    console.info(`[配置] 未提供 JWT_SECRET_KEY，已自动生成随机密钥并保存到 ${secretFile}`);
  } catch (err) {
    console.warn(`[安全警告] 自动生成的 JWT 密钥写入 ${secretFile} 失败，本次进程使用临时密钥，重启后已签发的 token 会失效：`, err);
  }
  return generated;
}

export const config = {
  appName: process.env.APP_NAME || 'Meteroa API',
  appVersion: process.env.APP_VERSION || '0.1.0',
  debug: process.env.DEBUG === 'true',
  apiPrefix: process.env.API_PREFIX || '/api',
  databaseUrl: process.env.DATABASE_URL || 'file:../database/meteroa.db',
  sqlite: {
    // 本地开发/同步盘默认 DELETE 模式防止 -wal/-shm 冲突，Docker 容器内通过环境变量设为 WAL
    journalMode: (process.env.SQLITE_JOURNAL_MODE || 'DELETE').trim().toUpperCase() === 'WAL' ? 'WAL' as const : 'DELETE' as const,
    busyTimeoutMs: Math.max(1000, parseInt(process.env.SQLITE_BUSY_TIMEOUT_MS || '15000', 10) || 15000),
  },
  upload: {
    // 与 web/nginx.conf client_max_body_size 50M 保持全链路一致
    maxFileSize: Math.max(1, parseInt(process.env.UPLOAD_MAX_SIZE_MB || '50', 10) || 50) * 1024 * 1024,
  },
  jwt: {
    secret: resolveJwtSecret(),
    algorithm: 'HS256',
    expireDays: parseInt(process.env.JWT_EXPIRE_DAYS || '30', 10),
  },
  port: parseInt(process.env.PORT || '8001', 10),
  ai: {
    // 通用 OpenAI 兼容接口（DeepSeek/OpenAI/通义千问等）
    baseUrl: process.env.AI_BASE_URL || 'https://api.deepseek.com/v1',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'deepseek-chat',
  },
  vault: {
    // 密码保险箱加密密钥（务必在生产环境配置）
    key: process.env.VAULT_KEY || 'change-me-vault-key-in-production',
  },
  admin: {
    // 管理后台初始账号（首次启动自动创建）
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123456',
  },
};

// 生产安全基线提醒：使用默认密钥启动时输出警告，提示尽快配置强密钥
// （JWT 密钥缺失时会自动生成，不再命中这里，见上方 resolveJwtSecret）
if (process.env.NODE_ENV === 'production') {
  if (config.vault.key === 'change-me-vault-key-in-production') {
    console.warn('[安全警告] VAULT_KEY 仍为默认值，密码保险箱密文形同明文，请立即配置强随机密钥！');
  }
}