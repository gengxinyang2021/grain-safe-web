<script setup lang="ts">
import {
  Bell,
  CircleCheckFilled,
  CircleCloseFilled,
  Loading,
  Lock,
  Microphone,
  RefreshRight,
  Search,
  Unlock,
  VideoPlay,
  WarningFilled,
  WindPower
} from '@element-plus/icons-vue'
import type { EChartsOption } from '@/utils/echarts'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EChartBox from '@/components/EChartBox.vue'
import MockVideoPlayer from '@/components/MockVideoPlayer.vue'
import RiskTag from '@/components/RiskTag.vue'
import {
  ALARM_STATUS_META,
  ALARM_TYPE_META,
  RED_LINE_META,
  REGULATION_MAP
} from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type {
  AlarmEvent,
  AlarmStatus,
  AlarmType,
  EmergencyActionType,
  RiskLevel,
  SafetyRedLine
} from '@/types'
import { nowDateTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

const redLineFilter = ref<'' | SafetyRedLine>('')
const typeFilter = ref<'' | AlarmType>('')
const statusFilter = ref<'' | AlarmStatus>('')
const levelFilter = ref<'' | RiskLevel>('')
const keyword = ref('')

const drawerVisible = ref(false)
const selectedAlarmId = ref<string | null>(null)
const showClipPlaceholder = ref(false)

// ==================== 一类指令：3 秒撤销倒计时 ====================
const pendingTier1 = ref<{
  actionType: 'beacon' | 'broadcast'
  label: string
  remainingSec: number
  progress: number
} | null>(null)
let tier1Timer: number | undefined

function clearTier1Timer() {
  if (tier1Timer) {
    window.clearInterval(tier1Timer)
    tier1Timer = undefined
  }
}

function triggerTier1WithUndo(actionType: 'beacon' | 'broadcast') {
  if (!selectedAlarm.value) return
  clearTier1Timer()
  const label = actionType === 'beacon' ? '开启防爆声光报警器' : '发起现场防爆喊话广播'
  pendingTier1.value = {
    actionType,
    label,
    remainingSec: 3,
    progress: 100
  }
  const startAt = Date.now()
  tier1Timer = window.setInterval(() => {
    const elapsed = Date.now() - startAt
    const leftMs = Math.max(0, 3000 - elapsed)
    if (!pendingTier1.value) {
      clearTier1Timer()
      return
    }
    pendingTier1.value.remainingSec = Math.ceil(leftMs / 1000)
    pendingTier1.value.progress = Math.round((leftMs / 3000) * 100)
    if (leftMs <= 0) {
      const actionToRun = pendingTier1.value.actionType
      pendingTier1.value = null
      clearTier1Timer()
      executeDispatchedCommand(actionToRun)
    }
  }, 100)
}

function cancelPendingTier1() {
  if (!pendingTier1.value) return
  const cancelledLabel = pendingTier1.value.label
  pendingTier1.value = null
  clearTier1Timer()
  ElMessage.info(`已撤销指令：${cancelledLabel}（未下发至现场设备）`)
}

// ==================== 二类高危指令：二次确认与互锁拦截 ====================
const tier2DialogVisible = ref(false)
const pendingTier2Action = ref<'access_lock' | 'fan' | 'access_unlock' | null>(null)

const tier2MetaMap = {
  access_lock: {
    title: '二类高危指令确认 · 紧急闭锁防爆门禁',
    consequence: '门禁将进入全闭锁态，阻断外部人员进入。若区域内仍有作业人员，平台强制互锁禁止全闭锁！',
    confirmLabel: '确认执行全闭锁',
    buttonType: 'danger' as const
  },
  fan: {
    title: '二类高危指令确认 · 强制启停轴流/除尘风机',
    consequence: '将远程覆盖 PLC 本地手动状态，强排通风或开启除尘系统，并实时更新气体传感读数。',
    confirmLabel: '确认强制启动风机',
    buttonType: 'primary' as const
  },
  access_unlock: {
    title: '二类高危指令确认 · 紧急释放逃生门禁',
    consequence: '将立即释放应急逃生通道门禁，执行后状态将锁定为「已释放（禁止自动回锁，待人工复核）」。',
    confirmLabel: '确认释放逃生门禁',
    buttonType: 'success' as const
  }
}

const zonePersonCount = computed(() =>
  selectedAlarm.value ? platformStore.getZoneCurrentPersonCount(selectedAlarm.value.zoneId) : 0
)

const zoneLinkedPermitCode = computed(() => {
  if (!selectedAlarm.value) return '无有效作业票'
  if (selectedAlarm.value.permitCode) return selectedAlarm.value.permitCode
  const active = platformStore.getZoneActivePermit(selectedAlarm.value.zoneId)
  return active ? active.code : '无有效电子作业票'
})

const isFullLockBlocked = computed(
  () => pendingTier2Action.value === 'access_lock' && zonePersonCount.value > 0
)

function openTier2Confirm(actionType: 'access_lock' | 'fan' | 'access_unlock') {
  if (!selectedAlarm.value) return
  pendingTier2Action.value = actionType
  tier2DialogVisible.value = true
}

function confirmTier2Action(degradedOuterOnly = false) {
  if (!pendingTier2Action.value) return
  const actionToExecute: EmergencyActionType = degradedOuterOnly
    ? 'access_lock_outer_only'
    : pendingTier2Action.value
  tier2DialogVisible.value = false
  pendingTier2Action.value = null
  executeDispatchedCommand(actionToExecute)
}

function executeDispatchedCommand(actionType: EmergencyActionType) {
  if (!selectedAlarm.value) return
  platformStore.dispatchEmergencyAction(
    selectedAlarm.value.id,
    actionType,
    authStore.user?.name || '林建军',
    (settledStatus, rec) => {
      if (settledStatus === 'executed') {
        ElMessage.success(`终端回执确认 [已执行]：${rec.label}`)
      } else if (settledStatus === 'timeout') {
        ElMessage.error(`终端链路超时 [超时]：${rec.label}，可点击回执条重试`)
      } else {
        ElMessage.error(`终端返回异常 [失败]：${rec.label}，请核查现场控制器`)
      }
    }
  )
}

// ==================== 复核结论强制留痕表单 ====================
const evidenceOptions = [
  'AI 标注抓拍帧',
  '15s 抓拍短视频',
  '同期气体/粉尘传感曲线',
  '现场核验照片/门禁记录'
]

const reviewForm = reactive<{
  targetStatus: AlarmStatus | ''
  reason: string
  evidences: string[]
}>({
  targetStatus: '',
  reason: '',
  evidences: []
})

const reviewConclusionOptions: { value: AlarmStatus; label: string; desc: string }[] = [
  { value: 'confirmed_major_hazard', label: '确认重大隐患', desc: '自动立项重大隐患并推送整改' },
  { value: 'converted_hazard', label: '转普通隐患整改', desc: '推送至隐患排查治理台账' },
  { value: 'confirmed_violation', label: '确认一般违规', desc: '记入人员违规档案' },
  { value: 'false_positive', label: '标记算法误报', desc: '纳入 AI 误报率统计' },
  { value: 'ignored_test', label: '忽略演练测试', desc: '演练或维护测试事件' },
  { value: 'closed', label: '处置完毕闭环', desc: '现场已解除风险直接闭环' }
]

const reviewReasonLength = computed(() => reviewForm.reason.trim().length)
const canSubmitReview = computed(
  () =>
    Boolean(reviewForm.targetStatus) &&
    reviewReasonLength.value >= 10 &&
    reviewForm.evidences.length >= 1
)

function handleSubmitReview() {
  if (!selectedAlarm.value || !reviewForm.targetStatus) return
  const res = platformStore.submitAlarmReview(selectedAlarm.value.id, {
    targetStatus: reviewForm.targetStatus,
    reason: reviewForm.reason,
    evidences: reviewForm.evidences,
    operatorName: authStore.user?.name || '林建军',
    operatorAccount: authStore.user?.username || 'safety'
  })
  if (!res.ok) {
    ElMessage.error(res.error || '复核信息不完整')
    return
  }

  const chosen = reviewForm.targetStatus
  reviewForm.targetStatus = ''
  reviewForm.reason = ''
  reviewForm.evidences = []

  if (chosen === 'confirmed_major_hazard') {
    ElMessage.success('留痕复核已提交！已自动联动生成隐患整改单与重大隐患监管档案')
  } else if (chosen === 'converted_hazard') {
    ElMessage.success('留痕复核已提交！已转为普通隐患并推送至隐患排查治理模块')
  } else {
    ElMessage.success(`留痕复核已完成：状态已变更为「${ALARM_STATUS_META[chosen].label}」`)
  }
}

async function handleSupervisorAlarmAction(action: 'supervise' | 'interview' | 'return') {
  if (!selectedAlarm.value) return
  const titleMap = {
    supervise: '省级挂牌督办',
    interview: '下发省级监管约谈函',
    return: '监管退回库区重新核查'
  }
  try {
    const { value } = await ElMessageBox.prompt(
      `请填写「${titleMap[action]}」监管意见（将写入不可篡改处置时间轴并同步库区负责人）`,
      titleMap[action],
      {
        confirmButtonText: '确认下发',
        cancelButtonText: '取消',
        inputPlaceholder: '例如：该告警涉及四大安全红线，责令库区 24 小时内彻查并上报整改证据链'
      }
    )
    platformStore.executeSupervisionAction(
      'alarm',
      selectedAlarm.value.id,
      action,
      value?.trim() || `${titleMap[action]}：责令库区严格落实整改闭环`,
      `${authStore.user?.name || '周明华'} (${authStore.user?.username || 'supervisor'})`
    )
    ElMessage.success(`已执行「${titleMap[action]}」并记录审计留痕`)
  } catch {
    // cancelled
  }
}

// ==================== 列表数据与口径 ====================
const metrics = computed(() => platformStore.getUnifiedMetrics(authStore.currentDepotId))

const scopedAlarms = computed(() => {
  if (authStore.currentDepotId === 'all') return platformStore.alarms
  return platformStore.alarms.filter((a) => a.depotId === authStore.currentDepotId)
})

const filteredAlarms = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopedAlarms.value.filter((a) => {
    if (redLineFilter.value && a.redLine !== redLineFilter.value) return false
    if (typeFilter.value && a.type !== typeFilter.value) return false
    if (statusFilter.value && a.status !== statusFilter.value) return false
    if (levelFilter.value && a.level !== levelFilter.value) return false
    if (
      kw &&
      !a.title.toLowerCase().includes(kw) &&
      !a.code.toLowerCase().includes(kw) &&
      !a.zoneName.toLowerCase().includes(kw)
    ) {
      return false
    }
    return true
  })
})

