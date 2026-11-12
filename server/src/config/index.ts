import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  appName: process.env.APP_NAME || 'Meteroa API',
  appVersion: process.env.APP_VERSION || '0.1.0',
  debug: process.env.DEBUG === 'true',
  apiPrefix: process.env.API_PREFIX || '/api',
  databaseUrl: process.env.DATABASE_URL || 'file:../database/meteroa.db',
  jwt: {
    secret: process.env.JWT_SECRET_KEY || 'change-this-secret-in-production',
    algorithm: 'HS256',
    expireDays: parseInt(process.env.JWT_EXPIRE_DAYS || '7', 10),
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
if (process.env.NODE_ENV === 'production') {
  if (config.jwt.secret === 'change-this-secret-in-production') {
    console.warn('[安全警告] JWT_SECRET_KEY 仍为默认值，任何知道本仓库的人都能伪造 token，请立即在 .env 或 compose 环境变量中配置强随机密钥！');
  }
  if (config.vault.key === 'change-me-vault-key-in-production') {
    console.warn('[安全警告] VAULT_KEY 仍为默认值，密码保险箱密文形同明文，请立即配置强随机密钥！');
  }
}