<script setup lang="ts">
import { ArrowDown, Plus, Search, Setting } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import RiskTag from '@/components/RiskTag.vue'
import { PERMIT_STATUS_META, PERMIT_TYPE_META } from '@/constants'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { PermitStatus, PermitType, WorkPermit } from '@/types'
import PermitWizardDialog from './PermitWizardDialog.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

type PrimaryTab = 'all' | 'my_pending' | 'in_progress' | 'abnormal' | 'more'
const primaryTab = ref<PrimaryTab>('my_pending')
const moreStatus = ref<PermitStatus | ''>('')
const typeFilter = ref<'' | PermitType>('')
const keyword = ref('')
const wizardVisible = ref(false)

// 表格密度与分页器
const tableDensity = ref<'large' | 'default' | 'small'>('default')
const currentPage = ref(1)
const pageSize = ref(10)

// 列设置（窄屏默认收起次要列，保障 5 个核心列在 939px 完整展示）
const isNarrowInit = typeof window !== 'undefined' ? window.innerWidth <= 1180 : false
const visibleCols = reactive({
  type: !isNarrowInit,
  people: !isNarrowInit,
  schedule: !isNarrowInit
})

const metrics = computed(() => platformStore.getUnifiedMetrics(authStore.currentDepotId))

const scopedPermits = computed(() => {
  if (authStore.currentDepotId === 'all') return platformStore.permits
  return platformStore.permits.filter((p) => p.depotId === authStore.currentDepotId)
})

// 4 大主标签计数
const tabCounts = computed(() => {
  const list = scopedPermits.value
  return {
    all: list.length,
    my_pending: list.filter(
      (p) => p.status === 'pending_approval' || p.status === 'pending_verify'
    ).length,
    in_progress: list.filter((p) => p.status === 'in_progress').length,
    abnormal: list.filter(
      (p) => p.status === 'paused' || p.status === 'overdue' || p.status === 'rejected'
    ).length
  }
})

// 更多状态下拉各项实时角标
const moreStatusOptions = computed(() => {
  const keys: PermitStatus[] = [
    'draft',
    'pending_approval',
    'pending_verify',
    'paused',
    'overdue',
    'finished',
    'closed',
    'rejected'
  ]
  return keys.map((st) => ({
    value: st,
    label: PERMIT_STATUS_META[st].label,
    count: scopedPermits.value.filter((p) => p.status === st).length
  }))
})

const filteredPermits = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return scopedPermits.value.filter((p) => {
    if (primaryTab.value === 'my_pending') {
      if (p.status !== 'pending_approval' && p.status !== 'pending_verify') return false
    } else if (primaryTab.value === 'in_progress') {
      if (p.status !== 'in_progress') return false
    } else if (primaryTab.value === 'abnormal') {
      if (p.status !== 'paused' && p.status !== 'overdue' && p.status !== 'rejected') return false
    } else if (primaryTab.value === 'more' && moreStatus.value) {
      if (p.status !== moreStatus.value) return false
    }

    if (typeFilter.value && p.type !== typeFilter.value) return false
    if (
      kw &&
      !p.code.toLowerCase().includes(kw) &&
      !p.title.toLowerCase().includes(kw) &&
      !p.zoneName.toLowerCase().includes(kw) &&
      !p.guardianName.toLowerCase().includes(kw)
    ) {
      return false
    }
    return true
  })
})

const pagedPermits = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredPermits.value.slice(start, start + pageSize.value)
})

watch([primaryTab, moreStatus, typeFilter, keyword, pageSize], () => {
  currentPage.value = 1
})

const stats = computed(() => {
  const m = metrics.value
  return [
    { label: '作业票总数', value: m.permits.total, foot: `${m.scopeLabel} · 全量台账`, color: '#2563EB' },
    { label: '当前作业中', value: m.permits.inProgress, foot: `${m.scopeLabel} · 实时在控`, color: '#22C55E' },
    { label: '待我处理', value: m.permits.pendingApproval + m.permits.pendingVerify, foot: `${m.scopeLabel} · 审批与核验`, color: '#3B82F6' },
    { label: '待开工核验', value: m.permits.pendingVerify, foot: `${m.scopeLabel} · 9项联锁`, color: '#EAB308' },
    { label: '暂停 / 超时异常', value: m.permits.pausedOrOverdue, foot: `${m.scopeLabel} · 异常告警`, color: '#EF4444' }
  ]
})

