<script setup lang="ts">
import { Camera, Check, Clock, Plus, Search, Stamp, User } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import RiskTag from '@/components/RiskTag.vue'
import { HAZARD_SOURCE_META, HAZARD_STATUS_META, RED_LINE_META } from '@/constants'
import { useAuthStore, useDeviceStore, useHazardStore, usePersonnelStore } from '@/stores'
import type { HazardItem, HazardSource, HazardStatus, RiskLevel, SafetyRedLine } from '@/types'
import { nowDateTime } from '@/utils/format'
import { relDate } from '@/utils/timeBase'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const deviceStore = useDeviceStore()
const hazardStore = useHazardStore()
const personnelStore = usePersonnelStore()

const activeTab = ref<'all' | 'tasks' | 'pending_review' | 'overdue' | 'closed' | 'supervised'>('all')
const sourceFilter = ref<'' | HazardSource>('')
const redLineFilter = ref<'' | SafetyRedLine>('')
const keyword = ref('')

// Dialogs & Drawer state
const addDialogVisible = ref(false)
const assignDialogVisible = ref(false)
const rectifyDialogVisible = ref(false)
const extensionDialogVisible = ref(false)
const reviewDialogVisible = ref(false)
const detailDrawerVisible = ref(false)
const currentHazard = ref<HazardItem | null>(null)

const newForm = reactive({
  depotId: 'depot-01',
  zoneId: 'zone-d1-w1',
  title: '',
  description: '',
  source: 'manual_inspection' as HazardSource,
  redLine: 'confined_space' as SafetyRedLine,
  level: 'high' as RiskLevel,
  isMajor: false,
  deadline: `${relDate(3)} 18:00`
})

const assignForm = reactive({ assigneeName: '张伟明', deadline: `${relDate(2)} 18:00` })
const rectifyForm = reactive({
  note: '已按整改方案彻底消除隐患，现场门禁联锁、设备防护与警示标识均已复核达标。',
  photos: ['整改完成后现场复核实景照_01.jpg', '班组验收签字确认单_02.jpg']
})
const extensionForm = reactive({
  newDeadline: `${relDate(6)} 18:00`,
  reason: '需等待防爆备件到货及计量检定机构现场校准，期间已采取停工警戒管控措施。'
})
const reviewForm = reactive({
  approved: true,
  comment: '经现场核验各项整改措施落实到位、佐证材料齐全，符合安全红线标准，同意复查通过并销项归档。'
})

const scopedHazards = computed(() => {
  if (authStore.currentDepotId === 'all') return hazardStore.hazards
  return hazardStore.hazards.filter((h) => h.depotId === authStore.currentDepotId)
})

const filteredHazards = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopedHazards.value.filter((h) => {
    if (activeTab.value === 'tasks' && h.status !== 'pending_assign' && h.status !== 'in_rectification') return false
    if (activeTab.value === 'pending_review' && h.status !== 'pending_review') return false
    if (activeTab.value === 'overdue' && h.status !== 'overdue') return false
    if (activeTab.value === 'closed' && h.status !== 'closed') return false
    if (activeTab.value === 'supervised' && !h.isSupervised) return false
    if (sourceFilter.value && h.source !== sourceFilter.value) return false
    if (redLineFilter.value && h.redLine !== redLineFilter.value) return false
    if (
      kw &&
      !h.title.toLowerCase().includes(kw) &&
      !h.code.toLowerCase().includes(kw) &&
      !h.zoneName.toLowerCase().includes(kw)
    ) {
      return false
    }
    return true
  })
})

const metrics = computed(() => hazardStore.getUnifiedMetrics(authStore.currentDepotId))

