/**
 * 移动端本地离线存储层（双引擎）：
 * - App 端（Android / iOS 5+ Runtime）：使用 plus.sqlite 持久化至 _doc/meteroa_offline.db（2 张通用表：offline_queue / api_cache）
 * - H5 / 小程序 / 降级环境：无缝回退至 uni.setStorageSync（自动做 LRU 上限控制）
 */

const DB_NAME = 'meteroa_offline';
const DB_PATH = '_doc/meteroa_offline.db';
const STORAGE_QUEUE_KEY = 'meteroa_offline_queue_v1';
const STORAGE_CACHE_KEY = 'meteroa_api_cache_v1';
const STORAGE_CACHE_MAX = 40;
const SQLITE_CACHE_MAX = 150;

let activeEngine = 'storage'; // 'sqlite' | 'storage'
let initPromise = null;

function hasPlusSqlite() {
  try {
    return (
      typeof plus !== 'undefined' &&
      plus &&
      plus.sqlite &&
      typeof plus.sqlite.openDatabase === 'function'
    );
  } catch {
    return false;
  }
}

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqliteOpen() {
  return new Promise((resolve, reject) => {
    try {
      if (plus.sqlite.isOpenDatabase({ name: DB_NAME, path: DB_PATH })) {
        resolve();
        return;
      }
      plus.sqlite.openDatabase({
        name: DB_NAME,
        path: DB_PATH,
        success: () => resolve(),
        fail: (err) => reject(err),
      });
    } catch (err) {
      reject(err);
    }
  });
}

function sqliteExec(sql) {
  return new Promise((resolve, reject) => {
    try {
      plus.sqlite.executeSql({
        name: DB_NAME,
        sql,
        success: () => resolve(),
        fail: (err) => reject(err),
      });
    } catch (err) {
      reject(err);
    }
  });
}

function sqliteSelect(sql) {
  return new Promise((resolve, reject) => {
    try {
      plus.sqlite.selectSql({
        name: DB_NAME,
        sql,
        success: (rows) => resolve(Array.isArray(rows) ? rows : []),
        fail: (err) => reject(err),
      });
    } catch (err) {
      reject(err);
    }
  });
}

function readStorageJson(key, fallback) {
  try {
    const raw = uni.getStorageSync(key);
    if (!raw) return fallback;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value));
  } catch (err) {
    console.warn('[offline-db] storage write failed:', err);
  }
}

export function getStorageEngine() {
  return activeEngine;
}

export function initOfflineDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (hasPlusSqlite()) {
      try {
        await sqliteOpen();
        await sqliteExec([
          `CREATE TABLE IF NOT EXISTS offline_queue (
            id TEXT PRIMARY KEY,
            method TEXT NOT NULL,
            url TEXT NOT NULL,
            payload TEXT,
            module_label TEXT,
            summary TEXT,
            status TEXT NOT NULL DEFAULT 'pending',
            retry_count INTEGER NOT NULL DEFAULT 0,
            last_error TEXT,
            created_at TEXT NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS api_cache (
            cache_key TEXT PRIMARY KEY,
            response_json TEXT NOT NULL,
            updated_at INTEGER NOT NULL
          )`,
        ]);
        activeEngine = 'sqlite';
        return { engine: 'sqlite' };
      } catch (err) {
        console.warn('[offline-db] plus.sqlite init failed, falling back to storage:', err);
        activeEngine = 'storage';
        return { engine: 'storage' };
      }
    }
    activeEngine = 'storage';
    return { engine: 'storage' };
  })();
  return initPromise;
}

function mapQueueRow(row) {
  let payload = null;
  if (row.payload) {
    try {
      payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
    } catch {
      payload = row.payload;
    }
  }
  return {
    id: row.id,
    method: row.method || 'POST',
    url: row.url,
    payload,
    moduleLabel: row.module_label || row.moduleLabel || '数据录入',
    summary: row.summary || '',
    status: row.status || 'pending',
    retryCount: Number(row.retry_count ?? row.retryCount ?? 0),
    lastError: row.last_error ?? row.lastError ?? '',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export async function listQueue() {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    const rows = await sqliteSelect(
      'SELECT * FROM offline_queue ORDER BY created_at ASC'
    );
    return rows.map(mapQueueRow);
  }
  const list = readStorageJson(STORAGE_QUEUE_KEY, []);
  return Array.isArray(list) ? list.map(mapQueueRow) : [];
}

export async function enqueueMutation(item) {
  await initOfflineDb();
  const normalized = {
    id: item.id,
    method: item.method || 'POST',
    url: item.url,
    payload: item.payload ?? {},
    moduleLabel: item.moduleLabel || '数据录入',
    summary: item.summary || '',
    status: item.status || 'pending',
    retryCount: Number(item.retryCount || 0),
    lastError: item.lastError || '',
    createdAt: item.createdAt || new Date().toISOString(),
  };

  if (activeEngine === 'sqlite') {
    await sqliteExec(
      `INSERT OR REPLACE INTO offline_queue (id, method, url, payload, module_label, summary, status, retry_count, last_error, created_at)
       VALUES (${sqlStr(normalized.id)}, ${sqlStr(normalized.method)}, ${sqlStr(normalized.url)}, ${sqlStr(JSON.stringify(normalized.payload))}, ${sqlStr(normalized.moduleLabel)}, ${sqlStr(normalized.summary)}, ${sqlStr(normalized.status)}, ${normalized.retryCount}, ${sqlStr(normalized.lastError)}, ${sqlStr(normalized.createdAt)})`
    );
    return normalized;
  }

  const list = readStorageJson(STORAGE_QUEUE_KEY, []);
  const next = Array.isArray(list) ? list.filter((x) => x.id !== normalized.id) : [];
  next.push(normalized);
  writeStorageJson(STORAGE_QUEUE_KEY, next);
  return normalized;
}

export async function updateQueueItem(id, patch) {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    const sets = [];
    if (patch.payload !== undefined) sets.push(`payload = ${sqlStr(JSON.stringify(patch.payload))}`);
    if (patch.status !== undefined) sets.push(`status = ${sqlStr(patch.status)}`);
    if (patch.retryCount !== undefined) sets.push(`retry_count = ${Number(patch.retryCount) || 0}`);
    if (patch.lastError !== undefined) sets.push(`last_error = ${sqlStr(patch.lastError)}`);
    if (sets.length === 0) return;
    await sqliteExec(`UPDATE offline_queue SET ${sets.join(', ')} WHERE id = ${sqlStr(id)}`);
    return;
  }

  const list = readStorageJson(STORAGE_QUEUE_KEY, []);
  if (!Array.isArray(list)) return;
  const idx = list.findIndex((x) => x.id === id);
  if (idx !== -1) {
    list[idx] = { ...list[idx], ...patch };
    writeStorageJson(STORAGE_QUEUE_KEY, list);
  }
}

