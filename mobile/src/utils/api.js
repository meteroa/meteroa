import config from '../config/index.js';
import { enqueueMutation, setApiCache, getApiCache } from './offline-db.js';
import {
  OFFLINE_FILE_PREFIX,
  matchOfflineCreatableRoute,
  isCacheableGetRoute,
  buildScopedCacheKey,
  generateClientId,
} from './offline-rules.js';

function isLongRunningPath(url) {
  return typeof url === 'string' && /^\/(ai|data|upload|receipts\/recognize|pantry\/recognize)/.test(url);
}

/**
 * 底层原始 HTTP 请求（不含离线队列与缓存拦截，供 offline store 补传与本模块内部调用）
 */
export function rawRequest(url, method = "GET", data, extraHeaders = {}) {
  const token = uni.getStorageSync(config.tokenKey) || uni.getStorageSync('familyhub_token');
  const BASE_URL = config.baseUrl;
  const timeout = isLongRunningPath(url) ? 120000 : 12000;
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${url}`,
      method,
      data,
      timeout,
      header: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(extraHeaders || {}),
      },
      success: (res) => {
        if (res.statusCode === 401) {
          const isLoginReq = url && (url.includes('/auth/login') || url.includes('/admin/login'));
          let isLoginPage = false;
          try {
            const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
            const currentPage = pages.length > 0 ? (pages[pages.length - 1].route || '') : '';
            if (currentPage.includes('pages/login/index')) {
              isLoginPage = true;
            }
          } catch (e) {}

          if (!isLoginReq && !isLoginPage) {
            uni.removeStorageSync(config.tokenKey);
            uni.removeStorageSync('familyhub_token');
            uni.removeStorageSync(config.userKey);
            uni.removeStorageSync('familyhub_user');
            uni.reLaunch({ url: "/pages/login/index" });
          }
          const errorMsg = res.data?.msg || res.data?.message || "用户名或密码错误";
          const err = new Error(errorMsg);
          err.statusCode = 401;
          reject(err);
          return;
        }
        // 502/503/504 网关不可达视为网络故障（可走离线队列/缓存）
        if (res.statusCode === 502 || res.statusCode === 503 || res.statusCode === 504) {
          const err = new Error(`服务器暂不可达 (HTTP ${res.statusCode})`);
          err.isNetworkError = true;
          err.statusCode = res.statusCode;
          reject(err);
          return;
        }
        resolve(res.data);
      },
      fail: (failErr) => {
        const err = new Error(failErr?.errMsg || '网络连接失败');
        err.isNetworkError = true;
        err.raw = failErr;
        reject(err);
      },
    });
  });
}

/**
 * 底层原始文件上传（供 offline store 补传离线附件与 uploadFile 调用）
 */
export function rawUploadFile(filePath) {
  const token = uni.getStorageSync(config.tokenKey) || uni.getStorageSync('familyhub_token');
  const BASE_URL = config.baseUrl;
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${BASE_URL}/upload`,
      filePath: filePath,
      name: 'file',
      timeout: 30000,
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (uploadFileRes) => {
        if (uploadFileRes.statusCode === 502 || uploadFileRes.statusCode === 503 || uploadFileRes.statusCode === 504) {
          const err = new Error(`服务器暂不可达 (HTTP ${uploadFileRes.statusCode})`);
          err.isNetworkError = true;
          reject(err);
          return;
        }
        try {
          const data = JSON.parse(uploadFileRes.data);
          resolve(data);
        } catch (e) {
          reject(e);
        }
      },
      fail: (failErr) => {
        const err = new Error(failErr?.errMsg || '附件上传失败');
        err.isNetworkError = true;
        err.raw = failErr;
        reject(err);
      },
    });
  });
}

