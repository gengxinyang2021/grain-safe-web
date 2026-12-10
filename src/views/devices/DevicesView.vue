<script setup lang="ts">
import {
  Cpu,
  InfoFilled,
  Monitor,
  Refresh,
  Search,
  Upload,
  Warning
} from '@element-plus/icons-vue'
import type { EChartsOption } from '@/utils/echarts'
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import EChartBox from '@/components/EChartBox.vue'
import { DEVICE_STATUS_META } from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { DeviceOnlineStatus, EdgeNodeDevice, SensorDevice } from '@/types'

const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

type DeviceTab = 'rk3588' | 'sensor' | 'camera' | 'actuators'
const activeTab = ref<DeviceTab>('rk3588')
const actuatorFilter = ref<'all' | 'nvr' | 'access_control' | 'alarm_beacon' | 'fan_plc' | 'gateway'>('all')
const keyword = ref('')

const sensorDrawerVisible = ref(false)
const selectedSensorId = ref<string | null>(null)
const edgeDrawerVisible = ref(false)
const selectedEdgeId = ref<string | null>(null)

const onlineStats = computed(() =>
  platformStore.getDeviceOnlineStats(authStore.currentDepotId)
)

function scopeByDepot<T extends { depotId: string }>(list: T[]): T[] {
  if (authStore.currentDepotId === 'all') return list
  return list.filter((item) => item.depotId === authStore.currentDepotId)
}

const scopedEdgeNodes = computed(() => scopeByDepot(platformStore.edgeNodes))
const scopedSensors = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopeByDepot(platformStore.sensors).filter(
    (s) =>
      !kw ||
      s.name.toLowerCase().includes(kw) ||
      s.code.toLowerCase().includes(kw) ||
      s.zoneName.toLowerCase().includes(kw)
  )
})
const scopedCameras = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopeByDepot(platformStore.cameras).filter(
    (c) =>
      !kw ||
      c.name.toLowerCase().includes(kw) ||
      c.code.toLowerCase().includes(kw) ||
      c.zoneName.toLowerCase().includes(kw)
  )
})
const scopedActuators = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopeByDepot(platformStore.actuators).filter((a) => {
    if (actuatorFilter.value !== 'all' && a.category !== actuatorFilter.value) return false
    if (kw && !a.name.toLowerCase().includes(kw) && !a.code.toLowerCase().includes(kw)) return false
    return true
  })
})

const selectedSensor = computed<SensorDevice | null>(() =>
  selectedSensorId.value
    ? platformStore.sensors.find((s) => s.id === selectedSensorId.value) ?? null
    : null
)

const selectedEdge = computed<EdgeNodeDevice | null>(() =>
  selectedEdgeId.value
    ? platformStore.edgeNodes.find((n) => n.id === selectedEdgeId.value) ?? null
    : null
)

