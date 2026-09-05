<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" :show-add="true" :show-back="true" @add="onAdd" />

    <scroll-view scroll-y class="content-scroll">
      <!-- 我的 / 家庭 切换 -->
      <view class="scope-toggle">
        <view :class="['scope-btn', { active: scope === 'mine' }]" @click="switchScope('mine')">
          <text>我的待办</text>
        </view>
        <view :class="['scope-btn', { active: scope === 'family' }]" @click="switchScope('family')">
          <text>家庭待办</text>
        </view>
      </view>

      <TodoList ref="todoListRef" :scope="scope" />
      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import TodoList from "../../components/TodoList.vue";

const scope = ref<"mine" | "family">("mine");
const todoListRef = ref<any>(null);

function switchScope(s: "mine" | "family") {
  scope.value = s;
}

function onAdd() {
  todoListRef.value?.openAdd();
}

onLoad((options: any) => {
  if (options?.add === "true") onAdd();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; box-sizing: border-box; }
.scope-toggle { display: flex; background: #fff; padding: 12rpx 32rpx; gap: 12rpx; border-bottom: 1rpx solid #f3f4f6; }
.scope-btn { flex: 1; text-align: center; padding: 12rpx 0; border-radius: 16rpx; font-size: 26rpx; font-weight: 600; color: #5f6368; background: #f3f4f6; }
.scope-btn.active { background: #1fbe6b; color: #fff; }
</style>