async function request(url, method = "GET", data) {
  const upperMethod = String(method || "GET").toUpperCase();
  const offlineRule = matchOfflineCreatableRoute(url, upperMethod);
  const clientId = offlineRule ? generateClientId() : null;
  const extraHeaders = clientId ? { 'X-Idempotency-Key': clientId } : {};

  try {
    const res = await rawRequest(url, upperMethod, data, extraHeaders);
    uni.$emit('offline-status-changed', false);

    // 读接口成功时异步刷新本地只读快照
    if (isCacheableGetRoute(url, upperMethod) && res && res.code === 200) {
      const cacheKey = buildScopedCacheKey(url, config.userKey);
      setApiCache(cacheKey, res).catch(() => {});
    }
    return res;
  } catch (err) {
    if (!err || !err.isNetworkError) {
      throw err;
    }

    uni.$emit('offline-status-changed', true);

    // 1. 允许离线录入的 POST 写入：自动落盘本地 SQLite/Storage 待同步队列
    if (offlineRule && clientId) {
      try {
        await enqueueMutation({
          id: clientId,
          method: upperMethod,
          url,
          payload: data ?? {},
          moduleLabel: offlineRule.label,
          summary: offlineRule.summarize(data || {}),
          status: 'pending',
          retryCount: 0,
          lastError: '',
          createdAt: new Date().toISOString(),
        });
        uni.$emit('offline-queue-changed');
        uni.showToast({
          title: '已暂存本地，联网后自动同步',
          icon: 'none',
          duration: 2400,
        });
        return {
          code: 200,
          msg: '已暂存本地，联网后自动同步',
          data: { _offlineQueued: true, clientId },
          offlineQueued: true,
        };
      } catch (queueErr) {
        console.warn('[api] offline enqueue failed:', queueErr);
      }
    }

    // 2. 读接口降级返回本地只读缓存
    if (isCacheableGetRoute(url, upperMethod)) {
      try {
        const cacheKey = buildScopedCacheKey(url, config.userKey);
        const cached = await getApiCache(cacheKey);
        if (cached && cached.data) {
          return {
            ...cached.data,
            _offlineCached: true,
            _cachedAt: cached.updatedAt,
          };
        }
      } catch {
        /* ignore */
      }
    }

    throw err;
  }
}

async function uploadFile(filePath) {
  try {
    const res = await rawUploadFile(filePath);
    uni.$emit('offline-status-changed', false);
    return res;
  } catch (err) {
    if (!err || !err.isNetworkError) {
      throw err;
    }
    uni.$emit('offline-status-changed', true);
    // 断网时将图片转存至 App 本地沙盒目录，返回离线占位 URL，联网同步时自动补传替换
    let savedPath = filePath;
    if (typeof uni.saveFile === 'function') {
      try {
        const saved = await new Promise((resolve, reject) => {
          uni.saveFile({
            tempFilePath: filePath,
            success: resolve,
            fail: reject,
          });
        });
        if (saved && saved.savedFilePath) {
          savedPath = saved.savedFilePath;
        }
      } catch {
        savedPath = filePath;
      }
    }
    uni.showToast({ title: '图片已暂存本地，联网后自动上传', icon: 'none' });
    return {
      code: 200,
      msg: '图片已暂存本地',
      data: {
        url: `${OFFLINE_FILE_PREFIX}${savedPath}`,
        name: 'offline-image',
        size: 0,
        type: 'image',
        _offlineFile: true,
      },
    };
  }
}

