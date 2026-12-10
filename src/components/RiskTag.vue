<script setup lang="ts">
import { computed } from 'vue'
import { RED_LINE_META, RISK_LEVEL_META } from '@/constants'
import type { RiskLevel, SafetyRedLine } from '@/types'

const props = defineProps<{
  level?: RiskLevel
  redLine?: SafetyRedLine
  mode?: 'risk' | 'alarm'
}>()

const tagStyle = computed(() => {
  if (props.redLine) {
    const meta = RED_LINE_META[props.redLine]
    return {
      label: meta.shortLabel,
      color: meta.color
    }
  }
  const meta = RISK_LEVEL_META[props.level ?? 'medium']
  return {
    label: props.mode === 'alarm' ? meta.alarmLabel : meta.label,
    color: meta.color
  }
})
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded px-2.5 py-0.5 text-[13px] font-medium leading-5"
    :style="{
      color: tagStyle.color,
      backgroundColor: `${tagStyle.color}20`,
      border: `1px solid ${tagStyle.color}50`
    }"
  >
    <span
      class="h-1.5 w-1.5 shrink-0 rounded-full"
      :style="{ backgroundColor: tagStyle.color }"
    />
    {{ tagStyle.label }}
  </span>
</template>
