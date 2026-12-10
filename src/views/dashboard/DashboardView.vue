<script setup lang="ts">
import {
  ArrowRight,
  BellFilled,
  DocumentChecked,
  InfoFilled,
  Monitor,
  WarningFilled
} from '@element-plus/icons-vue'
import type { EChartsOption } from '@/utils/echarts'
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import DepotSvgMap from '@/components/DepotSvgMap.vue'
import EChartBox from '@/components/EChartBox.vue'
import MockVideoPlayer from '@/components/MockVideoPlayer.vue'
import RiskTag from '@/components/RiskTag.vue'
import TechCard from '@/components/TechCard.vue'
import {
  ALARM_TYPE_META,
  PERMIT_STATUS_META,
  PERMIT_TYPE_META,
  RED_LINE_META,
  ZONE_STATUS_META
} from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { DepotZone, SafetyRedLine } from '@/types'

const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

const isMultiDepotView = computed(() => authStore.currentDepotId === 'all')
const mapDepotId = ref('depot-01')

const activeDepot = computed(() => {
  const id = isMultiDepotView.value ? mapDepotId.value : authStore.currentDepotId
  return platformStore.getDepotById(id) || platformStore.depots[0]
})

const metrics = computed(() => platformStore.getUnifiedMetrics(authStore.currentDepotId))

function filterByDepot<T extends { depotId: string }>(items: T[]): T[] {
  if (isMultiDepotView.value) return items
  return items.filter((item) => item.depotId === authStore.currentDepotId)
}

const scopedPermits = computed(() => filterByDepot(platformStore.permits))
const scopedAlarms = computed(() => filterByDepot(platformStore.alarms))

// 严格按口径：仅展示“未处置且24小时内”或“紧急且未确认”的告警
const topCriticalAlarm = computed(() =>
  platformStore.getTopPinnedAlarm(authStore.currentDepotId)
)

// 6 大核心指标卡（全部来源于统一平台 Store，附口径脚注与在线率 Tooltip）
const kpiCards = computed(() => {
  const m = metrics.value
  return [
    {
      key: 'permits',
      label: '危险作业台账',
      value: String(m.permits.total),
      sub: `在控 ${m.permits.active} 项 · 待审/核验 ${m.permits.pendingApproval + m.permits.pendingVerify}`,
      footnote: `口径：${m.scopeLabel} · 实时台账`,
      tooltip: `当前范围（${m.scopeLabel}）全状态电子作业票共 ${m.permits.total} 张，其中作业中 ${m.permits.inProgress} 张、待审批 ${m.permits.pendingApproval} 张、待开工核验 ${m.permits.pendingVerify} 张`,
      color: '#38BDF8',
      glow: 'glow-blue',
      pulse: false,
      sparkline: '0,22 14,18 28,20 42,12 56,15 70,8 84,10',
      route: '/permits'
    },
    {
      key: 'workers',
      label: '当前在岗作业人数',
      value: String(m.permits.activeWorkerCount),
      sub: '含专职监护人在岗去重',
      footnote: `口径：${m.scopeLabel} · 进行中作业`,
      tooltip: `按当前“作业中/超时”电子作业票关联的作业人员与专职监护人去重统计：共 ${m.permits.activeWorkerCount} 人`,
      color: '#60A5FA',
      glow: 'glow-blue',
      pulse: false,
      sparkline: '0,20 14,22 28,16 42,18 56,11 70,13 84,9',
      route: '/personnel'
    },
    {
      key: 'alarms',
      label: '未处置告警',
      value: String(m.alarms.unhandled),
      sub: `紧急未确 ${m.alarms.criticalUnhandled} 条 · 累计 ${m.alarms.total}`,
      footnote: `口径：${m.scopeLabel} · 近7天 ${m.alarms.last7DaysCount} 条`,
      tooltip: `统计口径：状态为“未处置”或“复核中”的告警共 ${m.alarms.unhandled} 条（其中紧急未处置 ${m.alarms.criticalUnhandled} 条）；近 7 天累计触发 ${m.alarms.last7DaysCount} 条`,
      color: '#EF4444',
      glow: 'glow-red',
      pulse: m.alarms.unhandled > 0,
      sparkline: '0,16 14,12 28,19 42,8 56,14 70,6 84,9',
      route: '/alarms'
    },
    {
      key: 'major',
      label: '重大隐患（未销项）',
      value: String(m.majorHazards.open),
      sub: `累计建档 ${m.majorHazards.total} 项 · 已销项 ${m.majorHazards.closed}`,
      footnote: `口径：${m.scopeLabel} · 实时监管`,
      tooltip: `当前范围已立项重大事故隐患 ${m.majorHazards.total} 项，未闭环销项 ${m.majorHazards.open} 项`,
      color: '#F97316',
      glow: 'glow-orange',
      pulse: m.majorHazards.open > 0,
      sparkline: '0,18 14,16 28,16 42,12 56,12 70,10 84,8',
      route: '/major-hazards'
    },
    {
      key: 'overdue',
      label: '超期未改隐患',
      value: String(m.hazards.overdue),
      sub: `隐患闭环率 ${m.hazards.closureRate}% (${m.hazards.closed}/${m.hazards.total})`,
      footnote: `口径：${m.scopeLabel} · 全量台账`,
      tooltip: `当前范围隐患总数 ${m.hazards.total} 项，已销项 ${m.hazards.closed} 项（闭环率 ${m.hazards.closureRate}%），超期未改 ${m.hazards.overdue} 项`,
      color: '#EAB308',
      glow: 'glow-yellow',
      pulse: false,
      sparkline: '0,10 14,14 28,12 42,18 56,15 70,20 84,18',
      route: '/hazards'
    },
    {
      key: 'online',
      label: '设备在线率',
      value: `${m.deviceOnline.rate}%`,
      sub: `在线点位 ${m.deviceOnline.online}/${m.deviceOnline.total} 路`,
      footnote: `口径：${m.scopeLabel} · 在线/总点位`,
      tooltip: m.deviceOnline.tooltip,
      color: '#22C55E',
      glow: 'glow-green',
      pulse: true,
      sparkline: '0,14 14,12 28,13 42,10 56,11 70,8 84,9',
      route: '/devices'
    }
  ]
})

