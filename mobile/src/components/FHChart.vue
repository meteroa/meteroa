<template>
  <view class="chart-container" style="width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; overflow: hidden; position: relative;">
    <canvas :id="canvasId" :canvas-id="canvasId" :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }" @click="handleClick"></canvas>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, nextTick, getCurrentInstance } from "vue";
import uCharts from "@qiun/ucharts/u-charts.min.js";

const props = defineProps<{
  type: "pie" | "line" | "column" | "ring" | "radar";
  categories: string[];
  series: Array<{ name: string; data: any[] }>;
  width?: number;
  height?: number;
  colors?: string[];
}>();

const instance = getCurrentInstance();
const canvasId = ref(`chart_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
const canvasWidth = ref(props.width || 0);
const canvasHeight = ref(props.height || 300);
let chart: any = null;

function renderChart() {
  // Guard against empty categories or series to prevent uCharts from crashing
  if (!props.categories || props.categories.length === 0 || !props.series || props.series.length === 0) {
    return;
  }

  // Ensure we have measured dimensions before initializing
  if (canvasWidth.value <= 0 || canvasHeight.value <= 0) {
    return;
  }

  const ctx = uni.createCanvasContext(canvasId.value, instance?.proxy);
  if (!ctx) return;

  const chartData = {
    categories: props.categories,
    series: (() => {
      if (props.type === 'pie' || props.type === 'ring') {
        // uCharts pie/ring expects a SINGLE series where data is an array of
        // objects like [{ name, value }, ...]. If callers pass multiple series
        // (one per slice), merge them into the single-series format.
        if (props.series.length === 1 && props.series[0].data.length > 0 && typeof props.series[0].data[0] === 'object') {
          // Already in object format: [{ value: 4500 }, ...]
          return props.series.map((s) => ({ ...s }));
        }
        // Multiple series or raw number arrays — merge into single series
        const mergedData: any[] = [];
        props.series.forEach((s, i) => {
          s.data.forEach((v: any) => {
            const val = typeof v === 'number' ? v : (v.value || 0);
            mergedData.push({
              name: s.name || props.categories[i] || '',
              value: val,
            });
          });
        });
        return [{ name: '', data: mergedData }];
      }
      return props.series.map((s) => ({ ...s }));
    })(),
  };

  if (chart) {
    chart.updateData(chartData);
    return;
  }

  chart = new uCharts({
    $this: instance?.proxy,
    canvasId: canvasId.value,
    canvas2d: false,
    type: props.type,
    context: ctx,
    width: canvasWidth.value,
    height: canvasHeight.value,
    fontSize: 11,
    padding: [10, 15, 12, 15],
    legend: { show: true, position: "bottom", lineHeight: 22, margin: 10 },
    animation: true,
    dataLabel: props.type !== "line" && (props.type !== "column" || props.categories.length <= 12),
    dataPointShape: true,
    categories: props.categories,
    series: chartData.series,
    color: props.colors || ["#07c160", "#576b95", "#fab702", "#fa5151", "#8b5cf6", "#06b6d4"],
    xAxis: {
      disableGrid: true,
      labelCount: props.type === "column" && props.categories.length > 15 ? 7 : undefined,
    },
    yAxis: { data: [{ min: 0 }] },
    extra: {
      pie: { labelWidth: 15, labelLine: true },
      ring: { ringWidth: 22, labelWidth: 15, labelLine: true },
      line: { type: "curve", width: 2 },
      column: {
        width: props.categories && props.categories.length > 15 ? 6 : (props.categories && props.categories.length > 7 ? 12 : 18),
      },
    },
  });
}

function initChart() {
  if (props.width) {
    canvasWidth.value = props.width;
    canvasHeight.value = props.height || 300;
    renderChart();
  } else {
    nextTick(() => {
      const query = uni.createSelectorQuery().in(instance?.proxy);
      query.select('.chart-container').boundingClientRect((data: any) => {
        if (data && data.width) {
          canvasWidth.value = data.width;
          canvasHeight.value = props.height || data.height || 300;
        } else {
          canvasWidth.value = 340; // responsive fallback
          canvasHeight.value = props.height || 300;
        }
        renderChart();
      }).exec();
    });
  }
}

function handleClick(e: any) {
  if (chart && chart.touchLegend) {
    chart.touchLegend(e);
  }
  if (chart && chart.showToolTip) {
    chart.showToolTip(e);
  }
}

onMounted(() => {
  setTimeout(() => {
    initChart();
  }, 100);
});

watch(
  () => [props.categories, props.series],
  () => {
    initChart();
  },
  { deep: true }
);
</script>

<style scoped>
.chart-container {
  width: 100%;
  height: 100%;
}
</style>