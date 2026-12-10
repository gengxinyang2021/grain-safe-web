<script setup lang="ts">
import {
  ArrowLeft,
  CircleCheckFilled,
  CircleCloseFilled,
  Iphone,
  Refresh,
  VideoPlay,
  WindPower
} from '@element-plus/icons-vue'
import type { EChartsOption } from '@/utils/echarts'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EChartBox from '@/components/EChartBox.vue'
import MobileVerifierDrawer from '@/components/MobileVerifierDrawer.vue'
import MockVideoPlayer from '@/components/MockVideoPlayer.vue'
import RiskTag from '@/components/RiskTag.vue'
import { PERMIT_STATUS_META, PERMIT_TYPE_META } from '@/constants'
import { useAlarmStore, useAuthStore, useDeviceStore, usePermitStore } from '@/stores'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const deviceStore = useDeviceStore()
const permitStore = usePermitStore()
const alarmStore = useAlarmStore()

const mobileDrawerOpen = ref(false)
const ventilating = ref(false)
const calibrating = ref(false)

const permitId = computed(() => String(route.params.id || 'prm-002'))
const permit = computed(() => permitStore.getPermitById(permitId.value))

const zoneSensors = computed(() =>
  permit.value ? deviceStore.getSensorsByZone(permit.value.zoneId) : []
)

const zoneCameras = computed(() =>
  permit.value ? deviceStore.getCamerasByZone(permit.value.zoneId) : []
)

const linkedAlarms = computed(() =>
  permit.value
    ? alarmStore.alarms.filter((a) => a.permitId === permit.value!.id || a.zoneId === permit.value!.zoneId)
    : []
)

const allChecksPassed = computed(() =>
  permit.value
    ? permit.value.preStartChecks.length > 0 && permit.value.preStartChecks.every((c) => c.passed)
    : false
)

const failedChecks = computed(() =>
  permit.value ? permit.value.preStartChecks.filter((c) => !c.passed) : []
)

const hasO2Failure = computed(() =>
  failedChecks.value.some((c) => c.key === 'o2_safe')
)

const hasCalibrationFailure = computed(() =>
  failedChecks.value.some((c) => c.key === 'sensor_calibrated')
)

const hasDustFailure = computed(() =>
  failedChecks.value.some((c) => c.key === 'dust_safe')
)

const hasMobilePending = computed(() =>
  failedChecks.value.some((c) => c.key === 'guardian_present' || c.key === 'emergency_gear')
)

function handleApprovePermit() {
  if (!permit.value) return
  permitStore.updatePermitStatus(
    permit.value.id,
    'pending_verify',
    authStore.user?.name || '赵国强',
    '分级审批全部通过，已进入开工前 9 项条件硬联锁核验'
  )
  permitStore.refreshPreStartChecks(permit.value.id)
  ElMessage.success('审批通过！请核查下方 9 项开工条件（可打开右上角“模拟现场移动端”完成监护人刷脸与签字）')
}

function handleSimulateVentilation() {
  if (!permit.value) return
  ventilating.value = true
  ElMessage.info(`正在远程下发指令启动 ${permit.value.zoneName} 大功率轴流通风机...`)
  window.setTimeout(() => {
    deviceStore.simulateVentilationForZone(permit.value!.zoneId)
    ventilating.value = false
    ElMessage.success('轴流风机强排通风完成！O2 氧气浓度已动态恢复至 20.6 %VOL，请点击「重新核验」确认！')
  }, 1100)
}

function handleSimulateDustFan() {
  if (!permit.value) return
  ventilating.value = true
  window.setTimeout(() => {
    deviceStore.simulateDustSuppressionForZone(permit.value!.zoneId)
    ventilating.value = false
    ElMessage.success('脉冲袋式除尘风机已启动，粉尘浓度降至 9.2 mg/m³，请点击「重新核验」！')
  }, 900)
}

function handleSimulateCalibration() {
  if (!permit.value) return
  calibrating.value = true
  window.setTimeout(() => {
    zoneSensors.value.forEach((s) => {
      if (s.calibrationExpired) deviceStore.calibrateSensor(s.id)
    })
    calibrating.value = false
    permitStore.refreshPreStartChecks(permit.value!.id)
    ElMessage.success('计量标准气现场校准完成，传感器标定有效期已更新并自动刷新核验状态！')
  }, 900)
}

