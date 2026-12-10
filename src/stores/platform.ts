import dayjs from 'dayjs'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ALARM_STATUS_META, REGULATION_MAP, SAFETY_THRESHOLDS } from '@/constants'
import {
  createInitialActuators,
  createInitialAlarms,
  createInitialCameras,
  createInitialContractors,
  createInitialEdgeNodes,
  createInitialFusionRules,
  createInitialHazards,
  createInitialInspectionPlans,
  createInitialIntegrations,
  createInitialMajorHazards,
  createInitialPermits,
  createInitialPersonnel,
  createInitialPreShiftMeetings,
  createInitialRiskUnits,
  createInitialSensors,
  createInitialSystemLogs,
  DEMO_SCRIPTS,
  INITIAL_DEPOTS
} from '@/mocks'
import type {
  ActuatorDevice,
  AlarmEvent,
  AlarmReviewAudit,
  AlarmStatus,
  CameraDevice,
  CommandReceiptStatus,
  ContractorCompany,
  Depot,
  EdgeNodeDevice,
  EmergencyActionRecord,
  EmergencyActionType,
  FusionRuleConfig,
  HazardItem,
  InspectionPlanItem,
  IntegrationSystemItem,
  MajorHazardItem,
  PermitStatus,
  PermitType,
  Personnel,
  PreShiftMeeting,
  PreStartCheckItem,
  RiskUnitItem,
  SensorDevice,
  SystemLogItem,
  WorkPermit,
  ZoneStatus
} from '@/types'
import { generateId, nowDateTime } from '@/utils/format'
import { playAlarmSound } from '@/utils/soundAlert'
import { deepClone, loadFromStorage, saveToStorage } from '@/utils/storage'
import { isWithinHours, relDate, relDateTime } from '@/utils/timeBase'

const PLATFORM_STORAGE_KEY = 'platform_ssot_v2'

export interface PermitValidationResult {
  valid: boolean
  blockers: string[]
  warnings: string[]
}

export interface DeviceOnlineStats {
  online: number
  total: number
  rate: number
  scopeLabel: string
  tooltip: string
  breakdown: {
    cameras: { online: number; total: number }
    edgeNodes: { online: number; total: number }
    sensors: { online: number; total: number }
    actuators: { online: number; total: number }
  }
}

export interface UnifiedMetrics {
  scopeLabel: string
  permits: {
    total: number
    active: number
    inProgress: number
    pendingApproval: number
    pendingVerify: number
    pausedOrOverdue: number
    activeWorkerCount: number
  }
  alarms: {
    total: number
    last7DaysCount: number
    unhandled: number
    criticalUnhandled: number
    confirmedMajor: number
    falsePositiveCount: number
    falsePositiveRate: number
    last7DaysDates: string[]
    last7DaysAll: number[]
    last7DaysCritical: number[]
  }
  hazards: {
    total: number
    pendingOrRectifying: number
    pendingReview: number
    overdue: number
    closed: number
    supervisedOpen: number
    closureRate: number
  }
  majorHazards: {
    total: number
    open: number
    closed: number
  }
  deviceOnline: DeviceOnlineStats
}

export interface ThresholdConfig {
  ph3Danger: number
  o2LowDanger: number
  dustDanger: number
  guardianAbsentSec: number
}

export interface ThresholdVersionRecord {
  id: string
  version: string
  updatedAt: string
  operator: string
  reason: string
  values: ThresholdConfig
  isRollback?: boolean
}

interface PlatformSnapshot {
  depots: Depot[]
  edgeNodes: EdgeNodeDevice[]
  cameras: CameraDevice[]
  sensors: SensorDevice[]
  actuators: ActuatorDevice[]
  personnel: Personnel[]
  contractors: ContractorCompany[]
  preShiftMeetings: PreShiftMeeting[]
  permits: WorkPermit[]
  alarms: AlarmEvent[]
  hazards: HazardItem[]
  majorHazards: MajorHazardItem[]
  riskUnits: RiskUnitItem[]
  inspectionPlans: InspectionPlanItem[]
  integrations: IntegrationSystemItem[]
  fusionRules: FusionRuleConfig[]
  systemLogs: SystemLogItem[]
  thresholdConfig: ThresholdConfig
  thresholdHistory: ThresholdVersionRecord[]
  soundEnabled: boolean
  lastUpdatedAt: string
}

function createInitialThresholdConfig(): ThresholdConfig {
  return {
    ph3Danger: 0.2,
    o2LowDanger: 19.5,
    dustDanger: 20,
    guardianAbsentSec: 120
  }
}

function createInitialThresholdHistory(): ThresholdVersionRecord[] {
  return [
    {
      id: 'tv-01',
      version: 'v1.0',
      updatedAt: relDateTime(-60 * 24 * 15),
      operator: '陈志远 (admin)',
      reason: '按国标及行业规程初始化四大安全红线默认阈值',
      values: createInitialThresholdConfig()
    }
  ]
}

function createFreshSnapshot(): PlatformSnapshot {
  return {
    depots: deepClone(INITIAL_DEPOTS),
    edgeNodes: createInitialEdgeNodes(),
    cameras: createInitialCameras(),
    sensors: createInitialSensors(),
    actuators: createInitialActuators(),
    personnel: createInitialPersonnel(),
    contractors: createInitialContractors(),
    preShiftMeetings: createInitialPreShiftMeetings(),
    permits: createInitialPermits(),
    alarms: createInitialAlarms(),
    hazards: createInitialHazards(),
    majorHazards: createInitialMajorHazards(),
    riskUnits: createInitialRiskUnits(),
    inspectionPlans: createInitialInspectionPlans(),
    integrations: createInitialIntegrations(),
    fusionRules: createInitialFusionRules(),
    systemLogs: createInitialSystemLogs(),
    thresholdConfig: createInitialThresholdConfig(),
    thresholdHistory: createInitialThresholdHistory(),
    soundEnabled: true,
    lastUpdatedAt: nowDateTime()
  }
}

