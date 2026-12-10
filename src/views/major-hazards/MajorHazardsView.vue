<script setup lang="ts">
import {
  Document,
  Download,
  Printer,
  Upload
} from '@element-plus/icons-vue'
import type { EChartsOption } from '@/utils/echarts'
import { ElMessage } from 'element-plus'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EChartBox from '@/components/EChartBox.vue'
import MockVideoPlayer from '@/components/MockVideoPlayer.vue'
import RiskTag from '@/components/RiskTag.vue'
import { RED_LINE_META, REGULATION_MAP } from '@/constants'
import {
  useAlarmStore,
  useAuthStore,
  useDeviceStore,
  useHazardStore,
  usePermitStore
} from '@/stores'
import type { MajorHazardItem, SafetyRedLine } from '@/types'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const hazardStore = useHazardStore()
const deviceStore = useDeviceStore()
const permitStore = usePermitStore()
const alarmStore = useAlarmStore()

const activeRedLine = ref<'all' | SafetyRedLine>('all')
const evidenceVisible = ref(false)
const selectedMajor = ref<MajorHazardItem | null>(null)
const exportingPdf = ref(false)

const scopedMajorHazards = computed(() => {
  if (authStore.currentDepotId === 'all') return hazardStore.majorHazards
  return hazardStore.majorHazards.filter((m) => m.depotId === authStore.currentDepotId)
})

const filteredMajorHazards = computed(() => {
  if (activeRedLine.value === 'all') return scopedMajorHazards.value
  return scopedMajorHazards.value.filter((m) => m.redLine === activeRedLine.value)
})

const redLineSummaryCards = computed(() => {
  const keys: SafetyRedLine[] = [
    'fumigation',
    'confined_space',
    'dust_explosion',
    'high_altitude'
  ]
  return keys.map((key) => {
    const items = scopedMajorHazards.value.filter((m) => m.redLine === key)
    const openCount = items.filter((m) => m.status !== 'closed').length
    return {
      key,
      meta: RED_LINE_META[key],
      total: items.length,
      openCount
    }
  })
})

const evidenceCamera = computed(() =>
  selectedMajor.value?.cameraId
    ? deviceStore.cameras.find((c) => c.id === selectedMajor.value!.cameraId)
    : undefined
)

const evidenceAlarm = computed(() =>
  selectedMajor.value?.linkedAlarmId
    ? alarmStore.getAlarmById(selectedMajor.value.linkedAlarmId)
    : undefined
)

const evidencePermit = computed(() =>
  selectedMajor.value?.permitId
    ? permitStore.getPermitById(selectedMajor.value.permitId)
    : undefined
)

const evidenceRegulation = computed(() =>
  selectedMajor.value ? REGULATION_MAP[selectedMajor.value.regulationId] : undefined
)

const evidenceChartOption = computed<EChartsOption>(() => {
  const snap = selectedMajor.value?.sensorSnapshot || { ph3: 0.02, o2: 20.6, dust: 5.4 }
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 42, right: 20, top: 32, bottom: 24 },
    xAxis: {
      type: 'category',
      data: ['T-30m', 'T-20m', 'T-10m', '事发时刻', '应急联动后', '复查核验']
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: 'O2 (%VOL)',
        type: 'line',
        smooth: true,
        data: [20.5, 20.3, 19.9, snap.o2, 20.4, 20.8],
        lineStyle: { width: 2.5, color: '#2563EB' }
      },
      {
        name: '粉尘 (mg/m³)',
        type: 'line',
        smooth: true,
        data: [8.2, 11.5, 16.8, snap.dust, 12.1, 6.4],
        lineStyle: { width: 2.5, color: '#EAB308' }
      },
      {
        name: 'PH3 (×100 ppm)',
        type: 'line',
        smooth: true,
        data: [2, 4, 8, Math.round(snap.ph3 * 100), 5, 1],
        lineStyle: { width: 2.5, color: '#EF4444' }
      }
    ]
  }
})

function openEvidencePackage(item: MajorHazardItem) {
  selectedMajor.value = item
  evidenceVisible.value = true
}

function handleReportToRegulator(item: MajorHazardItem) {
  hazardStore.reportMajorHazard(item.id, authStore.user?.name || '林建军')
  ElMessage.success(`重大隐患 ${item.code} 已完成省级监管平台加密上报！`)
}

