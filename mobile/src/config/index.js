// 环境配置
// 开发环境使用本地地址，生产环境使用实际服务器地址

const isDev = process.env.NODE_ENV === 'development';

// 可以通过以下方式配置 API 地址：
// 1. 直接修改此文件
// 2. 在 vite.config.js 中定义环境变量
// 3. 使用 .env 文件 (需要 vite 插件支持)

// 读取 Vite 环境变量或全局环境变量
const getEnvApiUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof process !== 'undefined' && process.env && process.env.VITE_API_URL) {
    return process.env.VITE_API_URL;
  }
  return 'http://127.0.0.1:8001/api';
};

const config = {
  // API 基础地址：优先用登录页保存的运行时地址，否则用环境变量默认值
  get baseUrl() {
    try {
      const saved = typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function'
        ? uni.getStorageSync('familyhub_api_base')
        : '';
      if (saved) return saved;
    } catch (e) { /* ignore */ }
    return getEnvApiUrl();
  },

  // 是否为开发模式
  isDev,

  // 应用名称
  appName: (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_APP_TITLE) || 'FamilyHub',

  // Token 存储键名
  tokenKey: 'familyhub_token',
  userKey: 'familyhub_user',
  // 服务器地址存储键名（登录页可改，运行时生效）
  apiBaseKey: 'familyhub_api_base',
};

export default config;