const typeOptions = Object.entries(PERMIT_TYPE_META).map(([value, meta]) => ({
  value: value as PermitType,
  label: meta.label
}))

function selectPrimaryTab(tab: 'all' | 'my_pending' | 'in_progress' | 'abnormal') {
  primaryTab.value = tab
  moreStatus.value = ''
}

function handleSelectMoreStatus(st: PermitStatus) {
  primaryTab.value = 'more'
  moreStatus.value = st
}

function handleQuickApprove(permit: WorkPermit) {
  platformStore.updatePermitStatus(
    permit.id,
    'pending_verify',
    authStore.user?.name || '赵国强',
    '三级审批通过，流转至开工条件硬联锁核验阶段'
  )
  platformStore.refreshPreStartChecks(permit.id)
  ElMessage.success(`作业票 ${permit.code} 审批已通过，请进入详情页完成开工核验`)
}

function handleQuickReject(permit: WorkPermit) {
  platformStore.updatePermitStatus(
    permit.id,
    'rejected',
    authStore.user?.name || '林建军',
    '核查不符合安全许可要求，予以驳回'
  )
  ElMessage.warning(`作业票 ${permit.code} 已驳回`)
}

async function handleSupervisorAction(permit: WorkPermit, action: 'interview' | 'return') {
  const title = action === 'interview' ? '下发监管约谈' : '监管退回重审'
  try {
    const { value } = await ElMessageBox.prompt(
      `请输入针对作业票 ${permit.code} 的「${title}」监管意见`,
      title,
      { confirmButtonText: '确认', cancelButtonText: '取消' }
    )
    platformStore.executeSupervisionAction(
      'permit',
      permit.id,
      action,
      value?.trim() || `${title}：责令库区按规范复核`,
      `${authStore.user?.name || '周明华'} (${authStore.user?.username || 'supervisor'})`
    )
    ElMessage.success(`已对 ${permit.code} 执行「${title}」`)
  } catch {
    // cancelled
  }
}

function handlePermitCreated(permit: WorkPermit) {
  router.push(`/permits/${permit.id}`)
}