const kpiCards = computed(() => {
  const h = metrics.value.hazards
  const scope = metrics.value.scopeLabel
  return [
    { label: '隐患台账总数', value: String(h.total), foot: `${scope} · 全量台账`, color: '#2563EB' },
    { label: '整改任务中', value: String(h.pendingOrRectifying), foot: `${scope} · 待办整改`, color: '#3B82F6' },
    { label: '待复查验收', value: String(h.pendingReview), foot: `${scope} · 复查待办`, color: '#F97316' },
    { label: '超期未改', value: String(h.overdue), foot: `${scope} · 超期预警`, color: '#EF4444' },
    { label: '挂牌督办', value: String(h.supervisedOpen), foot: `${scope} · 未销项督办`, color: '#DC2626' },
    { label: '闭环销项率', value: `${h.closureRate}%`, foot: `已销项 ${h.closed}/${h.total}`, color: '#22C55E' }
  ]
})

const newFormZones = computed(
  () => deviceStore.getDepotById(newForm.depotId)?.zones || []
)

function submitAddHazard() {
  if (!newForm.title.trim()) {
    ElMessage.warning('请填写隐患标题')
    return
  }
  const zone = deviceStore.getZoneById(newForm.zoneId)
  hazardStore.addManualHazard({
    title: newForm.title.trim(),
    description: newForm.description.trim() || newForm.title.trim(),
    source: newForm.source,
    level: newForm.level,
    redLine: newForm.redLine,
    status: newForm.isMajor ? 'supervised' : 'pending_assign',
    isMajor: newForm.isMajor,
    isSupervised: newForm.isMajor,
    depotId: newForm.depotId,
    zoneId: newForm.zoneId,
    zoneName: zone?.name || '1号平房仓',
    discoveredAt: nowDateTime(),
    deadline: newForm.deadline,
    reviewerName: authStore.user?.name || '林建军'
  })
  addDialogVisible.value = false
  newForm.title = ''
  newForm.description = ''
  ElMessage.success('已新增隐患并入账，可立即指派整改责任人')
}

function openDetail(row: HazardItem) {
  currentHazard.value = row
  detailDrawerVisible.value = true
}

function openAssign(row: HazardItem) {
  currentHazard.value = row
  assignForm.assigneeName = row.assigneeName || '张伟明'
  assignForm.deadline = row.deadline || `${relDate(2)} 18:00`
  assignDialogVisible.value = true
}

function submitAssign() {
  if (!currentHazard.value) return
  hazardStore.assignHazard(
    currentHazard.value.id,
    assignForm.assigneeName,
    assignForm.deadline,
    authStore.user?.name || '林建军'
  )
  assignDialogVisible.value = false
  ElMessage.success(`已指派整改责任人：${assignForm.assigneeName}`)
}

function openRectify(row: HazardItem) {
  currentHazard.value = row
  rectifyDialogVisible.value = true
}

function addMockPhoto() {
  rectifyForm.photos.push(`现场整改佐证照片_0${rectifyForm.photos.length + 1}.jpg`)
  ElMessage.info('已模拟上传现场整改照片')
}

function submitRectify() {
  if (!currentHazard.value) return
  hazardStore.submitRectification(
    currentHazard.value.id,
    rectifyForm.note,
    [...rectifyForm.photos],
    currentHazard.value.assigneeName || authStore.user?.name || '张伟明'
  )
  rectifyDialogVisible.value = false
  ElMessage.success('整改报告与照片已提交，进入待复查验收阶段')
}

function openExtension(row: HazardItem) {
  currentHazard.value = row
  extensionDialogVisible.value = true
}

function submitExtension() {
  if (!currentHazard.value) return
  hazardStore.requestExtension(
    currentHazard.value.id,
    extensionForm.newDeadline,
    extensionForm.reason,
    authStore.user?.name || '林建军'
  )
  extensionDialogVisible.value = false
  ElMessage.success(`延期申请已批准，新限期为 ${extensionForm.newDeadline}`)
}

function openReview(row: HazardItem) {
  currentHazard.value = row
  reviewForm.approved = true
  reviewDialogVisible.value = true
}

