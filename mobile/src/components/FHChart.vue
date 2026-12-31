<template>
  <view
    class="chart-container"
    :style="{
      width: '100%',
      height: containerHeight,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
    }"
  >
    <canvas
      :id="canvasId"
      :canvas-id="canvasId"
      :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }"
      @click="handleClick"
    ></canvas>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick, getCurrentInstance } from "vue";
import uCharts from "@qiun/ucharts/u-charts.min.js";

const props = defineProps<{
  type: "pie" | "line" | "column" | "ring" | "radar";
  categories: string[];
  series: Array<{ name: string; data: any[] }>;
  width?: number;
  height?: number;
  colors?: string[];
  showLegend?: boolean;
}>();

const instance = getCurrentInstance();
const canvasId = ref(`chart_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
const canvasWidth = ref(props.width || 0);
const canvasHeight = ref(props.height || 300);
const containerHeight = computed(() => (props.height ? `${props.height}px` : "100%"));
let chart: any = null;

function buildChartOptions() {
  const categories = props.categories || [];
  const rawSeries = props.series || [];
  const isPieLike = props.type === "pie" || props.type === "ring";

  const series = (() => {
    if (isPieLike) {
      if (rawSeries.length === 1 && rawSeries[0].data.length > 0 && typeof rawSeries[0].data[0] === "object") {
        return rawSeries.map((s) => ({ ...s }));
      }
      const mergedData: any[] = [];
      rawSeries.forEach((s, i) => {
        s.data.forEach((v: any) => {
          const val = typeof v === "number" ? v : (v.value || 0);
          mergedData.push({
            name: s.name || categories[i] || "",
            value: val,
          });
        });
      });
      return [{ name: "", data: mergedData }];
    }
    return rawSeries.map((s) => ({ ...s }));
  })();

  const plotWidth = Math.max(canvasWidth.value - 56, 180);
  const maxLabelLen = Math.max(...categories.map((c) => String(c || "").length), 1);
  // Estimate horizontal px per X-axis label (11px font; CJK ~11px, ASCII ~7px)
  const hasCjk = categories.some((c) => /[\u4e00-\u9fa5]/.test(String(c || "")));
  const charWidth = hasCjk ? 11 : 7.5;
  const estLabelWidth = Math.max(maxLabelLen * charWidth + 14, 38);
  const fitCount = Math.max(3, Math.floor(plotWidth / estLabelWidth));
  const needThin = (props.type === "line" || props.type === "column") && categories.length > fitCount;
  const labelCount = needThin ? Math.min(fitCount, 6) : 0;

  const seriesCount = Math.max(series.length, 1);
  const catCount = Math.max(categories.length, 1);
  const autoColumnWidth = Math.max(3, Math.min(20, Math.floor(((plotWidth / catCount) * 0.58) / seriesCount)));

  const showLegend = props.showLegend !== false;
  const dataLabel = isPieLike
    ? true
    : props.type === "column"
      ? categories.length <= 8 && seriesCount === 1
      : false;
  const dataPointShape = props.type === "line" ? categories.length <= 12 : true;

  return {
    categories,
    series,
    width: canvasWidth.value,
    height: canvasHeight.value,
    color: props.colors || ["#07c160", "#576b95", "#fab702", "#fa5151", "#8b5cf6", "#06b6d4"],
    padding: isPieLike ? [8, 12, 4, 12] : [12, 14, 4, 8],
    legend: {
      show: showLegend,
      position: "bottom",
      lineHeight: 16,
      margin: 4,
      padding: 2,
    },
    dataLabel,
    dataPointShape,
    xAxis: {
      disableGrid: true,
      labelCount,
    },
    yAxis: {
      data: [{ min: 0 }],
    },
    extra: {
      pie: { labelWidth: 15, labelLine: true },
      ring: { ringWidth: 22, labelWidth: 15, labelLine: true },
      line: { type: "curve", width: 2 },
      column: { width: autoColumnWidth },
    },
  };
}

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

  const opts = buildChartOptions();

  if (chart) {
    chart.updateData(opts);
    return;
  }

  chart = new uCharts({
    $this: instance?.proxy,
    canvasId: canvasId.value,
    canvas2d: false,
    type: props.type,
    context: ctx,
    fontSize: 11,
    animation: true,
    ...opts,
  });
}

function initChart() {
  if (props.width) {
    canvasWidth.value = props.width;
    canvasHeight.value = props.height || 300;
    nextTick(() => renderChart());
  } else {
    nextTick(() => {
      const query = uni.createSelectorQuery().in(instance?.proxy);
      query.select('.chart-container').boundingClientRect((data: any) => {
        if (data && data.width) {
          canvasWidth.value = Math.floor(data.width);
          canvasHeight.value = props.height || Math.floor(data.height) || 300;
        } else {
          canvasWidth.value = 340; // responsive fallback
          canvasHeight.value = props.height || 300;
        }
        nextTick(() => renderChart());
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
  () => [props.categories, props.series, props.height, props.colors],
  () => {
    initChart();
  },
  { deep: true }
);
</script>

<style scoped>
.chart-container {
  width: 100%;
}
</style>