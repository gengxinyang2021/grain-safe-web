<script setup lang="ts">
import { Plus, Search, UserFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  useAlarmStore,
  useAuthStore,
  usePermitStore,
  usePersonnelStore
} from '@/stores'
import type { Personnel } from '@/types'
import { generateId } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const personnelStore = usePersonnelStore()
const permitStore = usePermitStore()
const alarmStore = useAlarmStore()

type PersonnelTab =
  | 'employees'
  | 'contractors_people'
  | 'contractor_companies'
  | 'certificates'
  | 'trainings'
  | 'pre_shift'
  | 'face_lib'
  | 'blacklist'

const activeTab = ref<PersonnelTab>('employees')
const keyword = ref('')
const certStatusFilter = ref<'' | 'valid' | 'expiring' | 'expired'>('')

const detailDrawerVisible = ref(false)
const selectedPersonId = ref<string | null>(null)
const meetingDialogVisible = ref(false)
const meetingForm = reactive({
  topic: '3号/4号平房仓有限空间通风测氧与监护履职班前交底',
  zoneName: '3号、4号平房仓',
  hostName: '林建军',
  attendeeCount: 8
})

const scopedPersonnel = computed(() => {
  if (authStore.currentDepotId === 'all') return personnelStore.personnel
  return personnelStore.personnel.filter((p) => p.depotId === authStore.currentDepotId)
})

const filteredPeople = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopedPersonnel.value.filter((p) => {
    if (activeTab.value === 'employees' && p.type !== 'employee') return false
    if (activeTab.value === 'contractors_people' && p.type !== 'contractor') return false
    if (activeTab.value === 'blacklist' && !p.blacklisted) return false
    if (
      kw &&
      !p.name.toLowerCase().includes(kw) &&
      !p.employeeNo.toLowerCase().includes(kw) &&
      !p.company.toLowerCase().includes(kw) &&
      !p.department.toLowerCase().includes(kw)
    ) {
      return false
    }
    return true
  })
})

const allCertificates = computed(() => {
  const rows: {
    personId: string
    personName: string
    employeeNo: string
    company: string
    certId: string
    certName: string
    certCode: string
    issuer: string
    expireDate: string
    status: 'valid' | 'expiring' | 'expired'
  }[] = []
  scopedPersonnel.value.forEach((p) => {
    p.certificates.forEach((c) => {
      if (certStatusFilter.value && c.status !== certStatusFilter.value) return
      const kw = keyword.value.trim().toLowerCase()
      if (
        kw &&
        !p.name.toLowerCase().includes(kw) &&
        !c.name.toLowerCase().includes(kw) &&
        !c.code.toLowerCase().includes(kw)
      ) {
        return
      }
      rows.push({
        personId: p.id,
        personName: p.name,
        employeeNo: p.employeeNo,
        company: p.company,
        certId: c.id,
        certName: c.name,
        certCode: c.code,
        issuer: c.issuer,
        expireDate: c.expireDate,
        status: c.status
      })
    })
  })
  return rows.sort((a, b) => {
    const order = { expired: 0, expiring: 1, valid: 2 }
    return order[a.status] - order[b.status]
  })
})

const allTrainings = computed(() => {
  const list: {
    personId: string
    personName: string
    company: string
    title: string
    date: string
    hours: number
    score: number
    passed: boolean
    trainer: string
  }[] = []
  scopedPersonnel.value.forEach((p) => {
    p.trainings.forEach((t) => {
      list.push({
        personId: p.id,
        personName: p.name,
        company: p.company,
        ...t
      })
    })
  })
  return list
})

const trainingMissingPeople = computed(() =>
  scopedPersonnel.value.filter((p) => p.trainingMissing)
)

const selectedPerson = computed<Personnel | null>(() =>
  selectedPersonId.value ? personnelStore.getPersonById(selectedPersonId.value) ?? null : null
)

const personHistoryPermits = computed(() => {
  if (!selectedPerson.value) return []
  const pid = selectedPerson.value.id
  return permitStore.permits.filter(
    (p) => p.workerIds.includes(pid) || p.guardianId === pid || p.applicantId === pid
  )
})

