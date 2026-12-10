<script setup lang="ts">
import {
  Bell,
  Camera,
  Crop,
  Lock,
  Microphone,
  MuteNotification,
  Search,
  Sort,
  Unlock,
  User,
  VideoPlay,
  WindPower
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EChartBox from '@/components/EChartBox.vue'
import MockVideoPlayer from '@/components/MockVideoPlayer.vue'
import RiskTag from '@/components/RiskTag.vue'
import TechCard from '@/components/TechCard.vue'
import { PERMIT_STATUS_META, RED_LINE_META } from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { CameraDevice, SafetyRedLine } from '@/types'
import type { EChartsOption } from '@/utils/echarts'
import { nowDateTime } from '@/utils/format'
import { relDateTime } from '@/utils/timeBase'

interface WallSlot {
  cameraId: string
  locked: boolean
  alarmPushedAt?: string
}

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

const treeSearch = ref('')
const redLineFilter = ref<'all' | SafetyRedLine>('all')
const sortByLatestAlarm = ref(false)
const gridMode = ref<1 | 4 | 9 | 16>(4)
const activeCameraId = ref('cam-04')
const playerRefs = ref<Record<string, InstanceType<typeof MockVideoPlayer> | null>>({})

const wallSlots = ref<WallSlot[]>([])

const screenshotDialogVisible = ref(false)
const screenshotDataUrl = ref('')
const playbackDialogVisible = ref(false)
const playbackProgress = ref(68)
const roiDialogVisible = ref(false)
const roiPreset = ref<'guardian' | 'intrusion' | 'edge'>('guardian')
const accessLocked = ref(false)

const playbackTimeRange = computed(() => `${relDateTime(-40)} ~ ${nowDateTime()}`)
const onlineStats = computed(() => platformStore.getDeviceOnlineStats(authStore.currentDepotId))

function initWallSlots(primaryCameraId?: string) {
  const cams = platformStore.cameras
  if (!cams.length) return
  const firstId =
    primaryCameraId && cams.some((c) => c.id === primaryCameraId)
      ? primaryCameraId
      : cams.some((c) => c.id === activeCameraId.value)
        ? activeCameraId.value
        : cams[0].id
  const ordered = [firstId, ...cams.filter((c) => c.id !== firstId).map((c) => c.id)]
  wallSlots.value = ordered.map((cameraId) => ({ cameraId, locked: false }))
}

function getCameraRedLines(cam: CameraDevice): SafetyRedLine[] {
  const set = new Set<SafetyRedLine>()
  platformStore.riskUnits
    .filter((u) => u.zoneId === cam.zoneId)
    .forEach((u) => set.add(u.redLine))
  platformStore.alarms
    .filter((a) => a.cameraId === cam.id || a.zoneId === cam.zoneId)
    .forEach((a) => set.add(a.redLine))
  platformStore.permits
    .filter((p) => p.zoneId === cam.zoneId)
    .forEach((p) => set.add(p.redLine))

  if (set.size === 0) {
    if (cam.sceneType === 'silo_top') set.add('high_altitude')
    else if (cam.sceneType === 'conveyor_pit') set.add('dust_explosion')
    else if (cam.sceneType === 'chemical_store') set.add('fumigation')
    else set.add('confined_space')
  }
  return Array.from(set)
}

function getCameraLatestAlarmTime(cam: CameraDevice): string {
  const matched = platformStore.alarms
    .filter((a) => a.cameraId === cam.id || a.zoneId === cam.zoneId)
    .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt))
  return matched[0]?.triggeredAt || ''
}

function getStreamState(cam: CameraDevice): {
  label: '流畅' | '卡顿' | '断流'
  badgeClass: string
  dotClass: string
} {
  if (cam.status === 'offline' || cam.status === 'fault') {
    return {
      label: '断流',
      badgeClass: 'bg-red-500/20 text-red-300 border border-red-500/40',
      dotClass: 'bg-slate-500'
    }
  }
  const edge = platformStore.edgeNodes.find((n) => n.id === cam.edgeNodeId)
  if (edge && (edge.offlineAutonomyMode || edge.npuUsage >= 78 || edge.status !== 'online')) {
    return {
      label: '卡顿',
      badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
      dotClass: 'bg-amber-400'
    }
  }
  return {
    label: '流畅',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35',
    dotClass: cam.hasActiveAlarm ? 'bg-red-500' : 'bg-risk-normal'
  }
}