function submitReview() {
  if (!currentHazard.value) return
  hazardStore.reviewHazard(
    currentHazard.value.id,
    reviewForm.approved,
    reviewForm.comment,
    authStore.user?.name || '林建军'
  )
  reviewDialogVisible.value = false
  ElMessage.success(
    reviewForm.approved
      ? '复查通过并完成销项归档！'
      : '复查未通过，已退回责任人重新整改'
  )
}

function handleToggleSupervision(row: HazardItem) {
  hazardStore.toggleSupervision(row.id, authStore.user?.name || '周明华')
  ElMessage.info(row.isSupervised ? '已升级为挂牌督办隐患' : '已解除挂牌督办')
}

async function handleSupervisorHazardAction(row: HazardItem, action: 'interview' | 'return') {
  const title = action === 'interview' ? '下发隐患整改约谈通知' : '监管退回重改'
  try {
    const { value } = await ElMessageBox.prompt(
      `请填写针对隐患 ${row.code} 的「${title}」说明`,
      title,
      {
        confirmButtonText: '确认下发',
        cancelButtonText: '取消',
        inputPlaceholder: '例如：整改措施不够彻底，退回重新制定防爆除尘治理方案并限期复查'
      }
    )
    hazardStore.executeSupervisionAction(
      'hazard',
      row.id,
      action,
      value?.trim() || `${title}：责令库区限期整改闭环`,
      `${authStore.user?.name || '周明华'} (${authStore.user?.username || 'supervisor'})`
    )
    ElMessage.success(`已执行「${title}」`)
  } catch {
    // cancelled
  }
}

