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

export const api = {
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

  // Accounting - categories
  getAccountingCategories(type) {
    const q = type ? `?type=${type}` : "";
    return request(`/accounting/categories${q}`);
  },
  createCategory(data) {
    return request("/accounting/categories", "POST", data);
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
};
