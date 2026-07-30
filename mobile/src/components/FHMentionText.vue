<template>
  <view class="fh-mention-text">
    <block v-for="(seg, idx) in segments" :key="idx">
      <text
        v-if="seg.isMention"
        class="mention-chip"
        @click.stop="goToEntity(seg.name)"
      >
        {{ seg.text }}
      </text>
      <text v-else class="plain-text">{{ seg.text }}</text>
    </block>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps({
  text: { type: String, default: '' }
});

type Segment = {
  isMention: boolean;
  text: string;
  name: string;
};

const segments = computed<Segment[]>(() => {
  if (!props.text) return [];

  // Match @EntityName (letters, numbers, Chinese chars, underscores, hyphens)
  const regex = /(@[^\s@,\.!?，。！？;；]+)/g;
  const result: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(props.text)) !== null) {
    // Add preceding plain text
    if (match.index > lastIndex) {
      result.push({
        isMention: false,
        text: props.text.substring(lastIndex, match.index),
        name: ''
      });
    }

    const fullMatch = match[0];
    const entityName = fullMatch.substring(1);

    result.push({
      isMention: true,
      text: fullMatch,
      name: entityName
    });

    lastIndex = regex.lastIndex;
  }

  // Add trailing plain text
  if (lastIndex < props.text.length) {
    result.push({
      isMention: false,
      text: props.text.substring(lastIndex),
      name: ''
    });
  }

  return result;
});

function goToEntity(name: string) {
  if (!name) return;
  uni.navigateTo({
    url: `/pages/entity/detail?name=${encodeURIComponent(name)}`
  });
}
</script>

<style scoped>
.fh-mention-text {
  display: inline;
  word-break: break-all;
  line-height: 1.5;
}

.plain-text {
  font-size: inherit;
  color: inherit;
}

.mention-chip {
  display: inline-flex;
  align-items: center;
  font-weight: 600;
  color: #1fbe6b;
  background: #f0faf4;
  padding: 2rpx 10rpx;
  border-radius: 12rpx;
  border: 1rpx solid rgba(31, 190, 107, 0.3);
  margin: 0 4rpx;
  cursor: pointer;
  line-height: 1.2;
}

.mention-chip:active {
  background: #1fbe6b;
  color: #ffffff;
}
</style>