// 四大安全红线专题卡
const redLineCards = computed(() => {
  const keys: SafetyRedLine[] = [
    'fumigation',
    'confined_space',
    'dust_explosion',
    'high_altitude'
  ]
  const keyRiskPointMap: Record<SafetyRedLine, string> = {
    fumigation: '6号浅圆仓 PH3 0.38ppm · 1号仓标定超期',
    confined_space: '3号仓无票入仓 · 4号仓 O2 18.2% · 2号仓离岗',
    dust_explosion: '输粮地沟粉尘 32.6mg/m³ · 除尘停运',
    high_altitude: '24m 浅圆仓仓顶未系安全带'
  }
  return keys.map((key) => {
    const items = scopedAlarms.value.filter((a) => a.redLine === key)
    const unclosed = items.filter(
      (a) => a.status !== 'closed' && a.status !== 'false_positive' && a.status !== 'ignored_test'
    ).length
    const trend = unclosed >= 3 ? '高危重点管控' : unclosed > 0 ? '持续处置中' : '受控正常'
    return {
      key,
      meta: RED_LINE_META[key],
      total: items.length,
      unclosed,
      trend,
      keyPoint: keyRiskPointMap[key]
    }
  })
})

// 多库区监管排名
const depotRankingRows = computed(() =>
  platformStore.depots
    .map((d) => {
      const dm = platformStore.getUnifiedMetrics(d.id)
      return {
        ...d,
        alarmsCount: dm.alarms.unhandled,
        majorCount: dm.majorHazards.open,
        onlineRate: dm.deviceOnline.rate,
        onlineRatio: `${dm.deviceOnline.online}/${dm.deviceOnline.total}`
      }
    })
    .sort((a, b) => b.riskScore - a.riskScore)
)

// 仓房详情抽屉
const selectedZone = ref<DepotZone | null>(null)
const zoneDrawerVisible = ref(false)

function handleSelectZone(zone: DepotZone) {
  selectedZone.value = zone
  zoneDrawerVisible.value = true
}