onMounted(() => {
  if (typeof route.query.permitId === 'string' && route.query.permitId) {
    router.replace(`/permits/${route.query.permitId}`)
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- Top Summary KPI Row -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      <div
        v-for="s in stats"
        :key="s.label"
        class="rounded-xl border border-admin-border bg-white px-4 py-3.5 shadow-sm"
      >
        <div class="text-sm font-medium text-slate-600">{{ s.label }}</div>
        <div class="kpi-number mt-1.5" :style="{ color: s.color }">{{ s.value }}</div>
        <div class="mt-1 text-[12px] text-slate-400">口径：{{ s.foot }}</div>
      </div>
    </div>

    <!-- Main Permit Table Card (939px narrow-screen optimized) -->
    <div class="rounded-xl border border-admin-border bg-white p-4 shadow-sm sm:p-5">
      <!-- Top Search + Primary Action Bar -->
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-1 flex-wrap items-center gap-2.5">
          <el-input
            v-model="keyword"
            clearable
            placeholder="搜索票号、仓房、标题或监护人"
            :prefix-icon="Search"
            class="w-full min-w-[260px] max-w-[340px]"
          />
          <el-select v-model="typeFilter" clearable placeholder="全部作业类型" class="w-44">
            <el-option
              v-for="opt in typeOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- 表格密度切换 -->
          <el-radio-group v-model="tableDensity" size="small">
            <el-radio-button value="large">舒适</el-radio-button>
            <el-radio-button value="default">默认</el-radio-button>
            <el-radio-button value="small">紧凑</el-radio-button>
          </el-radio-group>

          <!-- 列设置 Popover -->
          <el-popover placement="bottom-end" :width="210" trigger="click">
            <template #reference>
              <el-button size="small" plain :icon="Setting">列设置</el-button>
            </template>
            <div class="space-y-2 text-sm">
              <div class="font-semibold text-slate-700">次要列显示控制</div>
              <div><el-checkbox v-model="visibleCols.type">作业类型与红线</el-checkbox></div>
              <div><el-checkbox v-model="visibleCols.people">作业人 / 监护人</el-checkbox></div>
              <div><el-checkbox v-model="visibleCols.schedule">计划起止时段</el-checkbox></div>
              <div class="border-t border-slate-100 pt-1.5 text-[12px] text-slate-400">
                点击行首箭头也可随时展开全部字段
              </div>
            </div>
          </el-popover>

          <el-button v-perm="'permit:create'" type="primary" @click="wizardVisible = true">
            <el-icon class="mr-1"><Plus /></el-icon>
            新建危险作业票
          </el-button>
        </div>
      </div>

      <!-- 4 Primary Status Tabs + 1 More Status Dropdown (with live count badges, default 待我处理) -->
      <div class="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          v-for="tab in [
            { label: '全部', value: 'all', count: tabCounts.all },
            { label: '待我处理', value: 'my_pending', count: tabCounts.my_pending },
            { label: '作业中', value: 'in_progress', count: tabCounts.in_progress },
            { label: '异常', value: 'abnormal', count: tabCounts.abnormal }
          ] as const"
          :key="tab.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition"
          :class="
            primaryTab === tab.value
              ? 'bg-brand text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          "
          @click="selectPrimaryTab(tab.value)"
        >
          <span>{{ tab.label }}</span>
          <span
            class="tabular-nums rounded-full px-1.5 py-0.5 text-[12px] font-semibold leading-none"
            :class="
              primaryTab === tab.value
                ? 'bg-white/25 text-white'
                : tab.value === 'abnormal' && tab.count > 0
                  ? 'bg-red-100 text-red-700'
                  : 'bg-slate-200/80 text-slate-700'
            "
          >
            {{ tab.count }}
          </span>
        </button>

        <!-- 更多状态下拉 -->
        <el-dropdown trigger="click" @command="(st: PermitStatus) => handleSelectMoreStatus(st)">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition"
            :class="
              primaryTab === 'more'
                ? 'border-brand bg-blue-50 text-brand'
                : 'border-slate-200 bg-white text-slate-700 hover:border-brand-hover'
            "
          >
            <span>
              {{ primaryTab === 'more' && moreStatus ? `状态：${PERMIT_STATUS_META[moreStatus].label}` : '更多状态' }}
            </span>
            <el-icon class="text-xs"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="opt in moreStatusOptions"
                :key="opt.value"
                :command="opt.value"
              >
                <div class="flex w-36 items-center justify-between gap-2">
                  <span>{{ opt.label }}</span>
                  <span class="tabular-nums rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-600">
                    {{ opt.count }}
                  </span>
                </div>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>

      <!-- Narrow-screen Optimized Table with Fixed First/Action Columns & Always-Visible X Scrollbar -->
      <el-table
        :data="pagedPermits"
        :size="tableDensity"
        stripe
        class="always-show-x-scroll mt-4 w-full"
        empty-text="当前筛选状态下暂无电子作业票"
      >
        <!-- Row Expand for Secondary Fields -->
        <el-table-column type="expand" width="42" fixed="left">
          <template #default="{ row }">
            <div class="grid grid-cols-1 gap-3 bg-slate-50 px-6 py-3.5 text-sm md:grid-cols-3">
              <div><strong>作业类型：</strong>{{ PERMIT_TYPE_META[row.type as PermitType].label }}</div>
              <div><strong>作业人员：</strong>{{ row.workerNames.join('、') }}</div>
              <div><strong>专职监护人：</strong>{{ row.guardianName }}</div>
              <div><strong>计划开始：</strong><span class="tabular-nums font-mono">{{ row.plannedStart }}</span></div>
              <div><strong>计划结束：</strong><span class="tabular-nums font-mono">{{ row.plannedEnd }}</span></div>
              <div><strong>安全红线：</strong><RiskTag :red-line="row.redLine" /></div>
              <div class="md:col-span-3 text-slate-600"><strong>作业说明：</strong>{{ row.description }}</div>
            </div>
          </template>
        </el-table-column>

        <!-- Priority 1 (Fixed Left): Permit Code -->
        <el-table-column prop="code" label="作业票编号" width="165" fixed="left">
          <template #default="{ row }">
            <span
              class="cursor-pointer font-mono text-[13px] font-semibold text-brand hover:underline"
              @click="router.push(`/permits/${row.id}`)"
            >
              {{ row.code }}
            </span>
          </template>
        </el-table-column>

        <!-- Priority 2: Work Content (2-line clamp + full tooltip) -->
        <el-table-column label="作业内容" min-width="210">
          <template #default="{ row }">
            <el-tooltip :content="row.title" placement="top" :show-after="250">
              <div class="line-clamp-2 cursor-default font-semibold leading-snug text-slate-900">
                {{ row.title }}
              </div>
            </el-tooltip>
            <div v-if="!visibleCols.type" class="mt-1 flex items-center gap-1.5">
              <RiskTag :red-line="row.redLine" />
            </div>
          </template>
        </el-table-column>

        <!-- Priority 3: Zone -->
        <el-table-column prop="zoneName" label="作业区域" width="128" show-overflow-tooltip />

        <!-- Optional Secondary Columns (toggled via 列设置) -->
        <el-table-column v-if="visibleCols.type" label="作业类型 / 红线" width="170">
          <template #default="{ row }">
            <div class="text-[13px] text-slate-700">{{ PERMIT_TYPE_META[row.type as PermitType].label }}</div>
            <div class="mt-1"><RiskTag :red-line="row.redLine" /></div>
          </template>
        </el-table-column>
        <el-table-column v-if="visibleCols.people" label="作业人 / 监护人" width="165">
          <template #default="{ row }">
            <div class="truncate text-sm text-slate-800">{{ row.workerNames.join('、') }}</div>
            <div class="text-[13px] text-slate-500">监护：{{ row.guardianName }}</div>
          </template>
        </el-table-column>
        <el-table-column v-if="visibleCols.schedule" label="计划时段" width="165">
          <template #default="{ row }">
            <div class="tabular-nums text-[13px] text-slate-700">{{ row.plannedStart }}</div>
            <div class="tabular-nums text-[13px] text-slate-500">至 {{ row.plannedEnd.slice(5) }}</div>
          </template>
        </el-table-column>

        <!-- Priority 4: Status -->
        <el-table-column label="当前状态" width="110">
          <template #default="{ row }">
            <span
              class="inline-flex items-center rounded px-2 py-0.5 text-[13px] font-semibold"
              :style="{
                color: PERMIT_STATUS_META[row.status as PermitStatus].color,
                backgroundColor: `${PERMIT_STATUS_META[row.status as PermitStatus].color}1A`
              }"
            >
              {{ PERMIT_STATUS_META[row.status as PermitStatus].label }}
            </span>
          </template>
        </el-table-column>

        <!-- Priority 5 (Fixed Right): Actions -->
        <el-table-column label="操作" width="165" fixed="right">
          <template #default="{ row }">
            <div class="flex flex-wrap items-center gap-1.5">
              <el-button link type="primary" @click="router.push(`/permits/${row.id}`)">
                详情
              </el-button>
              <el-button
                v-if="row.status === 'pending_approval'"
                v-perm="'permit:approve'"
                link
                type="success"
                @click="handleQuickApprove(row)"
              >
                审批
              </el-button>
              <el-button
                v-if="row.status === 'pending_approval'"
                v-perm="'permit:approve'"
                link
                type="danger"
                @click="handleQuickReject(row)"
              >
                驳回
              </el-button>
              <el-button
                v-if="authStore.isSupervisor"
                v-perm="'supervision:interview'"
                link
                type="warning"
                @click="handleSupervisorAction(row, 'interview')"
              >
                约谈
              </el-button>
              <el-button
                v-if="authStore.isSupervisor"
                v-perm="'supervision:return'"
                link
                type="danger"
                @click="handleSupervisorAction(row, 'return')"
              >
                退回
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <!-- Bottom Pagination -->
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span class="text-[13px] text-slate-500">
          共 <strong>{{ filteredPermits.length }}</strong> 条匹配作业票（支持横向滚动或展开行查看完整信息）
        </span>
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[5, 10, 20, 50]"
          :total="filteredPermits.length"
          layout="sizes, prev, pager, next"
          background
        />
      </div>
    </div>

    <PermitWizardDialog v-model="wizardVisible" @created="handlePermitCreated" />
  </div>
</template>
