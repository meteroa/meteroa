import { ref } from 'vue';
import { api } from '../utils/api';
import { MODULES, orderModules, DEFAULT_MODULE_ORDER } from '../config/modules';

// 模块级共享状态：首页宫格与更多服务页共用，避免重复拉取
const orderKeys = ref<string[] | null>(null);
const loaded = ref(false);
const saving = ref(false);

export function useModuleOrder() {
  async function loadOrder(force = false): Promise<string[]> {
    if (loaded.value && !force && orderKeys.value) return orderKeys.value;
    loaded.value = true;
    try {
      const res = await api.getModuleOrder();
      if (res.code === 200 && Array.isArray(res.data?.order)) {
        orderKeys.value = res.data.order;
        return orderKeys.value;
      }
    } catch { /* 拉取失败回退默认序 */ }
    orderKeys.value = DEFAULT_MODULE_ORDER;
    return orderKeys.value;
  }

  // 保存新排序（去重 + 补全全量 key）
  async function saveOrder(keys: string[]): Promise<boolean> {
    const deduped = Array.from(new Set(keys));
    const finalKeys = deduped.length ? deduped : DEFAULT_MODULE_ORDER;
    orderKeys.value = finalKeys;
    saving.value = true;
    try {
      const res = await api.saveModuleOrder(finalKeys);
      if (res.code === 200 && Array.isArray(res.data?.order)) {
        orderKeys.value = res.data.order;
      }
      return true;
    } catch {
      return false;
    } finally {
      saving.value = false;
    }
  }

  function currentModules() {
    return orderModules(orderKeys.value);
  }

  // 重置缓存（切家庭/登出时调用）
  function resetOrder() {
    orderKeys.value = null;
    loaded.value = false;
  }

  return {
    orderKeys,
    loaded,
    saving,
    loadOrder,
    saveOrder,
    currentModules,
    resetOrder,
    allModules: MODULES,
  };
}
