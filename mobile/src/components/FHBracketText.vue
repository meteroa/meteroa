<template>
  <view class="fh-bracket-text">
    <block v-for="(seg, idx) in segments" :key="idx">
      <text
        v-if="seg.kind !== 'plain'"
        :class="['chip', chipClass(seg.kind)]"
        @click.stop="goToTarget(seg.name)"
      >
        {{ seg.text }}
      </text>
      <text v-else class="plain-text">{{ seg.text }}</text>
    </block>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { stripAssoc, navigateToName } from '../utils/navigate';

const props = defineProps({
  text: { type: String, default: '' }
});

type Segment = {
  kind: 'plain' | 'actor' | 'bracket';
  text: string;
  name: string;
};

// 事件消息结构：发起者 + 动作 + 事件接收者，关联到 关联者
// 例：TestUser 创建了家庭资产 [1111],关联到 家庭
// 发起者 / 事件接收者 用【】包裹并高亮；「关联到 X」在标题内去除，由外部另行展示
const segments = computed<Segment[]>(() => {
  const text = stripAssoc(props.text);
  if (!text) return [];

  const hasStructured = /\[[^\[\]]+\]|【[^【】]+】/.test(text);
  const result: Segment[] = [];
  let last = 0;

  // 1. 发起者：开头第一个词（仅当标题是结构化系统消息时）
  const actorMatch = hasStructured ? /^(\S+)\s+/.exec(text) : null;
  if (actorMatch) {
    result.push({ kind: 'actor', text: `【${actorMatch[1]}】`, name: actorMatch[1] });
    last = actorMatch[0].length;
  }

  // 2. 事件接收者 [xxx] / 【xxx】
  const regex = /\[([^\[\]]+)\]|【([^【】]+)】/g;
  regex.lastIndex = last;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index < last) continue;
    if (m.index > last) {
      result.push({ kind: 'plain', text: text.slice(last, m.index), name: '' });
    }
    const inner = m[1] !== undefined ? m[1] : m[2];
    result.push({ kind: 'bracket', text: `【${inner}】`, name: inner });
    last = regex.lastIndex;
  }
  if (last < text.length) {
    result.push({ kind: 'plain', text: text.slice(last), name: '' });
  }

  return result;
});

function chipClass(kind: string) {
  if (kind === 'actor') return 'chip-actor';
  return 'chip-bracket';
}

function goToTarget(name: string) {
  navigateToName(name);
}
</script>

<style scoped>
.fh-bracket-text {
  display: inline;
  word-break: break-all;
  line-height: 1.5;
}

.plain-text {
  font-size: inherit;
  color: inherit;
}

.chip {
  display: inline-flex;
  align-items: center;
  font-weight: 600;
  padding: 2rpx 10rpx;
  border-radius: 12rpx;
  border: 1rpx solid;
  margin: 0 4rpx;
  cursor: pointer;
  line-height: 1.2;
}

.chip:active {
  filter: brightness(0.92);
}

.chip-actor {
  color: #2563eb;
  background: #eff6ff;
  border-color: rgba(37, 99, 235, 0.3);
}
.chip-bracket {
  color: #1fbe6b;
  background: #f0faf4;
  border-color: rgba(31, 190, 107, 0.3);
}
</style>