const zoneDetailPermits = computed(() =>
  selectedZone.value ? platformStore.permits.filter((p) => p.zoneId === selectedZone.value!.id) : []
)
const zoneDetailSensors = computed(() =>
  selectedZone.value ? platformStore.getSensorsByZone(selectedZone.value.id) : []
)
const zoneDetailCameras = computed(() =>
  selectedZone.value ? platformStore.getCamerasByZone(selectedZone.value.id) : []
)
const zoneDetailAlarms = computed(() =>
  selectedZone.value ? platformStore.alarms.filter((a) => a.zoneId === selectedZone.value!.id) : []
)

function handleQuickBeacon(alarmId: string) {
  platformStore.dispatchEmergencyAction(alarmId, 'beacon', authStore.user?.name || '值班安全员')
  ElMessage.info('声光报警指令已下发至边缘网关，等待现场回执确认')
}

function goToAlarmDisposal(alarmId: string) {
  router.push({ path: '/alarms', query: { alarmId } })
}

function drillIntoDepot(depotId: string) {
  authStore.setCurrentDepot(depotId)
  ElMessage.info('已切换至单库区执行视角')
}

const ongoingPermits = computed(() =>
  scopedPermits.value.filter(
    (p) =>
      p.status === 'in_progress' ||
      p.status === 'pending_verify' ||
      p.status === 'paused' ||
      p.status === 'overdue'
  )
)

// 图表 1：近 7 天告警趋势（100% 由单一 Store 动态按日桶计算）
const trendChartOption = computed<EChartsOption>(() => ({
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(14, 23, 42, 0.95)',
    borderColor: '#283E63',
    textStyle: { color: '#F8FAFC', fontSize: 13 }
  },
  legend: {
    top: 0,
    right: 6,
    textStyle: { color: '#CBD5E1', fontSize: 13 }
  },
  grid: { left: 38, right: 16, top: 34, bottom: 26 },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: metrics.value.alarms.last7DaysDates,
    axisLine: { lineStyle: { color: '#283E63' } },
    axisLabel: { color: '#CBD5E1', fontSize: 12 }
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    splitLine: { lineStyle: { color: 'rgba(40, 62, 99, 0.5)', type: 'dashed' } },
    axisLabel: { color: '#CBD5E1', fontSize: 12 }
  },
  series: [
    {
      name: '全部告警',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 7,
      data: metrics.value.alarms.last7DaysAll,
      lineStyle: { width: 3, color: '#38BDF8', shadowBlur: 12, shadowColor: 'rgba(56,189,248,0.65)' },
      itemStyle: { color: '#38BDF8' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(56, 189, 248, 0.36)' },
            { offset: 1, color: 'rgba(56, 189, 248, 0.02)' }
          ]
        }
      }
    },
    {
      name: '紧急红线',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 7,
      data: metrics.value.alarms.last7DaysCritical,
      lineStyle: { width: 3, color: '#EF4444', shadowBlur: 12, shadowColor: 'rgba(239,68,68,0.65)' },
      itemStyle: { color: '#EF4444' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(239, 68, 68, 0.32)' },
            { offset: 1, color: 'rgba(239, 68, 68, 0.02)' }
          ]
        }
      }
    }
  ]
}))

// 图表 2：告警类型分布
const typeDistOption = computed<EChartsOption>(() => {
  const counts: Record<string, number> = {}
  scopedAlarms.value.forEach((a) => {
    const lbl = ALARM_TYPE_META[a.type].label
    counts[lbl] = (counts[lbl] || 0) + 1
  })
  const topEntries = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({ name, value }))

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(14, 23, 42, 0.95)',
      borderColor: '#283E63',
      textStyle: { color: '#F8FAFC', fontSize: 13 }
    },
    color: ['#EF4444', '#F97316', '#EAB308', '#38BDF8', '#2563EB', '#22C55E'],
    legend: {
      orient: 'vertical',
      right: 4,
      top: 'middle',
      textStyle: { color: '#CBD5E1', fontSize: 12 }
    },
    series: [
      {
        name: '告警类型',
        type: 'pie',
        radius: ['48%', '74%'],
        center: ['33%', '50%'],
        itemStyle: { borderColor: '#0E172A', borderWidth: 2, borderRadius: 4 },
        label: { show: false },
        data: topEntries
      }
    ]
  }
})