export const api = {
  // Upload
  upload(filePath) {
    return uploadFile(filePath);
  },
  // Auth
  login(data) {
    return request("/auth/login", "POST", data);
  },
  register(data) {
    return request("/auth/register", "POST", data);
  },

  // User
  getUserInfo() {
    return request("/user/info");
  },
  updateUser(data) {
    return request("/user/info", "PUT", data);
  },

  // Family
  getFamilies() {
    return request("/family/list");
  },
  getCurrentFamily() {
    return request("/family");
  },
  createFamily(data) {
    return request("/family", "POST", data);
  },
  switchFamily(familyId) {
    return request("/family/switch", "POST", { familyId });
  },
  joinFamily(inviteCode) {
    return request("/family/join", "POST", { inviteCode });
  },
  refreshInviteCode() {
    return request("/family/invite", "POST");
  },
  getFamilyMembers() {
    return request("/family/members");
  },
  updateFamily(familyId, name) {
    return request(`/family/${familyId}`, "PUT", { name });
  },
  deleteFamily(familyId) {
    return request(`/family/${familyId}`, "DELETE");
  },
  removeFamilyMember(familyId, userId) {
    return request(`/family/${familyId}/members/${userId}`, "DELETE");
  },
  updateFamilyMemberRole(familyId, userId, role) {
    return request(`/family/${familyId}/members/${userId}`, "PUT", { role });
  },

  // Accounting - categories
  getAccountingCategories(type) {
    const q = type ? `?type=${type}` : "";
    return request(`/accounting/categories${q}`);
  },
  getCategoryTree(type) {
    const q = type ? `?type=${type}` : "";
    return request(`/accounting/categories/tree${q}`);
  },
  createCategory(data) {
    return request("/accounting/categories", "POST", data);
  },
  updateCategory(id, data) {
    return request(`/accounting/categories/${id}`, "PUT", data);
  },
  deleteCategory(id) {
    return request(`/accounting/categories/${id}`, "DELETE");
  },

  // Accounting - records
  createRecord(data) {
    return request("/accounting/records", "POST", data);
  },
  updateRecord(id, data) {
    return request(`/accounting/records/${id}`, "PUT", data);
  },
  deleteRecord(id) {
    return request(`/accounting/records/${id}`, "DELETE");
  },
  getRecords(yearMonth, page = 1, size = 20, params = {}) {
    let q = `?page=${page}&size=${size}`;
    if (yearMonth) q += `&yearMonth=${yearMonth}`;
    if (params.entityId) q += `&entityId=${params.entityId}`;
    if (params.startDate) q += `&startDate=${params.startDate}`;
    if (params.endDate) q += `&endDate=${params.endDate}`;
    return request(`/accounting/records${q}`);
  },

  // Accounting - statistics
  getMonthlyStats(yearMonth, scope) {
    const q = scope === 'mine' ? '&scope=mine' : '';
    return request(`/accounting/statistics/monthly?yearMonth=${yearMonth}${q}`);
  },
  getYearlyStats(year) {
    return request(`/accounting/statistics/yearly?year=${year}`);
  },
  getRangeStats(startDate, endDate, scope) {
    let q = `?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
    if (scope === 'mine') q += '&scope=mine';
    return request(`/accounting/statistics/range${q}`);
  },

  // Vehicles
  getVehicles() {
    return request("/vehicles");
  },
  createVehicle(data) {
    return request("/vehicles", "POST", data);
  },
  getVehicle(id) {
    return request(`/vehicles/${id}`);
  },
  updateVehicle(id, data) {
    return request(`/vehicles/${id}`, "PUT", data);
  },
  getVehicleOperations(vehicleId, params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/vehicles/${vehicleId}/operations${q ? '?' + q : ''}`);
  },

  // Fuel
  createFuelRecord(vehicleId, data) {
    return request(`/vehicles/${vehicleId}/fuel`, "POST", data);
  },
  getFuelRecords(vehicleId, year, page = 1, size = 50) {
    let q = `?page=${page}&size=${size}`;
    if (year) q += `&year=${year}`;
    return request(`/vehicles/${vehicleId}/fuel${q}`);
  },
  getFuelStats(vehicleId, year) {
    let q = year ? `?year=${year}` : "";
    return request(`/vehicles/${vehicleId}/fuel/stats${q}`);
  },
  updateFuelRecord(vehicleId, fuelId, data) {
    return request(`/vehicles/${vehicleId}/fuel/${fuelId}`, "PUT", data);
  },
  deleteFuelRecord(vehicleId, fuelId) {
    return request(`/vehicles/${vehicleId}/fuel/${fuelId}`, "DELETE");
  },

  // Vehicle Expenses
  getVehicleExpenses(vehicleId, type, year, page = 1, size = 20) {
    let q = `?page=${page}&size=${size}`;
    if (type) q += `&expenseType=${type}`;
    if (year) q += `&year=${year}`;
    return request(`/vehicles/${vehicleId}/expenses${q}`);
  },
  createVehicleExpense(vehicleId, data) {
    return request(`/vehicles/${vehicleId}/expenses`, "POST", data);
  },
  updateVehicleExpense(vehicleId, expenseId, data) {
    return request(`/vehicles/${vehicleId}/expenses/${expenseId}`, "PUT", data);
  },
  deleteVehicleExpense(vehicleId, expenseId) {
    return request(`/vehicles/${vehicleId}/expenses/${expenseId}`, "DELETE");
  },

  // Vehicle Logs
  getVehicleLogs(vehicleId, type, year, page = 1, size = 20) {
    let q = `?page=${page}&size=${size}`;
    if (type) q += `&logType=${type}`;
    if (year) q += `&year=${year}`;
    return request(`/vehicles/${vehicleId}/logs${q}`);
  },
  createVehicleLog(vehicleId, data) {
    return request(`/vehicles/${vehicleId}/logs`, "POST", data);
  },
  updateVehicleLog(vehicleId, logId, data) {
    return request(`/vehicles/${vehicleId}/logs/${logId}`, "PUT", data);
  },
  deleteVehicleLog(vehicleId, logId) {
    return request(`/vehicles/${vehicleId}/logs/${logId}`, "DELETE");
  },

  // Vehicle Reports
  getVehicleLifecycle(vehicleId, range) {
    const q = range ? `?range=${encodeURIComponent(range)}` : "";
    return request(`/vehicles/${vehicleId}/lifecycle${q}`);
  },
  getVehicleCostBreakdown(vehicleId, year) {
    let q = year ? `?year=${year}` : "";
    return request(`/vehicles/${vehicleId}/cost-breakdown${q}`);
  },
  getVehicleCostTrend(vehicleId, year) {
    let q = year ? `?year=${year}` : "";
    return request(`/vehicles/${vehicleId}/cost-trend${q}`);
  },
  getVehicleFamilyRatio(vehicleId, year) {
    let q = year ? `?year=${year}` : "";
    return request(`/vehicles/${vehicleId}/family-ratio${q}`);
  },

  // Budgets
  getBudgets(yearMonth) {
    return request(`/budgets?yearMonth=${yearMonth}`);
  },
  createOrUpdateBudget(data) {
    return request(`/budgets`, "POST", data);
  },
  updateBudget(id, data) {
    return request(`/budgets/${id}`, "PUT", data);
  },
  deleteBudget(id) {
    return request(`/budgets/${id}`, "DELETE");
  },
  getBudgetAnalysis(yearMonth) {
    return request(`/budgets/analysis?yearMonth=${yearMonth}`);
  },

  // Family Logs
  getFamilyLogs(logType, logDate, page = 1, size = 20, associatedEntityId, keyword) {
    let q = `?page=${page}&size=${size}`;
    if (logType) q += `&logType=${logType}`;
    if (logDate) q += `&logDate=${logDate}`;
    if (associatedEntityId) q += `&associatedEntityId=${associatedEntityId}`;
    if (keyword) q += `&keyword=${encodeURIComponent(keyword)}`;
    return request(`/family/logs${q}`);
  },
  // 高级筛选：发起者 / 关联实体 / 实体类型 / 关键词
  getFamilyLogsAdvanced(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '' && v !== null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/family/logs${q ? '?' + q : ''}`);
  },
  getFamilyLogDetail(id) {
    return request(`/family/logs/${id}`);
  },
  createFamilyLog(data) {
    return request("/family/logs", "POST", data);
  },
  updateFamilyLog(id, data) {
    return request(`/family/logs/${id}`, "PUT", data);
  },
  deleteFamilyLog(id) {
    return request(`/family/logs/${id}`, "DELETE");
  },

  // Family Relations
  getRelationGraph() {
    return request("/family/relations/graph");
  },
  getFamilyRelations() {
    return request("/family/relations");
  },
  getFamilyPersons() {
    return request("/family/relations/persons");
  },
  createFamilyRelation(data) {
    return request("/family/relations", "POST", data);
  },
  deleteFamilyRelation(id) {
    return request(`/family/relations/${id}`, "DELETE");
  },

  // Family Assets
  getFamilyAssets(assetType) {
    const q = assetType ? `?assetType=${assetType}` : "";
    return request(`/family/assets${q}`);
  },
  getFamilyAssetStats() {
    return request("/family/assets/stats");
  },
  getFamilyAssetChart() {
    return request("/family/assets/chart");
  },
  createFamilyAsset(data) {
    return request("/family/assets", "POST", data);
  },
  updateFamilyAsset(id, data) {
    return request(`/family/assets/${id}`, "PUT", data);
  },
  deleteFamilyAsset(id) {
    return request(`/family/assets/${id}`, "DELETE");
  },

  // Todos (enhanced)
  getTodoCalendar(yearMonth) {
    const q = yearMonth ? `?yearMonth=${yearMonth}` : "";
    return request(`/todos/calendar${q}`);
  },
  getTodoReminders() {
    return request("/todos/reminders");
  },
  setTodoReminder(id, reminderTime) {
    return request(`/todos/${id}/reminder`, "POST", { reminderTime });
  },
  getAssets() {
    return request("/family/assets");
  },
  createAsset(data) {
    return request("/family/assets", "POST", data);
  },
  updateAsset(id, data) {
    return request(`/family/assets/${id}`, "PUT", data);
  },
  deleteAsset(id) {
    return request(`/family/assets/${id}`, "DELETE");
  },

  // Todos
  getTodos(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/todos${q ? '?' + q : ''}`);
  },
  createTodo(data) {
    return request("/todos", "POST", data);
  },
  updateTodo(id, data) {
    return request(`/todos/${id}`, "PUT", data);
  },
  deleteTodo(id) {
    return request(`/todos/${id}`, "DELETE");
  },

  // Notes
  getNotes(scope) {
    const q = scope === 'mine' ? '?scope=mine' : '';
    return request(`/family/notes${q}`);
  },
  createNote(data) {
    return request("/family/notes", "POST", data);
  },
  updateNote(id, data) {
    return request(`/family/notes/${id}`, "PUT", data);
  },
  deleteNote(id) {
    return request(`/family/notes/${id}`, "DELETE");
  },

  // Notifications
  getNotifications() {
    return request("/notifications");
  },
  readNotification(id) {
    return request(`/notifications/${id}/read`, "POST");
  },
  readAllNotifications() {
    return request("/notifications/read-all", "POST");
  },

  // Event Timeline
  getEventTimeline(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/events/timeline${q ? '?' + q : ''}`);
  },
  getFeed(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/events/feed${q ? '?' + q : ''}`);
  },

  // Asset Changes
  getAssetChanges(assetId) {
    return request(`/family/assets/${assetId}/changes`);
  },
  createAssetChange(assetId, data) {
    return request(`/family/assets/${assetId}/changes`, "POST", data);
  },
  deleteAssetChange(assetId, changeId) {
    return request(`/family/assets/${assetId}/changes/${changeId}`, "DELETE");
  },

  // Data Export
  exportData(format = 'json', scope = 'all', yearMonth) {
    let q = `format=${format}&scope=${scope}`;
    if (yearMonth) q += `&yearMonth=${yearMonth}`;
    return request(`/data/export?${q}`);
  },
  exportDataCsv(scope, yearMonth) {
    let q = `scope=${scope}`;
    if (yearMonth) q += `&yearMonth=${yearMonth}`;
    return request(`/data/export/csv?${q}`);
  },
  importData(data) {
    return request("/data/import", "POST", { data });
  },

  // Entity System
  getEntities(type) {
    const q = type ? `?type=${encodeURIComponent(type)}` : '';
    return request(`/entities${q}`);
  },
  getEntityTree(type) {
    const q = type ? `?type=${encodeURIComponent(type)}` : '';
    return request(`/entities/tree${q}`);
  },
  getEntity(id) {
    return request(`/entities/${id}`);
  },
  getEntitySummary(id, includeChildren = true, params = {}) {
    let q = `includeChildren=${includeChildren}`;
    if (params.startDate) q += `&startDate=${params.startDate}`;
    if (params.endDate) q += `&endDate=${params.endDate}`;
    return request(`/entities/${id}/summary?${q}`);
  },
  createEntity(data) {
    return request('/entities', 'POST', data);
  },
  updateEntity(id, data) {
    return request(`/entities/${id}`, 'PUT', data);
  },
  deleteEntity(id) {
    return request(`/entities/${id}`, 'DELETE');
  },

  // Purchase Plans
  getPurchasePlans() {
    return request("/purchase-plans");
  },
  createPurchasePlan(data) {
    return request("/purchase-plans", "POST", data);
  },
  updatePurchasePlan(id, data) {
    return request(`/purchase-plans/${id}`, "PUT", data);
  },
  completePurchasePlan(id, data) {
    return request(`/purchase-plans/${id}/complete`, "POST", data);
  },
  deletePurchasePlan(id) {
    return request(`/purchase-plans/${id}`, "DELETE");
  },

  // Module Order (首页宫格排序)
  getModuleOrder() {
    return request("/modules/order");
  },
  saveModuleOrder(order) {
    return request("/modules/order", "PUT", { order });
  },

  // AI Assistant
  aiChat(message, history = []) {
    return request("/ai/chat", "POST", { message, history });
  },
  getAiStatus() {
    return request("/ai/status");
  },

  // Important Dates
  getDates(scope) {
    const q = scope === 'mine' ? '?scope=mine' : '';
    return request(`/dates${q}`);
  },
  getUpcomingDates(days = 30, scope) {
    const q = scope === 'mine' ? '&scope=mine' : '';
    return request(`/dates/upcoming?days=${days}${q}`);
  },
  createDate(data) {
    return request("/dates", "POST", data);
  },
  updateDate(id, data) {
    return request(`/dates/${id}`, "PUT", data);
  },
  deleteDate(id) {
    return request(`/dates/${id}`, "DELETE");
  },

  // Health
  getHealthMetrics(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/health/metrics${q ? '?' + q : ''}`);
  },
  createHealthMetric(data) {
    return request("/health/metrics", "POST", data);
  },
  updateHealthMetric(id, data) {
    return request(`/health/metrics/${id}`, "PUT", data);
  },
  deleteHealthMetric(id) {
    return request(`/health/metrics/${id}`, "DELETE");
  },
  getHealthProfiles(entityId) {
    const q = entityId ? `?entityId=${entityId}` : "";
    return request(`/health/profiles${q}`);
  },
  saveHealthProfile(entityId, data) {
    return request(`/health/profiles/${entityId}`, "PUT", data);
  },
  getMedications(entityId) {
    const q = entityId ? `?entityId=${entityId}` : "";
    return request(`/health/medications${q}`);
  },
  createMedication(data) {
    return request("/health/medications", "POST", data);
  },
  updateMedication(id, data) {
    return request(`/health/medications/${id}`, "PUT", data);
  },
  deleteMedication(id) {
    return request(`/health/medications/${id}`, "DELETE");
  },

  // Rewards
  getRewardRules() {
    return request("/rewards/rules");
  },
  createRewardRule(data) {
    return request("/rewards/rules", "POST", data);
  },
  updateRewardRule(id, data) {
    return request(`/rewards/rules/${id}`, "PUT", data);
  },
  deleteRewardRule(id) {
    return request(`/rewards/rules/${id}`, "DELETE");
  },
  getRewardRecords(entityId, status) {
    let q = "";
    if (entityId) q += `entityId=${entityId}`;
    if (status !== undefined && status !== "") q += (q ? "&" : "") + `status=${status}`;
    return request(`/rewards/records${q ? '?' + q : ''}`);
  },
  createRewardRecord(data) {
    return request("/rewards/records", "POST", data);
  },
  approveRewardRecord(id, approved) {
    return request(`/rewards/records/${id}/approve`, "POST", { approved });
  },
  deleteRewardRecord(id) {
    return request(`/rewards/records/${id}`, "DELETE");
  },
  getRewardBalance(entityId) {
    const q = entityId ? `?entityId=${entityId}` : "";
    return request(`/rewards/balance${q}`);
  },

  // Biographies
  getBiographies(entityId) {
    const q = entityId ? `?entityId=${entityId}` : "";
    return request(`/biographies${q}`);
  },
  createBiography(data) {
    return request("/biographies", "POST", data);
  },
  updateBiography(id, data) {
    return request(`/biographies/${id}`, "PUT", data);
  },
  deleteBiography(id) {
    return request(`/biographies/${id}`, "DELETE");
  },

  // Secrets Vault
  getSecrets(category) {
    const q = category ? `?category=${category}` : "";
    return request(`/secrets${q}`);
  },
  createSecret(data) {
    return request("/secrets", "POST", data);
  },
  updateSecret(id, data) {
    return request(`/secrets/${id}`, "PUT", data);
  },
  deleteSecret(id) {
    return request(`/secrets/${id}`, "DELETE");
  },
  decryptSecret(id) {
    return request(`/secrets/${id}/decrypt`);
  },

  // Family Files
  getFiles(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/files${q ? '?' + q : ''}`);
  },
  createFile(data) {
    return request("/files", "POST", data);
  },
  updateFile(id, data) {
    return request(`/files/${id}`, "PUT", data);
  },
  deleteFile(id) {
    return request(`/files/${id}`, "DELETE");
  },

  // Family Messages
  getMessages(type, page = 1, size = 20) {
    let q = `?page=${page}&size=${size}`;
    if (type && type !== "all") q += `&type=${type}`;
    return request(`/messages${q}`);
  },
  createMessage(data) {
    return request("/messages", "POST", data);
  },
  deleteMessage(id) {
    return request(`/messages/${id}`, "DELETE");
  },

  // Private Messages (私信：成员↔成员 / 成员↔管理员)
  getPrivateThreads() {
    return request("/messages/private/threads");
  },
  getPrivateMessages(withRole, withId) {
    let q = `?withRole=${withRole || "member"}`;
    if (withId) q += `&withId=${withId}`;
    return request(`/messages/private${q}`);
  },
  sendPrivateMessage(data) {
    return request("/messages/private", "POST", data);
  },
  readPrivateMessages(withRole, withId) {
    return request("/messages/private/read-all", "POST", { withRole, withId });
  },

  // 数据导出文件下载地址（配合 uni.downloadFile 落盘）
  exportDownloadUrl(scope = "all") {
    return `${config.baseUrl}/data/export/download?scope=${scope}`;
  },

  // ── 智惠采买 (Receipts & Price Comparison) ──────────────────
  getReceipts(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/receipts${q ? '?' + q : ''}`);
  },
  getReceipt(id) {
    return request(`/receipts/${id}`);
  },
  saveReceipt(data) {
    return request("/receipts", "POST", data);
  },
  updateReceipt(id, data) {
    return request(`/receipts/${id}`, "PUT", data);
  },
  deleteReceipt(id) {
    return request(`/receipts/${id}`, "DELETE");
  },
  comparePrices(keyword) {
    const q = keyword ? `?keyword=${encodeURIComponent(keyword)}` : '';
    return request(`/receipts/compare/search${q}`);
  },
  syncItemsToPantry(items) {
    return request("/receipts/sync-to-pantry", "POST", { items });
  },

  // ── 灵感厨房与食材库 (Pantry & Recipes) ──────────────────────
  getPantry(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/pantry${q ? '?' + q : ''}`);
  },
  getPantryStats() {
    return request("/pantry/stats");
  },
  addPantryItem(data) {
    return request("/pantry", "POST", data);
  },
  updatePantryItem(id, data) {
    return request(`/pantry/${id}`, "PUT", data);
  },
  consumePantryItem(id, consumeQuantity) {
    return request("/pantry/consume", "POST", { id, consumeQuantity });
  },
  consumePantryBatch(deductions) {
    return request("/pantry/consume-batch", "POST", { deductions });
  },
  deletePantryItem(id) {
    return request(`/pantry/${id}`, "DELETE");
  },
  getRecipes(params = {}) {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    return request(`/recipes${q ? '?' + q : ''}`);
  },
  getRecipe(id) {
    return request(`/recipes/${id}`);
  },
  saveRecipe(data) {
    return request("/recipes", "POST", data);
  },
