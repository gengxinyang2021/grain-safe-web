<script setup lang="ts">
import { Download, InfoFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'
import EChartBox from '@/components/EChartBox.vue'
import RiskTag from '@/components/RiskTag.vue'
import { ALARM_TYPE_META, PERMIT_TYPE_META, RED_LINE_META } from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { PermitType, RiskLevel, SafetyRedLine } from '@/types'
import { downloadCsvFile } from '@/utils/csvExport'
import type { EChartsOption } from '@/utils/echarts'

const authStore = useAuthStore()
const platformStore = usePlatformStore()

const depotFilter = ref<string>(authStore.currentDepotId)
const levelFilter = ref<'' | RiskLevel>('')
const permitTypeFilter = ref<'' | PermitType>('')

watch(
  () => authStore.currentDepotId,
  (val) => {
    depotFilter.value = val
  }
)

const metrics = computed(() => platformStore.getUnifiedMetrics(depotFilter.value))

const filteredAlarms = computed(() =>
  platformStore.alarms.filter((a) => {
    if (depotFilter.value !== 'all' && a.depotId !== depotFilter.value) return false
    if (levelFilter.value && a.level !== levelFilter.value) return false
    return true
  })
)

const filteredHazards = computed(() =>
  platformStore.hazards.filter((h) => {
    if (depotFilter.value !== 'all' && h.depotId !== depotFilter.value) return false
    if (levelFilter.value && h.level !== levelFilter.value) return false
    return true
  })
)

const kpis = computed(() => {
  const m = metrics.value
  const scTotal = filteredAlarms.value.length
  const fp = filteredAlarms.value.filter(
    (a) => a.status === 'false_positive' || a.status === 'ignored_test'
  ).length
  const fpRate = scTotal ? Number(((fp / scTotal) * 100).toFixed(1)) : 0
  const closedHaz = filteredHazards.value.filter((h) => h.status === 'closed').length
  const rectRate = filteredHazards.value.length
    ? Number(((closedHaz / filteredHazards.value.length) * 100).toFixed(1))
    : 100
  const overdueCount = filteredHazards.value.filter((h) => h.status === 'overdue').length

  return [
    {
      label: '周期告警总数',
      value: String(scTotal),
      sub: `未处置 ${m.alarms.unhandled} 条 · 近7天 ${m.alarms.last7DaysCount} 条`,
      footnote: `口径：${m.scopeLabel} · 全量告警`,
      tooltip: `当前筛选范围内累计告警 ${scTotal} 条，其中未处置/复核中 ${m.alarms.unhandled} 条，与驾驶舱、告警中心口径一致`,
      color: '#2563EB'
    },
    {
      label: 'AI 算法误报率',
      value: `${fpRate}%`,
      sub: `误报/测试过滤 ${fp}/${scTotal}`,
      footnote: `口径：${m.scopeLabel} · 人工复核统计`,
      tooltip: `统计口径：(误报数 + 忽略测试数) / 告警总数 = ${fp}/${scTotal} = ${fpRate}%`,
      color: '#3B82F6'
    },
    {
      label: '隐患整改闭环率',
      value: `${rectRate}%`,
      sub: `已销项 ${closedHaz}/${filteredHazards.value.length}`,
      footnote: `口径：${m.scopeLabel} · 与台账同步`,
      tooltip: `统计口径：已销项隐患数 / 隐患总数 = ${closedHaz}/${filteredHazards.value.length} = ${rectRate}%`,
      color: '#22C55E'
    },
    {
      label: '设备在线率',
      value: `${m.deviceOnline.rate}%`,
      sub: `在线点位 ${m.deviceOnline.online}/${m.deviceOnline.total}`,
      footnote: `口径：${m.scopeLabel} · 在线/总点位`,
      tooltip: m.deviceOnline.tooltip,
      color: '#0EA5E9'
    },
    {
      label: '当前超期整改数',
      value: String(overdueCount),
      sub: `重大隐患未销项 ${m.majorHazards.open} 项`,
      footnote: `口径：${m.scopeLabel} · 实时台账`,
      tooltip: `当前范围超期未改隐患 ${overdueCount} 项，与隐患排查治理、综合驾驶舱实时一致`,
      color: overdueCount > 0 ? '#EF4444' : '#22C55E'
    }
  ]
})

// 图表 1：近 7 天告警趋势（与驾驶舱 100% 同数据源）
const trendOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { top: 0 },
  grid: { left: 42, right: 24, top: 34, bottom: 26 },
  xAxis: {
    type: 'category',
    data: metrics.value.alarms.last7DaysDates
  },
  yAxis: { type: 'value', name: '告警条数', minInterval: 1 },
  series: [
    {
      name: '全部告警',
      type: 'bar',
      barWidth: 22,
      data: metrics.value.alarms.last7DaysAll,
      itemStyle: {
        borderRadius: [6, 6, 0, 0],
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: '#2563EB' },
            { offset: 1, color: '#60A5FA' }
          ]
        }
      }
    },
    {
      name: '紧急红线告警',
      type: 'line',
      smooth: true,
      data: metrics.value.alarms.last7DaysCritical,
      lineStyle: { width: 3, color: '#EF4444' },
      itemStyle: { color: '#EF4444' }
    }
  ]
}))

