<script setup lang="ts">
import { CircleCheckFilled, WarningFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { PERMIT_TYPE_META } from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { PermitType, WorkPermit } from '@/types'
import { generateId, nowDateTime } from '@/utils/format'

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [val: boolean]
  created: [permit: WorkPermit]
}>()

const authStore = useAuthStore()
const platformStore = usePlatformStore()

const activeStep = ref(0)

// 默认落在当前无在控作业票的 3号平房仓未来时段，避免初始态直接冲突；切换到 2号/6号仓或调成结束<=开始即触发实时红字拦截
const form = reactive({
  depotId: 'depot-01',
  zoneId: 'zone-d1-w3',
  type: 'confined_space' as PermitType,
  title: '3号平房仓粮面巡检与通风口清理有限空间作业',
  plannedStart: dayjs().add(30, 'minute').format('YYYY-MM-DD HH:mm'),
  plannedEnd: dayjs().add(4, 'hour').format('YYYY-MM-DD HH:mm'),
  description: '进入仓房开展粮面结块清理与通风口滤网检查，全过程实行专职监护与气体联锁监测。',
  workerIds: ['per-001', 'per-009'] as string[],
  guardianId: 'per-005',
  riskIdentifications: ['有限空间局部缺氧窒息风险', '磷化氢残气中毒风险', '监护人离岗应急响应延误风险'],
  measures: [
    { id: 'm1', text: '落实“先通风、再检测、后作业”，强制机械通风不少于 30 分钟', checked: true, mandatory: true },
    { id: 'm2', text: '仓口配置便携式四合一气体检测仪、救援三脚架与正压呼吸器', checked: true, mandatory: true },
    { id: 'm3', text: '专职监护人全程在仓门监护区值守，严禁擅离职守', checked: true, mandatory: true }
  ],
  dustCleaningConfirmed: true,
  explosionProofToolsConfirmed: true
})

const selectedDepot = computed(
  () => platformStore.getDepotById(form.depotId) || platformStore.depots[0]
)

const selectedZone = computed(
  () => selectedDepot.value.zones.find((z) => z.id === form.zoneId) || selectedDepot.value.zones[0]
)

const depotPersonnel = computed(() =>
  platformStore.personnel.filter((p) => p.depotId === form.depotId)
)

const zoneSensors = computed(() => platformStore.getSensorsByZone(form.zoneId))
const zoneCameras = computed(() => platformStore.getCamerasByZone(form.zoneId))

const validationResult = computed(() =>
  platformStore.validatePermitRules({
    type: form.type,
    depotId: form.depotId,
    zoneId: form.zoneId,
    guardianId: form.guardianId,
    workerIds: form.workerIds,
    plannedStart: form.plannedStart,
    plannedEnd: form.plannedEnd,
    dustCleaningConfirmed: form.dustCleaningConfirmed,
    explosionProofToolsConfirmed: form.explosionProofToolsConfirmed
  })
)

const permitTypeOptions = Object.entries(PERMIT_TYPE_META).map(([value, meta]) => ({
  value: value as PermitType,
  label: meta.label
}))

const riskOptions = [
  '有限空间局部缺氧窒息风险',
  '磷化氢残气中毒风险',
  '粮食粉尘云爆炸风险',
  '高处临边坠落及高空坠物风险',
  '监护人离岗应急响应延误风险',
  '交叉作业空间冲突与机械伤害风险'
]

watch(
  () => form.depotId,
  (nextId) => {
    const dep = platformStore.getDepotById(nextId)
    if (dep && dep.zones.length) {
      form.zoneId = dep.zones[0].id
    }
  }
)

function getPersonCertTag(personId: string) {
  const p = platformStore.getPersonById(personId)
  if (!p) return { text: '未知', type: 'info' as const }
  if (p.blacklisted) return { text: '黑名单禁止', type: 'danger' as const }
  if (p.certificates.some((c) => c.status === 'expired')) return { text: '证书已过期(拦截)', type: 'danger' as const }
  if (p.certificates.some((c) => c.status === 'expiring')) return { text: '证书临期', type: 'warning' as const }
  return { text: '持证有效', type: 'success' as const }
}

function handleNext() {
  if (activeStep.value < 5) activeStep.value += 1
}

function handlePrev() {
  if (activeStep.value > 0) activeStep.value -= 1
}