const selectedAlarm = computed<AlarmEvent | null>(() =>
  selectedAlarmId.value ? platformStore.getAlarmById(selectedAlarmId.value) ?? null : null
)

const selectedCamera = computed(() =>
  selectedAlarm.value?.cameraId
    ? platformStore.cameras.find((c) => c.id === selectedAlarm.value!.cameraId)
    : undefined
)

const selectedRegulation = computed(() =>
  selectedAlarm.value ? REGULATION_MAP[selectedAlarm.value.regulationId] : undefined
)

const selectedZoneSensors = computed(() =>
  selectedAlarm.value ? platformStore.getSensorsByZone(selectedAlarm.value.zoneId) : []
)

const summaryCards = computed(() => {
  const m = metrics.value
  return [
    { label: '告警总数', value: m.alarms.total, foot: `${m.scopeLabel} · 近7天 ${m.alarms.last7DaysCount} 条`, color: '#2563EB' },
    { label: '未处置 / 复核中', value: m.alarms.unhandled, foot: `${m.scopeLabel} · 待办闭环`, color: '#EF4444' },
    { label: '紧急未确认', value: m.alarms.criticalUnhandled, foot: `${m.scopeLabel} · 一级红线`, color: '#F97316' },
    { label: '已确认重大隐患', value: m.alarms.confirmedMajor, foot: `${m.scopeLabel} · 联动立项`, color: '#DC2626' },
    { label: '误报 / 测试过滤', value: `${m.alarms.falsePositiveCount} (${m.alarms.falsePositiveRate}%)`, foot: `${m.scopeLabel} · 算法质量`, color: '#22C55E' }
  ]
})

