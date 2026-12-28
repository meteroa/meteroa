/**
 * 离线暂存队列与自动同步全局 Store（Pinia）
 * - App 端基于 plus.sqlite 持久化，H5/小程序自动降级 Storage
 * - 监听网络恢复 & App 切回前台自动按 FIFO 顺序补传（带 X-Idempotency-Key 防重）
 */
import { defineStore } from 'pinia';
import {
  initOfflineDb,
  getStorageEngine,
  listQueue,
  updateQueueItem,
  removeQueueItem,
  clearQueue,
  clearApiCache,
} from '../utils/offline-db.js';
import { resolveOfflineFilesInPayload } from '../utils/offline-rules.js';
import { rawRequest, rawUploadFile } from '../utils/api.js';
import config from '../config/index.js';

let listenersBound = false;

export const useOfflineStore = defineStore('offline', {
  state: () => ({
    initialized: false,
    engine: 'storage', // 'sqlite' | 'storage'
    isOffline: false,
    syncing: false,
    queue: [],
    lastSyncAt: '',
    lastSyncMsg: '',
  }),

  getters: {
    pendingCount: (state) => state.queue.length,
    failedCount: (state) => state.queue.filter((item) => item.status === 'failed').length,
    engineLabel: (state) => (state.engine === 'sqlite' ? 'SQLite 本地库' : '本地缓存（降级）'),
  },

  actions: {
    async init() {
      const { engine } = await initOfflineDb();
      this.engine = engine;
      await this.refreshQueue();
      this.initialized = true;

      if (!listenersBound) {
        listenersBound = true;
        // 监听 api.js 入队或离线状态变化事件
        uni.$on('offline-queue-changed', () => {
          this.refreshQueue();
        });
        uni.$on('offline-status-changed', (flag) => {
          this.isOffline = Boolean(flag);
        });

        // 监听系统网络状态变化：网络恢复时自动尝试补传
        if (typeof uni.onNetworkStatusChange === 'function') {
          uni.onNetworkStatusChange((res) => {
            if (res && res.isConnected) {
              this.isOffline = false;
              if (this.queue.length > 0) {
                this.syncAll({ silent: true });
              }
            } else {
              this.isOffline = true;
            }
          });
        }
      }
    },

    async refreshQueue() {
      this.engine = getStorageEngine();
      try {
        this.queue = await listQueue();
      } catch (err) {
        console.warn('[offline-store] refreshQueue failed:', err);
      }
    },

    async syncAll({ silent = false, includeFailed = false } = {}) {
      if (this.syncing) return { synced: 0, failed: 0, networkStopped: false };
      const hasToken =
        uni.getStorageSync(config.tokenKey) || uni.getStorageSync('familyhub_token');
      if (!hasToken) return { synced: 0, failed: 0, networkStopped: false };

      await this.refreshQueue();
      const targets = this.queue.filter((item) =>
        includeFailed ? true : item.status !== 'failed'
      );
      if (targets.length === 0) {
        if (!silent) {
          uni.showToast({ title: '暂无待同步记录', icon: 'none' });
        }
        return { synced: 0, failed: 0, networkStopped: false };
      }

      this.syncing = true;
      let synced = 0;
      let failed = 0;
      let networkStopped = false;

      try {
        for (const item of targets) {
          await updateQueueItem(item.id, { status: 'syncing', lastError: '' });
          await this.refreshQueue();

          let resolvedPayload = item.payload;
          let uploadedLocalPaths = [];
          try {
            const fileRes = await resolveOfflineFilesInPayload(item.payload, (localPath) =>
              rawUploadFile(localPath)
            );
            resolvedPayload = fileRes.resolvedPayload;
            uploadedLocalPaths = fileRes.uploadedLocalPaths;
            // 若图片已成功补传，立即回写已替换 URL 的 payload，避免后续请求失败时重复上传图片
            if (uploadedLocalPaths.length > 0) {
              await updateQueueItem(item.id, { payload: resolvedPayload });
            }
          } catch (uploadErr) {
            if (uploadErr && uploadErr.isNetworkError) {
              await updateQueueItem(item.id, {
                status: 'pending',
                retryCount: (item.retryCount || 0) + 1,
                lastError: '服务器暂不可达，待联网重试',
              });
              this.isOffline = true;
              networkStopped = true;
              break;
            }
            await updateQueueItem(item.id, {
              status: 'failed',
              retryCount: (item.retryCount || 0) + 1,
              lastError: uploadErr?.message || '离线附件补传失败',
            });
            failed++;
            continue;
          }

          try {
            const res = await rawRequest(item.url, item.method, resolvedPayload, {
              'X-Idempotency-Key': item.id,
            });
            if (res && res.code === 200) {
              await removeQueueItem(item.id);
              // 清理已上传的沙盒暂存图片（容错忽略）
              for (const lp of uploadedLocalPaths) {
                try {
                  if (typeof uni.removeSavedFile === 'function') {
                    uni.removeSavedFile({ filePath: lp });
                  }
                } catch {
                  /* ignore */
                }
              }
              synced++;
              this.isOffline = false;
            } else {
              await updateQueueItem(item.id, {
                status: 'failed',
                retryCount: (item.retryCount || 0) + 1,
                lastError: res?.msg || res?.message || '服务端校验未通过',
              });
              failed++;
            }
          } catch (reqErr) {
            if (reqErr && reqErr.isNetworkError) {
              await updateQueueItem(item.id, {
                status: 'pending',
                retryCount: (item.retryCount || 0) + 1,
                lastError: '服务器暂不可达，待联网重试',
              });
              this.isOffline = true;
              networkStopped = true;
              break;
            }
            // 401 等鉴权失败保留 pending，重新登录后可继续同步
            if (reqErr && reqErr.statusCode === 401) {
              await updateQueueItem(item.id, {
                status: 'pending',
                lastError: '登录已过期，重新登录后继续同步',
              });
              networkStopped = true;
              break;
            }
            await updateQueueItem(item.id, {
              status: 'failed',
              retryCount: (item.retryCount || 0) + 1,
              lastError: reqErr?.message || '同步失败',
            });
            failed++;
          }
        }
      } finally {
        this.syncing = false;
        await this.refreshQueue();
      }

      if (synced > 0) {
        this.lastSyncAt = new Date().toLocaleTimeString();
        this.lastSyncMsg = `已同步 ${synced} 条`;
        uni.$emit('offline-synced', { synced, failed });
        uni.showToast({
          title: failed > 0 ? `已同步 ${synced} 条，${failed} 条失败` : `已自动同步 ${synced} 条离线记录`,
          icon: 'none',
          duration: 2400,
        });
      } else if (!silent) {
        if (networkStopped) {
          uni.showToast({ title: '服务器仍无法访问，数据安全保留在本地', icon: 'none' });
        } else if (failed > 0) {
          uni.showToast({ title: `${failed} 条记录同步失败，请检查详情`, icon: 'none' });
        }
      }

      return { synced, failed, networkStopped };
    },

    async retryItem(id) {
      await updateQueueItem(id, { status: 'pending', lastError: '' });
      await this.refreshQueue();
      return this.syncAll({ silent: false, includeFailed: false });
    },

    async removeItem(id) {
      await removeQueueItem(id);
      await this.refreshQueue();
    },

    async clearFailed() {
      await clearQueue(true);
      await this.refreshQueue();
    },

    async clearCache() {
      await clearApiCache();
      uni.showToast({ title: '本地只读缓存已清空', icon: 'none' });
    },
  },
});