// 图表 3：各仓房综合风险排行
const zoneRankOption = computed<EChartsOption>(() => {
  const counts: Record<string, number> = {}
  scopedAlarms.value.forEach((a) => {
    counts[a.zoneName] =
      (counts[a.zoneName] || 0) + (a.level === 'critical' ? 3 : a.level === 'high' ? 2 : 1)
  })
  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .reverse()

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(14, 23, 42, 0.95)',
      borderColor: '#283E63',
      textStyle: { color: '#F8FAFC', fontSize: 13 }
    },
    grid: { left: 108, right: 24, top: 12, bottom: 20 },
    xAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(40,62,99,0.45)', type: 'dashed' } },
      axisLabel: { color: '#CBD5E1', fontSize: 12 }
    },
    yAxis: {
      type: 'category',
      data: sorted.map(([name]) => name),
      axisLine: { lineStyle: { color: '#283E63' } },
      axisLabel: { color: '#F8FAFC', fontSize: 12 }
    },
    series: [
      {
        name: '风险指数',
        type: 'bar',
        barWidth: 14,
        data: sorted.map(([, val]) => val),
        itemStyle: {
          borderRadius: [0, 7, 7, 0],
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#2563EB' },
              { offset: 0.65, color: '#38BDF8' },
              { offset: 1, color: '#EF4444' }
            ]
          }
        }
      }
    ]
  }
})