function handleRecheck() {
  if (!permit.value) return
  permitStore.refreshPreStartChecks(permit.value.id)
  if (allChecksPassed.value) {
    ElMessage.success('重新核验完成：9 项开工条件全部达标（全绿），已解锁「允许开工」！')
  } else {
    ElMessage.warning(`重新核验完成：仍有 ${failedChecks.value.length} 项未通过，禁止开工`)
  }
}

function handleAllowStart() {
  if (!permit.value || !allChecksPassed.value) return
  permitStore.updatePermitStatus(
    permit.value.id,
    'in_progress',
    authStore.user?.name || '林建军',
    '9 项开工条件全部核验通过，正式允许开工并启动 AI 与传感全程实时监护'
  )
  deviceStore.setZoneStatus(permit.value.zoneId, 'working')
  ElMessage.success(`作业票 ${permit.value.code} 已正式开工！`)
}

function handleLifecycleAction(nextStatus: 'paused' | 'in_progress' | 'finished' | 'closed', label: string) {
  if (!permit.value) return
  permitStore.updatePermitStatus(
    permit.value.id,
    nextStatus,
    authStore.user?.name || '林建军',
    `执行「${label}」操作`
  )
  ElMessage.success(`已执行：${label}`)
}

async function handleSupervisorPermitAction(action: 'interview' | 'return') {
  if (!permit.value) return
  const title = action === 'interview' ? '下发省级监管约谈通知' : '省级监管退回重审'
  try {
    const { value } = await ElMessageBox.prompt(
      action === 'interview'
        ? '请输入约谈事由（将记入作业票审计日志并推送至库区责任人）'
        : '请输入监管退回重审原因（退回后该作业票将变更为已驳回状态）',
      title,
      {
        confirmButtonText: '确认下发',
        cancelButtonText: '取消',
        inputPlaceholder: '例如：现场核验记录不完整，责令重新评估有限空间风险并约谈安全负责人'
      }
    )
    permitStore.executeSupervisionAction(
      'permit',
      permit.value.id,
      action,
      value?.trim() || `${title}：请库区按四大红线标准限期整改复报`,
      `${authStore.user?.name || '周明华'} (${authStore.user?.username || 'supervisor'})`
    )
    ElMessage.success(`已执行「${title}」并写入审计日志`)
  } catch {
    // cancelled
  }
}

const sensorChartOption = computed<EChartsOption>(() => {
  const sList = zoneSensors.value
  const times = sList[0]?.history.map((h) => h.time) || ['08:00', '10:00', '12:00', '14:00', '15:00']
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 44, right: 20, top: 34, bottom: 26 },
    xAxis: { type: 'category', data: times, boundaryGap: false },
    yAxis: { type: 'value' },
    series: sList.map((s) => ({
      name: `${s.sensorType} (${s.unit})`,
      type: 'line',
      smooth: true,
      data: s.history.map((p) => p.value),
      lineStyle: { width: 2.5 },
      areaStyle: { opacity: 0.14 }
    }))
  }
})

onMounted(() => {
  if (permit.value) {
    permitStore.refreshPreStartChecks(permit.value.id)
  }
})
</script>