const filteredDepots = computed(() => {
  const kw = treeSearch.value.trim().toLowerCase()
  return platformStore.depots
    .map((depot) => {
      let cams = platformStore.cameras.filter((c) => {
        if (c.depotId !== depot.id) return false
        if (redLineFilter.value !== 'all' && !getCameraRedLines(c).includes(redLineFilter.value)) {
          return false
        }
        if (!kw) return true
        return (
          c.name.toLowerCase().includes(kw) ||
          c.code.toLowerCase().includes(kw) ||
          c.zoneName.toLowerCase().includes(kw)
        )
      })
      if (sortByLatestAlarm.value) {
        cams = [...cams].sort((a, b) => {
          const ta = getCameraLatestAlarmTime(a)
          const tb = getCameraLatestAlarmTime(b)
          if (ta && tb) return tb.localeCompare(ta)
          if (ta) return -1
          if (tb) return 1
          return Number(b.hasActiveAlarm) - Number(a.hasActiveAlarm)
        })
      }
      return { depot, cameras: cams }
    })
    .filter((g) => g.cameras.length > 0)
})

const activeCamera = computed<CameraDevice>(
  () => platformStore.cameras.find((c) => c.id === activeCameraId.value) || platformStore.cameras[0]
)

const visibleSlots = computed(() =>
  wallSlots.value
    .slice(0, gridMode.value)
    .map((slot, index) => {
      const camera =
        platformStore.cameras.find((c) => c.id === slot.cameraId) || platformStore.cameras[0]
      return {
        index,
        slot,
        camera
      }
    })
    .filter((item) => Boolean(item.camera))
)

const gridColsClass = computed(() => {
  if (gridMode.value === 1) return 'grid-cols-1'
  if (gridMode.value === 4) return 'grid-cols-1 md:grid-cols-2'
  if (gridMode.value === 9) return 'grid-cols-2 lg:grid-cols-3'
  return 'grid-cols-2 lg:grid-cols-4'
})

function placeCameraOnWall(cameraId: string, isAlarmPush = false) {
  if (!platformStore.cameras.some((c) => c.id === cameraId)) return
  if (wallSlots.value.length === 0) {
    initWallSlots(cameraId)
    return
  }

  const visibleCount = Math.min(gridMode.value, wallSlots.value.length)
  const existingIdx = wallSlots.value.findIndex((s) => s.cameraId === cameraId)

  if (isAlarmPush) {
    // 告警自动上墙：优先切入首位未锁定窗口
    const targetIdx = wallSlots.value.findIndex((s, i) => i < visibleCount && !s.locked)
    if (targetIdx === -1) {
      ElMessage.warning('当前监控墙所有画面均已锁定，请解锁任意画面后接收告警自动上墙')
      return
    }
    const stamp = nowDateTime().slice(11)
    if (existingIdx === targetIdx) {
      wallSlots.value[targetIdx].alarmPushedAt = stamp
    } else if (existingIdx !== -1 && !wallSlots.value[existingIdx].locked) {
      const prevCam = wallSlots.value[targetIdx].cameraId
      wallSlots.value[targetIdx] = {
        cameraId,
        locked: false,
        alarmPushedAt: stamp
      }
      wallSlots.value[existingIdx] = {
        cameraId: prevCam,
        locked: false
      }
    } else {
      wallSlots.value[targetIdx] = {
        cameraId,
        locked: false,
        alarmPushedAt: stamp
      }
    }
    activeCameraId.value = cameraId
    return
  }

  // 用户手动点击点位树：若不在当前可见窗口中，则切入首个未锁定窗口
  activeCameraId.value = cameraId
  if (existingIdx !== -1 && existingIdx < visibleCount) return

  const targetIdx = wallSlots.value.findIndex((s, i) => i < visibleCount && !s.locked)
  if (targetIdx === -1) {
    ElMessage.info('当前监控墙画面已全部锁定，已仅切换右侧联动信息；解锁任意画面可切入视频')
    return
  }

  if (existingIdx !== -1 && !wallSlots.value[existingIdx].locked) {
    const prevCam = wallSlots.value[targetIdx].cameraId
    wallSlots.value[targetIdx] = { cameraId, locked: false }
    wallSlots.value[existingIdx] = { cameraId: prevCam, locked: false }
  } else {
    wallSlots.value[targetIdx] = { cameraId, locked: false }
  }
}

function toggleSlotLock(slotIndex: number) {
  const target = wallSlots.value[slotIndex]
  if (!target) return
  target.locked = !target.locked
  const cam = platformStore.cameras.find((c) => c.id === target.cameraId)
  ElMessage.info(
    target.locked
      ? `已锁定窗口 #${slotIndex + 1}（${cam?.zoneName || target.cameraId}），告警上墙将跳过此窗口`
      : `已解锁窗口 #${slotIndex + 1}（${cam?.zoneName || target.cameraId}）`
  )
}

watch(
  () => platformStore.latestWallPushEvent?.seq,
  (seq) => {
    if (!seq || !platformStore.latestWallPushEvent) return
    const evt = platformStore.latestWallPushEvent
    placeCameraOnWall(evt.cameraId, true)
    ElMessage.warning(`告警自动上墙：${evt.title}`)
  }
)

const activeZoneSensors = computed(() =>
  platformStore.getSensorsByZone(activeCamera.value.zoneId)
)

const activeZonePermit = computed(() =>
  platformStore.permits.find(
    (p) =>
      p.zoneId === activeCamera.value.zoneId &&
      (p.status === 'in_progress' || p.status === 'pending_verify' || p.status === 'paused')
  )
)