// 图表 2：告警类型 TOP7
const typeOption = computed<EChartsOption>(() => {
  const counts: Record<string, number> = {}
  filteredAlarms.value.forEach((a) => {
    const lbl = ALARM_TYPE_META[a.type].label
    counts[lbl] = (counts[lbl] || 0) + 1
  })
  const entries = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 118, right: 24, top: 14, bottom: 22 },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', data: entries.map(([k]) => k).reverse() },
    series: [
      {
        name: '发生频次',
        type: 'bar',
        barWidth: 16,
        data: entries.map(([, v]) => v).reverse(),
        itemStyle: { borderRadius: [0, 6, 6, 0], color: '#2563EB' }
      }
    ]
  }
})

// 图表 3：隐患闭环状态构成（100% 动态取自 Store）
const hazardStatusOption = computed<EChartsOption>(() => {
  const h = metrics.value.hazards
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 48, right: 24, top: 24, bottom: 26 },
    xAxis: {
      type: 'category',
      data: ['待指派/整改中', '待复查', '超期未改', '已销项', '挂牌督办']
    },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: '隐患数量',
        type: 'bar',
        barWidth: 28,
        data: [
          { value: h.pendingOrRectifying, itemStyle: { color: '#3B82F6', borderRadius: [6, 6, 0, 0] } },
          { value: h.pendingReview, itemStyle: { color: '#F97316', borderRadius: [6, 6, 0, 0] } },
          { value: h.overdue, itemStyle: { color: '#EF4444', borderRadius: [6, 6, 0, 0] } },
          { value: h.closed, itemStyle: { color: '#22C55E', borderRadius: [6, 6, 0, 0] } },
          { value: h.supervisedOpen, itemStyle: { color: '#DC2626', borderRadius: [6, 6, 0, 0] } }
        ]
      }
    ]
  }
})

// 图表 4：跨库区综合风险排名
const depotRankOption = computed<EChartsOption>(() => {
  const sorted = [...platformStore.depots].sort((a, b) => a.riskScore - b.riskScore)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 130, right: 24, top: 14, bottom: 24 },
    xAxis: { type: 'value', max: 100 },
    yAxis: { type: 'category', data: sorted.map((d) => d.shortName) },
    series: [
      {
        name: '综合风险分值',
        type: 'bar',
        barWidth: 22,
        data: sorted.map((d) => ({
          value: d.riskScore,
          itemStyle: {
            color: d.riskBadge === 'red' ? '#EF4444' : d.riskBadge === 'yellow' ? '#EAB308' : '#22C55E',
            borderRadius: [0, 6, 6, 0]
          }
        }))
      }
    ]
  }
})

const violationRankRows = computed(() =>
  [...platformStore.personnel]
    .filter((p) => (depotFilter.value === 'all' || p.depotId === depotFilter.value) && p.violationCount > 0)
    .sort((a, b) => b.violationCount - a.violationCount)
    .slice(0, 6)
)