onMounted(() => {
  const qId = typeof route.query.hazardId === 'string' ? route.query.hazardId : ''
  if (qId) {
    const target = hazardStore.hazards.find((h) => h.id === qId)
    if (target) keyword.value = target.code
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Top 6 KPI Strip -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <div
        v-for="k in kpiCards"
        :key="k.label"
        class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm"
      >
        <div class="text-sm font-medium text-slate-600">{{ k.label }}</div>
        <div class="kpi-number mt-2" :style="{ color: k.color }">{{ k.value }}</div>
        <div class="mt-1 text-[12px] text-slate-400">口径：{{ k.foot }}</div>
      </div>
    </div>

    <!-- Main Hazard Governance Card -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <!-- View Tabs + Primary Actions -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="tab in [
              { label: '隐患台账', value: 'all' },
              { label: '整改任务', value: 'tasks' },
              { label: '待复查', value: 'pending_review' },
              { label: '超期隐患', value: 'overdue' },
              { label: '已销项', value: 'closed' },
              { label: '挂牌督办', value: 'supervised' }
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

        <div class="flex flex-wrap items-center gap-2.5">
          <el-button v-perm="'hazard:create'" type="primary" @click="addDialogVisible = true">
            <el-icon class="mr-1"><Plus /></el-icon>
            新增隐患登记
          </el-button>
          <el-button type="danger" plain @click="router.push('/major-hazards')">
            <el-icon class="mr-1"><Stamp /></el-icon>
            重大隐患与证据包
          </el-button>
        </div>
      </div>

      <!-- Multi-dimensional Filters -->
      <div class="mt-4 flex flex-wrap items-center gap-2.5">
        <el-input
          v-model="keyword"
          clearable
          placeholder="搜索隐患编号、标题或仓房..."
          :prefix-icon="Search"
          class="w-64"
        />
        <el-select v-model="sourceFilter" clearable placeholder="全部隐患来源（5类）" class="w-48">
          <el-option
            v-for="(label, key) in HAZARD_SOURCE_META"
            :key="key"
            :label="label"
            :value="key"
          />
        </el-select>
        <el-select v-model="redLineFilter" clearable placeholder="全部四大红线" class="w-44">
          <el-option
            v-for="(meta, key) in RED_LINE_META"
            :key="key"
            :label="meta.shortLabel"
            :value="key"
          />
        </el-select>
      </div>

      <!-- Table -->
      <el-table :data="filteredHazards" stripe class="mt-4 w-full" empty-text="暂无符合条件的隐患记录">
        <el-table-column prop="code" label="隐患编号" width="175">
          <template #default="{ row }">
            <div class="cursor-pointer font-mono font-semibold text-brand hover:underline" @click="openDetail(row)">
              {{ row.code }}
            </div>
            <div class="mt-1 flex flex-wrap gap-1">
              <el-tag v-if="row.isMajor" size="small" type="danger">重大</el-tag>
              <el-tag v-if="row.isSupervised" size="small" type="warning">督办</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="隐患描述与来源" min-width="300">
          <template #default="{ row }">
            <div class="cursor-pointer font-semibold text-slate-900 hover:text-brand" @click="openDetail(row)">
              {{ row.title }}
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <RiskTag :red-line="row.redLine" />
              <span class="text-[13px] text-slate-500">
                {{ HAZARD_SOURCE_META[row.source as HazardSource] }} · {{ row.zoneName }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="责任人与限期" width="180">
          <template #default="{ row }">
            <div class="text-sm font-medium text-slate-800">{{ row.assigneeName || '待指派' }}</div>
            <div
              class="tabular-nums text-[13px]"
              :class="row.status === 'overdue' ? 'font-semibold text-risk-critical' : 'text-slate-500'"
            >
              限期 {{ row.deadline }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <span
              class="inline-flex rounded px-2.5 py-0.5 text-[13px] font-semibold"
              :style="{
                color: HAZARD_STATUS_META[row.status as HazardStatus].color,
                backgroundColor: `${HAZARD_STATUS_META[row.status as HazardStatus].color}1A`
              }"
            >
              {{ HAZARD_STATUS_META[row.status as HazardStatus].label }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="治理操作" width="320" fixed="right">
          <template #default="{ row }">
            <div class="flex flex-wrap items-center gap-2">
              <el-button link @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'pending_assign' || row.status === 'supervised' || row.status === 'overdue'"
                v-perm="'hazard:assign'"
                link
                type="primary"
                @click="openAssign(row)"
              >
                <el-icon class="mr-0.5"><User /></el-icon>
                指派
              </el-button>
              <el-button
                v-if="row.status === 'in_rectification' || row.status === 'supervised' || row.status === 'overdue'"
                v-perm="'hazard:rectify'"
                link
                type="warning"
                @click="openRectify(row)"
              >
                <el-icon class="mr-0.5"><Camera /></el-icon>
                提交整改
              </el-button>
              <el-button
                v-if="row.status === 'in_rectification' || row.status === 'overdue'"
                v-perm="'hazard:extend'"
                link
                @click="openExtension(row)"
              >
                <el-icon class="mr-0.5"><Clock /></el-icon>
                延期
              </el-button>
              <el-button
                v-if="row.status === 'pending_review'"
                v-perm="'hazard:review'"
                link
                type="success"
                @click="openReview(row)"
              >
                <el-icon class="mr-0.5"><Check /></el-icon>
                复查销项
              </el-button>
              <el-button
                v-if="row.status !== 'closed'"
                v-perm="'supervision:supervise'"
                link
                type="danger"
                @click="handleToggleSupervision(row)"
              >
                {{ row.isSupervised ? '解督' : '督办' }}
              </el-button>
              <el-button
                v-if="row.status !== 'closed'"
                v-perm="'supervision:interview'"
                link
                type="warning"
                @click="handleSupervisorHazardAction(row, 'interview')"
              >
                约谈
              </el-button>
              <el-button
                v-if="row.status === 'pending_review' || row.status === 'closed'"
                v-perm="'supervision:return'"
                link
                type="danger"
                @click="handleSupervisorHazardAction(row, 'return')"
              >
                退回
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- Hazard Detail Drawer -->
    <el-drawer
      v-model="detailDrawerVisible"
      :title="currentHazard ? `隐患闭环详情 · ${currentHazard.code}` : '隐患详情'"
      size="600px"
    >
      <div v-if="currentHazard" class="space-y-4 text-sm">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div class="flex flex-wrap items-center gap-2">
            <RiskTag :red-line="currentHazard.redLine" />
            <RiskTag :level="currentHazard.level" />
            <el-tag v-if="currentHazard.isMajor" type="danger">重大隐患</el-tag>
            <el-tag v-if="currentHazard.isSupervised" type="warning">挂牌督办</el-tag>
          </div>
          <div class="mt-2 text-base font-bold text-slate-900">{{ currentHazard.title }}</div>
          <p class="mt-1.5 text-slate-700">{{ currentHazard.description }}</p>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="隐患来源">{{ HAZARD_SOURCE_META[currentHazard.source] }}</el-descriptions-item>
          <el-descriptions-item label="发生仓房">{{ currentHazard.zoneName }}</el-descriptions-item>
          <el-descriptions-item label="整改责任人">{{ currentHazard.assigneeName || '待指派' }}</el-descriptions-item>
          <el-descriptions-item label="整改期限">{{ currentHazard.deadline }}</el-descriptions-item>
          <el-descriptions-item label="发现时间">{{ currentHazard.discoveredAt }}</el-descriptions-item>
          <el-descriptions-item label="当前状态">{{ HAZARD_STATUS_META[currentHazard.status].label }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="currentHazard.rectificationNote" class="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div class="font-bold text-emerald-900">整改落实说明与佐证照片</div>
          <p class="mt-1 text-emerald-800">{{ currentHazard.rectificationNote }}</p>
          <div v-if="currentHazard.rectificationPhotos.length" class="mt-2 flex flex-wrap gap-2">
            <el-tag v-for="ph in currentHazard.rectificationPhotos" :key="ph" type="success" effect="plain">
              {{ ph }}
            </el-tag>
          </div>
        </div>

        <div v-if="currentHazard.reviewComment" class="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <div class="font-bold text-blue-900">复查验收结论</div>
          <p class="mt-1 text-blue-800">{{ currentHazard.reviewComment }}</p>
        </div>

        <div>
          <div class="mb-2 font-bold text-slate-900">治理流转时间轴</div>
          <el-timeline>
            <el-timeline-item
              v-for="tl in currentHazard.timeline"
              :key="tl.id"
              :type="tl.tone === 'danger' ? 'danger' : tl.tone === 'success' ? 'success' : 'primary'"
              :timestamp="tl.time"
            >
              <div class="font-semibold">{{ tl.action }}（{{ tl.actor }}）</div>
              <div class="text-slate-600">{{ tl.detail }}</div>
            </el-timeline-item>
          </el-timeline>
        </div>
      </div>
    </el-drawer>

    <!-- Add Manual Hazard Dialog -->
    <el-dialog v-model="addDialogVisible" title="新增隐患排查登记" width="600px">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-sm font-medium">所属粮库</label>
          <el-select v-model="newForm.depotId" class="w-full">
            <el-option v-for="d in deviceStore.depots" :key="d.id" :label="d.name" :value="d.id" />
          </el-select>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">仓房 / 区域</label>
          <el-select v-model="newForm.zoneId" class="w-full">
            <el-option v-for="z in newFormZones" :key="z.id" :label="z.name" :value="z.id" />
          </el-select>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">隐患来源</label>
          <el-select v-model="newForm.source" class="w-full">
            <el-option v-for="(lbl, key) in HAZARD_SOURCE_META" :key="key" :label="lbl" :value="key" />
          </el-select>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">所属安全红线</label>
          <el-select v-model="newForm.redLine" class="w-full">
            <el-option v-for="(meta, key) in RED_LINE_META" :key="key" :label="meta.shortLabel" :value="key" />
          </el-select>
        </div>
        <div class="md:col-span-2">
          <label class="mb-1.5 block text-sm font-medium">隐患标题</label>
          <el-input v-model="newForm.title" placeholder="例如：3号平房仓排风口防鼠网破损及警示牌缺失" />
        </div>
        <div class="md:col-span-2">
          <label class="mb-1.5 block text-sm font-medium">详细问题描述</label>
          <el-input v-model="newForm.description" type="textarea" :rows="3" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">整改期限</label>
          <el-input v-model="newForm.deadline" />
        </div>
        <div class="flex items-end pb-1">
          <el-checkbox v-model="newForm.isMajor">直接定性为重大隐患并挂牌督办</el-checkbox>
        </div>
      </div>
      <template #footer>
        <el-button @click="addDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAddHazard">保存并登记</el-button>
      </template>
    </el-dialog>

    <!-- Assign Dialog -->
    <el-dialog v-model="assignDialogVisible" title="指派隐患整改责任人" width="480px">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-sm font-medium">整改责任人</label>
          <el-select v-model="assignForm.assigneeName" class="w-full">
            <el-option
              v-for="p in personnelStore.personnel.slice(0, 14)"
              :key="p.id"
              :label="`${p.name}（${p.department}）`"
              :value="p.name"
            />
          </el-select>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">要求完成期限</label>
          <el-input v-model="assignForm.deadline" />
        </div>
      </div>
      <template #footer>
        <el-button @click="assignDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAssign">确认指派</el-button>
      </template>
    </el-dialog>

    <!-- Rectification Upload Dialog -->
    <el-dialog v-model="rectifyDialogVisible" title="提交隐患整改结果与佐证图片" width="540px">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-sm font-medium">整改落实说明</label>
          <el-input v-model="rectifyForm.note" type="textarea" :rows="3" />
        </div>
        <div>
          <div class="mb-2 flex items-center justify-between">
            <label class="text-sm font-medium">整改佐证图片（模拟上传）</label>
            <el-button size="small" type="primary" plain @click="addMockPhoto">
              + 模拟添加整改现场照
            </el-button>
          </div>
          <div class="space-y-1.5">
            <div
              v-for="(ph, i) in rectifyForm.photos"
              :key="i"
              class="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            >
              <span>{{ ph }}</span>
              <el-tag size="small" type="success">已上传</el-tag>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="rectifyDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRectify">提交待复查</el-button>
      </template>
    </el-dialog>

    <!-- Extension Request Dialog -->
    <el-dialog v-model="extensionDialogVisible" title="申请隐患整改延期" width="500px">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-sm font-medium">申请延期至</label>
          <el-input v-model="extensionForm.newDeadline" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">延期原因与临时防控措施</label>
          <el-input v-model="extensionForm.reason" type="textarea" :rows="3" />
        </div>
      </div>
      <template #footer>
        <el-button @click="extensionDialogVisible = false">取消</el-button>
        <el-button type="warning" @click="submitExtension">批准延期</el-button>
      </template>
    </el-dialog>

    <!-- Review & Close Dialog -->
    <el-dialog v-model="reviewDialogVisible" title="隐患整改复查验收与销项" width="520px">
      <div class="space-y-4">
        <div v-if="currentHazard?.rectificationNote" class="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          <div class="font-semibold">整改说明：</div>
          <div class="mt-1">{{ currentHazard.rectificationNote }}</div>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">复查结论</label>
          <el-radio-group v-model="reviewForm.approved">
            <el-radio :value="true">复查通过并销项归档</el-radio>
            <el-radio :value="false">复查不合格退回重改</el-radio>
          </el-radio-group>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">复查意见</label>
          <el-input v-model="reviewForm.comment" type="textarea" :rows="3" />
        </div>
      </div>
      <template #footer>
        <el-button @click="reviewDialogVisible = false">取消</el-button>
        <el-button type="success" @click="submitReview">确认提交复查结论</el-button>
      </template>
    </el-dialog>
  </div>
</template>