const personViolations = computed(() => {
  if (!selectedPerson.value) return []
  const pname = selectedPerson.value.name
  return alarmStore.alarms.filter((a) => a.personNames.includes(pname))
})

const kpiCards = computed(() => [
  { label: '在册人员总数', value: scopedPersonnel.value.length, color: '#2563EB' },
  {
    label: '特种证书已过期',
    value: scopedPersonnel.value.filter((p) => p.certificates.some((c) => c.status === 'expired')).length,
    color: '#EF4444'
  },
  {
    label: '证书即将过期',
    value: scopedPersonnel.value.filter((p) => p.certificates.some((c) => c.status === 'expiring')).length,
    color: '#F97316'
  },
  {
    label: '年度培训缺失',
    value: trainingMissingPeople.value.length,
    color: '#EAB308'
  },
  {
    label: '安全黑名单',
    value: scopedPersonnel.value.filter((p) => p.blacklisted).length,
    color: '#DC2626'
  }
])

const tabs: { label: string; value: PersonnelTab }[] = [
  { label: '员工档案', value: 'employees' },
  { label: '外包人员', value: 'contractors_people' },
  { label: '外包单位', value: 'contractor_companies' },
  { label: '证书管理', value: 'certificates' },
  { label: '培训记录', value: 'trainings' },
  { label: '班前会', value: 'pre_shift' },
  { label: '人脸库', value: 'face_lib' },
  { label: '黑名单', value: 'blacklist' }
]

function openPersonDrawer(person: Personnel) {
  selectedPersonId.value = person.id
  detailDrawerVisible.value = true
}

function getCertSummaryTag(person: Personnel) {
  if (person.certificates.some((c) => c.status === 'expired')) {
    return { text: '证书已过期', type: 'danger' as const }
  }
  if (person.certificates.some((c) => c.status === 'expiring')) {
    return { text: '证书临期预警', type: 'warning' as const }
  }
  return { text: '资质正常', type: 'success' as const }
}

function handleRenewCert(personId: string, certId: string, personName: string) {
  personnelStore.renewCertificate(personId, certId)
  ElMessage.success(`已完成 ${personName} 特种证书复审换证，有效期顺延至 2029-11-30`)
}

function handleEnrollFace(person: Personnel) {
  personnelStore.enrollFace(person.id)
  ElMessage.success(`已完成 ${person.name} 人脸生物特征采集并同步至仓门防爆闸机`)
}

function handleToggleBlacklist(person: Personnel) {
  personnelStore.toggleBlacklist(person.id)
  ElMessage.warning(
    person.blacklisted
      ? `已将 ${person.name} 列入集团安全黑名单（作业许可将自动拦截）`
      : `已将 ${person.name} 移出安全黑名单`
  )
}

function handleCreateMeeting() {
  if (!meetingForm.topic.trim()) return
  personnelStore.addPreShiftMeeting({
    id: generateId('psm'),
    depotId: authStore.currentDepotId === 'all' ? 'depot-01' : authStore.currentDepotId,
    date: dayjs().format('YYYY-MM-DD HH:mm'),
    topic: meetingForm.topic.trim(),
    hostName: meetingForm.hostName,
    zoneName: meetingForm.zoneName,
    attendeeCount: meetingForm.attendeeCount,
    signedCount: meetingForm.attendeeCount,
    status: 'completed'
  })
  meetingDialogVisible.value = false
  ElMessage.success('班前安全交底记录已登记归档')
}