const activeZoneAlarms = computed(() =>
  platformStore.alarms
    .filter((a) => a.zoneId === activeCamera.value.zoneId || a.cameraId === activeCamera.value.id)
    .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt))
    .slice(0, 3)
)

const activeZoneMeta = computed(() => {
  const depot = platformStore.depots.find((d) => d.id === activeCamera.value.depotId)
  const riskUnit = platformStore.riskUnits.find((u) => u.zoneId === activeCamera.value.zoneId)
  const plan =
    platformStore.inspectionPlans.find(
      (p) => p.depotId === activeCamera.value.depotId && p.scope.includes(activeCamera.value.zoneName)
    ) || platformStore.inspectionPlans.find((p) => p.depotId === activeCamera.value.depotId)

  return {
    responsiblePerson: riskUnit?.responsiblePerson || depot?.manager || '张建军',
    phone: depot?.phone || '0531-88621009',
    unitName: riskUnit?.unitName || `${activeCamera.value.zoneName}重点管控单元`,
    inspectFrequency: riskUnit?.inspectFrequency || plan?.frequency || '每日 2 次',
    lastInspectDate: riskUnit?.lastInspectDate || relDateTime(-180).slice(0, 10),
    planName: plan?.name || '日常安全隐患巡检计划',
    planExecutor: plan?.executor || riskUnit?.responsiblePerson || '王安全',
    planCompletionRate: plan?.completionRate ?? 96
  }
})

function getCameraSensorBadge(cam: CameraDevice): string {
  const sensors = platformStore.getSensorsByZone(cam.zoneId)
  const ph3 = sensors.find((s) => s.sensorType === 'PH3' && s.currentValue > 0.2)
  if (ph3) return `PH3 ${ph3.currentValue}ppm 超限`
  const o2 = sensors.find((s) => s.sensorType === 'O2' && s.currentValue < 19.5 && s.status === 'online')
  if (o2) return `O2 ${o2.currentValue}% 低氧`
  const dust = sensors.find((s) => s.sensorType === 'DUST' && s.currentValue > 20)
  if (dust) return `粉尘 ${dust.currentValue}mg/m³ 超限`
  return ''
}

function getCameraSensorReadings(cam: CameraDevice): string[] {
  const sensors = platformStore.getSensorsByZone(cam.zoneId)
  if (!sensors.length) return ['PH3 0.00ppm', 'O2 20.9%']
  return sensors.slice(0, 3).map((s) => {
    const label = s.sensorType === 'DUST' ? '粉尘' : s.sensorType
    return `${label} ${s.currentValue}${s.unit}`
  })
}

function getCameraBoxes(cam: CameraDevice) {
  const linked = platformStore.alarms.find(
    (a) => a.cameraId === cam.id && (a.status === 'unhandled' || a.status === 'in_review')
  )
  return linked ? linked.boxes : []
}

function setPlayerRef(camId: string, el: unknown) {
  playerRefs.value[camId] = el as InstanceType<typeof MockVideoPlayer> | null
}

function handleScreenshot() {
  const player = playerRefs.value[activeCamera.value.id]
  if (player) {
    screenshotDataUrl.value = player.captureScreenshot()
    screenshotDialogVisible.value = true
    ElMessage.success(`已抓拍 ${activeCamera.value.code} 高清 AI 标注帧`)
  }
}

function handleSaveRoi() {
  roiDialogVisible.value = false
  ElMessage.success(`已下发 ${activeCamera.value.code} 电子围栏 ROI 区域至边缘节点 ${activeCamera.value.edgeNodeId}`)
}

function triggerLinkage(type: 'beacon' | 'fan' | 'access' | 'broadcast') {
  if (!authStore.hasPerm('alarm:emergency')) {
    ElMessage.warning('当前监管角色无库端应急设备操控权限')
    return
  }
  const zoneId = activeCamera.value.zoneId
  const zoneName = activeCamera.value.zoneName
  const linkedAlarm = activeZoneAlarms.value[0]
  const operator = authStore.user?.name || '值班安全员'

  if (type === 'beacon') {
    platformStore.setActuatorState(zoneId, 'alarm_beacon', true, '声光报警蜂鸣闪灯中')
    if (linkedAlarm) platformStore.triggerEmergencyAction(linkedAlarm.id, 'beacon', operator)
    ElMessage.warning(`应急联动：已启动【${zoneName}】防爆声光报警器`)
  } else if (type === 'fan') {
    platformStore.simulateVentilationForZone(zoneId)
    platformStore.simulateDustSuppressionForZone(zoneId)
    if (linkedAlarm) platformStore.triggerEmergencyAction(linkedAlarm.id, 'fan', operator)
    ElMessage.success(`应急联动：已强制开启【${zoneName}】轴流/除尘风机并刷新气体浓度`)
  } else if (type === 'access') {
    accessLocked.value = !accessLocked.value
    platformStore.setActuatorState(
      zoneId,
      'access_control',
      accessLocked.value,
      accessLocked.value ? '紧急闭锁' : '常开释放'
    )
    if (linkedAlarm) {
      platformStore.triggerEmergencyAction(
        linkedAlarm.id,
        accessLocked.value ? 'access_lock' : 'access_unlock',
        operator
      )
    }
    ElMessage.info(`应急联动：【${zoneName}】防爆门禁已切换为${accessLocked.value ? '紧急闭锁' : '逃生释放'}`)
  } else {
    if (linkedAlarm) platformStore.triggerEmergencyAction(linkedAlarm.id, 'broadcast', operator)
    ElMessage.success(`应急联动：已向【${zoneName}】播报防爆应急广播语音指令`)
  }
}