<template>
  <div v-if="permit" class="space-y-4">
    <!-- Top Detail Header Bar -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <el-button link @click="router.push('/permits')">
              <el-icon class="mr-1"><ArrowLeft /></el-icon>
              返回列表
            </el-button>
            <span class="font-mono text-base font-bold text-brand">{{ permit.code }}</span>
            <span
              class="rounded-md px-2.5 py-0.5 text-sm font-semibold"
              :style="{
                color: PERMIT_STATUS_META[permit.status].color,
                backgroundColor: `${PERMIT_STATUS_META[permit.status].color}1A`
              }"
            >
              {{ PERMIT_STATUS_META[permit.status].label }}
            </span>
            <RiskTag :red-line="permit.redLine" />
          </div>
          <h1 class="text-xl font-bold text-slate-900">{{ permit.title }}</h1>
          <div class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
            <span>作业类型：<strong>{{ PERMIT_TYPE_META[permit.type].label }}</strong></span>
            <span>作业区域：<strong>{{ permit.zoneName }}</strong></span>
            <span>专职监护人：<strong>{{ permit.guardianName }}</strong></span>
            <span>计划时段：{{ permit.plannedStart }} ~ {{ permit.plannedEnd }}</span>
          </div>
        </div>

        <!-- Right Quick Action Buttons (v-perm RBAC gated) -->
        <div class="flex flex-wrap items-center gap-2.5">
          <el-button v-perm="'permit:mobile_verify'" type="primary" plain @click="mobileDrawerOpen = true">
            <el-icon class="mr-1.5"><Iphone /></el-icon>
            模拟现场移动端
          </el-button>
          <el-button
            v-if="permit.status === 'pending_approval'"
            v-perm="'permit:approve'"
            type="success"
            @click="handleApprovePermit"
          >
            审批通过（进入开工核验）
          </el-button>
          <el-button
            v-if="permit.status === 'in_progress'"
            v-perm="'permit:lifecycle'"
            type="warning"
            @click="handleLifecycleAction('paused', '暂停作业')"
          >
            暂停作业
          </el-button>
          <el-button
            v-if="permit.status === 'paused'"
            v-perm="'permit:lifecycle'"
            type="primary"
            @click="handleLifecycleAction('in_progress', '恢复作业')"
          >
            恢复作业
          </el-button>
          <el-button
            v-if="permit.status === 'in_progress' || permit.status === 'paused' || permit.status === 'overdue'"
            v-perm="'permit:lifecycle'"
            type="success"
            plain
            @click="handleLifecycleAction('finished', '结束作业')"
          >
            结束作业
          </el-button>
          <el-button
            v-if="permit.status === 'finished'"
            v-perm="'permit:lifecycle'"
            type="info"
            @click="handleLifecycleAction('closed', '关闭归档')"
          >
            关闭归档
          </el-button>

          <!-- 省局监管员专属操作 -->
          <el-button
            v-perm="'supervision:interview'"
            type="warning"
            plain
            @click="handleSupervisorPermitAction('interview')"
          >
            下发监管约谈
          </el-button>
          <el-button
            v-perm="'supervision:return'"
            type="danger"
            plain
            @click="handleSupervisorPermitAction('return')"
          >
            监管退回重审
          </el-button>
        </div>
      </div>

      <div
        v-if="authStore.isSupervisor"
        class="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900"
      >
        <strong>省局安全监管员视角（库端操作只读）：</strong>当前已隐藏库区审批、开工、风机控制与现场核验等写操作入口，仅保留省级“监管约谈、监管退回重审”权限。
      </div>
    </div>

    <!-- 9-Item Pre-Start Hard Interlock Verification Panel -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 class="text-lg font-bold text-slate-900">开工条件硬联锁核验面板（9 项全绿方可开工）</h2>
          <p class="mt-0.5 text-sm text-slate-600">
            实时联动人员特种资质库、移动现场刷脸打卡、PH3/O2/粉尘在线传感器、标定周期与 AI 监控通道状态
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <el-button
            v-if="hasO2Failure"
            v-perm="'device:control'"
            type="warning"
            :loading="ventilating"
            @click="handleSimulateVentilation"
          >
            <el-icon class="mr-1.5"><WindPower /></el-icon>
            {{ ventilating ? '轴流风机强排通风中...' : '模拟开启轴流风机通风' }}
          </el-button>
          <el-button
            v-if="hasDustFailure"
            v-perm="'device:control'"
            type="warning"
            :loading="ventilating"
            @click="handleSimulateDustFan"
          >
            <el-icon class="mr-1.5"><WindPower /></el-icon>
            模拟开启除尘风机降尘
          </el-button>
          <el-button
            v-if="hasCalibrationFailure"
            v-perm="'device:calibrate'"
            type="warning"
            plain
            :loading="calibrating"
            @click="handleSimulateCalibration"
          >
            模拟现场标准气标定复检
          </el-button>
          <el-button
            v-if="hasMobilePending"
            v-perm="'permit:mobile_verify'"
            type="primary"
            plain
            @click="mobileDrawerOpen = true"
          >
            <el-icon class="mr-1"><Iphone /></el-icon>
            去移动端刷脸/签字
          </el-button>
          <el-button plain @click="handleRecheck">
            <el-icon class="mr-1"><Refresh /></el-icon>
            重新核验
          </el-button>
          <el-button
            v-if="permit.status === 'pending_verify'"
            v-perm="'permit:start'"
            type="success"
            :disabled="!allChecksPassed"
            @click="handleAllowStart"
          >
            <el-icon class="mr-1"><VideoPlay /></el-icon>
            允许开工
          </el-button>
        </div>
      </div>

      <!-- Red Blocker Summary Bar -->
      <div
        v-if="!allChecksPassed"
        class="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        <div class="font-bold">
          开工已阻断：当前有 {{ failedChecks.length }} 项条件未达标，“允许开工”按钮已自动禁用！
        </div>
        <ul class="mt-1 list-disc space-y-0.5 pl-5">
          <li v-for="fc in failedChecks" :key="fc.key">
            <strong>{{ fc.label }}</strong>：{{ fc.reason || fc.valueText }}
          </li>
        </ul>
      </div>

      <!-- 9 Verification Items Grid -->
      <div class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div
          v-for="item in permit.preStartChecks"
          :key="item.key"
          class="flex items-start justify-between gap-3 rounded-xl border p-3.5"
          :class="
            item.passed
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-red-300 bg-red-50'
          "
        >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 text-sm font-bold" :class="item.passed ? 'text-emerald-900' : 'text-red-800'">
              <el-icon class="text-base" :class="item.passed ? 'text-risk-normal' : 'text-risk-critical'">
                <CircleCheckFilled v-if="item.passed" />
                <CircleCloseFilled v-else />
              </el-icon>
              <span>{{ item.label }}</span>
            </div>
            <div class="mt-1 text-sm" :class="item.passed ? 'text-emerald-700' : 'text-red-700 font-medium'">
              {{ item.valueText }}
            </div>
            <div v-if="!item.passed && item.reason" class="mt-1 text-[13px] text-red-600">
              {{ item.reason }}
            </div>
          </div>
          <el-tag :type="item.passed ? 'success' : 'danger'" size="small" class="shrink-0">
            {{ item.passed ? '通过' : '阻断' }}
          </el-tag>
        </div>
      </div>
    </div>

    <!-- Lower Two-Column Details -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <!-- Left 7 Cols: Info, Measures, Approvals & Logs -->
      <div class="space-y-4 xl:col-span-7">
        <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
          <h3 class="mb-3 text-base font-bold text-slate-900">作业要素与安全措施落实</h3>
          <el-descriptions :column="2" border>
            <el-descriptions-item label="申请人">{{ permit.applicantName }}</el-descriptions-item>
            <el-descriptions-item label="专职监护人">{{ permit.guardianName }}</el-descriptions-item>
            <el-descriptions-item label="作业人员" :span="2">{{ permit.workerNames.join('、') }}</el-descriptions-item>
            <el-descriptions-item label="作业描述" :span="2">{{ permit.description }}</el-descriptions-item>
            <el-descriptions-item label="辨识风险" :span="2">
              <div class="flex flex-wrap gap-1.5">
                <el-tag v-for="r in permit.riskIdentifications" :key="r" type="warning" effect="plain">
                  {{ r }}
                </el-tag>
              </div>
            </el-descriptions-item>
          </el-descriptions>

          <div class="mt-4 space-y-2">
            <div class="text-sm font-semibold text-slate-700">现场安全措施检查项</div>
            <div
              v-for="m in permit.safetyMeasures"
              :key="m.id"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
            >
              <span>{{ m.text }}</span>
              <el-tag :type="m.checked ? 'success' : 'danger'" size="small">
                {{ m.checked ? '已落实' : '未确认' }}
              </el-tag>
            </div>
          </div>
        </div>

        <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
          <h3 class="mb-3 text-base font-bold text-slate-900">分级审批与全过程操作日志</h3>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <div class="mb-2 text-sm font-semibold text-slate-600">分级审批时间轴</div>
              <el-timeline>
                <el-timeline-item
                  v-for="ap in permit.approvals"
                  :key="ap.id"
                  :type="ap.status === 'approved' ? 'success' : ap.status === 'rejected' ? 'danger' : 'primary'"
                  :timestamp="ap.time || '待处理'"
                >
                  <div class="font-semibold text-slate-800">{{ ap.stepName }} · {{ ap.approverName }}</div>
                  <div class="text-sm text-slate-600">{{ ap.comment || '等待审批签批' }}</div>
                </el-timeline-item>
              </el-timeline>
            </div>
            <div>
              <div class="mb-2 text-sm font-semibold text-slate-600">现场核验与联锁日志</div>
              <el-timeline v-if="permit.logs.length">
                <el-timeline-item
                  v-for="lg in permit.logs"
                  :key="lg.id"
                  :type="lg.tone === 'danger' ? 'danger' : lg.tone === 'success' ? 'success' : 'primary'"
                  :timestamp="lg.time"
                >
                  <div class="font-semibold text-slate-800">{{ lg.action }}（{{ lg.actor }}）</div>
                  <div class="text-sm text-slate-600">{{ lg.detail }}</div>
                </el-timeline-item>
              </el-timeline>
              <el-empty v-else description="暂无操作日志" :image-size="48" />
            </div>
          </div>
        </div>
      </div>

      <!-- Right 5 Cols: Video AI Feed, Live Gas Curve & Photos -->
      <div class="space-y-4 xl:col-span-5">
        <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
          <div class="mb-3 flex items-center justify-between">
            <h3 class="text-base font-bold text-slate-900">关联视频与 AI 实时监护</h3>
            <el-button
              v-if="zoneCameras.length"
              link
              type="primary"
              @click="router.push({ path: '/monitor', query: { cameraId: zoneCameras[0].id } })"
            >
              跳转大屏监控
            </el-button>
          </div>
          <MockVideoPlayer v-if="zoneCameras.length" :camera="zoneCameras[0]" />
          <el-empty v-else description="该区域暂无关联摄像机" :image-size="48" />
        </div>

        <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
          <h3 class="mb-2 text-base font-bold text-slate-900">仓房气体 / 粉尘实时监测曲线</h3>
          <EChartBox v-if="zoneSensors.length" :option="sensorChartOption" height="210px" />
          <el-empty v-else description="该区域无固定式气体传感器" :image-size="48" />
        </div>

        <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
          <h3 class="mb-3 text-base font-bold text-slate-900">作业前/中/后留证与异常告警</h3>
          <div class="space-y-2 text-sm">
            <div class="rounded-lg bg-slate-50 p-3">
              <div class="font-semibold text-slate-700">作业前核验留证</div>
              <div class="mt-1 text-slate-600">
                {{ permit.photoStages.before.join('；') || '待移动端拍照上传' }}
              </div>
            </div>
            <div class="rounded-lg bg-slate-50 p-3">
              <div class="font-semibold text-slate-700">移动端实时状态</div>
              <div class="mt-1 text-slate-600">
                监护人刷脸：{{ permit.mobileState.guardianFaceVerified ? '已通过' : '未打卡' }} ｜
                便携气体上报：{{ permit.mobileState.gasDetectorReported ? '已回传' : '未上报' }} ｜
                班前签字：{{ permit.mobileState.preShiftSigned ? '已签字' : '未签字' }}
              </div>
            </div>
            <div v-if="linkedAlarms.length" class="rounded-lg border border-red-200 bg-red-50 p-3">
              <div class="font-semibold text-red-700">关联异常事件（{{ linkedAlarms.length }}）</div>
              <div
                v-for="a in linkedAlarms.slice(0, 2)"
                :key="a.id"
                class="mt-1 cursor-pointer text-red-600 underline"
                @click="router.push({ path: '/alarms', query: { alarmId: a.id } })"
              >
                {{ a.code }} · {{ a.title }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile Site Verifier Simulator Drawer -->
    <MobileVerifierDrawer v-model="mobileDrawerOpen" :permit-id="permit.id" />
  </div>

  <div v-else class="rounded-xl border border-admin-border bg-white p-12 text-center shadow-sm">
    <el-empty description="未找到对应的电子作业票记录">
      <el-button type="primary" @click="router.push('/permits')">返回作业票列表</el-button>
    </el-empty>
  </div>
</template>
