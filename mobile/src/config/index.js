// 环境配置
// 开发环境使用本地地址，生产环境使用实际服务器地址

const isDev = process.env.NODE_ENV === 'development';

const API_DEFAULT = 'http://127.0.0.1:8001/api';
const APP_DEFAULT = '觅途家';

// #ifdef H5
// 浏览器环境：读 Vite 环境变量（.env）
const envApiUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || API_DEFAULT;
const envAppName = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_APP_TITLE) || APP_DEFAULT;
// #endif
// #ifndef H5
// App 服务层无 Web API（无 URL/document 等全局）。
// import.meta.env 会被 uni 编译器编译成 new URL("app-service.js", document.baseURI) 探测，
// 在 App 端启动即报 Uncaught ReferenceError: URL is not defined，导致白屏。
// 因此 App 端不使用 import.meta.env，默认地址可在登录页【服务器地址】手工覆盖，运行时保存并生效。
const envApiUrl = API_DEFAULT;
const envAppName = APP_DEFAULT;
// #endif

const config = {
  // API 基础地址：优先用登录页保存的运行时地址，否则用环境变量/默认值
  get baseUrl() {
    try {
      const saved = typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function'
        ? uni.getStorageSync(this.apiBaseKey)
        : '';
      if (saved) return saved;
    } catch (e) { /* ignore */ }
    return envApiUrl;
  },

  // 是否为开发模式
  isDev,

  // 应用名称
  appName: envAppName,

  // Token / 用户信息 / 服务器地址 存储键名（各页面统一使用）
  tokenKey: 'familyhub_token',
  userKey: 'familyhub_user',
  apiBaseKey: 'familyhub_api_base',
};

export default config;