function handlePrintPdf() {
  window.print()
}

function handleMockDownloadPdf() {
  if (!selectedMajor.value) return
  exportingPdf.value = true
  window.setTimeout(() => {
    exportingPdf.value = false
    const filename = `监管证据包_${selectedMajor.value!.code}_${selectedMajor.value!.zoneName}.pdf`
    ElMessage.success(`已生成并导出结构化监管证据包：${filename}（含国密哈希防篡改校验）`)
  }, 800)
}

function getStatusMeta(status: MajorHazardItem['status']) {
  if (status === 'closed') return { label: '已复查销项', type: 'success' as const }
  if (status === 'rectifying') return { label: '整改复查中', type: 'warning' as const }
  return { label: '待整改闭环', type: 'danger' as const }
}

onMounted(() => {
  const qId = typeof route.query.majorId === 'string' ? route.query.majorId : ''
  if (qId) {
    const target = hazardStore.majorHazards.find((m) => m.id === qId)
    if (target) openEvidencePackage(target)
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Four Safety Red Lines Category Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <button
        v-for="card in redLineSummaryCards"
        :key="card.key"
        type="button"
        class="rounded-xl border bg-white p-5 text-left shadow-sm transition"
        :class="
          activeRedLine === card.key
            ? 'border-brand ring-2 ring-brand/20'
            : 'border-admin-border hover:border-brand-hover'
        "
        @click="activeRedLine = activeRedLine === card.key ? 'all' : card.key"
      >
        <div class="flex items-center justify-between">
          <span class="text-base font-bold text-slate-900">{{ card.meta.label }}</span>
          <span
            class="h-3 w-3 rounded-full"
            :style="{ backgroundColor: card.meta.color }"
          />
        </div>
        <div class="mt-3 flex items-baseline gap-4">
          <div>
            <span class="text-sm text-slate-500">建档总数 </span>
            <strong class="kpi-number text-slate-900">{{ card.total }}</strong>
          </div>
          <div>
            <span class="text-sm text-slate-500">未销项 </span>
            <strong
              class="tabular-nums text-2xl font-bold"
              :style="{ color: card.openCount > 0 ? card.meta.color : '#22C55E' }"
            >
              {{ card.openCount }}
            </strong>
          </div>
        </div>
        <div class="mt-2 text-[13px] text-slate-500">{{ card.meta.thresholdHint }}</div>
      </button>
    </div>

    <!-- Regulatory Reference Banner -->
    <div class="rounded-xl border border-blue-200 bg-blue-50/80 px-5 py-3.5 text-sm text-blue-900">
      <strong>强绑定行业监管判定依据：</strong>
      《粮食仓储企业重大事故隐患判定标准（试行）》 · 《粮油储藏 磷化氢环流熏蒸技术规程》 · 《工贸企业有限空间作业安全规定》
    </div>

    <!-- Major Hazards Structured List -->
    <div class="space-y-3.5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <el-button
            :type="activeRedLine === 'all' ? 'primary' : 'default'"
            size="small"
            @click="activeRedLine = 'all'"
          >
            全部重大隐患（{{ scopedMajorHazards.length }}）
          </el-button>
          <span class="text-sm text-slate-500">
            点击上方四大红线卡片可按红线类别筛选
          </span>
        </div>
      </div>

      <div
        v-for="item in filteredMajorHazards"
        :key="item.id"
        class="rounded-xl border border-admin-border bg-white p-5 shadow-sm transition hover:border-brand-hover"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="font-mono text-base font-bold text-brand">{{ item.code }}</span>
              <RiskTag :red-line="item.redLine" />
              <el-tag :type="getStatusMeta(item.status).type">
                {{ getStatusMeta(item.status).label }}
              </el-tag>
              <el-tag :type="item.reportedToRegulator ? 'success' : 'warning'" effect="plain">
                {{ item.reportedToRegulator ? `已上报省局 (${item.reportedAt})` : '待上报监管平台' }}
              </el-tag>
            </div>

            <h3 class="text-lg font-bold text-slate-900">{{ item.title }}</h3>

            <div class="rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-sm text-amber-900">
              <strong>法定判定依据：</strong>{{ item.regulationClause }}
            </div>

            <div class="grid grid-cols-1 gap-2 pt-1 text-sm text-slate-600 md:grid-cols-3">
              <div><strong>粮库与点位：</strong>{{ item.depotName }} · {{ item.zoneName }}</div>
              <div><strong>发生时间：</strong><span class="tabular-nums font-mono">{{ item.occurredAt }}</span></div>
              <div><strong>责任人：</strong>{{ item.responsiblePerson }}</div>
              <div class="md:col-span-2"><strong>触发融合规则：</strong>{{ item.triggerRule }}</div>
              <div>
                <strong>作业票：</strong>
                <el-button
                  v-if="item.permitId"
                  link
                  type="primary"
                  @click="router.push(`/permits/${item.permitId}`)"
                >
                  {{ item.permitCode }}
                </el-button>
                <span v-else class="font-semibold text-red-600">无有效作业票</span>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-4 rounded-lg bg-slate-50 px-3.5 py-2 text-sm text-slate-700">
              <span><strong>涉事人员：</strong>{{ item.personNames.join('、') }}</span>
              <span v-if="item.guardianName"><strong>监护人：</strong>{{ item.guardianName }}</span>
              <span class="tabular-nums font-mono">
                <strong>传感快照：</strong>
                PH3 {{ item.sensorSnapshot.ph3 }}ppm ｜ O2 {{ item.sensorSnapshot.o2 }}% ｜ 粉尘 {{ item.sensorSnapshot.dust }}mg/m³
              </span>
            </div>

            <div class="text-sm text-slate-700">
              <strong>整改复查结论：</strong>{{ item.rectificationConclusion }}
            </div>
          </div>

          <!-- Right Action Column -->
          <div class="flex shrink-0 flex-col gap-2.5">
            <el-button type="primary" @click="openEvidencePackage(item)">
              <el-icon class="mr-1.5"><Document /></el-icon>
              一键生成监管证据包
            </el-button>
            <el-button
              v-if="!item.reportedToRegulator"
              v-perm="'major_hazard:report'"
              type="warning"
              plain
              @click="handleReportToRegulator(item)"
            >
              <el-icon class="mr-1.5"><Upload /></el-icon>
              上报省级监管平台
            </el-button>
            <el-button
              v-if="item.linkedHazardId"
              plain
              @click="router.push({ path: '/hazards', query: { hazardId: item.linkedHazardId } })"
            >
              查看隐患整改流转
            </el-button>
          </div>
        </div>
      </div>

      <el-empty v-if="filteredMajorHazards.length === 0" description="该红线类别下暂无重大隐患档案" />
    </div>

    <!-- Regulatory Evidence Package Preview Modal -->
    <el-dialog
      v-model="evidenceVisible"
      title="粮库重大事故隐患闭环监管证据包（结构化报告预览）"
      width="920px"
      top="3vh"
    >
      <div v-if="selectedMajor" class="evidence-print-area space-y-5 rounded-xl border border-slate-200 bg-white p-6 text-slate-900">
        <!-- Official Header -->
        <div class="border-b-2 border-slate-800 pb-4 text-center">
          <div class="text-sm font-semibold tracking-widest text-brand">
            粮安智控 · 粮食仓储安全生产闭环监管电子存证报告
          </div>
          <h2 class="mt-1.5 text-2xl font-bold text-slate-900">
            重大事故隐患执法核查与整改闭环证据包
          </h2>
          <div class="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 font-mono text-[13px] text-slate-600">
            <span>证据包编号：EVP-{{ selectedMajor.code }}</span>
            <span>涉事粮库：{{ selectedMajor.depotName }}</span>
            <span>存证状态：{{ getStatusMeta(selectedMajor.status).label }}</span>
          </div>
        </div>

        <!-- 1. Overview -->
        <div>
          <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">一、事件概述与责任主体</h3>
          <el-descriptions :column="2" border>
            <el-descriptions-item label="重大隐患名称" :span="2">{{ selectedMajor.title }}</el-descriptions-item>
            <el-descriptions-item label="安全红线类别">{{ RED_LINE_META[selectedMajor.redLine].label }}</el-descriptions-item>
            <el-descriptions-item label="发生时间">{{ selectedMajor.occurredAt }}</el-descriptions-item>
            <el-descriptions-item label="发生仓房/区域">{{ selectedMajor.depotName }} · {{ selectedMajor.zoneName }}</el-descriptions-item>
            <el-descriptions-item label="安全责任人">{{ selectedMajor.responsiblePerson }}</el-descriptions-item>
            <el-descriptions-item label="涉事人员 / 监护人">
              {{ selectedMajor.personNames.join('、') }} / {{ selectedMajor.guardianName || '无监护人' }}
            </el-descriptions-item>
            <el-descriptions-item label="省级监管上报">
              {{ selectedMajor.reportedToRegulator ? `已上报（${selectedMajor.reportedAt}）` : '尚未上报' }}
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <!-- 2. Legal & Policy Basis -->
        <div>
          <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">二、法规判定依据与多模态触发规则</h3>
          <div class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
            <div class="font-bold text-amber-900">{{ selectedMajor.regulationClause }}</div>
            <p v-if="evidenceRegulation" class="mt-1.5 leading-relaxed text-amber-950">
              {{ evidenceRegulation.fullText }}
            </p>
            <div class="mt-2 border-t border-amber-200/80 pt-2 text-slate-700">
              <strong>系统触发规则：</strong>{{ selectedMajor.triggerRule }}
            </div>
          </div>
        </div>

        <!-- 3. Permit & Access Evidence -->
        <div>
          <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">三、电子作业票审批与门禁核验记录</h3>
          <div class="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm space-y-1.5">
            <div>
              <strong>关联作业票：</strong>
              <span v-if="evidencePermit">
                {{ evidencePermit.code }}（{{ evidencePermit.title }}，申请人 {{ evidencePermit.applicantName }}）
              </span>
              <span v-else class="font-semibold text-red-600">
                系统核查无有效作业许可（构成无票违章作业证据）
              </span>
            </div>
            <div><strong>门禁与人员进出核验：</strong>{{ selectedMajor.accessLogSummary }}</div>
          </div>
        </div>

        <!-- 4. Video & Sensor Evidence -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">四、AI 边缘视觉抓拍证据</h3>
            <MockVideoPlayer
              :camera="evidenceCamera"
              :boxes="evidenceAlarm?.boxes || []"
              :sensor-badge="`PH3 ${selectedMajor.sensorSnapshot.ph3} | O2 ${selectedMajor.sensorSnapshot.o2}%`"
              snapshot-mode
              compact
            />
          </div>
          <div>
            <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">五、同期环境传感监测曲线</h3>
            <div class="rounded-lg border border-slate-200 p-2">
              <EChartBox :option="evidenceChartOption" height="190px" />
            </div>
          </div>
        </div>

        <!-- 5. Rectification & Full Timeline -->
        <div>
          <h3 class="mb-2 border-l-4 border-brand pl-2.5 text-base font-bold">六、现场处置、整改复查结论与全过程时间线</h3>
          <div class="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            <strong>闭环复查结论：</strong>{{ selectedMajor.rectificationConclusion }}
          </div>
          <el-timeline>
            <el-timeline-item
              v-for="tl in selectedMajor.timeline"
              :key="tl.id"
              :type="tl.tone === 'danger' ? 'danger' : tl.tone === 'success' ? 'success' : 'primary'"
              :timestamp="tl.time"
            >
              <div class="font-semibold">{{ tl.action }}（{{ tl.actor }}）</div>
              <div class="text-sm text-slate-600">{{ tl.detail }}</div>
            </el-timeline-item>
          </el-timeline>
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-500">支持浏览器直接打印保存 PDF，或模拟一键打包导出</span>
          <div class="flex gap-2.5">
            <el-button @click="evidenceVisible = false">关闭预览</el-button>
            <el-button plain @click="handlePrintPdf">
              <el-icon class="mr-1"><Printer /></el-icon>
              打印 / 另存 PDF
            </el-button>
            <el-button type="primary" :loading="exportingPdf" @click="handleMockDownloadPdf">
              <el-icon class="mr-1"><Download /></el-icon>
              {{ exportingPdf ? '正在生成加密证据包...' : '导出监管证据包 PDF' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>
