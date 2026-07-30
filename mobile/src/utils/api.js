import config from '../config/index.js';

const BASE_URL = config.baseUrl;

function request(url, method = "GET", data) {
  const token = uni.getStorageSync(config.tokenKey);
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${url}`,
      method,
      data,
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        if (res.statusCode === 401) {
          uni.removeStorageSync(config.tokenKey);
          uni.removeStorageSync(config.userKey);
          uni.reLaunch({ url: "/pages/login/index" });
          reject(new Error("Unauthorized"));
          return;
        }
        resolve(res.data);
      },
      fail: reject,
    });
  });
}
function uploadFile(filePath) {
  const token = uni.getStorageSync(config.tokenKey);
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${BASE_URL}/upload`,
      filePath: filePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (uploadFileRes) => {
        try {
          const data = JSON.parse(uploadFileRes.data);
          resolve(data);
        } catch (e) {
          reject(e);
        }
      },
      fail: reject,
    });
  });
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
  getRecords(yearMonth, page = 1, size = 20) {
    return request(
      `/accounting/records?yearMonth=${yearMonth}&page=${page}&size=${size}`
    );
  },

  // Accounting - statistics
  getMonthlyStats(yearMonth) {
    return request(`/accounting/statistics/monthly?yearMonth=${yearMonth}`);
  },
  getYearlyStats(year) {
    return request(`/accounting/statistics/yearly?year=${year}`);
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
  getVehicleLifecycle(vehicleId) {
    return request(`/vehicles/${vehicleId}/lifecycle`);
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
  getFamilyLogs(logType, logDate, page = 1, size = 20, associatedEntityId) {
    let q = `?page=${page}&size=${size}`;
    if (logType) q += `&logType=${logType}`;
    if (logDate) q += `&logDate=${logDate}`;
    if (associatedEntityId) q += `&associatedEntityId=${associatedEntityId}`;
    return request(`/family/logs${q}`);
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
  getTodos() {
    return request("/todos");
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

  // Asset Changes
  getAssetChanges(assetId) {
    return request(`/family/assets/${assetId}/changes`);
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
  getEntitySummary(id, includeChildren = true) {
    return request(`/entities/${id}/summary?includeChildren=${includeChildren}`);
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
  }
};