export const usePlatformStore = defineStore('platform', () => {
  const initial = loadFromStorage<PlatformSnapshot>(PLATFORM_STORAGE_KEY, createFreshSnapshot())

  // 1. 点位与设备
  const depots = ref<Depot[]>(initial.depots)
  const edgeNodes = ref<EdgeNodeDevice[]>(initial.edgeNodes)
  const cameras = ref<CameraDevice[]>(initial.cameras)
  const sensors = ref<SensorDevice[]>(initial.sensors)
  const actuators = ref<ActuatorDevice[]>(initial.actuators)

  // 2. 人员与资质
  const personnel = ref<Personnel[]>(initial.personnel)
  const contractors = ref<ContractorCompany[]>(initial.contractors)
  const preShiftMeetings = ref<PreShiftMeeting[]>(initial.preShiftMeetings)

  // 3. 作业票
  const permits = ref<WorkPermit[]>(initial.permits)

  // 4. 告警
  const alarms = ref<AlarmEvent[]>(initial.alarms)
  const activePopupAlarmId = ref<string | null>(null)

  // 5. 隐患与重大隐患
  const hazards = ref<HazardItem[]>(initial.hazards)
  const majorHazards = ref<MajorHazardItem[]>(initial.majorHazards)

  // 6. 规则、双重预防、集成与审计日志
  const riskUnits = ref<RiskUnitItem[]>(initial.riskUnits)
  const inspectionPlans = ref<InspectionPlanItem[]>(initial.inspectionPlans)
  const integrations = ref<IntegrationSystemItem[]>(initial.integrations)
  const fusionRules = ref<FusionRuleConfig[]>(initial.fusionRules)
  const systemLogs = ref<SystemLogItem[]>(initial.systemLogs)

  // 元信息、阈值版本、声音提醒与上墙信号
  const thresholdConfig = ref<ThresholdConfig>(
    initial.thresholdConfig || createInitialThresholdConfig()
  )
  const thresholdHistory = ref<ThresholdVersionRecord[]>(
    initial.thresholdHistory || createInitialThresholdHistory()
  )
  const soundEnabled = ref<boolean>(initial.soundEnabled ?? true)
  const lastUpdatedAt = ref<string>(initial.lastUpdatedAt || nowDateTime())
  const nextCommandOutcome = ref<'normal' | 'timeout' | 'failed'>('normal')
  const latestWallPushEvent = ref<{
    seq: number
    alarmId: string
    cameraId: string
    title: string
    level: AlarmEvent['level']
  } | null>(null)

  function persist() {
    lastUpdatedAt.value = nowDateTime()
    saveToStorage<PlatformSnapshot>(PLATFORM_STORAGE_KEY, {
      depots: depots.value,
      edgeNodes: edgeNodes.value,
      cameras: cameras.value,
      sensors: sensors.value,
      actuators: actuators.value,
      personnel: personnel.value,
      contractors: contractors.value,
      preShiftMeetings: preShiftMeetings.value,
      permits: permits.value,
      alarms: alarms.value,
      hazards: hazards.value,
      majorHazards: majorHazards.value,
      riskUnits: riskUnits.value,
      inspectionPlans: inspectionPlans.value,
      integrations: integrations.value,
      fusionRules: fusionRules.value,
      systemLogs: systemLogs.value,
      thresholdConfig: thresholdConfig.value,
      thresholdHistory: thresholdHistory.value,
      soundEnabled: soundEnabled.value,
      lastUpdatedAt: lastUpdatedAt.value
    })
  }

  function toggleSound() {
    soundEnabled.value = !soundEnabled.value
    if (soundEnabled.value) {
      playAlarmSound('low', true)
    }
    persist()
  }

  function updateThresholds(nextValues: ThresholdConfig, reason: string, operator: string) {
    const nextVer = `v1.${thresholdHistory.value.length}`
    const record: ThresholdVersionRecord = {
      id: generateId('tv'),
      version: nextVer,
      updatedAt: nowDateTime(),
      operator,
      reason: reason.trim() || '常规安全阈值调整',
      values: { ...nextValues }
    }
    thresholdConfig.value = { ...nextValues }
    thresholdHistory.value.unshift(record)
    appendLog({
      type: 'operation',
      operator,
      role: '系统配置',
      module: '系统管理',
      action: `更新四大红线融合阈值至 ${nextVer}（PH3≤${nextValues.ph3Danger} / O2≥${nextValues.o2LowDanger}% / 粉尘≤${nextValues.dustDanger} / 离岗${nextValues.guardianAbsentSec}s）`,
      ip: '10.18.1.100',
      result: 'success'
    })
    persist()
    return record
  }

  function rollbackThresholds(versionId: string, operator: string) {
    const target = thresholdHistory.value.find((v) => v.id === versionId)
    if (!target) return null
    const nextVer = `v1.${thresholdHistory.value.length}`
    const record: ThresholdVersionRecord = {
      id: generateId('tv'),
      version: nextVer,
      updatedAt: nowDateTime(),
      operator,
      reason: `回滚至历史版本 ${target.version}（原说明：${target.reason}）`,
      values: { ...target.values },
      isRollback: true
    }
    thresholdConfig.value = { ...target.values }
    thresholdHistory.value.unshift(record)
    appendLog({
      type: 'operation',
      operator,
      role: '系统配置',
      module: '系统管理',
      action: `将四大红线阈值回滚至 ${target.version}（生成记录 ${nextVer}）`,
      ip: '10.18.1.100',
      result: 'success'
    })
    persist()
    return record
  }

  function executeSupervisionAction(
    targetType: 'alarm' | 'permit' | 'hazard',
    targetId: string,
    action: 'supervise' | 'interview' | 'return',
    reason: string,
    actor: string
  ) {
    const time = nowDateTime()
    const actionLabelMap = {
      supervise: '省级挂牌督办',
      interview: '下发监管约谈通知',
      return: '省级监管退回重办'
    }
    const label = actionLabelMap[action]

    if (targetType === 'alarm') {
      const alm = getAlarmById(targetId)
      if (!alm) return
      if (action === 'return') {
        alm.status = 'in_review'
      }
      alm.timeline.push({
        id: generateId('tl'),
        time,
        actor,
        role: '省局安全监管',
        action: label,
        detail: reason,
        tone: action === 'return' ? 'warning' : 'danger'
      })
      if (action === 'supervise' && !alm.linkedHazardId) {
        const { hazard, majorHazard } = createHazardFromAlarm(alm, {
          isMajor: true,
          actor,
          note: `省局监管挂牌督办：${reason}`
        })
        alm.linkedHazardId = hazard.id
        if (majorHazard) alm.linkedMajorHazardId = majorHazard.id
      }
      appendLog({
        type: 'operation',
        operator: actor,
        role: '省局监管员',
        module: 'AI告警监管',
        action: `对告警 ${alm.code} 执行「${label}」：${reason}`,
        ip: '172.16.8.20',
        result: 'success'
      })
    } else if (targetType === 'permit') {
      const pm = getPermitById(targetId)
      if (!pm) return
      if (action === 'return') {
        pm.status = 'rejected'
      }
      pm.logs.push({
        id: generateId('lg'),
        time,
        actor,
        role: '省局安全监管',
        action: label,
        detail: reason,
        tone: action === 'return' ? 'danger' : 'warning'
      })
      appendLog({
        type: 'operation',
        operator: actor,
        role: '省局监管员',
        module: '危险作业监管',
        action: `对作业票 ${pm.code} 执行「${label}」：${reason}`,
        ip: '172.16.8.20',
        result: 'success'
      })
    } else {
      const haz = hazards.value.find((h) => h.id === targetId)
      if (!haz) return
      if (action === 'supervise') {
        haz.isSupervised = true
        if (haz.status !== 'closed') haz.status = 'supervised'
      } else if (action === 'return') {
        haz.status = 'in_rectification'
      }
      haz.timeline.push({
        id: generateId('ht'),
        time,
        actor,
        role: '省局安全监管',
        action: label,
        detail: reason,
        tone: 'danger'
      })
      appendLog({
        type: 'operation',
        operator: actor,
        role: '省局监管员',
        module: '隐患排查督办',
        action: `对隐患 ${haz.code} 执行「${label}」：${reason}`,
        ip: '172.16.8.20',
        result: 'success'
      })
    }
    persist()
  }

  function touchUpdatedAt() {
    lastUpdatedAt.value = nowDateTime()
  }

  // ==================== 统一口径统计引擎（SSOT） ====================
  function getScopeLabel(depotId: string): string {
    if (!depotId || depotId === 'all') return '全集团 3 库'
    return depots.value.find((d) => d.id === depotId)?.shortName || '本单位'
  }

  function filterByScope<T extends { depotId: string }>(items: T[], depotId: string): T[] {
    if (!depotId || depotId === 'all') return items
    return items.filter((item) => item.depotId === depotId)
  }

  /**
   * 设备在线率统一口径：在线监控点位数 / 监控点位总数（如 20/22 = 90.9%）
   * Tooltip 同步呈现完整分子分母及各类设备明细
   */
  function getDeviceOnlineStats(depotId = 'all'): DeviceOnlineStats {
    const scopeLabel = getScopeLabel(depotId)
    const cams = filterByScope(cameras.value, depotId)
    const edges = filterByScope(edgeNodes.value, depotId)
    const sens = filterByScope(sensors.value, depotId)
    const acts = filterByScope(actuators.value, depotId)

    const camOnline = cams.filter((c) => c.status === 'online').length
    const edgeOnline = edges.filter((e) => e.status === 'online').length
    const senOnline = sens.filter((s) => s.status === 'online').length
    const actOnline = acts.filter((a) => a.status === 'online').length

    const total = cams.length
    const online = camOnline
    const rate = total === 0 ? 100 : Number(((online / total) * 100).toFixed(1))

    return {
      online,
      total,
      rate,
      scopeLabel,
      tooltip: `统计口径：在线点位数 / 点位总数 = ${online}/${total}（${rate}%）｜范围：${scopeLabel}｜其他设备：边缘节点 ${edgeOnline}/${edges.length}、传感器 ${senOnline}/${sens.length}、执行设备 ${actOnline}/${acts.length}`,
      breakdown: {
        cameras: { online: camOnline, total: cams.length },
        edgeNodes: { online: edgeOnline, total: edges.length },
        sensors: { online: senOnline, total: sens.length },
        actuators: { online: actOnline, total: acts.length }
      }
    }
  }

  function getUnifiedMetrics(depotId = 'all'): UnifiedMetrics {
    const scopeLabel = getScopeLabel(depotId)
    const scPermits = filterByScope(permits.value, depotId)
    const scAlarms = filterByScope(alarms.value, depotId)
    const scHazards = filterByScope(hazards.value, depotId)
    const scMajors = filterByScope(majorHazards.value, depotId)

    const activePermits = scPermits.filter(
      (p) => p.status === 'in_progress' || p.status === 'overdue'
    )
    const workerIds = new Set<string>()
    activePermits.forEach((p) => {
      p.workerIds.forEach((id) => workerIds.add(id))
      if (p.guardianId) workerIds.add(p.guardianId)
    })

    // 近 7 天动态按日桶统计
    const last7DaysDates: string[] = []
    const last7DaysAll: number[] = []
    const last7DaysCritical: number[] = []
    let last7DaysCount = 0

    for (let i = 6; i >= 0; i -= 1) {
      const targetDay = dayjs().subtract(i, 'day').format('YYYY-MM-DD')
      const label = i === 0 ? '今日' : dayjs().subtract(i, 'day').format('MM-DD')
      const dayAlarms = scAlarms.filter((a) => a.triggeredAt.startsWith(targetDay))
      last7DaysDates.push(label)
      last7DaysAll.push(dayAlarms.length)
      last7DaysCritical.push(dayAlarms.filter((a) => a.level === 'critical').length)
      last7DaysCount += dayAlarms.length
    }

    const fpCount = scAlarms.filter(
      (a) => a.status === 'false_positive' || a.status === 'ignored_test'
    ).length
    const fpRate = scAlarms.length ? Number(((fpCount / scAlarms.length) * 100).toFixed(1)) : 0

    const closedHazards = scHazards.filter((h) => h.status === 'closed').length
    const closureRate = scHazards.length
      ? Number(((closedHazards / scHazards.length) * 100).toFixed(1))
      : 100

    return {
      scopeLabel,
      permits: {
        total: scPermits.length,
        active: activePermits.length,
        inProgress: scPermits.filter((p) => p.status === 'in_progress').length,
        pendingApproval: scPermits.filter((p) => p.status === 'pending_approval').length,
        pendingVerify: scPermits.filter((p) => p.status === 'pending_verify').length,
        pausedOrOverdue: scPermits.filter((p) => p.status === 'paused' || p.status === 'overdue').length,
        activeWorkerCount: workerIds.size
      },
      alarms: {
        total: scAlarms.length,
        last7DaysCount,
        unhandled: scAlarms.filter((a) => a.status === 'unhandled' || a.status === 'in_review').length,
        criticalUnhandled: scAlarms.filter((a) => a.level === 'critical' && a.status === 'unhandled').length,
        confirmedMajor: scAlarms.filter((a) => a.status === 'confirmed_major_hazard').length,
        falsePositiveCount: fpCount,
        falsePositiveRate: fpRate,
        last7DaysDates,
        last7DaysAll,
        last7DaysCritical
      },
      hazards: {
        total: scHazards.length,
        pendingOrRectifying: scHazards.filter(
          (h) => h.status === 'pending_assign' || h.status === 'in_rectification'
        ).length,
        pendingReview: scHazards.filter((h) => h.status === 'pending_review').length,
        overdue: scHazards.filter((h) => h.status === 'overdue').length,
        closed: closedHazards,
        supervisedOpen: scHazards.filter((h) => h.isSupervised && h.status !== 'closed').length,
        closureRate
      },
      majorHazards: {
        total: scMajors.length,
        open: scMajors.filter((m) => m.status !== 'closed').length,
        closed: scMajors.filter((m) => m.status === 'closed').length
      },
      deviceOnline: getDeviceOnlineStats(depotId)
    }
  }

  /**
   * 驾驶舱置顶高危告警：仅取“未处置且 24 小时内”或“紧急且未确认（unhandled）”
   */
  function getTopPinnedAlarm(depotId = 'all'): AlarmEvent | null {
    const sc = filterByScope(alarms.value, depotId)
    const eligible = sc
      .filter((a) => {
        if (a.status !== 'unhandled') return false
        return isWithinHours(a.triggeredAt, 24) || a.level === 'critical'
      })
      .sort((a, b) => {
        const levelWeight = (lv: string) => (lv === 'critical' ? 3 : lv === 'high' ? 2 : 1)
        const wDiff = levelWeight(b.level) - levelWeight(a.level)
        if (wDiff !== 0) return wDiff
        return dayjs(b.triggeredAt).valueOf() - dayjs(a.triggeredAt).valueOf()
      })
    return eligible[0] ?? null
  }

  // ==================== 全局兼容 Computed（用于徽章与通用引用） ====================
  const onlineRate = computed(() => getDeviceOnlineStats('all').rate)
  const unhandledCount = computed(
    () => alarms.value.filter((a) => a.status === 'unhandled' || a.status === 'in_review').length
  )
  const criticalUnhandledAlarms = computed(() =>
    alarms.value.filter((a) => a.level === 'critical' && a.status === 'unhandled')
  )
  const activePopupAlarm = computed(
    () => alarms.value.find((a) => a.id === activePopupAlarmId.value) ?? null
  )
  const activePermitCount = computed(
    () => permits.value.filter((p) => p.status === 'in_progress' || p.status === 'overdue').length
  )
  const pendingActionCount = computed(
    () =>
      permits.value.filter(
        (p) => p.status === 'pending_approval' || p.status === 'pending_verify'
      ).length
  )
  const activeWorkerCount = computed(() => getUnifiedMetrics('all').permits.activeWorkerCount)
  const openMajorHazardCount = computed(
    () => majorHazards.value.filter((m) => m.status !== 'closed').length
  )
  const overdueHazardCount = computed(
    () => hazards.value.filter((h) => h.status === 'overdue').length
  )
  const closureRate = computed(() => getUnifiedMetrics('all').hazards.closureRate)
  const expiredCertCount = computed(
    () =>
      personnel.value.filter((p) => p.certificates.some((c) => c.status === 'expired')).length
  )
  const expiringCertCount = computed(
    () =>
      personnel.value.filter((p) => p.certificates.some((c) => c.status === 'expiring')).length
  )

  // ==================== 点位与设备操作 ====================
  function getDepotById(depotId: string) {
    return depots.value.find((d) => d.id === depotId)
  }

  function getZoneById(zoneId: string) {
    for (const d of depots.value) {
      const found = d.zones.find((z) => z.id === zoneId)
      if (found) return found
    }
    return undefined
  }

  function getSensorsByZone(zoneId: string) {
    return sensors.value.filter((s) => s.zoneId === zoneId)
  }

  function getCamerasByZone(zoneId: string) {
    return cameras.value.filter((c) => c.zoneId === zoneId)
  }

  function getZoneCurrentPersonCount(zoneId: string): number {
    const camSum = cameras.value
      .filter((c) => c.zoneId === zoneId && c.status === 'online')
      .reduce((acc, c) => acc + c.currentPersonCount, 0)
    const activePerm = permits.value.find(
      (p) => p.zoneId === zoneId && p.status === 'in_progress'
    )
    const permWorkers = activePerm ? activePerm.workerIds.length : 0
    return Math.max(camSum, permWorkers)
  }

  function getZoneActivePermit(zoneId: string): WorkPermit | undefined {
    return permits.value.find(
      (p) =>
        p.zoneId === zoneId &&
        (p.status === 'in_progress' || p.status === 'pending_verify' || p.status === 'paused')
    )
  }

  function setZoneStatus(zoneId: string, status: ZoneStatus) {
    const zone = getZoneById(zoneId)
    if (zone) {
      zone.status = status
      persist()
    }
  }

  function toggleCameraAi(cameraId: string, enabled: boolean) {
    const cam = cameras.value.find((c) => c.id === cameraId)
    if (cam) {
      cam.aiEnabled = enabled
      persist()
    }
  }

  function simulateVentilationForZone(zoneId: string) {
    const o2Sensors = sensors.value.filter((s) => s.zoneId === zoneId && s.sensorType === 'O2')
    o2Sensors.forEach((s) => {
      s.currentValue = 20.6
      s.history = [...s.history.slice(1), { time: dayjs().format('HH:mm'), value: 20.6 }]
    })
    const fan = actuators.value.find((a) => a.zoneId === zoneId && a.category === 'fan_plc')
    if (fan) {
      fan.activeState = true
      fan.stateLabel = '轴流风机强排通风中'
      fan.lastUpdated = nowDateTime()
    }
    persist()
  }

  function simulateDustSuppressionForZone(zoneId: string) {
    const dustSensors = sensors.value.filter((s) => s.zoneId === zoneId && s.sensorType === 'DUST')
    dustSensors.forEach((s) => {
      s.currentValue = 9.2
      s.history = [...s.history.slice(1), { time: dayjs().format('HH:mm'), value: 9.2 }]
    })
    const fan = actuators.value.find((a) => a.zoneId === zoneId && a.category === 'fan_plc')
    if (fan) {
      fan.activeState = true
      fan.stateLabel = '脉冲除尘风机运行中'
      fan.lastUpdated = nowDateTime()
    }
    persist()
  }

  function calibrateSensor(sensorId: string) {
    const sensor = sensors.value.find((s) => s.id === sensorId)
    if (sensor) {
      sensor.calibrationExpired = false
      sensor.lastCalibrationDate = relDate(0)
      sensor.nextCalibrationDate = relDate(180)
      sensor.faultCode = undefined
      persist()
    }
  }

  function setActuatorState(
    zoneId: string,
    category: ActuatorDevice['category'],
    active: boolean,
    label: string
  ) {
    const item = actuators.value.find((a) => a.zoneId === zoneId && a.category === category)
    if (item) {
      item.activeState = active
      item.stateLabel = label
      item.lastUpdated = nowDateTime()
      persist()
    }
  }

  function toggleActuatorById(actuatorId: string) {
    const item = actuators.value.find((a) => a.id === actuatorId)
    if (!item) return
    item.activeState = !item.activeState
    if (item.category === 'fan_plc') {
      item.stateLabel = item.activeState ? '远程运行中' : '待机停运'
    } else if (item.category === 'alarm_beacon') {
      item.stateLabel = item.activeState ? '蜂鸣闪灯中' : '静默待命'
    } else if (item.category === 'access_control') {
      item.stateLabel = item.activeState ? '已强制闭锁' : '正常受控'
    } else {
      item.stateLabel = item.activeState ? '运行正常' : '已暂停'
    }
    item.lastUpdated = nowDateTime()
    persist()
  }

  function toggleEdgeOfflineAutonomy(nodeId: string, offline: boolean) {
    const node = edgeNodes.value.find((n) => n.id === nodeId)
    if (!node) return
    node.offlineAutonomyMode = offline
    if (offline) {
      node.status = 'offline'
      node.cachedAlarmCount += 2
    } else {
      node.status = 'online'
      node.lastHeartbeat = nowDateTime()
    }
    persist()
  }

  function captureOfflineEdgeAlarm(nodeId: string) {
    const node = edgeNodes.value.find((n) => n.id === nodeId)
    if (!node) return
    node.cachedAlarmCount += 1
    persist()
  }

  function syncEdgeCachedAlarms(nodeId: string): number {
    const node = edgeNodes.value.find((n) => n.id === nodeId)
    if (!node) return 0
    const count = node.cachedAlarmCount
    node.cachedAlarmCount = 0
    node.status = 'online'
    node.offlineAutonomyMode = false
    node.lastHeartbeat = nowDateTime()
    persist()
    return count
  }

  // ==================== 人员与资质操作 ====================
  function getPersonById(id: string) {
    return personnel.value.find((p) => p.id === id)
  }

  function hasExpiredCert(personId: string): boolean {
    const p = getPersonById(personId)
    if (!p) return false
    return p.certificates.some((c) => c.status === 'expired')
  }

  function toggleBlacklist(personId: string, reason?: string) {
    const p = getPersonById(personId)
    if (!p) return
    p.blacklisted = !p.blacklisted
    p.blacklistReason = p.blacklisted ? reason || '严重违反粮库安全生产红线规定' : undefined
    persist()
  }

  function enrollFace(personId: string) {
    const p = getPersonById(personId)
    if (!p) return
    p.faceEnrolled = true
    persist()
  }

  function renewCertificate(personId: string, certId: string) {
    const p = getPersonById(personId)
    if (!p) return
    const cert = p.certificates.find((c) => c.id === certId)
    if (!cert) return
    cert.status = 'valid'
    cert.issueDate = relDate(0)
    cert.expireDate = relDate(1095)
    persist()
  }

  function addPreShiftMeeting(meeting: PreShiftMeeting) {
    preShiftMeetings.value.unshift(meeting)
    persist()
  }

  // ==================== 作业票与表单校验（含时间区间与同仓房时段冲突） ====================
  function getPermitById(id: string) {
    return permits.value.find((p) => p.id === id)
  }

  function validatePermitRules(input: {
    type: PermitType
    depotId: string
    zoneId: string
    guardianId: string
    workerIds: string[]
    plannedStart?: string
    plannedEnd?: string
    dustCleaningConfirmed?: boolean
    explosionProofToolsConfirmed?: boolean
    ignorePermitId?: string
  }): PermitValidationResult {
    const blockers: string[] = []
    const warnings: string[] = []

    // 1. 时间区间合法性校验
    if (input.plannedStart !== undefined || input.plannedEnd !== undefined) {
      const start = dayjs(input.plannedStart)
      const end = dayjs(input.plannedEnd)
      if (!input.plannedStart || !input.plannedEnd || !start.isValid() || !end.isValid()) {
        blockers.push('时间区间未填写完整：请选择有效的计划开始时间与结束时间。')
      } else if (!end.isAfter(start)) {
        blockers.push('时间区间非法：计划结束时间必须晚于计划开始时间，请重新选择！')
      } else {
        // 2. 同仓房时段冲突校验
        const overlappingSameZone = permits.value.find((p) => {
          if (p.id === input.ignorePermitId) return false
          if (p.zoneId !== input.zoneId) return false
          if (p.status === 'closed' || p.status === 'finished' || p.status === 'rejected' || p.status === 'draft') {
            return false
          }
          const pStart = dayjs(p.plannedStart)
          const pEnd = dayjs(p.plannedEnd)
          if (!pStart.isValid() || !pEnd.isValid()) return false
          return start.isBefore(pEnd) && end.isAfter(pStart)
        })
        if (overlappingSameZone) {
          blockers.push(
            `同仓房时段冲突：「${overlappingSameZone.zoneName}」在 ${overlappingSameZone.plannedStart} ~ ${overlappingSameZone.plannedEnd} 已有在控/待办作业票 ${overlappingSameZone.code}（${overlappingSameZone.title}），禁止重叠时段申报！`
          )
        }
      }
    }

    if (!input.guardianId) {
      blockers.push('必须指定专职监护人，未指定监护人禁止提交作业票。')
    } else {
      const guardian = getPersonById(input.guardianId)
      if (guardian?.blacklisted) {
        blockers.push(`监护人 ${guardian.name} 在集团安全黑名单中，禁止担任监护。`)
      }
    }

    if (input.workerIds.length === 0) {
      blockers.push('请至少选择一名作业人员。')
    }

    input.workerIds.forEach((wid) => {
      const person = getPersonById(wid)
      if (!person) return
      if (person.blacklisted) {
        blockers.push(`作业人员 ${person.name} 已被列入安全黑名单：${person.blacklistReason}`)
      }
      const expired = person.certificates.filter((c) => c.status === 'expired')
      if (expired.length > 0) {
        blockers.push(
          `作业人员 ${person.name} 的「${expired[0].name}」已于 ${expired[0].expireDate} 过期，系统自动拦截！`
        )
      }
      if (person.trainingMissing) {
        warnings.push(`作业人员 ${person.name} 缺少本年度安全红线复训记录。`)
      }
    })

    const zone = getZoneById(input.zoneId)
    const zoneSensors = getSensorsByZone(input.zoneId)
    const zoneCameras = getCamerasByZone(input.zoneId)

    const onlineCameras = zoneCameras.filter((c) => c.status === 'online')
    if (zoneCameras.length > 0 && onlineCameras.length === 0) {
      blockers.push(`${zone?.name || '该区域'}现场监控摄像机全部离线，无法实施 AI 监护。`)
    }

    zoneSensors.forEach((s) => {
      if (s.status === 'offline' || s.status === 'fault') {
        blockers.push(`传感器 ${s.name} 当前处于离线/故障状态，禁止开工。`)
      }
      if (s.calibrationExpired) {
        blockers.push(
          `传感器 ${s.name} 已超期未标定（到期 ${s.nextCalibrationDate}），依据重大隐患判定标准第四条阻断！`
        )
      }
      if (s.sensorType === 'PH3' && s.currentValue > SAFETY_THRESHOLDS.PH3_DANGER) {
        blockers.push(`PH3 浓度 ${s.currentValue}ppm 超出安全限值（≤0.20ppm），禁止入仓！`)
      }
      if (s.sensorType === 'O2' && s.currentValue < SAFETY_THRESHOLDS.O2_LOW_DANGER) {
        blockers.push(`O2 氧气浓度 ${s.currentValue}% 低于 19.5% 红线，存在窒息风险，禁止开工！`)
      }
      if (s.sensorType === 'DUST' && s.currentValue > SAFETY_THRESHOLDS.DUST_DANGER) {
        blockers.push(`粉尘浓度 ${s.currentValue}mg/m³ 超限（≤20mg/m³），存在粉尘爆炸风险！`)
      }
    })

    // 交叉作业空间与工艺冲突检测
    const otherActive = permits.value.filter(
      (p) =>
        p.id !== input.ignorePermitId &&
        p.depotId === input.depotId &&
        (p.status === 'in_progress' || p.status === 'pending_verify')
    )

    if (zone) {
      const adjacentIds = new Set([zone.id, ...zone.adjacentZoneIds])
      if (input.type === 'hot_work') {
        const nearbyFumigation = otherActive.find(
          (p) => p.type === 'fumigation' && adjacentIds.has(p.zoneId)
        )
        if (nearbyFumigation) {
          blockers.push(
            `交叉作业空间冲突：相邻区域「${nearbyFumigation.zoneName}」正在进行熏蒸/散气作业（${nearbyFumigation.code}），严禁在相邻仓房或下风向开展动火作业！`
          )
        }
      }
      if (input.type === 'grain_out') {
        const overheadHighWork = otherActive.find(
          (p) => p.type === 'high_altitude' && adjacentIds.has(p.zoneId)
        )
        if (overheadHighWork) {
          blockers.push(
            `交叉作业空间冲突：上方「${overheadHighWork.zoneName}」正在开展高处作业（${overheadHighWork.code}），严禁同步开展下方出仓作业！`
          )
        }
      }
      if (
        zone.isDustExplosionZone &&
        (input.type === 'hot_work' || input.type === 'maintenance')
      ) {
        if (!input.dustCleaningConfirmed || !input.explosionProofToolsConfirmed) {
          blockers.push(
            `粉尘涉爆区「${zone.name}」开展动火/检维修作业，必须确认“积尘彻底清扫”与“使用防爆无火花工具”！`
          )
        }
      }
    }

    return { valid: blockers.length === 0, blockers, warnings }
  }

  function refreshPreStartChecks(permitId: string): PreStartCheckItem[] {
    const permit = getPermitById(permitId)
    if (!permit) return []
    const zoneSensors = getSensorsByZone(permit.zoneId)
    const zoneCameras = getCamerasByZone(permit.zoneId)
    const time = nowDateTime()

    const o2 = zoneSensors.find((s) => s.sensorType === 'O2')
    const ph3 = zoneSensors.find((s) => s.sensorType === 'PH3')
    const dust = zoneSensors.find((s) => s.sensorType === 'DUST')
    const expiredSensor = zoneSensors.find((s) => s.calibrationExpired)
    const onlineCamCount = zoneCameras.filter((c) => c.status === 'online').length
    const hasExpiredWorker = permit.workerIds.some((id) => hasExpiredCert(id))

    const o2Passed = !o2 || (o2.status === 'online' && o2.currentValue >= SAFETY_THRESHOLDS.O2_LOW_DANGER)
    const ph3Passed = !ph3 || (ph3.status === 'online' && ph3.currentValue <= SAFETY_THRESHOLDS.PH3_DANGER)
    const dustPassed = !dust || (dust.status === 'online' && dust.currentValue <= SAFETY_THRESHOLDS.DUST_DANGER)

    permit.preStartChecks = [
      {
        key: 'permit_valid',
        label: '电子作业票审批有效',
        passed: permit.status !== 'draft' && permit.status !== 'pending_approval' && permit.status !== 'rejected',
        valueText: permit.status === 'pending_approval' ? '待审批' : '分级审批已通过',
        reason: permit.status === 'pending_approval' ? '审批尚未完成' : undefined,
        updatedAt: time
      },
      {
        key: 'personnel_cert',
        label: '作业人员特种资质有效',
        passed: !hasExpiredWorker,
        valueText: hasExpiredWorker ? '存在过期证书' : '全部持证有效',
        reason: hasExpiredWorker ? '检测到作业人员特种证书已过期' : undefined,
        updatedAt: time
      },
      {
        key: 'guardian_present',
        label: '专职监护人刷脸到场',
        passed: permit.mobileState.guardianFaceVerified,
        valueText: permit.mobileState.guardianFaceVerified
          ? `已到岗 (${permit.mobileState.guardianVerifyTime || time})`
          : '待移动端刷脸打卡',
        reason: permit.mobileState.guardianFaceVerified ? undefined : '请打开右上角“现场移动端核验”完成监护人刷脸打卡',
        updatedAt: time
      },
      {
        key: 'o2_safe',
        label: 'O2 氧气浓度合格 (≥19.5%)',
        passed: o2Passed,
        valueText: o2 ? `${o2.currentValue} %VOL` : '20.8 %VOL（室外常压）',
        reason: o2Passed ? undefined : `当前 O2=${o2?.currentValue}% 低于 19.5% 红线，请先开启轴流风机通风！`,
        updatedAt: time
      },
      {
        key: 'ph3_safe',
        label: 'PH3 磷化氢浓度合格 (≤0.20ppm)',
        passed: ph3Passed,
        valueText: ph3 ? `${ph3.currentValue} ppm` : '0.00 ppm（安全）',
        reason: ph3Passed ? undefined : `当前 PH3=${ph3?.currentValue}ppm 超标，禁止无防护进入！`,
        updatedAt: time
      },
      {
        key: 'dust_safe',
        label: '粉尘浓度与除尘联锁正常',
        passed: dustPassed,
        valueText: dust ? `${dust.currentValue} mg/m³` : '正常（非涉尘区）',
        reason: dustPassed ? undefined : `粉尘浓度 ${dust?.currentValue}mg/m³ 超限，请开启除尘系统并清尘！`,
        updatedAt: time
      },
      {
        key: 'camera_online',
        label: '现场 AI 监护摄像机在线',
        passed: zoneCameras.length === 0 || onlineCamCount > 0,
        valueText: `${onlineCamCount}/${zoneCameras.length} 路在线`,
        reason: zoneCameras.length > 0 && onlineCamCount === 0 ? '现场摄像机离线' : undefined,
        updatedAt: time
      },
      {
        key: 'sensor_calibrated',
        label: '气体/粉尘传感器标定有效',
        passed: !expiredSensor,
        valueText: expiredSensor ? `${expiredSensor.code} 超期未标定` : '全部在检定有效期内',
        reason: expiredSensor
          ? `传感器 ${expiredSensor.name} 已超期（到期 ${expiredSensor.nextCalibrationDate}），不具备安全开工条件！`
          : undefined,
        updatedAt: time
      },
      {
        key: 'emergency_gear',
        label: '呼吸器/三脚架/应急装备确认',
        passed: permit.mobileState.preShiftSigned,
        valueText: permit.mobileState.preShiftSigned ? '班前交底与装备点检已签字' : '待移动端班前签字确认',
        reason: permit.mobileState.preShiftSigned ? undefined : '请在移动端完成班前安全交底电子签字',
        updatedAt: time
      }
    ]
    persist()
    return permit.preStartChecks
  }

  function createPermit(permit: WorkPermit) {
    permits.value.unshift(permit)
    persist()
    return permit
  }

  function updatePermitStatus(permitId: string, status: PermitStatus, actor: string, detail: string) {
    const permit = getPermitById(permitId)
    if (!permit) return
    const time = nowDateTime()
    permit.status = status
    if (status === 'in_progress' && !permit.actualStart) permit.actualStart = time
    if (status === 'finished' || status === 'closed') permit.actualEnd = time
    if (status === 'pending_verify') {
      permit.approvals.forEach((step) => {
        if (step.status === 'pending') {
          step.status = 'approved'
          step.time = time
          step.comment = '核查通过，准予进入开工核验'
        }
      })
    }
    permit.logs.push({
      id: generateId('lg'),
      time,
      actor,
      action: `状态变更为 ${status}`,
      detail,
      tone: status === 'rejected' || status === 'paused' ? 'warning' : 'success'
    })
    persist()
  }

  function completeMobileStep(
    permitId: string,
    step: 'guardian_face' | 'gas_report' | 'pre_shift_sign',
    actor: string
  ) {
    const permit = getPermitById(permitId)
    if (!permit) return
    const time = nowDateTime()
    if (step === 'guardian_face') {
      permit.mobileState.guardianFaceVerified = true
      permit.mobileState.guardianVerifyTime = time
      permit.logs.push({
        id: generateId('lg'),
        time,
        actor,
        role: '移动端现场核验',
        action: '监护人刷脸到场打卡',
        detail: `监护人 ${permit.guardianName} 已在现场人脸核验到岗（活体检测通过）`,
        tone: 'success'
      })
    } else if (step === 'gas_report') {
      permit.mobileState.gasDetectorReported = true
      permit.mobileState.gasReportTime = time
      permit.mobileState.gasReportSummary = '便携式四合一气体仪拍照回传：O2 20.7% / PH3 0.01ppm / LEL 0%'
      permit.logs.push({
        id: generateId('lg'),
        time,
        actor,
        role: '移动端现场核验',
        action: '便携气体检测拍照上报',
        detail: permit.mobileState.gasReportSummary,
        tone: 'info'
      })
    } else {
      permit.mobileState.preShiftSigned = true
      permit.mobileState.preShiftSignTime = time
      permit.logs.push({
        id: generateId('lg'),
        time,
        actor,
        role: '移动端现场核验',
        action: '班前安全交底电子签字',
        detail: `全部 ${permit.workerNames.length} 名作业人员及监护人已完成应急装备点检与电子签字`,
        tone: 'success'
      })
    }
    refreshPreStartChecks(permitId)
    persist()
  }

  // ==================== 告警处置（含四态执行回执与强制留痕复核） ====================
  function getAlarmById(id: string) {
    return alarms.value.find((a) => a.id === id)
  }

  function dispatchEmergencyAction(
    alarmId: string,
    actionType: EmergencyActionType,
    operator: string,
    onSettled?: (status: CommandReceiptStatus, record: EmergencyActionRecord) => void
  ): EmergencyActionRecord | null {
    const alarm = getAlarmById(alarmId)
    if (!alarm) return null
    const time = nowDateTime()
    const isTier1 = actionType === 'beacon' || actionType === 'broadcast'

    const actionMeta: Record<
      EmergencyActionType,
      {
        label: string
        result: string
        actuatorCategory?: 'alarm_beacon' | 'fan_plc' | 'access_control'
        active?: boolean
      }
    > = {
      beacon: {
        label: '开启防爆声光报警器',
        result: `${alarm.zoneName} 防爆声光报警器已蜂鸣闪灯警示`,
        actuatorCategory: 'alarm_beacon',
        active: true
      },
      broadcast: {
        label: '发起现场防爆喊话广播',
        result: `已向 ${alarm.zoneName} 播报紧急撤离语音指令（95dB）`
      },
      fan: {
        label: '强制开启轴流/除尘风机',
        result: `${alarm.zoneName} 风机 PLC 已切换至强排通风运行模式`,
        actuatorCategory: 'fan_plc',
        active: true
      },
      access_lock: {
        label: '紧急闭锁区域防爆门禁',
        result: `${alarm.zoneName} 防爆门禁已全闭锁，禁止非应急人员进入`,
        actuatorCategory: 'access_control',
        active: true
      },
      access_lock_outer_only: {
        label: '降级闭锁：仅闭锁外门、保留逃生门常开',
        result: `${alarm.zoneName} 外侧入口已闭锁，内部单向逃生通道保持常开保障人员撤离`,
        actuatorCategory: 'access_control',
        active: true
      },
      access_unlock: {
        label: '紧急释放逃生门禁',
        result: `${alarm.zoneName} 逃生门禁已释放（禁止自动回锁，待人工复核）`,
        actuatorCategory: 'access_control',
        active: false
      }
    }

    const meta = actionMeta[actionType]
    const record: EmergencyActionRecord = {
      id: generateId('ea'),
      time,
      actionType,
      tier: isTier1 ? 1 : 2,
      label: meta.label,
      operator,
      result: '指令已下发至边缘控制网关，等待终端回执...',
      receiptStatus: 'dispatched',
      receiptDetail: '已下发（等待现场 PLC/门禁控制器回执）'
    }

    alarm.emergencyActions.unshift(record)
    alarm.timeline.push({
      id: generateId('tl'),
      time,
      actor: operator,
      role: isTier1 ? '一类指令' : '二类高危指令',
      action: `${meta.label} [已下发]`,
      detail: '指令报文已下发至 RK3588 边缘联锁网关，等待终端回执...',
      tone: 'info'
    })
    persist()

    // 模拟真实工业链路回执：已下发 -> 已执行 / 失败 / 超时
    const outcomeMode = nextCommandOutcome.value
    if (outcomeMode !== 'normal') {
      nextCommandOutcome.value = 'normal'
    }
    const delayMs = outcomeMode === 'timeout' ? 1600 : 950

    window.setTimeout(() => {
      const targetAlarm = getAlarmById(alarmId)
      if (!targetAlarm) return
      const targetRec = targetAlarm.emergencyActions.find((r) => r.id === record.id)
      if (!targetRec) return
      const settleTime = nowDateTime()

      if (outcomeMode === 'failed' || outcomeMode === 'timeout') {
        targetRec.receiptStatus = outcomeMode
        targetRec.result =
          outcomeMode === 'timeout'
            ? '终端响应超时（>1500ms），请检查现场 RS485/MQTT 链路并重试'
            : '终端控制器返回执行失败（故障码 ERR-IO-04），请手动核查现场设备'
        targetRec.receiptDetail = targetRec.result
        targetAlarm.timeline.push({
          id: generateId('tl'),
          time: settleTime,
          actor: '边缘联锁网关',
          role: '终端回执',
          action: `${meta.label} [${outcomeMode === 'timeout' ? '执行超时' : '执行失败'}]`,
          detail: targetRec.result,
          tone: 'danger'
        })
        persist()
        onSettled?.(outcomeMode, targetRec)
        return
      }

      // 正常执行成功
      targetRec.receiptStatus = 'executed'
      targetRec.result = meta.result
      targetRec.receiptDetail = `已执行（${settleTime.slice(11)} 终端状态回传确认）`

      if (meta.actuatorCategory) {
        setActuatorState(
          targetAlarm.zoneId,
          meta.actuatorCategory,
          Boolean(meta.active),
          actionType === 'access_unlock'
            ? '已释放（禁止自动回锁，待人工复核）'
            : actionType === 'access_lock_outer_only'
              ? '外门闭锁 · 逃生门单向常开'
              : meta.result
        )
      }
      if (actionType === 'fan') {
        simulateVentilationForZone(targetAlarm.zoneId)
      }
      if (actionType === 'access_unlock') {
        targetAlarm.escapeDoorLatched = true
      }

      targetAlarm.timeline.push({
        id: generateId('tl'),
        time: settleTime,
        actor: '现场执行终端',
        role: '回执确认',
        action: `${meta.label} [已执行]`,
        detail: meta.result,
        tone: actionType === 'access_unlock' ? 'success' : 'warning'
      })
      persist()
      onSettled?.('executed', targetRec)
    }, delayMs)

    return record
  }

  // 保留兼容简称（驾驶舱/监控页快捷联动复用同一套四态回执管道）
  function triggerEmergencyAction(
    alarmId: string,
    actionType: EmergencyActionType,
    operator: string
  ) {
    return dispatchEmergencyAction(alarmId, actionType, operator)
  }

  function submitAlarmReview(
    alarmId: string,
    payload: {
      targetStatus: AlarmStatus
      reason: string
      evidences: string[]
      operatorName: string
      operatorAccount: string
    }
  ): { ok: boolean; error?: string } {
    const alarm = getAlarmById(alarmId)
    if (!alarm) return { ok: false, error: '未找到对应告警记录' }
    if (payload.reason.trim().length < 10) {
      return { ok: false, error: '复核理由不得少于 10 个字' }
    }
    if (payload.evidences.length === 0) {
      return { ok: false, error: '请至少勾选 1 项复核核查证据' }
    }

    const time = nowDateTime()
    const prevStatus = alarm.status
    const audit: AlarmReviewAudit = {
      previousStatus: prevStatus,
      targetStatus: payload.targetStatus,
      reason: payload.reason.trim(),
      evidences: [...payload.evidences],
      operatorName: payload.operatorName,
      operatorAccount: payload.operatorAccount,
      reviewedAt: time
    }

    alarm.status = payload.targetStatus
    alarm.reviewAudit = audit
    alarm.timeline.push({
      id: generateId('tl'),
      time,
      actor: `${payload.operatorName} (${payload.operatorAccount})`,
      role: '强制留痕复核',
      action: `状态变更：${ALARM_STATUS_META[prevStatus].label} → ${ALARM_STATUS_META[payload.targetStatus].label}`,
      detail: `复核依据：${payload.evidences.join('、')}｜复核理由：${payload.reason.trim()}`,
      tone:
        payload.targetStatus === 'confirmed_major_hazard'
          ? 'danger'
          : payload.targetStatus === 'closed'
            ? 'success'
            : 'info'
    })

    if (
      (payload.targetStatus === 'confirmed_major_hazard' ||
        payload.targetStatus === 'converted_hazard') &&
      !alarm.linkedHazardId
    ) {
      const { hazard, majorHazard } = createHazardFromAlarm(alarm, {
        isMajor: payload.targetStatus === 'confirmed_major_hazard',
        actor: `${payload.operatorName} (${payload.operatorAccount})`,
        note: payload.reason.trim()
      })
      alarm.linkedHazardId = hazard.id
      if (majorHazard) alarm.linkedMajorHazardId = majorHazard.id
    }

    appendLog({
      type: 'operation',
      operator: payload.operatorName,
      role: payload.operatorAccount,
      module: 'AI告警中心',
      action: `完成告警 ${alarm.code} 留痕复核（${ALARM_STATUS_META[prevStatus].label} → ${ALARM_STATUS_META[payload.targetStatus].label}）`,
      ip: '10.18.1.100',
      result: 'success'
    })

    persist()
    return { ok: true }
  }

  function triggerDemoScript(eventNo: number) {
    const script = DEMO_SCRIPTS.find((s) => s.eventNo === eventNo)
    if (!script) return null
    const targetAlarm = script.alarmId ? getAlarmById(script.alarmId) : undefined
    if (targetAlarm) {
      targetAlarm.triggeredAt = nowDateTime()
      if (targetAlarm.status === 'closed' || targetAlarm.status === 'false_positive') {
        targetAlarm.status = 'unhandled'
      }
      targetAlarm.timeline.push({
        id: generateId('tl'),
        time: nowDateTime(),
        actor: '边缘监测总线',
        role: '实时上报',
        action: `触发${script.title}`,
        detail: script.description,
        tone: 'danger'
      })
      alarms.value = [targetAlarm, ...alarms.value.filter((a) => a.id !== targetAlarm.id)]
      activePopupAlarmId.value = targetAlarm.id
      if (targetAlarm.cameraId) {
        latestWallPushEvent.value = {
          seq: (latestWallPushEvent.value?.seq || 0) + 1,
          alarmId: targetAlarm.id,
          cameraId: targetAlarm.cameraId,
          title: targetAlarm.title,
          level: targetAlarm.level
        }
      }
      playAlarmSound(targetAlarm.level, soundEnabled.value)
      persist()
    }
    return { script, alarm: targetAlarm }
  }

  function dismissPopup() {
    activePopupAlarmId.value = null
  }

  // ==================== 隐患与重大隐患操作 ====================
  function createHazardFromAlarm(
    alarm: AlarmEvent,
    options: { isMajor: boolean; actor: string; note?: string }
  ): { hazard: HazardItem; majorHazard?: MajorHazardItem } {
    const depot = getDepotById(alarm.depotId)
    const reg = REGULATION_MAP[alarm.regulationId]
    const time = nowDateTime()
    const hazardId = generateId('haz')
    const hazardCode = `HZ-${dayjs().format('YYYYMMDD')}-${String(hazards.value.length + 1).padStart(3, '0')}`

    const newHazard: HazardItem = {
      id: hazardId,
      code: hazardCode,
      title: alarm.title,
      description: options.note || `由 AI 告警 ${alarm.code} 复核流转：${alarm.fusionRule}`,
      source: 'ai_auto',
      level: options.isMajor ? 'critical' : alarm.level,
      redLine: alarm.redLine,
      status: options.isMajor ? 'supervised' : 'pending_assign',
      isMajor: options.isMajor,
      isSupervised: options.isMajor,
      depotId: alarm.depotId,
      zoneId: alarm.zoneId,
      zoneName: alarm.zoneName,
      discoveredAt: time,
      deadline: `${relDate(2)} 18:00`,
      reviewerName: options.actor,
      sourceAlarmId: alarm.id,
      sourcePermitId: alarm.permitId,
      regulationId: alarm.regulationId,
      rectificationPhotos: [],
      timeline: [
        {
          id: generateId('ht'),
          time,
          actor: options.actor,
          role: '复核人',
          action: options.isMajor ? '确认为重大隐患并转入整改' : '转普通隐患立项',
          detail: options.note || alarm.title,
          tone: options.isMajor ? 'danger' : 'warning'
        }
      ]
    }
    hazards.value.unshift(newHazard)

    let createdMajor: MajorHazardItem | undefined
    if (options.isMajor) {
      const zoneSensors = getSensorsByZone(alarm.zoneId)
      const ph3 = zoneSensors.find((s) => s.sensorType === 'PH3')?.currentValue ?? 0.02
      const o2 = zoneSensors.find((s) => s.sensorType === 'O2')?.currentValue ?? 20.6
      const dust = zoneSensors.find((s) => s.sensorType === 'DUST')?.currentValue ?? 5.1

      createdMajor = {
        id: generateId('mh'),
        code: `MH-${dayjs().format('YYYY')}-${String(majorHazards.value.length + 1).padStart(3, '0')}`,
        title: alarm.title,
        redLine: alarm.redLine,
        depotId: alarm.depotId,
        depotName: depot?.name || '中储粮豫东直属库',
        zoneId: alarm.zoneId,
        zoneName: alarm.zoneName,
        regulationId: alarm.regulationId,
        regulationClause: reg
          ? `${reg.documentName} ${reg.clauseNo}`
          : '《粮食仓储企业重大事故隐患判定标准（试行）》',
        triggerRule: alarm.fusionRule,
        occurredAt: alarm.triggeredAt,
        permitId: alarm.permitId,
        permitCode: alarm.permitCode,
        personNames: alarm.personNames.length ? alarm.personNames : ['现场待核验人员'],
        cameraId: alarm.cameraId,
        sensorSnapshot: { ph3, o2, dust },
        accessLogSummary: `${alarm.triggeredAt} ${alarm.zoneName} 监测触发，已关联抓拍与应急处置时间轴`,
        rectificationConclusion: '已立案下发隐患整改单，等待现场整改复查销项。',
        reportedToRegulator: false,
        linkedAlarmId: alarm.id,
        linkedHazardId: newHazard.id,
        status: 'open',
        responsiblePerson: depot?.manager || '赵国强',
        timeline: [
          ...deepClone(alarm.timeline),
          {
            id: generateId('mht'),
            time,
            actor: options.actor,
            role: '安全复核',
            action: '立项重大隐患',
            detail: `绑定条款 ${reg?.clauseNo || '重大隐患判定标准'}，生成整改单 ${hazardCode}`,
            tone: 'danger'
          }
        ],
        demoEventNo: alarm.demoEventNo
      }
      majorHazards.value.unshift(createdMajor)
    }

    persist()
    return { hazard: newHazard, majorHazard: createdMajor }
  }

  function addManualHazard(payload: Omit<HazardItem, 'id' | 'code' | 'timeline' | 'rectificationPhotos'>) {
    const time = nowDateTime()
    const item: HazardItem = {
      ...payload,
      id: generateId('haz'),
      code: `HZ-${dayjs().format('YYYYMMDD')}-${String(hazards.value.length + 1).padStart(3, '0')}`,
      rectificationPhotos: [],
      timeline: [
        {
          id: generateId('ht'),
          time,
          actor: payload.reviewerName || '安全员',
          action: '新增登记隐患',
          detail: payload.title,
          tone: 'info'
        }
      ]
    }
    hazards.value.unshift(item)
    persist()
    return item
  }

  function assignHazard(hazardId: string, assigneeName: string, deadline: string, actor: string) {
    const h = hazards.value.find((item) => item.id === hazardId)
    if (!h) return
    h.assigneeName = assigneeName
    h.deadline = deadline
    h.status = 'in_rectification'
    h.timeline.push({
      id: generateId('ht'),
      time: nowDateTime(),
      actor,
      action: '指派整改',
      detail: `指派给 ${assigneeName}，要求于 ${deadline} 前完成整改`,
      tone: 'info'
    })
    persist()
  }

  function submitRectification(hazardId: string, note: string, photos: string[], actor: string) {
    const h = hazards.value.find((item) => item.id === hazardId)
    if (!h) return
    h.rectificationNote = note
    h.rectificationPhotos = photos
    h.status = 'pending_review'
    h.timeline.push({
      id: generateId('ht'),
      time: nowDateTime(),
      actor,
      action: '提交整改报告',
      detail: `${note}（附佐证图片 ${photos.length} 张）`,
      tone: 'warning'
    })
    const linkedMajor = majorHazards.value.find((m) => m.linkedHazardId === hazardId)
    if (linkedMajor) {
      linkedMajor.status = 'rectifying'
      linkedMajor.rectificationConclusion = `整改已提交待复查：${note}`
      linkedMajor.timeline.push({
        id: generateId('mht'),
        time: nowDateTime(),
        actor,
        action: '提交整改资料',
        detail: note,
        tone: 'info'
      })
    }
    persist()
  }

  function reviewHazard(hazardId: string, approved: boolean, comment: string, actor: string) {
    const h = hazards.value.find((item) => item.id === hazardId)
    if (!h) return
    h.reviewComment = comment
    h.status = approved ? 'closed' : 'in_rectification'
    h.timeline.push({
      id: generateId('ht'),
      time: nowDateTime(),
      actor,
      action: approved ? '复查通过并销项' : '复查退回重改',
      detail: comment,
      tone: approved ? 'success' : 'danger'
    })
    const linkedMajor = majorHazards.value.find((m) => m.linkedHazardId === hazardId)
    if (linkedMajor && approved) {
      linkedMajor.status = 'closed'
      linkedMajor.rectificationConclusion = `已复查销项：${comment}`
      linkedMajor.timeline.push({
        id: generateId('mht'),
        time: nowDateTime(),
        actor,
        action: '重大隐患复查销项',
        detail: comment,
        tone: 'success'
      })
    }
    persist()
  }

  function requestExtension(hazardId: string, newDeadline: string, reason: string, actor: string) {
    const h = hazards.value.find((item) => item.id === hazardId)
    if (!h) return
    h.deadline = newDeadline
    h.extensionReason = reason
    if (h.status === 'overdue') h.status = 'in_rectification'
    h.timeline.push({
      id: generateId('ht'),
      time: nowDateTime(),
      actor,
      action: '申请整改延期获批',
      detail: `限期调整至 ${newDeadline}；原因：${reason}`,
      tone: 'warning'
    })
    persist()
  }

  function toggleSupervision(hazardId: string, actor: string) {
    const h = hazards.value.find((item) => item.id === hazardId)
    if (!h) return
    h.isSupervised = !h.isSupervised
    if (h.isSupervised && h.status !== 'closed') h.status = 'supervised'
    h.timeline.push({
      id: generateId('ht'),
      time: nowDateTime(),
      actor,
      action: h.isSupervised ? '列入挂牌督办' : '解除挂牌督办',
      detail: h.isSupervised ? '升级为重点挂牌督办整改项' : '解除挂牌状态',
      tone: h.isSupervised ? 'danger' : 'info'
    })
    persist()
  }

  function reportMajorHazard(majorId: string, actor: string) {
    const m = majorHazards.value.find((item) => item.id === majorId)
    if (!m) return
    const time = nowDateTime()
    m.reportedToRegulator = true
    m.reportedAt = time
    m.timeline.push({
      id: generateId('mht'),
      time,
      actor,
      action: '上报省级监管平台',
      detail: '已同步监管证据链及法规判定依据',
      tone: 'success'
    })
    persist()
  }

  // ==================== 规则与日志操作 ====================
  function toggleFusionRule(ruleId: string, enabled: boolean) {
    const rule = fusionRules.value.find((r) => r.id === ruleId)
    if (rule) {
      rule.enabled = enabled
      persist()
    }
  }

  function appendLog(log: Omit<SystemLogItem, 'id' | 'time'>) {
    systemLogs.value.unshift({
      ...log,
      id: generateId('sl'),
      time: nowDateTime()
    })
    persist()
  }

  function setNextCommandOutcome(mode: 'normal' | 'timeout' | 'failed') {
    nextCommandOutcome.value = mode
  }

  function resetAllPlatformData() {
    const fresh = createFreshSnapshot()
    depots.value = fresh.depots
    edgeNodes.value = fresh.edgeNodes
    cameras.value = fresh.cameras
    sensors.value = fresh.sensors
    actuators.value = fresh.actuators
    personnel.value = fresh.personnel
    contractors.value = fresh.contractors
    preShiftMeetings.value = fresh.preShiftMeetings
    permits.value = fresh.permits
    alarms.value = fresh.alarms
    hazards.value = fresh.hazards
    majorHazards.value = fresh.majorHazards
    riskUnits.value = fresh.riskUnits
    inspectionPlans.value = fresh.inspectionPlans
    integrations.value = fresh.integrations
    fusionRules.value = fresh.fusionRules
    systemLogs.value = fresh.systemLogs
    thresholdConfig.value = fresh.thresholdConfig
    thresholdHistory.value = fresh.thresholdHistory
    activePopupAlarmId.value = null
    latestWallPushEvent.value = null
    nextCommandOutcome.value = 'normal'
    persist()
  }

  return {
    // 6 类核心状态
    depots,
    edgeNodes,
    cameras,
    sensors,
    actuators,
    personnel,
    contractors,
    preShiftMeetings,
    permits,
    alarms,
    activePopupAlarmId,
    hazards,
    majorHazards,
    riskUnits,
    inspectionPlans,
    integrations,
    fusionRules,
    systemLogs,
    thresholdConfig,
    thresholdHistory,
    soundEnabled,
    lastUpdatedAt,
    nextCommandOutcome,
    latestWallPushEvent,

    // 统一指标与查询
    getDeviceOnlineStats,
    getUnifiedMetrics,
    getTopPinnedAlarm,
    touchUpdatedAt,
    toggleSound,
    updateThresholds,
    rollbackThresholds,
    executeSupervisionAction,
    onlineRate,
    unhandledCount,
    criticalUnhandledAlarms,
    activePopupAlarm,
    activePermitCount,
    pendingActionCount,
    activeWorkerCount,
    openMajorHazardCount,
    overdueHazardCount,
    closureRate,
    expiredCertCount,
    expiringCertCount,

    // 点位与设备方法
    getDepotById,
    getZoneById,
    getSensorsByZone,
    getCamerasByZone,
    getZoneCurrentPersonCount,
    getZoneActivePermit,
    setZoneStatus,
    toggleCameraAi,
    simulateVentilationForZone,
    simulateDustSuppressionForZone,
    calibrateSensor,
    setActuatorState,
    toggleActuatorById,
    toggleEdgeOfflineAutonomy,
    captureOfflineEdgeAlarm,
    syncEdgeCachedAlarms,

    // 人员方法
    getPersonById,
    hasExpiredCert,
    toggleBlacklist,
    enrollFace,
    renewCertificate,
    addPreShiftMeeting,

    // 作业票方法
    getPermitById,
    validatePermitRules,
    refreshPreStartChecks,
    createPermit,
    updatePermitStatus,
    completeMobileStep,

    // 告警方法
    getAlarmById,
    dispatchEmergencyAction,
    triggerEmergencyAction,
    submitAlarmReview,
    triggerDemoScript,
    dismissPopup,
    setNextCommandOutcome,

    // 隐患方法
    createHazardFromAlarm,
    addManualHazard,
    assignHazard,
    submitRectification,
    reviewHazard,
    requestExtension,
    toggleSupervision,
    reportMajorHazard,

    // 系统与重置
    toggleFusionRule,
    appendLog,
    resetAllPlatformData
  }
})