saveRecipeBatch(recipes) {
    return request("/recipes/batch", "POST", { recipes });
  },
  deleteRecipe(id) {
    return request(`/recipes/${id}`, "DELETE");
  },

  // ── AI 扩展功能 ─────────────────────────────────────────────
  aiOcrReceipt(data) {
    return request("/ai/ocr-receipt", "POST", data);
  },
  aiVisionIntake(data) {
    return request("/ai/vision-intake", "POST", data);
  },
  aiGenerateRecipe(data) {
    return request("/ai/generate-recipe", "POST", data);
  },

  // ── 人情礼薄 (Gift Ledger) ──────────────────────────────────
  getGiftRecords(params) {
    const q = params
      ? Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&')
      : '';
    return request(`/gift/records${q ? '?' + q : ''}`);
  },
  createGiftRecord(data) {
    return request("/gift/records", "POST", data);
  },
  updateGiftRecord(id, data) {
    return request(`/gift/records/${id}`, "PUT", data);
  },
  deleteGiftRecord(id) {
    return request(`/gift/records/${id}`, "DELETE");
  },
  getGiftPersons(params) {
    const q = params
      ? Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&')
      : '';
    return request(`/gift/persons${q ? '?' + q : ''}`);
  },
  createGiftPerson(data) {
    return request("/gift/persons", "POST", data);
  },
  updateGiftPerson(id, data) {
    return request(`/gift/persons/${id}`, "PUT", data);
  },
  deleteGiftPerson(id) {
    return request(`/gift/persons/${id}`, "DELETE");
  },
  getGiftStats() {
    return request("/gift/stats");
  },

  // AI Asset Valuation
  estimateAssetValue(data) {
    return request("/ai/estimate-asset-value", "POST", data);
  },
};