const alarmTypeOptions = Object.entries(ALARM_TYPE_META).map(([value, meta]) => ({
  value: value as AlarmType,
  label: meta.label
}))

const alarmStatusOptions = Object.entries(ALARM_STATUS_META).map(([value, meta]) => ({
  value: value as AlarmStatus,
  label: meta.label
}))

function openAlarmDrawer(alarm: AlarmEvent) {
  clearTier1Timer()
  pendingTier1.value = null
  selectedAlarmId.value = alarm.id
  reviewForm.targetStatus = ''
  reviewForm.reason = ''
  reviewForm.evidences = []
  showClipPlaceholder.value = false
  drawerVisible.value = true
}

const alarmEnvChartOption = computed<EChartsOption>(() => {
  const sensors = selectedZoneSensors.value
  const times = sensors[0]?.history.map((h) => h.time) || ['09:00', '11:00', '13:00', '15:00']
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 42, right: 16, top: 30, bottom: 22 },
    xAxis: { type: 'category', data: times, boundaryGap: false },
    yAxis: { type: 'value' },
    series: sensors.map((s) => ({
      name: `${s.sensorType} (${s.unit})`,
      type: 'line',
      smooth: true,
      data: s.history.map((p) => p.value),
      lineStyle: { width: 2.5 },
      areaStyle: { opacity: 0.14 }
    }))
  }
})

function syncRouteQuery() {
  const qRedLine = typeof route.query.redLine === 'string' ? route.query.redLine : ''
  if (qRedLine && qRedLine in RED_LINE_META) {
    redLineFilter.value = qRedLine as SafetyRedLine
  }
  const qAlarmId = typeof route.query.alarmId === 'string' ? route.query.alarmId : ''
  if (qAlarmId) {
    const found = platformStore.getAlarmById(qAlarmId)
    if (found) openAlarmDrawer(found)
  }
}

