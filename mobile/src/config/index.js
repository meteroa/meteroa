// 环境配置
// 开发环境使用本地地址，生产环境使用实际服务器地址

const isDev = process.env.NODE_ENV === 'development';

// 可以通过以下方式配置 API 地址：
// 1. 直接修改此文件
// 2. 在 vite.config.js 中定义环境变量
// 3. 使用 .env 文件 (需要 vite 插件支持)

const config = {
  // API 基础地址
  baseUrl: process.env.VITE_API_URL || 'http://127.0.0.1:8000/api',

  // 是否为开发模式
  isDev,

  // 应用名称
  appName: 'FamilyHub',

  // Token 存储键名
  tokenKey: 'familyhub_token',
  userKey: 'familyhub_user',
};

export default config;