function handleSubmit() {
  if (!validationResult.value.valid) {
    ElMessage.error('存在安全红线或时间冲突阻断项，严禁提交作业票！请根据红字提示修正。')
    return
  }
  const allMandatoryChecked = form.measures.every((m) => !m.mandatory || m.checked)
  if (!allMandatoryChecked) {
    ElMessage.error('请确认勾选全部强制安全措施。')
    return
  }

  const time = nowDateTime()
  const redLine = PERMIT_TYPE_META[form.type].redLine
  const guardian = platformStore.getPersonById(form.guardianId)
  const workers = form.workerIds
    .map((id) => platformStore.getPersonById(id)?.name || '')
    .filter(Boolean)

  const newPermit: WorkPermit = {
    id: generateId('prm'),
    code: `YD-${form.type.slice(0, 2).toUpperCase()}-${dayjs().format('YYYYMMDD')}-${String(platformStore.permits.length + 1).padStart(3, '0')}`,
    title: form.title,
    type: form.type,
    redLine,
    depotId: form.depotId,
    zoneId: form.zoneId,
    zoneName: selectedZone.value.name,
    status: 'pending_approval',
    riskLevel: redLine === 'fumigation' || redLine === 'confined_space' ? 'critical' : 'high',
    applicantId: authStore.user?.id || 'usr-safety',
    applicantName: authStore.user?.name || '林建军',
    guardianId: form.guardianId,
    guardianName: guardian?.name || '孙志刚',
    workerIds: [...form.workerIds],
    workerNames: workers,
    plannedStart: form.plannedStart,
    plannedEnd: form.plannedEnd,
    description: form.description,
    riskIdentifications: [...form.riskIdentifications],
    safetyMeasures: form.measures.map((m) => ({ ...m })),
    dustCleaningConfirmed: form.dustCleaningConfirmed,
    explosionProofToolsConfirmed: form.explosionProofToolsConfirmed,
    preStartChecks: [],
    mobileState: {
      guardianFaceVerified: false,
      gasDetectorReported: false,
      preShiftSigned: false
    },
    approvals: [
      {
        id: generateId('ap'),
        stepName: '安全科复核',
        approverName: '林建军',
        approverRole: '专职安全员',
        status: 'pending'
      },
      {
        id: generateId('ap'),
        stepName: '库领导终审',
        approverName: '赵国强',
        approverRole: '库主任',
        status: 'pending'
      }
    ],
    logs: [
      {
        id: generateId('lg'),
        time,
        actor: authStore.user?.name || '林建军',
        role: authStore.user?.roleName || '安全员',
        action: '提交电子作业票申请',
        detail: '已通过时间区间、同仓房时段冲突、人员资质、气体环境与交叉空间预检，待分级审批',
        tone: 'info'
      }
    ],
    cameraIds: zoneCameras.value.map((c) => c.id),
    sensorIds: zoneSensors.value.map((s) => s.id),
    conflictWarnings: [],
    photoStages: { before: [], during: [], after: [] }
  }

  platformStore.createPermit(newPermit)
  platformStore.refreshPreStartChecks(newPermit.id)
  ElMessage.success(`电子作业票 ${newPermit.code} 已提交分级审批！`)
  activeStep.value = 0
  emit('created', newPermit)
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="新建危险作业电子许可票（6步联锁向导）"
    width="860px"
    destroy-on-close
    @close="emit('update:modelValue', false)"
  >
    <el-steps :active="activeStep" finish-status="success" align-center class="mb-6">
      <el-step title="基本信息" />
      <el-step title="人员资质" />
      <el-step title="风险冲突" />
      <el-step title="安全措施" />
      <el-step title="环境设备" />
      <el-step title="确认提交" />
    </el-steps>

    <!-- 实时安全红线与时段冲突阻断横幅 -->
    <div
      v-if="validationResult.blockers.length"
      class="mb-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700"
    >
      <div class="flex items-center gap-2 font-bold">
        <el-icon class="text-base"><WarningFilled /></el-icon>
        <span>安全联锁与冲突校验拦截（{{ validationResult.blockers.length }} 项未通过，禁止提交）</span>
      </div>
      <ul class="mt-1.5 list-disc space-y-1 pl-5">
        <li v-for="b in validationResult.blockers" :key="b">{{ b }}</li>
      </ul>
    </div>

    <!-- Step 1: 基本信息与时间区间校验 -->
    <div v-if="activeStep === 0" class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">所属粮库</label>
        <el-select v-model="form.depotId" class="w-full">
          <el-option v-for="d in platformStore.depots" :key="d.id" :label="d.name" :value="d.id" />
        </el-select>
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">作业仓房 / 区域</label>
        <el-select v-model="form.zoneId" class="w-full">
          <el-option
            v-for="z in selectedDepot.zones"
            :key="z.id"
            :label="`${z.name}（${z.code}${z.isDustExplosionZone ? ' · 粉尘涉爆区' : ''}）`"
            :value="z.id"
          />
        </el-select>
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">危险作业类型</label>
        <el-select v-model="form.type" class="w-full">
          <el-option
            v-for="opt in permitTypeOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">作业票标题</label>
        <el-input v-model="form.title" placeholder="请输入作业内容摘要" />
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">计划开始时间</label>
        <el-date-picker
          v-model="form.plannedStart"
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DD HH:mm"
          placeholder="选择计划开始时间"
          style="width: 100%"
        />
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">计划结束时间（须晚于开始时间）</label>
        <el-date-picker
          v-model="form.plannedEnd"
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DD HH:mm"
          placeholder="选择计划结束时间"
          style="width: 100%"
        />
      </div>
      <div class="md:col-span-2">
        <label class="mb-1.5 block text-sm font-medium text-slate-700">作业内容与工艺说明</label>
        <el-input v-model="form.description" type="textarea" :rows="3" />
      </div>
    </div>

    <!-- Step 2: 人员与资质校验 -->
    <div v-else-if="activeStep === 1" class="space-y-4">
      <div class="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800">
        系统自动联动人员资质库：选人时实时核验特种作业证有效期与集团安全黑名单，不合规人员自动拦截禁止提交。
      </div>
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">作业人员（可多选）</label>
          <el-select v-model="form.workerIds" multiple class="w-full" placeholder="请选择作业人员">
            <el-option
              v-for="p in depotPersonnel"
              :key="p.id"
              :label="`${p.name} · ${p.roleTitle} (${getPersonCertTag(p.id).text})`"
              :value="p.id"
            />
          </el-select>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">专职监护人（必选）</label>
          <el-select v-model="form.guardianId" clearable class="w-full" placeholder="必须指定专职监护人">
            <el-option
              v-for="p in depotPersonnel"
              :key="p.id"
              :label="`${p.name} · ${p.roleTitle}`"
              :value="p.id"
            />
          </el-select>
        </div>
      </div>

      <div class="space-y-2">
        <div class="text-sm font-semibold text-slate-700">已选作业人员实时资质核验结果</div>
        <div
          v-for="wid in form.workerIds"
          :key="wid"
          class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
        >
          <span>{{ platformStore.getPersonById(wid)?.name }}（{{ platformStore.getPersonById(wid)?.company }}）</span>
          <el-tag :type="getPersonCertTag(wid).type">{{ getPersonCertTag(wid).text }}</el-tag>
        </div>
      </div>
    </div>

    <!-- Step 3: 风险辨识与空间冲突 -->
    <div v-else-if="activeStep === 2" class="space-y-4">
      <div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
        系统已实时启用交叉作业空间冲突与同仓房时段重叠检测（相邻仓熏蒸禁止动火、仓顶高处作业禁止下方出仓、同仓房禁止重叠作业）。
      </div>
      <div>
        <div class="mb-2 text-sm font-semibold text-slate-700">勾选本次作业辨识出的主要安全风险</div>
        <el-checkbox-group v-model="form.riskIdentifications" class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <el-checkbox v-for="r in riskOptions" :key="r" :value="r">{{ r }}</el-checkbox>
        </el-checkbox-group>
      </div>
    </div>

    <!-- Step 4: 安全措施 -->
    <div v-else-if="activeStep === 3" class="space-y-4">
      <div class="space-y-2.5">
        <div
          v-for="m in form.measures"
          :key="m.id"
          class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <el-checkbox v-model="m.checked">{{ m.text }}</el-checkbox>
          <el-tag size="small" type="danger" effect="plain">强制</el-tag>
        </div>
      </div>

      <div
        v-if="selectedZone.isDustExplosionZone && (form.type === 'hot_work' || form.type === 'maintenance')"
        class="rounded-xl border border-amber-300 bg-amber-50 p-4"
      >
        <div class="font-bold text-amber-900">粉尘涉爆区强制专项确认（{{ selectedZone.name }}）</div>
        <div class="mt-2.5 space-y-2">
          <div>
            <el-checkbox v-model="form.dustCleaningConfirmed">
              已彻底清扫作业点及周边 10 米范围内全部积尘（厚度 &lt; 1mm）
            </el-checkbox>
          </div>
          <div>
            <el-checkbox v-model="form.explosionProofToolsConfirmed">
              已落实防爆无火花工具配置并确认脉冲除尘系统正常联锁运行
            </el-checkbox>
          </div>
        </div>
      </div>
    </div>

    <!-- Step 5: 环境与设备条件 -->
    <div v-else-if="activeStep === 4" class="space-y-4">
      <div class="text-sm font-semibold text-slate-700">
        实时读取【{{ selectedZone.name }}】物联网传感器与 AI 监控通道状态
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          v-for="sen in zoneSensors"
          :key="sen.id"
          class="rounded-xl border p-4"
          :class="
            sen.calibrationExpired ||
            sen.status !== 'online' ||
            (sen.sensorType === 'O2' && sen.currentValue < 19.5) ||
            (sen.sensorType === 'PH3' && sen.currentValue > 0.2) ||
            (sen.sensorType === 'DUST' && sen.currentValue > 20)
              ? 'border-red-300 bg-red-50'
              : 'border-emerald-200 bg-emerald-50'
          "
        >
          <div class="flex items-center justify-between text-sm font-semibold">
            <span>{{ sen.name }}</span>
            <el-tag :type="sen.calibrationExpired ? 'danger' : 'success'" size="small">
              {{ sen.calibrationExpired ? '标定超期' : '标定有效' }}
            </el-tag>
          </div>
          <div class="tabular-nums mt-2 font-mono text-2xl font-bold text-slate-900">
            {{ sen.status === 'offline' ? '离线' : `${sen.currentValue} ${sen.unit}` }}
          </div>
          <div class="mt-1 text-[13px] text-slate-600">
            下次标定：{{ sen.nextCalibrationDate }} · 协议：{{ sen.protocol }}
          </div>
        </div>

        <div
          v-for="cam in zoneCameras"
          :key="cam.id"
          class="rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div class="flex items-center justify-between text-sm font-semibold">
            <span>{{ cam.name }}</span>
            <el-tag :type="cam.status === 'online' ? 'success' : 'danger'" size="small">
              {{ cam.status === 'online' ? '在线 · AI监护' : '离线' }}
            </el-tag>
          </div>
          <div class="mt-2 font-mono text-sm text-slate-600">{{ cam.code }} · {{ cam.resolution }}</div>
        </div>
      </div>
    </div>

    <!-- Step 6: 确认提交 -->
    <div v-else class="space-y-4">
      <div
        v-if="validationResult.valid"
        class="flex items-center gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-800"
      >
        <el-icon class="text-xl text-risk-normal"><CircleCheckFilled /></el-icon>
        <span class="font-semibold">全部安全红线预检（时间区间、同仓时段冲突、人员资质、气体传感、交叉空间）已通过，可提交分级审批！</span>
      </div>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="作业标题" :span="2">{{ form.title }}</el-descriptions-item>
        <el-descriptions-item label="作业类型">{{ PERMIT_TYPE_META[form.type].label }}</el-descriptions-item>
        <el-descriptions-item label="作业区域">{{ selectedZone.name }}</el-descriptions-item>
        <el-descriptions-item label="专职监护人">
          {{ platformStore.getPersonById(form.guardianId)?.name || '未指定' }}
        </el-descriptions-item>
        <el-descriptions-item label="作业人员">
          {{ form.workerIds.map((id) => platformStore.getPersonById(id)?.name).join('、') }}
        </el-descriptions-item>
        <el-descriptions-item label="计划时段" :span="2">
          {{ form.plannedStart }} 至 {{ form.plannedEnd }}
        </el-descriptions-item>
      </el-descriptions>
    </div>

    <template #footer>
      <div class="flex items-center justify-between">
        <el-button @click="emit('update:modelValue', false)">取消</el-button>
        <div class="flex gap-2.5">
          <el-button v-if="activeStep > 0" @click="handlePrev">上一步</el-button>
          <el-button v-if="activeStep < 5" type="primary" @click="handleNext">下一步</el-button>
          <el-button
            v-else
            type="primary"
            :disabled="!validationResult.valid"
            @click="handleSubmit"
          >
            提交分级审批
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