onMounted(() => {
  if (typeof route.query.keyword === 'string' && route.query.keyword) {
    keyword.value = route.query.keyword
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Top KPI Strip -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-5">
      <div
        v-for="k in kpiCards"
        :key="k.label"
        class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm"
      >
        <div class="text-sm font-medium text-slate-600">{{ k.label }}</div>
        <div class="kpi-number mt-2" :style="{ color: k.color }">{{ k.value }}</div>
      </div>
    </div>

    <!-- Main Tabbed Content Card -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="t in tabs"
            :key="t.value"
            type="button"
            class="rounded-lg px-3.5 py-1.5 text-sm font-medium transition"
            :class="
              activeTab === t.value
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            "
            @click="activeTab = t.value"
          >
            {{ t.label }}
          </button>
        </div>

        <div class="flex items-center gap-2.5">
          <el-input
            v-model="keyword"
            clearable
            placeholder="搜索姓名、工号、单位或证书..."
            :prefix-icon="Search"
            class="w-64"
          />
          <el-button
            v-if="activeTab === 'pre_shift'"
            type="primary"
            @click="meetingDialogVisible = true"
          >
            <el-icon class="mr-1"><Plus /></el-icon>
            登记班前交底
          </el-button>
        </div>
      </div>

      <!-- 1, 2, 8: Employees / Contractors / Blacklist People Table -->
      <div v-if="activeTab === 'employees' || activeTab === 'contractors_people' || activeTab === 'blacklist'" class="mt-4">
        <el-table :data="filteredPeople" stripe class="w-full" empty-text="暂无人员档案">
          <el-table-column prop="employeeNo" label="工号" width="120">
            <template #default="{ row }">
              <span class="font-mono font-semibold text-brand">{{ row.employeeNo }}</span>
            </template>
          </el-table-column>
          <el-table-column label="姓名与岗位" min-width="180">
            <template #default="{ row }">
              <div class="flex items-center gap-2">
                <span class="cursor-pointer font-semibold text-slate-900 hover:text-brand" @click="openPersonDrawer(row)">
                  {{ row.name }}
                </span>
                <el-tag v-if="row.blacklisted" size="small" type="danger">黑名单</el-tag>
              </div>
              <div class="text-[13px] text-slate-500">{{ row.roleTitle }} · {{ row.department }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="company" label="所属单位" min-width="190" />
          <el-table-column label="资质与培训预警" width="220">
            <template #default="{ row }">
              <div class="flex flex-wrap gap-1.5">
                <el-tag :type="getCertSummaryTag(row).type" size="small">
                  {{ getCertSummaryTag(row).text }}
                </el-tag>
                <el-tag v-if="row.trainingMissing" type="warning" size="small" effect="plain">
                  年度培训缺失
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="人脸入库" width="110">
            <template #default="{ row }">
              <el-tag :type="row.faceEnrolled ? 'success' : 'info'" size="small">
                {{ row.faceEnrolled ? '已采集' : '未录入' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="历史作业 / 违规" width="140">
            <template #default="{ row }">
              <span class="tabular-nums text-sm">{{ row.historyPermitCount }} 次</span>
              <span class="mx-1 text-slate-300">/</span>
              <span
                class="tabular-nums text-sm font-semibold"
                :class="row.violationCount > 0 ? 'text-risk-critical' : 'text-risk-normal'"
              >
                {{ row.violationCount }} 违章
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }">
              <div class="flex items-center gap-2">
                <el-button link type="primary" @click="openPersonDrawer(row)">档案详情</el-button>
                <el-button
                  link
                  :type="row.blacklisted ? 'success' : 'danger'"
                  @click="handleToggleBlacklist(row)"
                >
                  {{ row.blacklisted ? '移出黑名单' : '拉黑' }}
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 3: Contractor Companies -->
      <div v-else-if="activeTab === 'contractor_companies'" class="mt-4">
        <el-table :data="personnelStore.contractors" stripe class="w-full">
          <el-table-column prop="name" label="外包单位名称" min-width="220" />
          <el-table-column prop="unifiedCode" label="统一社会信用代码" width="210">
            <template #default="{ row }">
              <span class="font-mono text-[13px]">{{ row.unifiedCode }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="qualificationLevel" label="安全施工/维保资质" min-width="200" />
          <el-table-column prop="expireDate" label="资质有效期" width="130" />
          <el-table-column label="负责人与在库人数" width="200">
            <template #default="{ row }">
              <div>{{ row.contactName }}（{{ row.contactPhone }}）</div>
              <div class="text-[13px] text-slate-500">备案作业人员 {{ row.workerCount }} 名</div>
            </template>
          </el-table-column>
          <el-table-column label="准入状态" width="120">
            <template #default="{ row }">
              <el-tag
                :type="row.status === 'qualified' ? 'success' : row.status === 'expiring' ? 'warning' : 'danger'"
              >
                {{ row.status === 'qualified' ? '合规准入' : row.status === 'expiring' ? '临期预警' : '暂停入库' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 4: Certificates Management -->
      <div v-else-if="activeTab === 'certificates'" class="mt-4 space-y-3">
        <div class="flex items-center gap-2">
          <el-radio-group v-model="certStatusFilter">
            <el-radio-button value="">全部证书</el-radio-button>
            <el-radio-button value="expired">已过期（阻断开工）</el-radio-button>
            <el-radio-button value="expiring">即将过期</el-radio-button>
            <el-radio-button value="valid">有效</el-radio-button>
          </el-radio-group>
        </div>
        <el-table :data="allCertificates" stripe class="w-full">
          <el-table-column prop="personName" label="持证人" width="120" />
          <el-table-column prop="company" label="所属单位" min-width="190" />
          <el-table-column prop="certName" label="特种作业证书名称" min-width="220" />
          <el-table-column prop="certCode" label="证书编号" width="160">
            <template #default="{ row }">
              <span class="font-mono text-[13px]">{{ row.certCode }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="expireDate" label="有效期至" width="130" />
          <el-table-column label="状态" width="120">
            <template #default="{ row }">
              <el-tag :type="row.status === 'expired' ? 'danger' : row.status === 'expiring' ? 'warning' : 'success'">
                {{ row.status === 'expired' ? '已过期' : row.status === 'expiring' ? '即将过期' : '有效' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150">
            <template #default="{ row }">
              <el-button
                v-if="row.status !== 'valid'"
                link
                type="primary"
                @click="handleRenewCert(row.personId, row.certId, row.personName)"
              >
                模拟复审换证
              </el-button>
              <span v-else class="text-[13px] text-slate-400">无需复审</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 5: Trainings & Missing Alerts -->
      <div v-else-if="activeTab === 'trainings'" class="mt-4 space-y-4">
        <div
          v-if="trainingMissingPeople.length"
          class="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <strong>年度四大红线培训缺失预警（{{ trainingMissingPeople.length }} 人）：</strong>
          {{ trainingMissingPeople.map((p) => `${p.name}（${p.company}）`).join('、') }}
        </div>
        <el-table :data="allTrainings" stripe class="w-full">
          <el-table-column prop="personName" label="参训人员" width="120" />
          <el-table-column prop="company" label="所属单位" min-width="190" />
          <el-table-column prop="title" label="安全培训专题" min-width="260" />
          <el-table-column prop="date" label="培训日期" width="130" />
          <el-table-column prop="hours" label="学时" width="80" />
          <el-table-column label="考核成绩" width="120">
            <template #default="{ row }">
              <el-tag :type="row.passed ? 'success' : 'danger'">{{ row.score }} 分 · {{ row.passed ? '合格' : '补考' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="trainer" label="讲师" width="100" />
        </el-table>
      </div>

      <!-- 6: Pre-shift Safety Briefings -->
      <div v-else-if="activeTab === 'pre_shift'" class="mt-4">
        <el-table :data="personnelStore.preShiftMeetings" stripe class="w-full">
          <el-table-column prop="date" label="交底时间" width="170" />
          <el-table-column prop="topic" label="班前安全交底主题" min-width="280" />
          <el-table-column prop="zoneName" label="涉及作业仓房" width="170" />
          <el-table-column prop="hostName" label="交底主持人" width="120" />
          <el-table-column label="电子签字进度" width="150">
            <template #default="{ row }">
              <span class="tabular-nums font-semibold text-brand">
                {{ row.signedCount }} / {{ row.attendeeCount }} 人已签
              </span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="row.status === 'completed' ? 'success' : 'warning'">
                {{ row.status === 'completed' ? '已完成' : '签到中' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 7: Face Recognition Library -->
      <div v-else class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="p in scopedPersonnel"
          :key="p.id"
          class="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div class="flex items-center gap-3.5">
            <!-- Vector Face Feature Placeholder -->
            <div
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border"
              :class="p.faceEnrolled ? 'border-blue-300 bg-blue-50 text-brand' : 'border-slate-300 bg-slate-200 text-slate-500'"
            >
              <el-icon class="text-2xl"><UserFilled /></el-icon>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate font-bold text-slate-900">{{ p.name }}</span>
                <el-tag :type="p.faceEnrolled ? 'success' : 'info'" size="small">
                  {{ p.faceEnrolled ? '已入库' : '未采集' }}
                </el-tag>
              </div>
              <div class="mt-0.5 truncate text-[13px] text-slate-500">{{ p.employeeNo }} · {{ p.roleTitle }}</div>
            </div>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5">
            <el-button link type="primary" @click="openPersonDrawer(p)">查看档案</el-button>
            <el-button
              v-if="!p.faceEnrolled"
              size="small"
              type="primary"
              plain
              @click="handleEnrollFace(p)"
            >
              采集人脸入库
            </el-button>
            <span v-else class="text-[13px] text-emerald-600">闸机白名单已同步</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Personnel Detail Drawer -->
    <el-drawer
      v-model="detailDrawerVisible"
      :title="selectedPerson ? `人员全生命周期安全档案 · ${selectedPerson.name}` : '人员详情'"
      size="620px"
    >
      <div v-if="selectedPerson" class="space-y-5 text-sm">
        <div class="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div class="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-brand/40 bg-blue-50 text-brand">
            <el-icon class="text-3xl"><UserFilled /></el-icon>
            <span class="mt-0.5 text-[12px] font-semibold">
              {{ selectedPerson.faceEnrolled ? '人脸已建档' : '待采集' }}
            </span>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-lg font-bold text-slate-900">{{ selectedPerson.name }}</span>
              <span class="font-mono text-sm text-brand">{{ selectedPerson.employeeNo }}</span>
              <el-tag :type="selectedPerson.type === 'employee' ? 'primary' : 'warning'" size="small">
                {{ selectedPerson.type === 'employee' ? '在库员工' : '外包人员' }}
              </el-tag>
              <el-tag v-if="selectedPerson.blacklisted" type="danger" size="small">集团黑名单</el-tag>
            </div>
            <div class="mt-1.5 text-slate-600">{{ selectedPerson.company }} · {{ selectedPerson.department }} · {{ selectedPerson.roleTitle }}</div>
            <div class="mt-1 text-[13px] text-slate-500">
              电话：{{ selectedPerson.phone }} ｜ 证件：{{ selectedPerson.idCardMasked }}
            </div>
          </div>
        </div>

        <div v-if="selectedPerson.blacklisted" class="rounded-xl border border-red-300 bg-red-50 p-3.5 text-red-700">
          <strong>黑名单限制原因：</strong>{{ selectedPerson.blacklistReason }}
        </div>

        <!-- Certificates -->
        <div>
          <div class="mb-2 font-bold text-slate-900">特种作业证书（{{ selectedPerson.certificates.length }}）</div>
          <div class="space-y-2">
            <div
              v-for="c in selectedPerson.certificates"
              :key="c.id"
              class="flex items-center justify-between rounded-lg border p-3"
              :class="c.status === 'expired' ? 'border-red-300 bg-red-50' : c.status === 'expiring' ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'"
            >
              <div>
                <div class="font-semibold text-slate-900">{{ c.name }}</div>
                <div class="text-[13px] text-slate-600">
                  编号 {{ c.code }} · 有效期至 {{ c.expireDate }}
                </div>
              </div>
              <div class="flex items-center gap-2">
                <el-tag :type="c.status === 'expired' ? 'danger' : c.status === 'expiring' ? 'warning' : 'success'" size="small">
                  {{ c.status === 'expired' ? '已过期' : c.status === 'expiring' ? '即将过期' : '有效' }}
                </el-tag>
                <el-button
                  v-if="c.status !== 'valid'"
                  link
                  type="primary"
                  @click="handleRenewCert(selectedPerson.id, c.id, selectedPerson.name)"
                >
                  复审
                </el-button>
              </div>
            </div>
          </div>
        </div>

        <!-- Trainings -->
        <div>
          <div class="mb-2 font-bold text-slate-900">安全培训与考试记录</div>
          <div v-if="selectedPerson.trainings.length" class="space-y-2">
            <div
              v-for="t in selectedPerson.trainings"
              :key="t.id"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
            >
              <div>
                <div class="font-medium text-slate-900">{{ t.title }}</div>
                <div class="text-[13px] text-slate-500">{{ t.date }} · {{ t.hours }} 学时 · 讲师 {{ t.trainer }}</div>
              </div>
              <el-tag type="success" size="small">{{ t.score }} 分合格</el-tag>
            </div>
          </div>
          <div v-else class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
            暂无本年度安全培训记录（培训缺失状态）
          </div>
        </div>

        <!-- History Permits & Violations -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div class="mb-2 font-bold text-slate-900">关联历史作业票（{{ personHistoryPermits.length }}）</div>
            <div v-if="personHistoryPermits.length" class="space-y-1.5">
              <div
                v-for="pm in personHistoryPermits.slice(0, 4)"
                :key="pm.id"
                class="cursor-pointer rounded-lg border border-slate-200 p-2.5 hover:border-brand"
                @click="router.push(`/permits/${pm.id}`)"
              >
                <div class="font-mono text-[13px] font-semibold text-brand">{{ pm.code }}</div>
                <div class="truncate text-sm text-slate-800">{{ pm.title }}</div>
              </div>
            </div>
            <div v-else class="text-slate-500">暂无近期作业票关联</div>
          </div>

          <div>
            <div class="mb-2 font-bold text-slate-900">关联违规 / AI 告警（{{ personViolations.length }}）</div>
            <div v-if="personViolations.length" class="space-y-1.5">
              <div
                v-for="al in personViolations.slice(0, 4)"
                :key="al.id"
                class="cursor-pointer rounded-lg border border-red-200 bg-red-50/70 p-2.5"
                @click="router.push({ path: '/alarms', query: { alarmId: al.id } })"
              >
                <div class="font-mono text-[13px] font-semibold text-red-700">{{ al.code }}</div>
                <div class="truncate text-sm text-slate-900">{{ al.title }}</div>
              </div>
            </div>
            <div v-else class="text-emerald-600">无历史违规告警记录</div>
          </div>
        </div>

        <!-- Recent Access Control Logs -->
        <div>
          <div class="mb-2 font-bold text-slate-900">近期仓房门禁通行记录</div>
          <div v-if="selectedPerson.accessRecords.length" class="space-y-1.5">
            <div
              v-for="ac in selectedPerson.accessRecords"
              :key="ac.id"
              class="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-[13px]"
            >
              <span>{{ ac.time }} · {{ ac.zoneName }}（{{ ac.direction === 'in' ? '入仓' : '出仓' }}）</span>
              <el-tag :type="ac.verified ? 'success' : 'danger'" size="small">
                {{ ac.verified ? '核验放行' : '无票异常通行' }}
              </el-tag>
            </div>
          </div>
          <div v-else class="text-slate-500">暂无近期仓房门禁记录</div>
        </div>
      </div>
    </el-drawer>

    <!-- Create Pre-shift Meeting Dialog -->
    <el-dialog v-model="meetingDialogVisible" title="登记班前安全交底记录" width="520px">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-sm font-medium">交底主题</label>
          <el-input v-model="meetingForm.topic" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1.5 block text-sm font-medium">涉及仓房</label>
            <el-input v-model="meetingForm.zoneName" />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">主持人</label>
            <el-input v-model="meetingForm.hostName" />
          </div>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium">参会签字人数</label>
          <el-input-number v-model="meetingForm.attendeeCount" :min="1" :max="50" />
        </div>
      </div>
      <template #footer>
        <el-button @click="meetingDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCreateMeeting">保存归档</el-button>
      </template>
    </el-dialog>
  </div>
</template>
