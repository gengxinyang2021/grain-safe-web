<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import echarts, { type ECharts, type EChartsOption } from '@/utils/echarts'

const props = withDefaults(
  defineProps<{
    option: EChartsOption
    height?: string
  }>(),
  {
    height: '240px'
  }
)

const containerRef = ref<HTMLDivElement>()
let chartInstance: ECharts | null = null
let resizeObserver: ResizeObserver | null = null

function initChart() {
  if (!containerRef.value) return
  chartInstance = echarts.init(containerRef.value)
  chartInstance.setOption(props.option, true)

  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize()
  })
  resizeObserver.observe(containerRef.value)
}

watch(
  () => props.option,
  (nextOpt) => {
    if (chartInstance) {
      chartInstance.setOption(nextOpt, true)
    }
  },
  { deep: true }
)

onMounted(() => {
  initChart()
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<template>
  <div ref="containerRef" class="w-full" :style="{ height }" />
</template>