watch(() => route.query, syncRouteQuery)
onMounted(syncRouteQuery)
onUnmounted(clearTier1Timer)
</script>

<template>
  <div class="space-y-4">
    <!-- Top Summary KPI Strip with unified footnotes -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-5">
      <div
        v-for="c in summaryCards"
        :key="c.label"
        class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm"
      >
        <div class="text-sm font-medium text-slate-600">{{ c.label }}</div>
        <div class="kpi-number mt-2" :style="{ color: c.color }">{{ c.value }}</div>
        <div class="mt-1 text-[12px] text-slate-400">口径：{{ c.foot }}</div>
      </div>
    </div>

    <!-- Filter & Table Card -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center gap-2.5">
        <el-input
          v-model="keyword"
          clearable
          placeholder="搜索告警标题、编号、仓房..."
          :prefix-icon="Search"
          class="w-64"
        />
        <el-select v-model="redLineFilter" clearable placeholder="全部四大红线" class="w-40">
          <el-option v-for="(meta, key) in RED_LINE_META" :key="key" :label="meta.shortLabel" :value="key" />
        </el-select>
        <el-select v-model="typeFilter" clearable placeholder="全部告警类型(15类)" class="w-48">
          <el-option v-for="opt in alarmTypeOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
        <el-select v-model="levelFilter" clearable placeholder="告警等级" class="w-36">
          <el-option label="紧急" value="critical" />
          <el-option label="严重" value="high" />
          <el-option label="一般" value="medium" />
          <el-option label="提示" value="low" />
        </el-select>
        <el-select v-model="statusFilter" clearable placeholder="处置状态" class="w-40">
          <el-option v-for="opt in alarmStatusOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
      </div>

      <el-table :data="filteredAlarms" stripe class="mt-4 w-full" empty-text="暂无符合筛选条件的 AI 告警事件">
        <el-table-column prop="code" label="告警编号" width="180">
          <template #default="{ row }">
            <div class="font-mono font-semibold text-brand">{{ row.code }}</div>
          </template>
        </el-table-column>
        <el-table-column label="告警事件与四大红线" min-width="320">
          <template #default="{ row }">
            <div class="font-semibold text-slate-900">{{ row.title }}</div>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <RiskTag :red-line="row.redLine" />
              <span class="text-[13px] text-slate-500">
                {{ ALARM_TYPE_META[row.type as AlarmType].label }} · 置信度 {{ Math.round(row.confidence * 100) }}%
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="zoneName" label="发生点位" width="145" />
        <el-table-column label="等级" width="100">
          <template #default="{ row }">
            <RiskTag :level="row.level" mode="alarm" />
          </template>
        </el-table-column>
        <el-table-column prop="triggeredAt" label="触发时间" width="175">
          <template #default="{ row }">
            <span class="tabular-nums font-mono text-[13px]">{{ row.triggeredAt }}</span>
          </template>
        </el-table-column>
        <el-table-column label="处置状态" width="140">
          <template #default="{ row }">
            <span
              class="inline-flex items-center rounded px-2.5 py-0.5 text-[13px] font-semibold"
              :style="{
                color: ALARM_STATUS_META[row.status as AlarmStatus].color,
                backgroundColor: `${ALARM_STATUS_META[row.status as AlarmStatus].color}1A`
              }"
            >
              {{ ALARM_STATUS_META[row.status as AlarmStatus].label }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openAlarmDrawer(row)">
              复核与联动
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 防误级告警处置与强制留痕抽屉 -->
    <el-drawer
      v-model="drawerVisible"
      :title="selectedAlarm ? `AI 告警防误处置与留痕复核 · ${selectedAlarm.code}` : '告警详情'"
      size="740px"
      @close="clearTier1Timer"
    >
      <div v-if="selectedAlarm" class="space-y-5 text-sm">
        <!-- 事件概述 -->
        <div class="rounded-xl border border-red-200 bg-red-50 p-4">
          <div class="flex flex-wrap items-center gap-2">
            <RiskTag :level="selectedAlarm.level" mode="alarm" />
            <RiskTag :red-line="selectedAlarm.redLine" />
            <span
              class="rounded px-2 py-0.5 text-[13px] font-semibold"
              :style="{
                color: ALARM_STATUS_META[selectedAlarm.status].color,
                backgroundColor: `${ALARM_STATUS_META[selectedAlarm.status].color}1F`
              }"
            >
              {{ ALARM_STATUS_META[selectedAlarm.status].label }}
            </span>
            <span
              class="ml-auto rounded-md px-2.5 py-0.5 text-[13px] font-bold"
              :class="zonePersonCount > 0 ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-800'"
            >
              区域内当前人数：{{ zonePersonCount }} 人
            </span>
          </div>
          <div class="mt-2 text-base font-bold text-slate-900">{{ selectedAlarm.title }}</div>
          <div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
            <span>位置：{{ selectedAlarm.zoneName }}</span>
            <span>触发时间：{{ selectedAlarm.triggeredAt }}</span>
            <span>关联作业票：{{ zoneLinkedPermitCode }}</span>
            <span>涉及人员：{{ selectedAlarm.personNames.join('、') || '待现场核实' }}</span>
          </div>
        </div>

        <!-- 逃生门禁释放持久锁存横幅 -->
        <div
          v-if="selectedAlarm.escapeDoorLatched"
          class="flex items-center justify-between gap-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-emerald-900"
        >
          <div class="flex items-center gap-2 font-bold">
            <el-icon class="text-lg text-emerald-600"><Unlock /></el-icon>
            <span>逃生门禁状态：已释放（禁止自动回锁，待人工复核）</span>
          </div>
          <el-tag type="success" effect="dark">生命通道常开</el-tag>
        </div>

        <!-- AI 标注抓拍帧 + 短视频切换 -->
        <div>
          <div class="mb-2 flex items-center justify-between">
            <span class="font-bold text-slate-900">
              AI 标注抓拍证据（置信度 {{ Math.round(selectedAlarm.confidence * 100) }}%）
            </span>
            <el-button size="small" plain @click="showClipPlaceholder = !showClipPlaceholder">
              <el-icon class="mr-1"><VideoPlay /></el-icon>
              {{ showClipPlaceholder ? '切换抓拍帧' : '播放 15s 抓拍短视频' }}
            </el-button>
          </div>
          <MockVideoPlayer
            :camera="selectedCamera"
            :boxes="selectedAlarm.boxes"
            :sensor-badge="selectedAlarm.sensorReading || ''"
            :snapshot-mode="!showClipPlaceholder"
          />
        </div>

        <!-- ==================== 省局安全监管员专属督办面板 ==================== -->
        <div
          v-perm="['supervision:supervise', 'supervision:interview', 'supervision:return']"
          class="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-base font-bold text-indigo-950">省级安全监管处置（督办 · 约谈 · 退回）</span>
            <el-tag type="primary" effect="plain">
              {{ authStore.isSupervisor ? '省局监管只读态 · 已禁用库端写操作' : '高级监管权限' }}
            </el-tag>
          </div>
          <p v-if="authStore.isSupervisor" class="text-[13px] text-indigo-900">
            依据分级监管权限边界，省局监管员不可直接遥控库区声光/风机/门禁或替代库区填写现场复核，仅可执行省级挂牌督办、约谈与退回重核。
          </p>
          <div class="flex flex-wrap gap-2.5">
            <el-button
              v-perm="'supervision:supervise'"
              type="danger"
              @click="handleSupervisorAlarmAction('supervise')"
            >
              下发省级挂牌督办
            </el-button>
            <el-button
              v-perm="'supervision:interview'"
              type="warning"
              plain
              @click="handleSupervisorAlarmAction('interview')"
            >
              下发监管约谈通知
            </el-button>
            <el-button
              v-perm="'supervision:return'"
              type="primary"
              plain
              @click="handleSupervisorAlarmAction('return')"
            >
              监管退回库区重核
            </el-button>
          </div>
        </div>

        <!-- ==================== 分级应急联动防误控制面板（仅库端操作权限可见） ==================== -->
        <div
          v-perm="'alarm:emergency'"
          class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4"
        >
          <div class="flex items-center justify-between">
            <span class="text-base font-bold text-slate-900">分级应急联动控制（防误互锁）</span>
            <span class="text-[13px] text-slate-500">一类支持 3 秒撤销 · 二类强制二次确认</span>
          </div>

          <!-- 一类指令区 -->
          <div class="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
            <div class="mb-2 flex items-center justify-between text-[13px] font-bold text-amber-900">
              <span>一类指令 · 声光警示与语音广播（单击执行 · 3 秒可撤销）</span>
              <el-tag size="small" type="warning" effect="plain">低风险警示</el-tag>
            </div>
            <div class="flex flex-wrap gap-2.5">
              <el-button type="warning" @click="triggerTier1WithUndo('beacon')">
                <el-icon class="mr-1"><Bell /></el-icon>
                开启防爆声光报警
              </el-button>
              <el-button type="primary" plain @click="triggerTier1WithUndo('broadcast')">
                <el-icon class="mr-1"><Microphone /></el-icon>
                防爆喊话广播
              </el-button>
            </div>

            <!-- 3 秒撤销倒计时条 -->
            <div
              v-if="pendingTier1"
              class="mt-3 rounded-lg border border-amber-400 bg-white p-3 shadow-sm"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-amber-900">
                  正在准备下发「{{ pendingTier1.label }}」— {{ pendingTier1.remainingSec }} 秒后正式执行
                </span>
                <el-button size="small" type="danger" plain @click="cancelPendingTier1">
                  立即撤销
                </el-button>
              </div>
              <el-progress
                :percentage="pendingTier1.progress"
                :show-text="false"
                :stroke-width="6"
                color="#F97316"
                class="mt-2"
              />
            </div>
          </div>

          <!-- 二类高危指令区（视觉明确隔离：红区闭锁 vs 蓝区风机 vs 绿区逃生释放） -->
          <div class="rounded-lg border border-red-200 bg-white p-3.5">
            <div class="mb-2.5 flex items-center justify-between text-[13px] font-bold text-slate-900">
              <span>二类高危指令 · 机电与门禁硬联锁（强制二次确认 + 人员防困互锁）</span>
              <el-tag size="small" type="danger" effect="plain">高危联锁</el-tag>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <!-- 闭锁区（警示红） -->
              <div class="flex flex-col justify-between rounded-lg border border-red-300 bg-red-50/70 p-3">
                <div class="text-[13px] font-bold text-red-800">禁入隔离（闭锁）</div>
                <div class="mt-1 text-[12px] text-red-700">
                  {{ zonePersonCount > 0 ? `区域内有 ${zonePersonCount} 人，全闭锁将触发互锁拦截` : '确认区域无人后可全闭锁' }}
                </div>
                <el-button type="danger" class="mt-2.5 w-full" @click="openTier2Confirm('access_lock')">
                  <el-icon class="mr-1"><Lock /></el-icon>
                  紧急闭锁门禁
                </el-button>
              </div>

              <!-- 风机通风区（工业蓝） -->
              <div class="flex flex-col justify-between rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                <div class="text-[13px] font-bold text-blue-900">环境置换（风机）</div>
                <div class="mt-1 text-[12px] text-blue-800">强排通风 / 联锁脉冲除尘降尘</div>
                <el-button type="primary" class="mt-2.5 w-full" @click="openTier2Confirm('fan')">
                  <el-icon class="mr-1"><WindPower /></el-icon>
                  强制启动风机
                </el-button>
              </div>

              <!-- 逃生释放区（安全绿，与闭锁严格物理隔离） -->
              <div class="flex flex-col justify-between rounded-lg border border-emerald-300 bg-emerald-50/70 p-3">
                <div class="text-[13px] font-bold text-emerald-900">生命通道（释放）</div>
                <div class="mt-1 text-[12px] text-emerald-800">释放后禁止自动回锁，待人工复核</div>
                <el-button type="success" class="mt-2.5 w-full" @click="openTier2Confirm('access_unlock')">
                  <el-icon class="mr-1"><Unlock /></el-icon>
                  释放逃生门禁
                </el-button>
              </div>
            </div>
          </div>

          <!-- 四态指令执行回执实时状态条 -->
          <div v-if="selectedAlarm.emergencyActions.length" class="space-y-2 pt-1">
            <div class="text-[13px] font-semibold text-slate-700">指令执行回执链路监控</div>
            <div
              v-for="act in selectedAlarm.emergencyActions.slice(0, 4)"
              :key="act.id"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-[13px]"
              :class="
                act.receiptStatus === 'executed'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  : act.receiptStatus === 'dispatched'
                    ? 'border-blue-200 bg-blue-50 text-blue-900'
                    : 'border-red-300 bg-red-50 text-red-800'
              "
            >
              <div class="flex min-w-0 items-center gap-2">
                <el-icon v-if="act.receiptStatus === 'dispatched'" class="is-loading text-brand"><Loading /></el-icon>
                <el-icon v-else-if="act.receiptStatus === 'executed'" class="text-risk-normal"><CircleCheckFilled /></el-icon>
                <el-icon v-else class="text-risk-critical"><CircleCloseFilled /></el-icon>
                <div class="min-w-0">
                  <div class="font-semibold">
                    {{ act.label }}
                    <span class="ml-1.5 font-mono text-[12px] opacity-75">{{ act.time.slice(11) }}</span>
                  </div>
                  <div class="truncate text-[12px] opacity-85">{{ act.result }}</div>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <el-tag
                  size="small"
                  :type="
                    act.receiptStatus === 'executed'
                      ? 'success'
                      : act.receiptStatus === 'dispatched'
                        ? 'primary'
                        : 'danger'
                  "
                >
                  {{
                    act.receiptStatus === 'dispatched'
                      ? '已下发'
                      : act.receiptStatus === 'executed'
                        ? '已执行'
                        : act.receiptStatus === 'timeout'
                          ? '链路超时'
                          : '执行失败'
                  }}
                </el-tag>
                <el-button
                  v-if="act.receiptStatus === 'failed' || act.receiptStatus === 'timeout'"
                  size="small"
                  type="danger"
                  plain
                  @click="executeDispatchedCommand(act.actionType)"
                >
                  <el-icon class="mr-0.5"><RefreshRight /></el-icon>
                  重试
                </el-button>
              </div>
            </div>
          </div>
        </div>

        <!-- ==================== 强制留痕人工复核表单（仅库端复核权限可见） ==================== -->
        <div
          v-perm="'alarm:review'"
          class="space-y-3.5 rounded-xl border border-blue-200 bg-blue-50/50 p-4"
        >
          <div class="flex items-center justify-between">
            <span class="text-base font-bold text-slate-900">人工复核定性（强制留痕 · 禁止一键草率定性）</span>
            <span class="text-[13px] text-slate-600">前置状态：<strong>{{ ALARM_STATUS_META[selectedAlarm.status].label }}</strong></span>
          </div>

          <!-- 1. 定性结论单选 -->
          <div>
            <div class="mb-2 text-sm font-semibold text-slate-800">① 选择复核结论</div>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                v-for="opt in reviewConclusionOptions"
                :key="opt.value"
                type="button"
                class="rounded-lg border px-3 py-2 text-left transition"
                :class="
                  reviewForm.targetStatus === opt.value
                    ? 'border-brand bg-brand/10 ring-1 ring-brand'
                    : 'border-slate-200 bg-white hover:border-brand-hover'
                "
                @click="reviewForm.targetStatus = opt.value"
              >
                <div class="text-sm font-bold text-slate-900">{{ opt.label }}</div>
                <div class="mt-0.5 text-[12px] text-slate-500">{{ opt.desc }}</div>
              </button>
            </div>
          </div>

          <!-- 2. 强制证据勾选 -->
          <div>
            <div class="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-800">
              <span>② 核查依据证据（至少勾选 1 项）</span>
              <span :class="reviewForm.evidences.length >= 1 ? 'text-emerald-600' : 'text-red-600'" class="text-[13px]">
                已勾选 {{ reviewForm.evidences.length }} 项
              </span>
            </div>
            <el-checkbox-group v-model="reviewForm.evidences" class="grid grid-cols-2 gap-2">
              <el-checkbox v-for="ev in evidenceOptions" :key="ev" :value="ev">{{ ev }}</el-checkbox>
            </el-checkbox-group>
          </div>

          <!-- 3. 强制复核理由 >= 10 字 -->
          <div>
            <div class="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-800">
              <span>③ 复核研判理由（强制不少于 10 个字）</span>
              <span :class="reviewReasonLength >= 10 ? 'text-emerald-600' : 'text-red-600'" class="text-[13px]">
                当前 {{ reviewReasonLength }} / 至少 10 字
              </span>
            </div>
            <el-input
              v-model="reviewForm.reason"
              type="textarea"
              :rows="3"
              placeholder="请结合抓拍证据、气体读数与作业票核查情况填写不少于 10 个字的复核理由，例如：经核查抓拍帧与门禁记录，确认人员无有效有限空间票擅自入仓，立即立项重大隐患。"
            />
          </div>

          <!-- 自动留痕元数据预览 -->
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] text-slate-600">
            <span>操作账号：<strong>{{ authStore.user?.name }} ({{ authStore.user?.username }})</strong></span>
            <span>留痕时间：<span class="font-mono">{{ nowDateTime() }}</span></span>
          </div>

          <div class="flex items-center justify-between gap-3">
            <span v-if="!canSubmitReview" class="text-[13px] text-red-600">
              请完整选择结论、勾选至少 1 项证据并输入 ≥10 字复核理由
            </span>
            <span v-else class="text-[13px] text-emerald-700">校验通过，提交后将自动写入不可篡改审计时间轴</span>
            <el-button type="primary" :disabled="!canSubmitReview" @click="handleSubmitReview">
              提交复核结论并留痕
            </el-button>
          </div>

          <!-- 跨页闭环直达桥 -->
          <div
            v-if="selectedAlarm.linkedHazardId || selectedAlarm.linkedMajorHazardId"
            class="flex flex-wrap items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-900"
          >
            <span class="font-semibold">已实时联动立项：</span>
            <el-button
              v-if="selectedAlarm.linkedHazardId"
              type="primary"
              size="small"
              @click="router.push({ path: '/hazards', query: { hazardId: selectedAlarm.linkedHazardId } })"
            >
              前往隐患排查指派整改 →
            </el-button>
            <el-button
              v-if="selectedAlarm.linkedMajorHazardId"
              type="danger"
              size="small"
              plain
              @click="router.push({ path: '/major-hazards', query: { majorId: selectedAlarm.linkedMajorHazardId } })"
            >
              前往重大隐患生成证据包 →
            </el-button>
          </div>
        </div>

        <!-- 法规依据与同期传感 -->
        <div v-if="selectedRegulation" class="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div class="font-bold text-slate-900">
            绑定法规依据：{{ selectedRegulation.documentName }} {{ selectedRegulation.clauseNo }}
          </div>
          <p class="mt-1.5 text-sm leading-relaxed text-slate-700">{{ selectedRegulation.fullText }}</p>
        </div>

        <div v-if="selectedZoneSensors.length">
          <div class="mb-2 font-bold text-slate-900">同期气体 / 粉尘浓度监测曲线</div>
          <EChartBox :option="alarmEnvChartOption" height="190px" />
        </div>

        <!-- 全过程处置与回执时间轴 -->
        <div>
          <div class="mb-2 font-bold text-slate-900">全过程指令回执与留痕复核时间轴</div>
          <el-timeline>
            <el-timeline-item
              v-for="item in selectedAlarm.timeline"
              :key="item.id"
              :type="item.tone === 'danger' ? 'danger' : item.tone === 'success' ? 'success' : item.tone === 'warning' ? 'warning' : 'primary'"
              :timestamp="item.time"
            >
              <div class="font-semibold text-slate-900">{{ item.action }}（{{ item.actor }}）</div>
              <div class="text-sm text-slate-600">{{ item.detail }}</div>
            </el-timeline-item>
          </el-timeline>
        </div>
      </div>
    </el-drawer>

    <!-- 二类高危指令强制二次确认框（含人员防困互锁拦截与降级处置选项） -->
    <el-dialog
      v-model="tier2DialogVisible"
      :title="pendingTier2Action ? tier2MetaMap[pendingTier2Action].title : '二类高危指令确认'"
      width="560px"
      align-center
    >
      <div v-if="pendingTier2Action && selectedAlarm" class="space-y-4 text-sm">
        <!-- 强制展示三要素：影响点位、当前人数、关联作业票 -->
        <el-descriptions :column="1" border>
          <el-descriptions-item label="影响点位名称">
            <strong>{{ selectedAlarm.zoneName }}</strong>
            <span v-if="selectedAlarm.cameraName" class="ml-1.5 text-slate-500">（{{ selectedAlarm.cameraName }}）</span>
          </el-descriptions-item>
          <el-descriptions-item label="区域内当前人数">
            <span
              class="font-mono text-base font-bold"
              :class="zonePersonCount > 0 ? 'text-risk-critical' : 'text-risk-normal'"
            >
              {{ zonePersonCount }} 人
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="关联作业票编号">
            <span class="font-mono font-semibold text-brand">{{ zoneLinkedPermitCode }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 人员在仓内全闭锁互锁红字拦截 -->
        <div
          v-if="isFullLockBlocked"
          class="rounded-xl border-2 border-red-500 bg-red-50 p-4 text-red-800"
        >
          <div class="flex items-center gap-2 text-base font-bold text-red-700">
            <el-icon class="text-lg"><WarningFilled /></el-icon>
            <span>区域内有作业人员，禁止全闭锁！</span>
          </div>
          <p class="mt-1.5 leading-relaxed">
            当前检测到【{{ selectedAlarm.zoneName }}】内存在 <strong>{{ zonePersonCount }} 名作业人员</strong>。
            为严防人员被困有限空间发生窒息/中毒事故，安全联锁已禁用“全闭锁门禁”。
            如需阻止外部无关人员继续闯入，请选用下方安全降级方案：<strong>仅闭锁外门、保留内部逃生门单向常开</strong>。
          </p>
        </div>

        <div v-else class="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
          {{ tier2MetaMap[pendingTier2Action].consequence }}
        </div>
      </div>

      <template #footer>
        <div class="flex flex-wrap items-center justify-end gap-2.5">
          <el-button @click="tier2DialogVisible = false">取消</el-button>
          <el-button
            v-if="isFullLockBlocked"
            type="warning"
            @click="confirmTier2Action(true)"
          >
            降级执行：仅闭锁外门、保留逃生门
          </el-button>
          <el-button
            v-if="pendingTier2Action"
            :type="tier2MetaMap[pendingTier2Action].buttonType"
            :disabled="isFullLockBlocked"
            @click="confirmTier2Action(false)"
          >
            {{ tier2MetaMap[pendingTier2Action].confirmLabel }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>