const redLineReportRows = computed(() => {
  const keys: SafetyRedLine[] = ['fumigation', 'confined_space', 'dust_explosion', 'high_altitude']
  return keys.map((key) => {
    const alms = filteredAlarms.value.filter((a) => a.redLine === key)
    const hazs = filteredHazards.value.filter((h) => h.redLine === key)
    const majors = platformStore.majorHazards.filter(
      (m) => (depotFilter.value === 'all' || m.depotId === depotFilter.value) && m.redLine === key
    )
    const closed = hazs.filter((h) => h.status === 'closed').length
    const rate = hazs.length ? Number(((closed / hazs.length) * 100).toFixed(1)) : 100
    return {
      redLine: key,
      name: RED_LINE_META[key].label,
      keyword: RED_LINE_META[key].keyword,
      alarmCount: alms.length,
      hazardCount: hazs.length,
      majorCount: majors.length,
      closureRate: `${rate}%`
    }
  })
})

const filteredPermits = computed(() =>
  platformStore.permits.filter((p) => {
    if (depotFilter.value !== 'all' && p.depotId !== depotFilter.value) return false
    if (permitTypeFilter.value && p.type !== permitTypeFilter.value) return false
    return true
  })
)

function exportReport() {
  const m = metrics.value
  const levelLabelMap: Record<string, string> = {
    '': '全部风险等级',
    critical: '紧急/重大',
    high: '严重/较大',
    medium: '一般',
    low: '低风险'
  }
  const permitTypeLabel = permitTypeFilter.value
    ? PERMIT_TYPE_META[permitTypeFilter.value].label
    : '全部作业类型'

  const rows: (string | number)[][] = [
    ['粮安智控 · 安全生产多维统计分析与四大红线专题报表'],
    ['导出时间', dayjs().format('YYYY-MM-DD HH:mm:ss'), '操作人', authStore.user?.name || '系统用户'],
    ['统计口径', m.scopeLabel, '数据更新时间', platformStore.lastUpdatedAt],
    ['筛选条件-风险等级', levelLabelMap[levelFilter.value] || '全部', '筛选条件-作业类型', permitTypeLabel],
    ['筛选范围内作业票数', filteredPermits.value.length, '筛选范围内告警数', filteredAlarms.value.length],
    [],
    ['一、核心安全指标汇总'],
    ['指标名称', '当前数值', '明细拆解', '统计口径说明'],
    ...kpis.value.map((k) => [k.label, k.value, k.sub, k.tooltip]),
    [],
    ['二、近 7 天告警趋势明细'],
    ['日期', '全部告警数', '紧急红线告警数'],
    ...m.alarms.last7DaysDates.map((date, idx) => [
      date,
      m.alarms.last7DaysAll[idx] ?? 0,
      m.alarms.last7DaysCritical[idx] ?? 0
    ]),
    [],
    ['三、四大安全红线专题统计'],
    ['安全红线', '监控核心要素', '告警数', '隐患数', '重大隐患数', '整改闭环率'],
    ...redLineReportRows.value.map((r) => [
      r.name,
      r.keyword,
      r.alarmCount,
      r.hazardCount,
      r.majorCount,
      r.closureRate
    ]),
    [],
    ['四、跨库区综合风险排名'],
    ['粮库名称', '综合风险分值', '风险等级标牌'],
    ...[...platformStore.depots]
      .sort((a, b) => b.riskScore - a.riskScore)
      .map((d) => [d.name, d.riskScore, d.riskBadge === 'red' ? '红牌预警' : d.riskBadge === 'yellow' ? '黄牌关注' : '绿牌正常']),
    [],
    ['五、无票作业与高危违规人员排行'],
    ['人员姓名', '所属单位', '违章次数', '管控状态'],
    ...violationRankRows.value.map((p) => [
      p.name,
      p.company,
      p.violationCount,
      p.blacklisted ? '已拉黑' : '重点观察'
    ])
  ]

  const safeScope = m.scopeLabel.replace(/[\\/:*?"<>|\s]+/g, '_')
  const filename = `粮安智控_统计分析_${safeScope}_${dayjs().format('YYYYMMDD_HHmm')}.csv`
  downloadCsvFile(filename, rows)
  ElMessage.success(`已导出统计报表：${filename}`)
}
</script>

<template>
  <div class="space-y-4">
    <!-- 顶部筛选条 -->
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-admin-border bg-white p-4 shadow-sm">
      <div class="flex flex-wrap items-center gap-2.5">
        <el-select v-model="depotFilter" class="w-48">
          <el-option label="全部 3 个粮库" value="all" />
          <el-option v-for="d in platformStore.depots" :key="d.id" :label="d.shortName" :value="d.id" />
        </el-select>
        <el-select v-model="levelFilter" clearable placeholder="全部风险等级" class="w-36">
          <el-option label="紧急/重大" value="critical" />
          <el-option label="严重/较大" value="high" />
          <el-option label="一般" value="medium" />
          <el-option label="低风险" value="low" />
        </el-select>
        <el-select v-model="permitTypeFilter" clearable placeholder="全部作业类型" class="w-44">
          <el-option v-for="(meta, key) in PERMIT_TYPE_META" :key="key" :label="meta.label" :value="key" />
        </el-select>
        <span class="text-[13px] text-slate-500">
          当前口径：<strong>{{ metrics.scopeLabel }}</strong> · 实时同步统一数据底座
        </span>
      </div>
      <el-button type="primary" @click="exportReport">
        <el-icon class="mr-1.5"><Download /></el-icon>
        导出统计报表（CSV）
      </el-button>
    </div>

    <!-- KPI Strip（附口径脚注 + Tooltip） -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-5">
      <el-tooltip v-for="k in kpis" :key="k.label" :content="k.tooltip" placement="top">
        <div class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm">
          <div class="flex items-center justify-between text-sm font-medium text-slate-600">
            <span>{{ k.label }}</span>
            <el-icon class="text-slate-400"><InfoFilled /></el-icon>
          </div>
          <div class="kpi-number mt-2" :style="{ color: k.color }">{{ k.value }}</div>
          <div class="mt-1 text-[13px] text-slate-600">{{ k.sub }}</div>
          <div class="mt-0.5 text-[12px] text-slate-400">{{ k.footnote }}</div>
        </div>
      </el-tooltip>
    </div>

    <!-- 2x2 ECharts Grid -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
        <h3 class="mb-2 text-base font-bold text-slate-900">近 7 天告警趋势（{{ metrics.scopeLabel }}）</h3>
        <EChartBox :option="trendOption" height="260px" />
      </div>
      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
        <h3 class="mb-2 text-base font-bold text-slate-900">高频告警类型 TOP7 分布</h3>
        <EChartBox :option="typeOption" height="260px" />
      </div>
      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
        <h3 class="mb-2 text-base font-bold text-slate-900">隐患整改状态实时分布（闭环率 {{ metrics.hazards.closureRate }}%）</h3>
        <EChartBox :option="hazardStatusOption" height="250px" />
      </div>
      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
        <h3 class="mb-2 text-base font-bold text-slate-900">跨库区综合风险指数排名</h3>
        <EChartBox :option="depotRankOption" height="250px" />
      </div>
    </div>

    <!-- 四大红线专题报表 + 违规排行 -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm xl:col-span-7">
        <h3 class="mb-3 text-base font-bold text-slate-900">四大安全红线专题监管报表（{{ metrics.scopeLabel }}）</h3>
        <el-table :data="redLineReportRows" stripe class="w-full">
          <el-table-column label="安全红线" min-width="150">
            <template #default="{ row }">
              <RiskTag :red-line="row.redLine" />
            </template>
          </el-table-column>
          <el-table-column prop="keyword" label="监控核心要素" width="150" />
          <el-table-column prop="alarmCount" label="告警数" width="85" />
          <el-table-column prop="hazardCount" label="隐患数" width="85" />
          <el-table-column prop="majorCount" label="重大隐患" width="95">
            <template #default="{ row }">
              <strong class="text-risk-critical">{{ row.majorCount }}</strong>
            </template>
          </el-table-column>
          <el-table-column prop="closureRate" label="闭环率" width="95" />
        </el-table>
      </div>

      <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm xl:col-span-5">
        <h3 class="mb-3 text-base font-bold text-slate-900">无票作业与高危违规人员排行</h3>
        <el-table :data="violationRankRows" stripe class="w-full">
          <el-table-column prop="name" label="人员姓名" width="100" />
          <el-table-column prop="company" label="所属单位" min-width="160" />
          <el-table-column label="违章次数" width="100">
            <template #default="{ row }">
              <el-tag type="danger">{{ row.violationCount }} 次</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.blacklisted ? 'danger' : 'warning'" size="small">
                {{ row.blacklisted ? '已拉黑' : '重点观察' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>
