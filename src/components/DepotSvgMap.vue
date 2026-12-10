<script setup lang="ts">
import { computed, ref } from 'vue'
import { RISK_LEVEL_META, ZONE_STATUS_META } from '@/constants'
import { useAlarmStore, useDeviceStore, usePermitStore } from '@/stores'
import type { Depot, DepotZone } from '@/types'

const props = withDefaults(
  defineProps<{
    depot: Depot
    selectedZoneId?: string
    colorMode?: 'status' | 'risk'
    darkSurface?: boolean
  }>(),
  {
    selectedZoneId: '',
    colorMode: 'status',
    darkSurface: true
  }
)

const emit = defineEmits<{
  'select-zone': [zone: DepotZone]
}>()

const deviceStore = useDeviceStore()
const permitStore = usePermitStore()
const alarmStore = useAlarmStore()

const hoveredZone = ref<DepotZone | null>(null)
const tooltipPos = ref({ x: 0, y: 0 })

function getZoneColor(zone: DepotZone): string {
  if (props.colorMode === 'risk') {
    return RISK_LEVEL_META[zone.riskLevel].color
  }
  return ZONE_STATUS_META[zone.status].color
}

function getZoneStatusLabel(zone: DepotZone): string {
  if (props.colorMode === 'risk') {
    return RISK_LEVEL_META[zone.riskLevel].label
  }
  return ZONE_STATUS_META[zone.status].label
}

function getZoneStats(zoneId: string) {
  const activePermits = permitStore.permits.filter(
    (p) => p.zoneId === zoneId && (p.status === 'in_progress' || p.status === 'pending_verify' || p.status === 'paused')
  ).length
  const activeAlarms = alarmStore.alarms.filter(
    (a) => a.zoneId === zoneId && (a.status === 'unhandled' || a.status === 'in_review')
  ).length
  const sensors = deviceStore.getSensorsByZone(zoneId)
  return { activePermits, activeAlarms, sensors }
}

function onZoneEnter(zone: DepotZone, ev: MouseEvent) {
  hoveredZone.value = zone
  const svgEl = (ev.currentTarget as SVGElement).ownerSVGElement
  if (svgEl) {
    const rect = svgEl.getBoundingClientRect()
    tooltipPos.value = {
      x: Math.min(Math.max(ev.clientX - rect.left + 14, 12), rect.width - 240),
      y: Math.min(Math.max(ev.clientY - rect.top - 10, 12), rect.height - 130)
    }
  }
}

function onZoneLeave() {
  hoveredZone.value = null
}

const legendItems = computed(() => {
  if (props.colorMode === 'risk') {
    return [
      { label: '重大风险', color: '#EF4444' },
      { label: '较大风险', color: '#F97316' },
      { label: '一般风险', color: '#EAB308' },
      { label: '低风险', color: '#3B82F6' }
    ]
  }
  return [
    { label: '告警中', color: '#EF4444' },
    { label: '作业中', color: '#3B82F6' },
    { label: '正常', color: '#22C55E' },
    { label: '离线', color: '#6B7280' }
  ]
})

const hoveredStats = computed(() =>
  hoveredZone.value ? getZoneStats(hoveredZone.value.id) : null
)
</script>