// 图表 4：隐患整改闭环率（与隐患页/统计页 100% 同口径）
const closureGaugeOption = computed<EChartsOption>(() => {
  const h = metrics.value.hazards
  return {
    backgroundColor: 'transparent',
    series: [
      {
        type: 'gauge',
        startAngle: 205,
        endAngle: -25,
        radius: '92%',
        center: ['50%', '58%'],
        progress: {
          show: true,
          roundCap: true,
          width: 14,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: '#2563EB' },
                { offset: 1, color: '#22C55E' }
              ]
            },
            shadowBlur: 12,
            shadowColor: 'rgba(34, 197, 94, 0.45)'
          }
        },
        axisLine: {
          roundCap: true,
          lineStyle: { width: 14, color: [[1, 'rgba(40, 62, 99, 0.55)']] }
        },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        title: {
          offsetCenter: [0, '28%'],
          fontSize: 13,
          color: '#CBD5E1'
        },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '-4%'],
          fontSize: 28,
          fontWeight: 700,
          color: '#F8FAFC',
          formatter: '{value}%'
        },
        data: [{ value: h.closureRate, name: `已销项 ${h.closed}/${h.total}` }]
      }
    ]
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- 省级多库区监管总览 -->
    <TechCard
      v-if="isMultiDepotView"
      title="省级多库区安全生产监管总览（红黄牌风险排名与挂牌督办）"
      subtitle="点击任意粮库下钻查看单库区作业执行态"
    >
      <template #extra>
        <el-tag type="danger" effect="dark">监管总览视角 · 在管 3 库</el-tag>
      </template>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          v-for="(depot, idx) in depotRankingRows"
          :key="depot.id"
          class="group cursor-pointer rounded-xl border border-cockpit-border bg-cockpit-surface/85 p-4 transition hover:border-brand-indicator"
          @click="drillIntoDepot(depot.id)"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-7 w-7 items-center justify-center rounded-lg font-mono text-sm font-bold"
                :class="
                  idx === 0
                    ? 'bg-red-500/25 text-red-300 ring-1 ring-red-500/50'
                    : idx === 1
                      ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-500/50'
                      : 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/50'
                "
              >
                #{{ idx + 1 }}
              </span>
              <div>
                <div class="text-base font-bold text-[#F8FAFC]">{{ depot.name }}</div>
                <div class="text-[13px] text-[#CBD5E1]">{{ depot.region }} · 责任人 {{ depot.manager }}</div>
              </div>
            </div>
            <span
              class="rounded-md px-2.5 py-1 text-[13px] font-bold"
              :class="
                depot.riskBadge === 'red'
                  ? 'bg-red-500/25 text-red-300 ring-1 ring-red-400/60'
                  : depot.riskBadge === 'yellow'
                    ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/60'
                    : 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/60'
              "
            >
              {{ depot.riskBadge === 'red' ? '红牌督办' : depot.riskBadge === 'yellow' ? '黄牌预警' : '绿牌受控' }}
            </span>
          </div>

          <div class="mt-3.5 grid grid-cols-4 gap-2 rounded-lg bg-[#091122] p-2.5 text-center">
            <div>
              <div class="text-[13px] text-[#CBD5E1]">风险分</div>
              <div class="tabular-nums mt-0.5 text-lg font-bold text-brand-indicator">{{ depot.riskScore }}</div>
            </div>
            <div>
              <div class="text-[13px] text-[#CBD5E1]">未处告警</div>
              <div class="tabular-nums mt-0.5 text-lg font-bold text-risk-critical">{{ depot.alarmsCount }}</div>
            </div>
            <div>
              <div class="text-[13px] text-[#CBD5E1]">挂牌督办</div>
              <div class="tabular-nums mt-0.5 text-lg font-bold text-risk-high">{{ depot.supervisedCount }}</div>
            </div>
            <div>
              <div class="text-[13px] text-[#CBD5E1]">点位在线</div>
              <div class="tabular-nums mt-0.5 text-lg font-bold text-risk-normal">{{ depot.onlineRate }}%</div>
            </div>
          </div>
        </div>
      </div>
    </TechCard>

    <!-- 置顶高危告警（仅未处置且24小时内 / 紧急未确认） -->
    <div
      v-if="topCriticalAlarm"
      class="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border border-red-500/65 bg-gradient-to-r from-red-950/85 via-[#1C1124]/90 to-[#14213D]/90 px-5 py-3.5 shadow-[0_0_28px_rgba(239,68,68,0.22)] backdrop-blur"
    >
      <div class="flex min-w-0 items-center gap-3.5">
        <span class="relative flex h-4 w-4 shrink-0">
          <span class="status-pulse absolute inline-flex h-full w-full rounded-full bg-red-500" />
          <span class="relative inline-flex h-4 w-4 rounded-full bg-red-500 shadow-[0_0_12px_#EF4444]" />
        </span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded bg-red-600 px-2 py-0.5 text-[13px] font-bold text-white">24h 高危置顶告警</span>
            <RiskTag :red-line="topCriticalAlarm.redLine" />
            <span class="tabular-nums font-mono text-[13px] text-red-200">{{ topCriticalAlarm.triggeredAt }}</span>
          </div>
          <div class="mt-1 truncate text-base font-bold text-white">
            {{ topCriticalAlarm.title }}
          </div>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2.5">
        <el-button v-perm="'alarm:emergency'" type="warning" plain @click="handleQuickBeacon(topCriticalAlarm.id)">
          <el-icon class="mr-1"><BellFilled /></el-icon>
          一键声光报警
        </el-button>
        <el-button type="danger" @click="goToAlarmDisposal(topCriticalAlarm.id)">
          {{ authStore.isSupervisor ? '监管核查与督办' : '立即打开告警处置' }}
          <el-icon class="ml-1"><ArrowRight /></el-icon>
        </el-button>
      </div>
    </div>

    <!-- 顶部 6 大核心指标卡（附口径脚注 + 悬停 Tooltip） -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <el-tooltip
        v-for="kpi in kpiCards"
        :key="kpi.key"
        :content="kpi.tooltip"
        placement="top"
      >
        <TechCard
          class="cursor-pointer transition hover:-translate-y-0.5"
          @click="router.push(kpi.route)"
        >
          <div class="flex items-start justify-between gap-2">
            <span class="flex items-center gap-1 text-[14px] font-medium text-[#CBD5E1]">
              <span>{{ kpi.label }}</span>
              <el-icon class="text-[13px] opacity-65"><InfoFilled /></el-icon>
            </span>
            <span v-if="kpi.pulse" class="relative mt-1 flex h-2.5 w-2.5 shrink-0">
              <span
                class="status-pulse absolute inline-flex h-full w-full rounded-full"
                :style="{ backgroundColor: kpi.color }"
              />
              <span
                class="relative inline-flex h-2.5 w-2.5 rounded-full"
                :style="{ backgroundColor: kpi.color }"
              />
            </span>
          </div>

          <div class="mt-2.5 flex items-end justify-between gap-2">
            <div class="kpi-number" :class="kpi.glow" :style="{ color: kpi.color }">
              {{ kpi.value }}
            </div>
            <svg viewBox="0 0 84 26" class="h-6 w-16 shrink-0 opacity-85">
              <polyline
                fill="none"
                :stroke="kpi.color"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                :points="kpi.sparkline"
              />
            </svg>
          </div>

          <div class="mt-2 truncate text-[13px] text-[#F8FAFC]/90">{{ kpi.sub }}</div>
          <div class="mt-1 truncate text-[12px] text-[#94A3B8]">{{ kpi.footnote }}</div>
        </TechCard>
      </el-tooltip>
    </div>

    <!-- 中部：SVG 平面图 + 四大红线与实时流 -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div class="xl:col-span-7">
        <TechCard title="库区安全态势矢量平面图" :subtitle="activeDepot.name" no-padding>
          <template #extra>
            <div v-if="isMultiDepotView" class="flex items-center gap-1.5">
              <button
                v-for="d in platformStore.depots"
                :key="d.id"
                type="button"
                class="rounded-md px-2.5 py-1 text-[13px] font-medium transition"
                :class="
                  mapDepotId === d.id
                    ? 'bg-brand text-white'
                    : 'bg-cockpit-surface text-[#CBD5E1] hover:text-white'
                "
                @click="mapDepotId = d.id"
              >
                {{ d.shortName }}
              </button>
            </div>
            <el-button v-else link type="primary" @click="router.push('/monitor')">
              进入实时监控
              <el-icon class="ml-1"><ArrowRight /></el-icon>
            </el-button>
          </template>

          <div class="p-3.5">
            <DepotSvgMap
              :depot="activeDepot"
              :selected-zone-id="selectedZone?.id"
              @select-zone="handleSelectZone"
            />
          </div>
        </TechCard>
      </div>

      <div class="flex flex-col gap-4 xl:col-span-5">
        <TechCard title="四大安全红线专题监管" :subtitle="`${metrics.scopeLabel} · 点击筛选`">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              v-for="card in redLineCards"
              :key="card.key"
              type="button"
              class="flex flex-col justify-between rounded-xl border border-cockpit-border bg-cockpit-surface/90 p-3.5 text-left transition hover:border-brand-indicator"
              @click="router.push({ path: '/alarms', query: { redLine: card.key } })"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-[15px] font-bold text-[#F8FAFC]">{{ card.meta.shortLabel }}</span>
                <span
                  class="rounded px-2 py-0.5 text-[12px] font-semibold"
                  :style="{
                    color: card.meta.color,
                    backgroundColor: `${card.meta.color}22`
                  }"
                >
                  {{ card.trend }}
                </span>
              </div>
              <div class="mt-2.5 flex items-baseline gap-4">
                <div>
                  <span class="text-[13px] text-[#CBD5E1]">累计事件 </span>
                  <strong class="tabular-nums text-xl font-bold text-[#F8FAFC]">{{ card.total }}</strong>
                </div>
                <div>
                  <span class="text-[13px] text-[#CBD5E1]">未闭环 </span>
                  <strong
                    class="tabular-nums text-xl font-bold"
                    :style="{ color: card.unclosed > 0 ? card.meta.color : '#22C55E' }"
                  >
                    {{ card.unclosed }}
                  </strong>
                </div>
              </div>
              <div class="mt-2 truncate text-[13px] text-[#CBD5E1]">重点：{{ card.keyPoint }}</div>
            </button>
          </div>
        </TechCard>

        <TechCard title="实时告警事件滚动流" class="flex-1">
          <template #extra>
            <el-button link type="primary" @click="router.push('/alarms')">全部告警</el-button>
          </template>
          <div class="max-h-[220px] space-y-2 overflow-y-auto pr-1">
            <div
              v-for="alm in scopedAlarms.slice(0, 7)"
              :key="alm.id"
              class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-cockpit-border/80 bg-cockpit-surface/80 px-3 py-2.5 transition hover:border-brand-indicator"
              @click="goToAlarmDisposal(alm.id)"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <RiskTag :level="alm.level" mode="alarm" />
                  <span class="truncate text-sm font-medium text-[#F8FAFC]">{{ alm.title }}</span>
                </div>
                <div class="mt-1 flex items-center gap-3 text-[13px] text-[#CBD5E1]">
                  <span>{{ alm.zoneName }}</span>
                  <span class="tabular-nums font-mono">{{ alm.triggeredAt }}</span>
                </div>
              </div>
              <el-icon class="shrink-0 text-brand-indicator"><ArrowRight /></el-icon>
            </div>
          </div>
        </TechCard>
      </div>
    </div>

    <!-- 底部 4 组动态同口径图表 -->
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <TechCard title="近 7 天告警趋势" :subtitle="metrics.scopeLabel">
        <EChartBox :option="trendChartOption" height="220px" />
      </TechCard>
      <TechCard title="告警类型分布" :subtitle="metrics.scopeLabel">
        <EChartBox :option="typeDistOption" height="220px" />
      </TechCard>
      <TechCard title="各仓房综合风险排行" :subtitle="metrics.scopeLabel">
        <EChartBox :option="zoneRankOption" height="220px" />
      </TechCard>
      <TechCard title="隐患整改闭环率" :subtitle="metrics.scopeLabel">
        <EChartBox :option="closureGaugeOption" height="220px" />
      </TechCard>
    </div>

    <!-- 当前在控作业动态 -->
    <TechCard title="当前在控高危作业动态" subtitle="点击作业票直达开工核验与全过程监护详情">
      <template #extra>
        <el-button type="primary" size="small" @click="router.push('/permits')">
          <el-icon class="mr-1"><DocumentChecked /></el-icon>
          进入作业许可中心
        </el-button>
      </template>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-cockpit-border text-[14px] text-[#CBD5E1]">
              <th class="py-2.5 pr-4 font-semibold">作业票编号</th>
              <th class="py-2.5 pr-4 font-semibold">作业内容与类型</th>
              <th class="py-2.5 pr-4 font-semibold">作业仓房</th>
              <th class="py-2.5 pr-4 font-semibold">专职监护人</th>
              <th class="py-2.5 pr-4 font-semibold">状态</th>
              <th class="py-2.5 text-right font-semibold">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in ongoingPermits"
              :key="p.id"
              class="border-b border-cockpit-border/60 transition hover:bg-cockpit-elevated/45"
            >
              <td class="tabular-nums py-3 pr-4 font-mono text-brand-indicator">{{ p.code }}</td>
              <td class="py-3 pr-4">
                <div class="font-medium text-[#F8FAFC]">{{ p.title }}</div>
                <div class="mt-0.5 text-[13px] text-[#CBD5E1]">
                  {{ PERMIT_TYPE_META[p.type].label }} · 计划 {{ p.plannedStart }} ~ {{ p.plannedEnd.slice(11) }}
                </div>
              </td>
              <td class="py-3 pr-4 text-[#F8FAFC]">{{ p.zoneName }}</td>
              <td class="py-3 pr-4 text-[#CBD5E1]">{{ p.guardianName }}</td>
              <td class="py-3 pr-4">
                <span
                  class="inline-flex items-center gap-1.5 rounded px-2.5 py-0.5 text-[13px] font-medium"
                  :style="{
                    color: PERMIT_STATUS_META[p.status].color,
                    backgroundColor: `${PERMIT_STATUS_META[p.status].color}22`
                  }"
                >
                  {{ PERMIT_STATUS_META[p.status].label }}
                </span>
              </td>
              <td class="py-3 text-right">
                <el-button link type="primary" @click="router.push(`/permits/${p.id}`)">
                  详情与核验
                </el-button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </TechCard>

    <!-- 仓房详情抽屉 -->
    <el-drawer
      v-model="zoneDrawerVisible"
      :title="selectedZone ? `${selectedZone.name}（${selectedZone.code}）实时安全档案` : '仓房详情'"
      size="520px"
    >
      <div v-if="selectedZone" class="space-y-5 text-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cockpit-border bg-cockpit-surface p-4">
          <div>
            <div class="text-base font-bold text-[#F8FAFC]">{{ selectedZone.name }}</div>
            <div class="mt-1 text-[13px] text-[#CBD5E1]">
              {{ selectedZone.grainType ? `储粮品种：${selectedZone.grainType}` : '重点工艺安全区域' }}
              <span v-if="selectedZone.isDustExplosionZone" class="ml-2 text-amber-400">· 粉尘涉爆区</span>
            </div>
          </div>
          <span
            class="rounded-md px-3 py-1 text-sm font-semibold"
            :style="{
              color: ZONE_STATUS_META[selectedZone.status].color,
              backgroundColor: `${ZONE_STATUS_META[selectedZone.status].color}22`
            }"
          >
            {{ ZONE_STATUS_META[selectedZone.status].label }}
          </span>
        </div>

        <div v-if="zoneDetailCameras.length">
          <div class="mb-2 flex items-center justify-between">
            <span class="font-semibold text-[#F8FAFC]">现场 AI 监控画面</span>
            <el-button
              link
              type="primary"
              @click="router.push({ path: '/monitor', query: { cameraId: zoneDetailCameras[0].id } })"
            >
              <el-icon class="mr-1"><Monitor /></el-icon>
              打开多画面监控
            </el-button>
          </div>
          <MockVideoPlayer :camera="zoneDetailCameras[0]" compact />
        </div>

        <div>
          <div class="mb-2 font-semibold text-[#F8FAFC]">关联环境传感器实时读数</div>
          <div v-if="zoneDetailSensors.length" class="grid grid-cols-2 gap-3">
            <div
              v-for="sen in zoneDetailSensors"
              :key="sen.id"
              class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3"
            >
              <div class="flex items-center justify-between text-[13px] text-[#CBD5E1]">
                <span>{{ sen.sensorType }} 传感器</span>
                <span v-if="sen.calibrationExpired" class="font-semibold text-risk-high">标定超期</span>
              </div>
              <div class="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#F8FAFC]">
                {{ sen.status === 'offline' ? '离线' : `${sen.currentValue} ${sen.unit}` }}
              </div>
              <div class="mt-1 text-[13px] text-[#CBD5E1]">{{ sen.code }}</div>
            </div>
          </div>
          <div v-else class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3 text-[#CBD5E1]">
            该点位无固定式气体传感器，采用视频 AI 监护。
          </div>
        </div>

        <div>
          <div class="mb-2 font-semibold text-[#F8FAFC]">关联电子作业票（{{ zoneDetailPermits.length }}）</div>
          <div v-if="zoneDetailPermits.length" class="space-y-2">
            <div
              v-for="p in zoneDetailPermits"
              :key="p.id"
              class="flex cursor-pointer items-center justify-between rounded-lg border border-cockpit-border bg-cockpit-surface p-3 hover:border-brand-indicator"
              @click="router.push(`/permits/${p.id}`)"
            >
              <div class="min-w-0">
                <div class="truncate font-medium text-[#F8FAFC]">{{ p.title }}</div>
                <div class="mt-0.5 text-[13px] text-[#CBD5E1]">{{ p.code }} · 监护人 {{ p.guardianName }}</div>
              </div>
              <el-button link type="primary">核验详情</el-button>
            </div>
          </div>
          <div v-else class="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-red-300">
            <el-icon class="mr-1"><WarningFilled /></el-icon>
            当前区域无有效电子作业票（严禁任何人员擅自入仓）
          </div>
        </div>

        <div v-if="zoneDetailAlarms.length">
          <div class="mb-2 font-semibold text-[#F8FAFC]">区域告警记录（{{ zoneDetailAlarms.length }}）</div>
          <div class="space-y-2">
            <div
              v-for="a in zoneDetailAlarms.slice(0, 3)"
              :key="a.id"
              class="cursor-pointer rounded-lg border border-cockpit-border bg-cockpit-surface p-3 hover:border-brand-indicator"
              @click="goToAlarmDisposal(a.id)"
            >
              <div class="flex items-center justify-between gap-2">
                <RiskTag :level="a.level" mode="alarm" />
                <span class="tabular-nums text-[13px] text-[#CBD5E1]">{{ a.triggeredAt }}</span>
              </div>
              <div class="mt-1.5 text-sm text-[#F8FAFC]">{{ a.title }}</div>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