export async function removeQueueItem(id) {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    await sqliteExec(`DELETE FROM offline_queue WHERE id = ${sqlStr(id)}`);
    return;
  }
  const list = readStorageJson(STORAGE_QUEUE_KEY, []);
  if (!Array.isArray(list)) return;
  writeStorageJson(STORAGE_QUEUE_KEY, list.filter((x) => x.id !== id));
}

export async function clearQueue(onlyFailed = false) {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    const sql = onlyFailed
      ? `DELETE FROM offline_queue WHERE status = 'failed'`
      : 'DELETE FROM offline_queue';
    await sqliteExec(sql);
    return;
  }
  if (!onlyFailed) {
    writeStorageJson(STORAGE_QUEUE_KEY, []);
    return;
  }
  const list = readStorageJson(STORAGE_QUEUE_KEY, []);
  writeStorageJson(
    STORAGE_QUEUE_KEY,
    Array.isArray(list) ? list.filter((x) => x.status !== 'failed') : []
  );
}

export async function setApiCache(cacheKey, responseObj) {
  await initOfflineDb();
  const now = Date.now();
  let serialized = '';
  try {
    serialized = JSON.stringify(responseObj);
  } catch {
    return;
  }
  // 单条缓存超过 256KB 不写，防止大图或导出大包撑爆本地存储
  if (!serialized || serialized.length > 256 * 1024) return;

  if (activeEngine === 'sqlite') {
    try {
      await sqliteExec(
        `INSERT OR REPLACE INTO api_cache (cache_key, response_json, updated_at)
         VALUES (${sqlStr(cacheKey)}, ${sqlStr(serialized)}, ${now})`
      );
      await sqliteExec(
        `DELETE FROM api_cache WHERE cache_key NOT IN (SELECT cache_key FROM api_cache ORDER BY updated_at DESC LIMIT ${SQLITE_CACHE_MAX})`
      );
    } catch {
      /* ignore cache errors */
    }
    return;
  }

  const map = readStorageJson(STORAGE_CACHE_KEY, {});
  const next = map && typeof map === 'object' ? { ...map } : {};
  next[cacheKey] = { d: responseObj, t: now };
  const keys = Object.keys(next);
  if (keys.length > STORAGE_CACHE_MAX) {
    keys
      .sort((a, b) => (next[a]?.t || 0) - (next[b]?.t || 0))
      .slice(0, keys.length - STORAGE_CACHE_MAX)
      .forEach((k) => delete next[k]);
  }
  writeStorageJson(STORAGE_CACHE_KEY, next);
}

export async function getApiCache(cacheKey) {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    try {
      const rows = await sqliteSelect(
        `SELECT response_json, updated_at FROM api_cache WHERE cache_key = ${sqlStr(cacheKey)} LIMIT 1`
      );
      if (!rows.length) return null;
      return {
        data: JSON.parse(rows[0].response_json),
        updatedAt: Number(rows[0].updated_at || 0),
      };
    } catch {
      return null;
    }
  }

  const map = readStorageJson(STORAGE_CACHE_KEY, {});
  const hit = map && typeof map === 'object' ? map[cacheKey] : null;
  if (!hit || !hit.d) return null;
  return { data: hit.d, updatedAt: Number(hit.t || 0) };
}

export async function clearApiCache() {
  await initOfflineDb();
  if (activeEngine === 'sqlite') {
    try {
      await sqliteExec('DELETE FROM api_cache');
    } catch {
      /* ignore */
    }
    return;
  }
  writeStorageJson(STORAGE_CACHE_KEY, {});
}