<template>
  <div
    class="relative w-full overflow-hidden rounded-xl border"
    :class="
      darkSurface
        ? 'border-cockpit-border/90 bg-[#081021]'
        : 'border-slate-200 bg-slate-50'
    "
  >
    <!-- Top Legend & Depot Compass Bar -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[13px]"
      :class="
        darkSurface
          ? 'border-cockpit-border/75 bg-[#0D172B]/90 text-[#CBD5E1]'
          : 'border-slate-200 bg-white text-slate-600'
      "
    >
      <div class="flex items-center gap-3">
        <span class="font-semibold" :class="darkSurface ? 'text-[#F8FAFC]' : 'text-slate-800'">
          {{ depot.name }} · 矢量库区总平图
        </span>
        <span class="hidden text-[13px] opacity-80 md:inline">
          点击任意仓房/作业区查看实时传感、作业票与监控抽屉
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <span
          v-for="lg in legendItems"
          :key="lg.label"
          class="inline-flex items-center gap-1.5"
        >
          <span
            class="h-2.5 w-2.5 rounded-full"
            :style="{ backgroundColor: lg.color, boxShadow: `0 0 8px ${lg.color}` }"
          />
          <span>{{ lg.label }}</span>
        </span>
      </div>
    </div>

    <!-- Interactive Vector SVG Map -->
    <div class="relative w-full">
      <svg
        viewBox="0 0 760 410"
        class="block h-auto w-full select-none"
        role="img"
        :aria-label="`${depot.name}矢量库区平面图`"
      >
        <defs>
          <pattern id="depotMapGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              :stroke="darkSurface ? '#1B2E4F' : '#E2E8F0'"
              stroke-width="0.7"
            />
          </pattern>
          <pattern
            id="dustHatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="#EAB308" stroke-width="1.5" stroke-opacity="0.28" />
          </pattern>
        </defs>

        <!-- Grid Background -->
        <rect width="760" height="410" :fill="darkSurface ? '#091224' : '#F8FAFC'" />
        <rect width="760" height="410" fill="url(#depotMapGrid)" />

        <!-- Outer Depot Boundary Wall -->
        <rect
          x="22"
          y="22"
          width="716"
          height="368"
          rx="10"
          fill="none"
          :stroke="darkSurface ? '#283E63' : '#94A3B8'"
          stroke-width="2"
          stroke-dasharray="10 4"
        />

        <!-- Internal Road Network -->
        <g :fill="darkSurface ? '#111E38' : '#E2E8F0'" :stroke="darkSurface ? '#23385D' : '#CBD5E1'" stroke-width="1">
          <!-- Main East-West Fire Lane -->
          <rect x="34" y="160" width="692" height="28" rx="4" />
          <!-- North-South Access Road -->
          <rect x="344" y="188" width="20" height="196" rx="3" />
        </g>
        <!-- Road Center Dashed Markings -->
        <line
          x1="46"
          y1="174"
          x2="714"
          y2="174"
          :stroke="darkSurface ? '#38BDF8' : '#64748B'"
          stroke-opacity="0.35"
          stroke-width="1.2"
          stroke-dasharray="10 8"
        />
        <text
          x="380"
          y="178"
          text-anchor="middle"
          font-size="11"
          :fill="darkSurface ? '#94A3B8' : '#475569'"
        >
          库区主干消防通道（限速 15km/h · 严禁烟火）
        </text>

        <!-- Conveyor Corridor Connecting Silos to Work Tower -->
        <line
          v-if="depot.id === 'depot-01'"
          x1="140"
          y1="260"
          x2="445"
          y2="260"
          stroke="#38BDF8"
          stroke-opacity="0.45"
          stroke-width="4"
          stroke-dasharray="6 4"
        />

        <!-- Wind Direction & North Compass Indicator -->
        <g transform="translate(658, 36)">
          <rect
            x="-42"
            y="-12"
            width="114"
            height="24"
            rx="12"
            :fill="darkSurface ? '#14213D' : '#FFFFFF'"
            :stroke="darkSurface ? '#283E63' : '#CBD5E1'"
          />
          <text
            x="15"
            y="4"
            text-anchor="middle"
            font-size="11"
            :fill="darkSurface ? '#38BDF8' : '#2563EB'"
          >
            ↖ 东南风 3级
          </text>
        </g>

        <!-- Zones Rendering -->
        <g
          v-for="zone in depot.zones"
          :key="zone.id"
          class="cursor-pointer transition-opacity"
          @mouseenter="onZoneEnter(zone, $event)"
          @mouseleave="onZoneLeave"
          @click="emit('select-zone', zone)"
        >
          <!-- Silo Circular Geometry -->
          <template v-if="zone.category === 'silo'">
            <circle
              :cx="zone.svgRect.x + zone.svgRect.w / 2"
              :cy="zone.svgRect.y + zone.svgRect.h / 2"
              :r="zone.svgRect.w / 2"
              :fill="`${getZoneColor(zone)}22`"
              :stroke="selectedZoneId === zone.id ? '#38BDF8' : getZoneColor(zone)"
              :stroke-width="selectedZoneId === zone.id ? 3 : 2"
            />
            <circle
              :cx="zone.svgRect.x + zone.svgRect.w / 2"
              :cy="zone.svgRect.y + zone.svgRect.h / 2"
              :r="zone.svgRect.w / 2 - 12"
              fill="none"
              :stroke="getZoneColor(zone)"
              stroke-opacity="0.4"
              stroke-dasharray="4 3"
            />
          </template>

          <!-- Rectangular Buildings (Flat warehouse / Tower / Chemical / N2 / High work) -->
          <template v-else>
            <rect
              :x="zone.svgRect.x"
              :y="zone.svgRect.y"
              :width="zone.svgRect.w"
              :height="zone.svgRect.h"
              rx="6"
              :fill="`${getZoneColor(zone)}22`"
              :stroke="selectedZoneId === zone.id ? '#38BDF8' : getZoneColor(zone)"
              :stroke-width="selectedZoneId === zone.id ? 3 : 2"
            />
            <!-- Dust Explosion Hatch Pattern -->
            <rect
              v-if="zone.isDustExplosionZone"
              :x="zone.svgRect.x + 2"
              :y="zone.svgRect.y + 2"
              :width="zone.svgRect.w - 4"
              :height="zone.svgRect.h - 4"
              rx="5"
              fill="url(#dustHatch)"
            />
            <!-- Roof ridge line for flat warehouses -->
            <line
              v-if="zone.category === 'flat_warehouse'"
              :x1="zone.svgRect.x + 10"
              :y1="zone.svgRect.y + zone.svgRect.h / 2"
              :x2="zone.svgRect.x + zone.svgRect.w - 10"
              :y2="zone.svgRect.y + zone.svgRect.h / 2"
              :stroke="getZoneColor(zone)"
              stroke-opacity="0.32"
              stroke-dasharray="5 4"
            />
          </template>

          <!-- Zone Code & Name -->
          <text
            :x="zone.svgRect.x + zone.svgRect.w / 2"
            :y="zone.svgRect.y + zone.svgRect.h / 2 - 4"
            text-anchor="middle"
            font-size="13"
            font-weight="700"
            :fill="darkSurface ? '#F8FAFC' : '#0F172A'"
          >
            {{ zone.name }}
          </text>
          <text
            :x="zone.svgRect.x + zone.svgRect.w / 2"
            :y="zone.svgRect.y + zone.svgRect.h / 2 + 14"
            text-anchor="middle"
            font-size="11"
            :fill="darkSurface ? '#CBD5E1' : '#475569'"
          >
            {{ zone.code }} · {{ getZoneStatusLabel(zone) }}
          </text>

          <!-- Pulsing Status Beacon for Alarm or Active Work -->
          <g
            :transform="`translate(${zone.svgRect.x + zone.svgRect.w - 14}, ${zone.svgRect.y + 14})`"
          >
            <circle
              v-if="zone.status === 'alarm' || zone.status === 'working'"
              r="5"
              :fill="getZoneColor(zone)"
              opacity="0.7"
            >
              <animate
                attributeName="r"
                from="5"
                to="16"
                dur="1.6s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                from="0.75"
                to="0"
                dur="1.6s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="5" :fill="getZoneColor(zone)" stroke="#FFFFFF" stroke-width="1.2" />
          </g>
        </g>

        <!-- Main Depot Gate -->
        <g transform="translate(310, 386)">
          <rect x="0" y="-10" width="90" height="18" rx="4" fill="#2563EB" />
          <text x="45" y="3" text-anchor="middle" font-size="11" font-weight="600" fill="#F8FAFC">
            库区主出入口
          </text>
        </g>
      </svg>

      <!-- Floating Hover Tooltip -->
      <div
        v-if="hoveredZone && hoveredStats"
        class="pointer-events-none absolute z-20 w-60 rounded-lg border p-3 shadow-xl backdrop-blur"
        :class="
          darkSurface
            ? 'border-brand-indicator/50 bg-[#0E172A]/95 text-[#F8FAFC]'
            : 'border-slate-200 bg-white/95 text-slate-800'
        "
        :style="{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y}px` }"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-bold">{{ hoveredZone.name }}</span>
          <span
            class="rounded px-1.5 py-0.5 text-[12px] font-semibold"
            :style="{
              color: getZoneColor(hoveredZone),
              backgroundColor: `${getZoneColor(hoveredZone)}22`
            }"
          >
            {{ getZoneStatusLabel(hoveredZone) }}
          </span>
        </div>
        <div class="mt-2 space-y-1 text-[13px]" :class="darkSurface ? 'text-[#CBD5E1]' : 'text-slate-600'">
          <div class="flex justify-between">
            <span>关联作业票</span>
            <strong class="tabular-nums">{{ hoveredStats.activePermits }} 张</strong>
          </div>
          <div class="flex justify-between">
            <span>未处置告警</span>
            <strong
              class="tabular-nums"
              :class="hoveredStats.activeAlarms > 0 ? 'text-risk-critical' : ''"
            >
              {{ hoveredStats.activeAlarms }} 条
            </strong>
          </div>
          <div
            v-for="sen in hoveredStats.sensors.slice(0, 2)"
            :key="sen.id"
            class="flex justify-between"
          >
            <span>{{ sen.sensorType }} 实测</span>
            <strong class="tabular-nums font-mono">
              {{ sen.status === 'offline' ? '离线' : `${sen.currentValue} ${sen.unit}` }}
            </strong>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