const kpiCards = computed(() => {
  const expiredSensors = scopedSensors.value.filter((s) => s.calibrationExpired).length
  const totalCached = scopedEdgeNodes.value.reduce((acc, n) => acc + n.cachedAlarmCount, 0)
  const os = onlineStats.value
  return [
    {
      label: '设备在线率',
      value: `${os.rate}%`,
      sub: `在线点位 ${os.online}/${os.total}`,
      tooltip: os.tooltip,
      color: '#22C55E'
    },
    {
      label: 'RK3588 边缘节点',
      value: `${os.breakdown.edgeNodes.online}/${os.breakdown.edgeNodes.total}`,
      sub: `在线 / 总数（${os.scopeLabel}）`,
      tooltip: `RK3588 边缘计算盒在线 ${os.breakdown.edgeNodes.online} 台，共 ${os.breakdown.edgeNodes.total} 台`,
      color: '#2563EB'
    },
    {
      label: '监控摄像机点位',
      value: `${os.breakdown.cameras.online}/${os.breakdown.cameras.total}`,
      sub: `在线 / 总点位`,
      tooltip: `视频监控点位在线 ${os.breakdown.cameras.online} 路，共 ${os.breakdown.cameras.total} 路`,
      color: '#3B82F6'
    },
    {
      label: '气体/粉尘传感器',
      value: `${os.breakdown.sensors.online}/${os.breakdown.sensors.total}`,
      sub: `在线 / 总路数`,
      tooltip: `气体与粉尘传感器在线 ${os.breakdown.sensors.online} 路，共 ${os.breakdown.sensors.total} 路`,
      color: '#0EA5E9'
    },
    {
      label: '传感器标定超期',
      value: `${expiredSensors} 台`,
      sub: expiredSensors > 0 ? '已触发作业票阻断' : '全部检定有效',
      tooltip: `强制检定标定超期的传感器共 ${expiredSensors} 台`,
      color: expiredSensors > 0 ? '#EF4444' : '#22C55E'
    },
    {
      label: '边缘断网待续传',
      value: `${totalCached} 条`,
      sub: totalCached > 0 ? '断网自治缓存中' : '云边同步正常',
      tooltip: `断网自治状态下缓存于 RK3588 本地 eMMC 的告警总计 ${totalCached} 条`,
      color: totalCached > 0 ? '#F97316' : '#22C55E'
    }
  ]
})

const actuatorCategoryLabels: Record<string, string> = {
  nvr: 'NVR 录像存储',
  access_control: '防爆人脸门禁',
  alarm_beacon: '声光报警器',
  fan_plc: '风机 / 除尘 PLC',
  gateway: '物联网网关'
}

function handleSyncEdgeCache(node: EdgeNodeDevice) {
  const synced = platformStore.syncEdgeCachedAlarms(node.id)
  if (synced > 0) {
    platformStore.appendLog({
      type: 'operation',
      operator: authStore.user?.name || '管理员',
      role: authStore.user?.roleName || '运维',
      module: '设备与边缘节点',
      action: `RK3588 节点 ${node.code} 恢复联网并完成断点续传 ${synced} 条本地缓存告警`,
      ip: node.ip,
      result: 'success'
    })
    ElMessage.success(`断点续传成功！已将 ${node.code} 缓存的 ${synced} 条告警与抓拍完整同步至平台中心`)
  } else {
    ElMessage.info('当前节点本地缓存为空，无需续传')
  }
}

function openSensorDrawer(sen: SensorDevice) {
  selectedSensorId.value = sen.id
  sensorDrawerVisible.value = true
}

function openEdgeDrawer(node: EdgeNodeDevice) {
  selectedEdgeId.value = node.id
  edgeDrawerVisible.value = true
}

function handleCalibrateSensor(sen: SensorDevice) {
  platformStore.calibrateSensor(sen.id)
  ElMessage.success(`已完成 ${sen.code} 现场标准气校准标定，作业票标定阻断已解除`)
}

function isSensorExceeding(s: SensorDevice): boolean {
  if (s.status !== 'online') return false
  if (s.sensorType === 'O2') return s.currentValue < 19.5
  return s.currentValue > s.dangerThreshold
}