// Right-panel Mini Real-time Gas Curve for Active Zone
const miniGasChartOption = computed<EChartsOption>(() => {
  const primarySensor =
    activeZoneSensors.value.find((s) => s.sensorType === 'PH3') ||
    activeZoneSensors.value.find((s) => s.sensorType === 'O2') ||
    activeZoneSensors.value.find((s) => s.sensorType === 'DUST') ||
    platformStore.sensors.find((s) => s.id === 'sen-ph3-06')

  const isPh3 = primarySensor?.sensorType === 'PH3'
  const isDust = primarySensor?.sensorType === 'DUST'
  const color = isPh3 ? '#EF4444' : isDust ? '#EAB308' : '#38BDF8'

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(14, 23, 42, 0.96)',
      borderColor: '#283E63',
      textStyle: { color: '#F8FAFC', fontSize: 12 }
    },
    grid: { left: 36, right: 12, top: 20, bottom: 22 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: primarySensor?.history.map((p) => p.time) || ['10:00', '11:00', '12:00', '13:00', '14:00'],
      axisLine: { lineStyle: { color: '#283E63' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(40, 62, 99, 0.45)', type: 'dashed' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 }
    },
    series: [
      {
        name: `${primarySensor?.sensorType || 'PH3'}(${primarySensor?.unit || 'ppm'})`,
        type: 'line',
        smooth: true,
        symbolSize: 5,
        data: primarySensor?.history.map((p) => p.value) || [],
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}55` },
              { offset: 1, color: `${color}05` }
            ]
          }
        }
      }
    ]
  }
})

// Bottom Synchronized PH3 / O2 / Dust Real-time Trend Chart
const envChartOption = computed<EChartsOption>(() => {
  const ph3Sen =
    activeZoneSensors.value.find((s) => s.sensorType === 'PH3') ||
    platformStore.sensors.find((s) => s.id === 'sen-ph3-06')
  const o2Sen =
    activeZoneSensors.value.find((s) => s.sensorType === 'O2') ||
    platformStore.sensors.find((s) => s.id === 'sen-o2-04')
  const dustSen =
    activeZoneSensors.value.find((s) => s.sensorType === 'DUST') ||
    platformStore.sensors.find((s) => s.id === 'sen-dust-01')

  const times = ph3Sen?.history.map((p) => p.time) || ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00']

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(14, 23, 42, 0.96)',
      borderColor: '#283E63',
      textStyle: { color: '#F8FAFC', fontSize: 13 }
    },
    legend: {
      top: 0,
      textStyle: { color: '#CBD5E1', fontSize: 13 }
    },
    grid: { left: 46, right: 48, top: 34, bottom: 24 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: times,
      axisLine: { lineStyle: { color: '#283E63' } },
      axisLabel: { color: '#CBD5E1', fontSize: 12 }
    },
    yAxis: [
      {
        type: 'value',
        name: 'O2(%) / 粉尘(mg/m³)',
        nameTextStyle: { color: '#CBD5E1', fontSize: 12 },
        splitLine: { lineStyle: { color: 'rgba(40, 62, 99, 0.45)', type: 'dashed' } },
        axisLabel: { color: '#CBD5E1', fontSize: 12 }
      },
      {
        type: 'value',
        name: 'PH3(ppm)',
        nameTextStyle: { color: '#EF4444', fontSize: 12 },
        splitLine: { show: false },
        axisLabel: { color: '#FCA5A5', fontSize: 12 }
      }
    ],
    series: [
      {
        name: `O2 浓度 (${o2Sen?.zoneName || ''})`,
        type: 'line',
        smooth: true,
        data: o2Sen?.history.map((p) => p.value) || [],
        lineStyle: { width: 2.5, color: '#38BDF8', shadowBlur: 10, shadowColor: 'rgba(56,189,248,0.5)' },
        itemStyle: { color: '#38BDF8' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(56,189,248,0.28)' },
              { offset: 1, color: 'rgba(56,189,248,0.02)' }
            ]
          }
        }
      },
      {
        name: `粉尘浓度 (${dustSen?.zoneName || ''})`,
        type: 'line',
        smooth: true,
        data: dustSen?.history.map((p) => p.value) || [],
        lineStyle: { width: 2.5, color: '#EAB308', shadowBlur: 10, shadowColor: 'rgba(234,179,8,0.5)' },
        itemStyle: { color: '#EAB308' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(234,179,8,0.25)' },
              { offset: 1, color: 'rgba(234,179,8,0.02)' }
            ]
          }
        }
      },
      {
        name: `PH3 浓度 (${ph3Sen?.zoneName || ''})`,
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: ph3Sen?.history.map((p) => p.value) || [],
        lineStyle: { width: 2.5, color: '#EF4444', shadowBlur: 12, shadowColor: 'rgba(239,68,68,0.6)' },
        itemStyle: { color: '#EF4444' },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#EF4444', type: 'dashed' },
          data: [{ yAxis: platformStore.thresholdConfig.ph3Danger, name: `PH3红线 ${platformStore.thresholdConfig.ph3Danger}ppm` }]
        }
      }
    ]
  }
})

onMounted(() => {
  const qCam = typeof route.query.cameraId === 'string' ? route.query.cameraId : ''
  if (qCam && platformStore.cameras.some((c) => c.id === qCam)) {
    activeCameraId.value = qCam
    initWallSlots(qCam)
  } else {
    initWallSlots()
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Top 3-Column Monitoring Console -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <!-- Left: Depot / Zone / Camera Tree (3 cols) -->
      <div class="xl:col-span-3">
        <TechCard
          title="监控点位设备树"
          :subtitle="`在线 ${onlineStats.online}/${onlineStats.total} (${onlineStats.rate}%)`"
        >
          <div class="mb-3 space-y-2">
            <el-input
              v-model="treeSearch"
              placeholder="搜索仓房或摄像机编号..."
              :prefix-icon="Search"
              clearable
            />
            <div class="flex items-center gap-2">
              <el-select v-model="redLineFilter" size="small" class="flex-1" placeholder="按四大红线筛选">
                <el-option label="全部四大红线" value="all" />
                <el-option
                  v-for="(meta, key) in RED_LINE_META"
                  :key="key"
                  :label="meta.label"
                  :value="key"
                />
              </el-select>
              <el-tooltip content="切换按最近告警时间排序" placement="top">
                <el-button
                  size="small"
                  :type="sortByLatestAlarm ? 'primary' : 'default'"
                  :plain="!sortByLatestAlarm"
                  @click="sortByLatestAlarm = !sortByLatestAlarm"
                >
                  <el-icon class="mr-1"><Sort /></el-icon>
                  {{ sortByLatestAlarm ? '最近告警' : '默认排序' }}
                </el-button>
              </el-tooltip>
            </div>
          </div>

          <div class="max-h-[560px] space-y-3 overflow-y-auto pr-1">
            <div v-for="group in filteredDepots" :key="group.depot.id">
              <div class="mb-1.5 flex items-center justify-between px-1 text-[13px] font-semibold text-brand-indicator">
                <span>{{ group.depot.name }}</span>
                <span class="tabular-nums">{{ group.cameras.length }} 路</span>
              </div>
              <div class="space-y-1.5">
                <button
                  v-for="cam in group.cameras"
                  :key="cam.id"
                  type="button"
                  class="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition"
                  :class="
                    activeCameraId === cam.id
                      ? 'border-brand-indicator bg-[rgba(37,99,235,0.25)] text-[#F8FAFC]'
                      : 'border-cockpit-border/70 bg-cockpit-surface/80 text-[#CBD5E1] hover:border-brand-hover hover:text-[#F8FAFC]'
                  "
                  @click="placeCameraOnWall(cam.id, false)"
                >
                  <div class="flex min-w-0 items-center gap-2">
                    <span class="relative flex h-2.5 w-2.5 shrink-0">
                      <span
                        v-if="cam.hasActiveAlarm"
                        class="status-pulse absolute inline-flex h-full w-full rounded-full bg-red-500"
                      />
                      <span
                        class="relative inline-flex h-2.5 w-2.5 rounded-full"
                        :class="getStreamState(cam).dotClass"
                      />
                    </span>
                    <div class="min-w-0">
                      <div class="truncate font-medium">{{ cam.name }}</div>
                      <div class="flex items-center gap-1.5 truncate font-mono text-[12px] opacity-80">
                        <span>{{ cam.code }}</span>
                        <span v-if="sortByLatestAlarm && getCameraLatestAlarmTime(cam)" class="text-red-300">
                          · {{ getCameraLatestAlarmTime(cam).slice(5, 16) }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div class="flex shrink-0 flex-col items-end gap-1">
                    <span
                      class="rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none"
                      :class="getStreamState(cam).badgeClass"
                    >
                      {{ getStreamState(cam).label }}
                    </span>
                    <span
                      v-if="cam.hasActiveAlarm"
                      class="rounded bg-red-500/25 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-red-300"
                    >
                      告警
                    </span>
                  </div>
                </button>
              </div>
            </div>
            <div v-if="filteredDepots.length === 0" class="py-10 text-center text-sm text-[#94A3B8]">
              当前红线与关键词下无匹配监控点位
            </div>
          </div>
        </TechCard>
      </div>

      <!-- Center: 1/4/9/16 Dynamic Canvas Video Grid (6 cols) -->
      <div class="xl:col-span-6">
        <TechCard
          title="AI 融合视频实时监护墙"
          :subtitle="`${activeCamera.name} · 点击画面展开/收起 AI 识别框与实时气体读数`"
        >
          <template #extra>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-lg border border-cockpit-border bg-cockpit-surface p-0.5">
                <button
                  v-for="mode in ([1, 4, 9, 16] as const)"
                  :key="mode"
                  type="button"
                  class="rounded-md px-2.5 py-1 text-[13px] font-semibold transition"
                  :class="
                    gridMode === mode
                      ? 'bg-brand text-white'
                      : 'text-[#CBD5E1] hover:text-white'
                  "
                  @click="gridMode = mode"
                >
                  {{ mode }} 画面
                </button>
              </div>
              <el-button
                size="small"
                :type="platformStore.soundEnabled ? 'primary' : 'default'"
                plain
                @click="platformStore.toggleSound()"
              >
                <el-icon class="mr-1">
                  <Bell v-if="platformStore.soundEnabled" />
                  <MuteNotification v-else />
                </el-icon>
                {{ platformStore.soundEnabled ? '告警音开' : '已静音' }}
              </el-button>
              <el-button size="small" plain @click="handleScreenshot">
                <el-icon class="mr-1"><Camera /></el-icon>
                抓拍
              </el-button>
              <el-button size="small" plain @click="playbackDialogVisible = true">
                <el-icon class="mr-1"><VideoPlay /></el-icon>
                回放
              </el-button>
            </div>
          </template>

          <div class="grid gap-3" :class="gridColsClass">
            <div
              v-for="item in visibleSlots"
              :key="`${item.index}-${item.camera.id}`"
              class="relative"
              @click="activeCameraId = item.camera.id"
            >
              <!-- Slot Lock / Alarm Auto-Push Control Bar -->
              <div class="mb-1 flex items-center justify-between gap-2 px-0.5 text-[12px]">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono text-[#94A3B8]">CH-{{ String(item.index + 1).padStart(2, '0') }}</span>
                  <span
                    v-if="item.slot.alarmPushedAt"
                    class="rounded bg-red-500/25 px-1.5 py-0.5 text-[11px] font-semibold text-red-300"
                  >
                    告警自动上墙 {{ item.slot.alarmPushedAt }}
                  </span>
                </div>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[12px] font-medium transition"
                  :class="
                    item.slot.locked
                      ? 'border border-amber-400/60 bg-amber-500/20 text-amber-300'
                      : 'border border-cockpit-border bg-cockpit-surface text-[#CBD5E1] hover:border-brand-indicator hover:text-white'
                  "
                  @click.stop="toggleSlotLock(item.index)"
                >
                  <el-icon><Lock v-if="item.slot.locked" /><Unlock v-else /></el-icon>
                  {{ item.slot.locked ? '已锁定' : '锁定画面' }}
                </button>
              </div>

              <MockVideoPlayer
                :ref="(el) => setPlayerRef(item.camera.id, el)"
                :camera="item.camera"
                :boxes="getCameraBoxes(item.camera)"
                :sensor-badge="getCameraSensorBadge(item.camera)"
                :sensor-readings="getCameraSensorReadings(item.camera)"
                :compact="gridMode >= 9"
                :active="activeCameraId === item.camera.id"
              />
            </div>
          </div>
        </TechCard>
      </div>

      <!-- Right: Camera Details, Responsibility, Permit, Mini Gas Curve, Recent 3 Alarms & Linkage (3 cols) -->
      <div class="flex flex-col gap-4 xl:col-span-3">
        <TechCard title="当前点位联动与值守台账">
          <div class="space-y-3 text-sm">
            <!-- Active Camera Header -->
            <div class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3">
              <div class="flex items-center justify-between gap-2">
                <div class="font-bold text-[#F8FAFC]">{{ activeCamera.name }}</div>
                <span
                  class="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold"
                  :class="getStreamState(activeCamera).badgeClass"
                >
                  码流{{ getStreamState(activeCamera).label }}
                </span>
              </div>
              <div class="mt-1 flex flex-wrap justify-between gap-1 text-[13px] text-[#CBD5E1]">
                <span class="font-mono">{{ activeCamera.code }}</span>
                <span>区域人数：{{ activeCamera.currentPersonCount }} 人</span>
              </div>
            </div>

            <!-- Responsible Person & Recent Inspection Record -->
            <div class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3 text-[13px]">
              <div class="mb-1.5 flex items-center justify-between text-[#CBD5E1]">
                <span class="inline-flex items-center gap-1 font-semibold text-[#F8FAFC]">
                  <el-icon class="text-brand-indicator"><User /></el-icon>
                  包保责任人与巡检记录
                </span>
                <span class="text-[12px] text-brand-indicator">{{ activeZoneMeta.inspectFrequency }}</span>
              </div>
              <div class="space-y-1 text-[#CBD5E1]">
                <div class="flex justify-between gap-2">
                  <span>安全责任人：<strong class="text-[#F8FAFC]">{{ activeZoneMeta.responsiblePerson }}</strong></span>
                  <span class="font-mono text-[12px]">{{ activeZoneMeta.phone }}</span>
                </div>
                <div class="text-[12px] text-[#94A3B8]">
                  最近巡检：{{ activeZoneMeta.lastInspectDate }} · {{ activeZoneMeta.planName }}（完成率 {{ activeZoneMeta.planCompletionRate }}%）
                </div>
              </div>
            </div>

            <!-- Linked Permit -->
            <div class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3">
              <div class="mb-1.5 flex items-center justify-between text-[13px] text-[#CBD5E1]">
                <span class="font-semibold text-[#F8FAFC]">关联电子作业票</span>
                <span
                  v-if="activeZonePermit"
                  class="rounded px-2 py-0.5 text-[12px] font-semibold"
                  :style="{
                    color: PERMIT_STATUS_META[activeZonePermit.status].color,
                    backgroundColor: `${PERMIT_STATUS_META[activeZonePermit.status].color}22`
                  }"
                >
                  {{ PERMIT_STATUS_META[activeZonePermit.status].label }}
                </span>
              </div>
              <div v-if="activeZonePermit">
                <div class="font-semibold text-[#F8FAFC]">{{ activeZonePermit.title }}</div>
                <div class="mt-1 flex items-center justify-between text-[13px] text-[#CBD5E1]">
                  <span>监护人：{{ activeZonePermit.guardianName }}</span>
                  <el-button link type="primary" @click="router.push(`/permits/${activeZonePermit.id}`)">
                    查看详情
                  </el-button>
                </div>
              </div>
              <div v-else class="text-[13px] text-red-400">
                当前仓房无有效在控作业票（严禁人员入内）
              </div>
            </div>

            <!-- Active Zone Mini Gas Curve -->
            <div class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3">
              <div class="mb-1 flex items-center justify-between text-[13px]">
                <span class="font-semibold text-[#F8FAFC]">当前点位气体监测曲线</span>
                <span class="tabular-nums font-mono text-[12px] text-brand-indicator">
                  {{ getCameraSensorReadings(activeCamera).join(' · ') }}
                </span>
              </div>
              <EChartBox :option="miniGasChartOption" height="140px" />
            </div>

            <!-- AI Switch & ROI Button -->
            <div class="flex items-center justify-between rounded-lg border border-cockpit-border bg-cockpit-surface px-3.5 py-2.5">
              <span class="font-medium text-[#F8FAFC]">RK3588 边缘 AI 推理</span>
              <el-switch
                :model-value="activeCamera.aiEnabled"
                :disabled="!authStore.hasPerm('device:ai_toggle')"
                @change="(v: string | number | boolean) => platformStore.toggleCameraAi(activeCamera.id, Boolean(v))"
              />
            </div>

            <el-button
              v-perm="'device:ai_toggle'"
              type="primary"
              plain
              class="w-full"
              @click="roiDialogVisible = true"
            >
              <el-icon class="mr-1.5"><Crop /></el-icon>
              配置电子围栏 / 检测区域（ROI）
            </el-button>

            <!-- Emergency Linkage Quick Buttons (Hidden for Supervisor) -->
            <div v-perm="'alarm:emergency'">
              <div class="mb-2 text-[13px] font-semibold text-[#CBD5E1]">现场应急联动快捷指令</div>
              <div class="grid grid-cols-2 gap-2">
                <el-button type="danger" plain @click="triggerLinkage('beacon')">
                  <el-icon class="mr-1"><Bell /></el-icon>
                  声光报警
                </el-button>
                <el-button type="primary" plain @click="triggerLinkage('fan')">
                  <el-icon class="mr-1"><WindPower /></el-icon>
                  开启风机
                </el-button>
                <el-button type="warning" plain @click="triggerLinkage('access')">
                  <el-icon class="mr-1"><Unlock /></el-icon>
                  {{ accessLocked ? '释放门禁' : '闭锁门禁' }}
                </el-button>
                <el-button plain @click="triggerLinkage('broadcast')">
                  <el-icon class="mr-1"><Microphone /></el-icon>
                  喊话广播
                </el-button>
              </div>
            </div>
            <div
              v-if="authStore.isSupervisor"
              class="rounded-lg border border-blue-500/35 bg-blue-500/10 p-2.5 text-[13px] text-blue-200"
            >
              省局安全监管视角：支持远程实时调阅与督办核查，库端声光/风机/门禁控制入口已按权限隐藏。
            </div>

            <!-- Recent 3 Zone Alarms -->
            <div>
              <div class="mb-1.5 flex items-center justify-between text-[13px] font-semibold text-[#CBD5E1]">
                <span>当前点位最近 3 条告警</span>
                <span class="tabular-nums text-[12px] text-[#94A3B8]">{{ activeZoneAlarms.length }} 条</span>
              </div>
              <div v-if="activeZoneAlarms.length" class="space-y-1.5">
                <div
                  v-for="a in activeZoneAlarms"
                  :key="a.id"
                  class="cursor-pointer rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-[13px] transition hover:border-red-400"
                  @click="router.push({ path: '/alarms', query: { alarmId: a.id } })"
                >
                  <div class="flex items-center justify-between gap-2">
                    <RiskTag :level="a.level" mode="alarm" />
                    <span class="tabular-nums text-[12px] text-[#CBD5E1]">{{ a.triggeredAt.slice(5) }}</span>
                  </div>
                  <div class="mt-1 line-clamp-2 text-[#F8FAFC]">{{ a.title }}</div>
                </div>
              </div>
              <div v-else class="rounded-lg border border-cockpit-border bg-cockpit-surface p-3 text-center text-[13px] text-[#94A3B8]">
                当前点位暂无历史告警记录
              </div>
            </div>
          </div>
        </TechCard>
      </div>
    </div>

    <!-- Bottom Synchronized Real-time PH3 / O2 / Dust Curve -->
    <TechCard title="气体与粉尘浓度实时同步监测曲线（PH3 · O2 · 粉尘）" subtitle="与上方选中监控点位实时联动">
      <EChartBox :option="envChartOption" height="230px" />
    </TechCard>

    <!-- Screenshot Preview Dialog -->
    <el-dialog v-model="screenshotDialogVisible" title="高清 AI 标注帧抓拍留证" width="640px">
      <img v-if="screenshotDataUrl" :src="screenshotDataUrl" alt="监控抓拍" class="w-full rounded-lg border border-cockpit-border" />
      <template #footer>
        <el-button type="primary" @click="screenshotDialogVisible = false">确认归档</el-button>
      </template>
    </el-dialog>

    <!-- Playback Placeholder Dialog -->
    <el-dialog v-model="playbackDialogVisible" :title="`历史录像回放 · ${activeCamera.name}`" width="680px">
      <MockVideoPlayer :camera="activeCamera" :boxes="getCameraBoxes(activeCamera)" snapshot-mode />
      <div class="mt-4 space-y-2">
        <div class="flex items-center justify-between text-sm text-[#CBD5E1]">
          <span>录像存储：NVR-YD-01（防爆存储阵列）</span>
          <span class="font-mono">{{ playbackTimeRange }}</span>
        </div>
        <el-slider v-model="playbackProgress" :format-tooltip="(v: number) => `15:${String(Math.floor(v * 0.59)).padStart(2, '0')}`" />
      </div>
      <template #footer>
        <el-button @click="playbackDialogVisible = false">关闭回放</el-button>
      </template>
    </el-dialog>

    <!-- ROI Detection Zone Simulation Dialog -->
    <el-dialog v-model="roiDialogVisible" :title="`电子围栏 / AI 检测区域配置 · ${activeCamera.code}`" width="640px">
      <div class="space-y-4">
        <div class="flex items-center gap-3">
          <span class="text-sm font-medium">选择检测区域模板：</span>
          <el-radio-group v-model="roiPreset">
            <el-radio-button value="guardian">仓门监护人驻守区</el-radio-button>
            <el-radio-button value="intrusion">仓内无票禁入区</el-radio-button>
            <el-radio-button value="edge">仓顶临边防坠区</el-radio-button>
          </el-radio-group>
        </div>
        <div class="relative overflow-hidden rounded-lg border border-cockpit-border">
          <MockVideoPlayer :camera="activeCamera" snapshot-mode />
          <svg viewBox="0 0 640 360" class="pointer-events-none absolute inset-0 h-full w-full">
            <polygon
              v-if="roiPreset === 'guardian'"
              points="110,190 290,190 310,330 90,330"
              fill="rgba(56,189,248,0.22)"
              stroke="#38BDF8"
              stroke-width="3"
              stroke-dasharray="8 5"
            />
            <polygon
              v-else-if="roiPreset === 'intrusion'"
              points="150,110 490,110 550,320 90,320"
              fill="rgba(239,68,68,0.22)"
              stroke="#EF4444"
              stroke-width="3"
              stroke-dasharray="8 5"
            />
            <polygon
              v-else
              points="60,120 580,120 580,250 60,250"
              fill="rgba(249,115,22,0.22)"
              stroke="#F97316"
              stroke-width="3"
              stroke-dasharray="8 5"
            />
          </svg>
        </div>
      </div>
      <template #footer>
        <el-button @click="roiDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveRoi">保存并下发至 RK3588</el-button>
      </template>
    </el-dialog>
  </div>
</template>