const sensorHistoryOption = computed<EChartsOption>(() => {
  const sen = selectedSensor.value
  if (!sen) return {}
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 46, right: 20, top: 24, bottom: 26 },
    xAxis: { type: 'category', data: sen.history.map((p) => p.time), boundaryGap: false },
    yAxis: { type: 'value', name: sen.unit },
    series: [
      {
        name: sen.name,
        type: 'line',
        smooth: true,
        data: sen.history.map((p) => p.value),
        lineStyle: { width: 3, color: isSensorExceeding(sen) ? '#EF4444' : '#2563EB' },
        areaStyle: { opacity: 0.16, color: isSensorExceeding(sen) ? '#EF4444' : '#2563EB' }
      }
    ]
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Top 6 KPI Strip with unified SSOT Tooltip -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <el-tooltip v-for="k in kpiCards" :key="k.label" :content="k.tooltip" placement="top">
        <div class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm">
          <div class="flex items-center justify-between text-sm font-medium text-slate-600">
            <span>{{ k.label }}</span>
            <el-icon class="text-slate-400"><InfoFilled /></el-icon>
          </div>
          <div class="kpi-number mt-2" :style="{ color: k.color }">{{ k.value }}</div>
          <div class="mt-1 text-[13px] text-slate-500">{{ k.sub }}</div>
        </div>
      </el-tooltip>
    </div>

    <!-- Main Device Management Card -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="tab in [
              { label: 'RK3588 边缘计算节点', value: 'rk3588' },
              { label: '气体与粉尘传感器', value: 'sensor' },
              { label: '监控摄像机', value: 'camera' },
              { label: 'NVR / 门禁 / 声光 / 风机PLC / 网关', value: 'actuators' }
            ] as const"
            :key="tab.value"
            type="button"
            class="rounded-lg px-3.5 py-1.5 text-sm font-medium transition"
            :class="
              activeTab === tab.value
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            "
            @click="activeTab = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <el-input
          v-if="activeTab !== 'rk3588'"
          v-model="keyword"
          clearable
          placeholder="搜索设备编号、名称或仓房..."
          :prefix-icon="Search"
          class="w-64"
        />
      </div>

      <!-- Tab 1: RK3588 Edge Computing Nodes (Production-grade UI; offline simulation lives in Demo Toolbox) -->
      <div v-if="activeTab === 'rk3588'" class="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          v-for="node in scopedEdgeNodes"
          :key="node.id"
          class="rounded-xl border p-5 transition"
          :class="
            node.offlineAutonomyMode
              ? 'border-amber-400 bg-amber-50/50'
              : 'border-slate-200 bg-slate-50/60 hover:border-brand-hover'
          "
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-center gap-3">
              <div
                class="flex h-11 w-11 items-center justify-center rounded-xl"
                :class="node.offlineAutonomyMode ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-brand'"
              >
                <el-icon class="text-xl"><Cpu /></el-icon>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-base font-bold text-slate-900">{{ node.name }}</span>
                  <el-tag :type="node.offlineAutonomyMode ? 'warning' : node.status === 'online' ? 'success' : 'danger'" size="small">
                    {{ node.offlineAutonomyMode ? '断网自治缓存中' : DEVICE_STATUS_META[node.status].label }}
                  </el-tag>
                </div>
                <div class="mt-0.5 font-mono text-[13px] text-slate-600">
                  {{ node.code }} · IP {{ node.ip }} · 接入 {{ node.connectedChannels }}/{{ node.maxChannels }} 路
                </div>
              </div>
            </div>

            <el-button link type="primary" @click="openEdgeDrawer(node)">节点详情</el-button>
          </div>

          <div class="mt-4 grid grid-cols-3 gap-3 text-[13px]">
            <div class="rounded-lg border border-slate-200 bg-white p-2.5">
              <div class="flex justify-between text-slate-600">
                <span>CPU</span>
                <strong class="tabular-nums">{{ node.cpuUsage }}%</strong>
              </div>
              <el-progress :percentage="node.cpuUsage" :show-text="false" :stroke-width="6" class="mt-1.5" />
            </div>
            <div class="rounded-lg border border-slate-200 bg-white p-2.5">
              <div class="flex justify-between text-slate-600">
                <span>6TOPS NPU</span>
                <strong class="tabular-nums text-brand">{{ node.npuUsage }}%</strong>
              </div>
              <el-progress :percentage="node.npuUsage" :show-text="false" :stroke-width="6" color="#2563EB" class="mt-1.5" />
            </div>
            <div class="rounded-lg border border-slate-200 bg-white p-2.5">
              <div class="flex justify-between text-slate-600">
                <span>内存 / 温度</span>
                <strong class="tabular-nums">{{ node.memUsage }}% · {{ node.temperature }}℃</strong>
              </div>
              <el-progress :percentage="node.memUsage" :show-text="false" :stroke-width="6" color="#38BDF8" class="mt-1.5" />
            </div>
          </div>

          <!-- Edge Link & Cache Sync Bar -->
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div class="flex items-center gap-3 text-sm">
              <span class="text-slate-600">云边协同状态：</span>
              <span
                class="font-semibold"
                :class="node.offlineAutonomyMode ? 'text-amber-700' : 'text-emerald-600'"
              >
                {{ node.offlineAutonomyMode ? '广域网中断 · 本地自治推理中' : '心跳正常 · 实时同步' }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <span class="text-sm text-slate-600">
                本地缓存告警：
                <strong
                  class="tabular-nums font-mono text-base"
                  :class="node.cachedAlarmCount > 0 ? 'text-risk-high' : 'text-risk-normal'"
                >
                  {{ node.cachedAlarmCount }}
                </strong>
                条
              </span>
              <el-button
                v-if="node.cachedAlarmCount > 0"
                size="small"
                type="primary"
                @click="handleSyncEdgeCache(node)"
              >
                <el-icon class="mr-1"><Upload /></el-icon>
                断点续传同步
              </el-button>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500">
            <span>运行算法：{{ node.algorithms.map((a) => `${a.name} ${a.version}`).join(' / ') }}</span>
            <span class="tabular-nums font-mono">心跳：{{ node.lastHeartbeat }}</span>
          </div>
        </div>
      </div>

      <!-- Tab 2: Gas & Dust Sensors -->
      <div v-else-if="activeTab === 'sensor'" class="mt-4">
        <el-table :data="scopedSensors" stripe class="w-full">
          <el-table-column prop="code" label="传感器编号" width="160">
            <template #default="{ row }">
              <span class="font-mono font-semibold text-brand">{{ row.code }}</span>
            </template>
          </el-table-column>
          <el-table-column label="设备名称与位置" min-width="250">
            <template #default="{ row }">
              <div class="font-semibold text-slate-900">{{ row.name }}</div>
              <div class="text-[13px] text-slate-500">{{ row.zoneName }} · {{ row.installLocation }}</div>
            </template>
          </el-table-column>
          <el-table-column label="实时读数" width="150">
            <template #default="{ row }">
              <span
                class="tabular-nums font-mono text-base font-bold"
                :class="
                  row.status !== 'online'
                    ? 'text-slate-400'
                    : isSensorExceeding(row)
                      ? 'text-risk-critical'
                      : 'text-slate-900'
                "
              >
                {{ row.status === 'offline' ? '离线' : `${row.currentValue} ${row.unit}` }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="标定有效期（强制检定）" width="210">
            <template #default="{ row }">
              <div
                class="tabular-nums text-sm font-medium"
                :class="row.calibrationExpired ? 'font-bold text-risk-critical' : 'text-slate-700'"
              >
                下次标定：{{ row.nextCalibrationDate }}
              </div>
              <el-tag v-if="row.calibrationExpired" type="danger" size="small" class="mt-1">
                <el-icon class="mr-0.5"><Warning /></el-icon>
                超期未标定（阻断开工）
              </el-tag>
              <span v-else class="text-[13px] text-emerald-600">检定有效 · 剩余寿命 {{ row.lifeMonthsRemaining }} 月</span>
            </template>
          </el-table-column>
          <el-table-column label="状态与故障码" width="140">
            <template #default="{ row }">
              <el-tag :type="row.status === 'online' ? 'success' : 'danger'" size="small">
                {{ DEVICE_STATUS_META[row.status as DeviceOnlineStatus].label }}
              </el-tag>
              <div v-if="row.faultCode" class="mt-1 font-mono text-[12px] text-red-600">{{ row.faultCode }}</div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right">
            <template #default="{ row }">
              <div class="flex items-center gap-2">
                <el-button link type="primary" @click="openSensorDrawer(row)">曲线与详情</el-button>
                <el-button
                  v-if="row.calibrationExpired"
                  v-perm="'device:calibrate'"
                  link
                  type="warning"
                  @click="handleCalibrateSensor(row)"
                >
                  校准标定
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Tab 3: Cameras -->
      <div v-else-if="activeTab === 'camera'" class="mt-4">
        <el-table :data="scopedCameras" stripe class="w-full">
          <el-table-column prop="code" label="摄像机编号" width="175">
            <template #default="{ row }">
              <span class="font-mono font-semibold text-brand">{{ row.code }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="摄像机名称" min-width="230" />
          <el-table-column prop="zoneName" label="所属仓房" width="145" />
          <el-table-column prop="edgeNodeId" label="绑定边缘盒" width="120" />
          <el-table-column prop="resolution" label="视频流规格" width="160" />
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 'online' ? 'success' : 'info'" size="small">
                {{ DEVICE_STATUS_META[row.status as DeviceOnlineStatus].label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="AI 推理" width="110">
            <template #default="{ row }">
              <el-switch
                :model-value="row.aiEnabled"
                :disabled="!authStore.hasPerm('device:ai_toggle')"
                @change="(v: string | number | boolean) => platformStore.toggleCameraAi(row.id, Boolean(v))"
              />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button
                link
                type="primary"
                @click="router.push({ path: '/monitor', query: { cameraId: row.id } })"
              >
                <el-icon class="mr-1"><Monitor /></el-icon>
                实时预览
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Tab 4: Actuators -->
      <div v-else class="mt-4 space-y-3">
        <el-radio-group v-model="actuatorFilter">
          <el-radio-button value="all">全部执行与接入设备</el-radio-button>
          <el-radio-button value="fan_plc">风机与 PLC</el-radio-button>
          <el-radio-button value="alarm_beacon">声光报警器</el-radio-button>
          <el-radio-button value="access_control">防爆门禁</el-radio-button>
          <el-radio-button value="nvr">NVR</el-radio-button>
          <el-radio-button value="gateway">物联网网关</el-radio-button>
        </el-radio-group>

        <el-table :data="scopedActuators" stripe class="w-full">
          <el-table-column prop="code" label="设备编号" width="160">
            <template #default="{ row }">
              <span class="font-mono font-semibold text-brand">{{ row.code }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="设备名称" min-width="230" />
          <el-table-column label="设备类别" width="150">
            <template #default="{ row }">{{ actuatorCategoryLabels[row.category] }}</template>
          </el-table-column>
          <el-table-column prop="zoneName" label="安装位置" width="150" />
          <el-table-column prop="protocol" label="通讯协议" width="180" />
          <el-table-column label="实时工作状态" width="210">
            <template #default="{ row }">
              <el-tag :type="row.activeState ? 'success' : 'info'" size="small">{{ row.stateLabel }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="远程控制" width="140" fixed="right">
            <template #default="{ row }">
              <el-button
                v-if="row.category === 'fan_plc' || row.category === 'alarm_beacon' || row.category === 'access_control'"
                v-perm="'device:control'"
                link
                type="primary"
                @click="
                  () => {
                    platformStore.toggleActuatorById(row.id)
                    ElMessage.success(`已远程切换 ${row.name} 状态`)
                  }
                "
              >
                <el-icon class="mr-1"><Refresh /></el-icon>
                远程切换
              </el-button>
              <span v-else class="text-[13px] text-slate-400">自动运行</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- Sensor Detail Drawer -->
    <el-drawer
      v-model="sensorDrawerVisible"
      :title="selectedSensor ? `传感器运行与标定档案 · ${selectedSensor.code}` : '传感器详情'"
      size="580px"
    >
      <div v-if="selectedSensor" class="space-y-5 text-sm">
        <div
          class="flex items-center justify-between rounded-xl border p-4"
          :class="
            selectedSensor.calibrationExpired || isSensorExceeding(selectedSensor)
              ? 'border-red-300 bg-red-50'
              : 'border-emerald-200 bg-emerald-50'
          "
        >
          <div>
            <div class="text-base font-bold text-slate-900">{{ selectedSensor.name }}</div>
            <div class="mt-1 text-slate-600">{{ selectedSensor.zoneName }} · {{ selectedSensor.installLocation }}</div>
          </div>
          <div class="text-right">
            <div class="kpi-number font-mono text-slate-900">
              {{ selectedSensor.status === 'offline' ? '离线' : `${selectedSensor.currentValue} ${selectedSensor.unit}` }}
            </div>
            <div class="text-[13px] text-slate-500">协议：{{ selectedSensor.protocol }}</div>
          </div>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="上次标定日期">{{ selectedSensor.lastCalibrationDate }}</el-descriptions-item>
          <el-descriptions-item label="下次标定日期">
            <span :class="selectedSensor.calibrationExpired ? 'font-bold text-red-600' : ''">
              {{ selectedSensor.nextCalibrationDate }}
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="探头剩余寿命">{{ selectedSensor.lifeMonthsRemaining }} 个月</el-descriptions-item>
          <el-descriptions-item label="故障诊断码">{{ selectedSensor.faultCode || '无故障 (OK)' }}</el-descriptions-item>
          <el-descriptions-item label="预警阈值">{{ selectedSensor.warningThreshold }} {{ selectedSensor.unit }}</el-descriptions-item>
          <el-descriptions-item label="红线报警阈值">
            {{ selectedSensor.lowDangerThreshold ? `< ${selectedSensor.lowDangerThreshold}` : `> ${selectedSensor.dangerThreshold}` }} {{ selectedSensor.unit }}
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="selectedSensor.calibrationExpired">
          <el-button type="warning" class="w-full" @click="handleCalibrateSensor(selectedSensor)">
            录入计量院现场标准气标定合格记录（解除超期阻断）
          </el-button>
        </div>

        <div>
          <div class="mb-2 font-bold text-slate-900">近 8 小时监测趋势曲线</div>
          <EChartBox :option="sensorHistoryOption" height="220px" />
        </div>
      </div>
    </el-drawer>

    <!-- RK3588 Edge Node Detail Drawer -->
    <el-drawer
      v-model="edgeDrawerVisible"
      :title="selectedEdge ? `RK3588 边缘计算节点详情 · ${selectedEdge.code}` : '边缘节点详情'"
      size="560px"
    >
      <div v-if="selectedEdge" class="space-y-4 text-sm">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="节点名称" :span="2">{{ selectedEdge.name }}</el-descriptions-item>
          <el-descriptions-item label="管理 IP">{{ selectedEdge.ip }}</el-descriptions-item>
          <el-descriptions-item label="运行模式">
            {{ selectedEdge.offlineAutonomyMode ? '断网自治缓存中' : '云边协同在线' }}
          </el-descriptions-item>
          <el-descriptions-item label="接入视频路数">{{ selectedEdge.connectedChannels }} / {{ selectedEdge.maxChannels }} 路</el-descriptions-item>
          <el-descriptions-item label="核心温度">{{ selectedEdge.temperature }} ℃</el-descriptions-item>
          <el-descriptions-item label="本地存储占用">{{ selectedEdge.storageUsedPct }}%</el-descriptions-item>
          <el-descriptions-item label="本地缓存告警">{{ selectedEdge.cachedAlarmCount }} 条</el-descriptions-item>
          <el-descriptions-item label="最近心跳时间" :span="2">{{ selectedEdge.lastHeartbeat }}</el-descriptions-item>
        </el-descriptions>

        <div>
          <div class="mb-2 font-bold text-slate-900">已部署 RKNN 边缘视觉与融合算法</div>
          <div class="space-y-2">
            <div
              v-for="alg in selectedEdge.algorithms"
              :key="alg.name"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5"
            >
              <div>
                <div class="font-semibold text-slate-900">{{ alg.name }}</div>
                <div class="font-mono text-[13px] text-slate-500">模型版本：{{ alg.version }}</div>
              </div>
              <el-tag :type="alg.enabled ? 'success' : 'info'" size="small">
                {{ alg.enabled ? 'NPU 运行中' : '已停用' }}
              </el-tag>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
