<script setup lang="ts">
import {
  ArrowDown,
  Bell,
  Connection,
  Cpu,
  DataAnalysis,
  DocumentChecked,
  Expand,
  Fold,
  FullScreen,
  Grid,
  InfoFilled,
  OfficeBuilding,
  Operation,
  Search,
  Setting,
  Stamp,
  SwitchButton,
  TrendCharts,
  UserFilled,
  VideoCamera,
  Warning
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, onMounted, onUnmounted, ref, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DemoToolboxDrawer from '@/components/DemoToolboxDrawer.vue'
import RiskTag from '@/components/RiskTag.vue'
import { REGULATION_MAP, SIDEBAR_MENUS } from '@/constants'
import { useDemoScript } from '@/hooks'
import { useAuthStore, usePlatformStore } from '@/stores'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()
const { jumpToScriptTarget } = useDemoScript()

const sidebarCollapsed = ref(false)
const searchKeyword = ref('')
const searchPopoverVisible = ref(false)
const isFullscreen = ref(false)
const toolboxOpen = ref(false)
let refreshTimer: number | undefined

const isDarkRoute = computed(() => route.meta.theme === 'dark')

const onlineStats = computed(() =>
  platformStore.getDeviceOnlineStats(authStore.currentDepotId)
)

const iconMap: Record<string, Component> = {
  DataAnalysis,
  VideoCamera,
  DocumentChecked,
  Bell,
  Warning,
  Grid,
  Stamp,
  UserFilled,
  Cpu,
  TrendCharts,
  Connection,
  Setting
}

const visibleMenus = computed(() =>
  SIDEBAR_MENUS.filter((item) => authStore.hasRole(item.roles))
)

const activeMenuPath = computed(() => {
  if (route.path.startsWith('/permits/')) return '/permits'
  return route.path
})

const breadcrumbs = computed(() => {
  const items: { title: string; path?: string }[] = [{ title: '粮安智控', path: '/dashboard' }]
  if (route.meta.parentTitle) {
    items.push({ title: route.meta.parentTitle, path: '/permits' })
  }
  if (route.meta.title) {
    items.push({ title: route.meta.title })
  }
  return items
})

const depotOptions = computed(() => {
  const list = authStore.accessibleDepots.map((d) => ({
    label: d.shortName,
    value: d.id,
    badge: d.riskBadge
  }))
  if (authStore.userRole === 'supervisor' || authStore.userRole === 'admin') {
    return [{ label: '全部 3 个粮库（监管总览）', value: 'all', badge: 'red' as const }, ...list]
  }
  return list
})

function getMenuBadge(badgeKey?: 'alarms' | 'majorHazards' | 'pendingPermits' | 'overdueHazards'): number {
  if (!badgeKey) return 0
  const m = platformStore.getUnifiedMetrics(authStore.currentDepotId)
  if (badgeKey === 'alarms') return m.alarms.unhandled
  if (badgeKey === 'majorHazards') return m.majorHazards.open
  if (badgeKey === 'pendingPermits') return m.permits.pendingApproval + m.permits.pendingVerify
  if (badgeKey === 'overdueHazards') return m.hazards.overdue
  return 0
}

interface GlobalSearchResult {
  id: string
  category: string
  title: string
  sub: string
  routePath: string
  query?: Record<string, string>
}

const searchResults = computed<GlobalSearchResult[]>(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  if (!kw) return []
  const out: GlobalSearchResult[] = []

  platformStore.permits
    .filter((p) => p.code.toLowerCase().includes(kw) || p.title.toLowerCase().includes(kw) || p.zoneName.toLowerCase().includes(kw))
    .slice(0, 4)
    .forEach((p) => {
      out.push({
        id: p.id,
        category: '作业票',
        title: `${p.code} · ${p.title}`,
        sub: `${p.zoneName} · 监护人 ${p.guardianName}`,
        routePath: `/permits/${p.id}`
      })
    })

  platformStore.alarms
    .filter((a) => a.title.toLowerCase().includes(kw) || a.code.toLowerCase().includes(kw) || a.zoneName.toLowerCase().includes(kw))
    .slice(0, 4)
    .forEach((a) => {
      out.push({
        id: a.id,
        category: 'AI告警',
        title: a.title,
        sub: `${a.zoneName} · ${a.triggeredAt}`,
        routePath: '/alarms',
        query: { alarmId: a.id }
      })
    })

  platformStore.personnel
    .filter((p) => p.name.toLowerCase().includes(kw) || p.employeeNo.toLowerCase().includes(kw))
    .slice(0, 3)
    .forEach((p) => {
      out.push({
        id: p.id,
        category: '人员',
        title: `${p.name}（${p.employeeNo}）`,
        sub: `${p.company} · ${p.roleTitle}`,
        routePath: '/personnel',
        query: { keyword: p.name }
      })
    })

  return out
})

function handleSelectSearchResult(item: GlobalSearchResult) {
  searchPopoverVisible.value = false
  searchKeyword.value = ''
  router.push({ path: item.routePath, query: item.query })
}

const recentUnhandledAlarms = computed(() =>
  platformStore.alarms
    .filter((a) => a.status === 'unhandled' || a.status === 'in_review')
    .slice(0, 6)
)

const popupAlarm = computed(() => platformStore.activePopupAlarm)
const popupRegulation = computed(() =>
  popupAlarm.value ? REGULATION_MAP[popupAlarm.value.regulationId] : undefined
)

function handleQuickEmergencyBeacon() {
  if (!popupAlarm.value) return
  platformStore.dispatchEmergencyAction(
    popupAlarm.value.id,
    'beacon',
    authStore.user?.name || '值班安全员'
  )
  ElMessage.info(`已向 ${popupAlarm.value.zoneName} 下发防爆声光报警指令，等待边缘回执`)
}

function handleGoToPopupAlarm() {
  if (!popupAlarm.value) return
  const demoNo = popupAlarm.value.demoEventNo
  if (demoNo) {
    jumpToScriptTarget(demoNo)
    return
  }
  const alarmId = popupAlarm.value.id
  platformStore.dismissPopup()
  router.push({ path: '/alarms', query: { alarmId } })
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
      isFullscreen.value = true
    } else {
      await document.exitFullscreen()
      isFullscreen.value = false
    }
  } catch {
    ElMessage.info('当前浏览器环境暂不支持全屏切换')
  }
}

function handleUserCommand(cmd: string) {
  if (cmd === 'logout') {
    authStore.logout()
    ElMessage.success('已安全退出系统')
    router.push('/login')
  } else if (cmd === 'dashboard') {
    router.push('/dashboard')
  }
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

onMounted(() => {
  platformStore.touchUpdatedAt()
  refreshTimer = window.setInterval(() => {
    platformStore.touchUpdatedAt()
  }, 60000)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  if (window.innerWidth <= 1380) {
    sidebarCollapsed.value = true
  }
})

onUnmounted(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
})
</script>

<template>
  <div
    class="flex h-screen w-screen overflow-hidden transition-colors duration-200"
    :class="isDarkRoute ? 'bg-cockpit-bg text-[#F8FAFC]' : 'bg-admin-bg text-slate-900'"
  >
    <!-- Left Sidebar (240px expanded) -->
    <aside
      class="flex h-full shrink-0 flex-col border-r bg-cockpit-surface text-[#F8FAFC] transition-all duration-200"
      :class="[
        sidebarCollapsed ? 'w-[72px]' : 'w-[240px]',
        isDarkRoute ? 'border-cockpit-border' : 'border-slate-800'
      ]"
    >
      <div
        class="flex h-16 items-center gap-3 border-b border-cockpit-border/90 px-4"
        :class="sidebarCollapsed ? 'justify-center px-0' : ''"
      >
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/25 ring-1 ring-brand-indicator/50">
          <svg class="h-6 w-6 text-brand-indicator" viewBox="0 0 36 36" fill="none">
            <path
              d="M18 3L5 8.5V17.5C5 25.4 10.6 31.8 18 34C25.4 31.8 31 25.4 31 17.5V8.5L18 3Z"
              stroke="currentColor"
              stroke-width="2.4"
              fill="rgba(37, 99, 235, 0.28)"
            />
            <path d="M18 10V25" stroke="#F8FAFC" stroke-width="2.2" stroke-linecap="round" />
          </svg>
        </div>
        <div v-if="!sidebarCollapsed" class="min-w-0">
          <div class="truncate text-lg font-bold tracking-wide text-[#F8FAFC]">粮安智控</div>
          <div class="truncate text-[14px] text-[#CBD5E1]">四大红线闭环监管</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
        <router-link
          v-for="item in visibleMenus"
          :key="item.path"
          :to="item.path"
          class="group relative flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[15px] font-medium leading-6 transition-colors"
          :class="[
            activeMenuPath === item.path
              ? 'bg-[rgba(37,99,235,0.22)] text-[#F8FAFC]'
              : 'text-[#CBD5E1] hover:bg-white/[0.06] hover:text-[#F8FAFC]',
            sidebarCollapsed ? 'justify-center px-0' : ''
          ]"
          :title="sidebarCollapsed ? item.title : undefined"
        >
          <span
            v-if="activeMenuPath === item.path"
            class="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-brand-indicator"
          />
          <el-icon
            class="shrink-0 text-[18px]"
            :class="activeMenuPath === item.path ? 'text-brand-indicator' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'"
          >
            <component :is="iconMap[item.icon]" />
          </el-icon>
          <span v-if="!sidebarCollapsed" class="flex-1 truncate">{{ item.title }}</span>
          <span
            v-if="getMenuBadge(item.badgeKey) > 0 && !sidebarCollapsed"
            class="tabular-nums rounded-full px-2 py-0.5 text-[13px] font-semibold leading-5"
            :class="
              item.badgeKey === 'alarms' || item.badgeKey === 'majorHazards'
                ? 'bg-red-500/25 text-red-200 ring-1 ring-red-400/50'
                : 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40'
            "
          >
            {{ getMenuBadge(item.badgeKey) }}
          </span>
          <span
            v-else-if="getMenuBadge(item.badgeKey) > 0 && sidebarCollapsed"
            class="absolute right-2.5 top-2 h-2.5 w-2.5 rounded-full bg-red-500"
          />
        </router-link>
      </nav>

      <div class="border-t border-cockpit-border/90 p-2.5">
        <button
          type="button"
          class="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-[14px] text-[#CBD5E1] transition hover:bg-white/[0.06] hover:text-[#F8FAFC]"
          @click="sidebarCollapsed = !sidebarCollapsed"
        >
          <el-icon class="text-base">
            <Expand v-if="sidebarCollapsed" />
            <Fold v-else />
          </el-icon>
          <span v-if="!sidebarCollapsed">收起导航栏</span>
        </button>
      </div>
    </aside>

    <!-- Right Area -->
    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <!-- Purified Production Top Header -->
      <header
        class="flex h-16 shrink-0 items-center justify-between gap-3 border-b px-5 transition-colors"
        :class="
          isDarkRoute
            ? 'border-cockpit-border bg-cockpit-surface text-[#F8FAFC]'
            : 'border-slate-200 bg-white text-slate-900'
        "
      >
        <!-- Left: Depot Switcher + Global Search -->
        <div class="flex min-w-0 items-center gap-3">
          <div class="flex items-center gap-2">
            <el-icon class="text-lg text-brand-hover"><OfficeBuilding /></el-icon>
            <el-select
              :model-value="authStore.currentDepotId"
              class="w-44 xl:w-52"
              placeholder="选择粮库"
              @change="(val: string) => authStore.setCurrentDepot(val)"
            >
              <el-option
                v-for="opt in depotOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </div>

          <el-popover
            v-model:visible="searchPopoverVisible"
            placement="bottom-start"
            :width="400"
            trigger="manual"
          >
            <template #reference>
              <el-input
                v-model="searchKeyword"
                clearable
                placeholder="搜索作业票、仓房、告警、人员..."
                :prefix-icon="Search"
                class="hidden w-[280px] lg:inline-flex xl:w-[320px]"
                @focus="searchPopoverVisible = Boolean(searchKeyword.trim())"
                @input="searchPopoverVisible = Boolean(searchKeyword.trim())"
                @blur="searchPopoverVisible = false"
              />
            </template>
            <div v-if="searchResults.length" class="max-h-80 space-y-1.5 overflow-y-auto">
              <button
                v-for="item in searchResults"
                :key="item.id"
                type="button"
                class="flex w-full items-start gap-2.5 rounded-md px-3 py-2.5 text-left transition hover:bg-slate-100 dark:hover:bg-cockpit-elevated"
                @mousedown.prevent="handleSelectSearchResult(item)"
              >
                <el-tag size="small" effect="plain">{{ item.category }}</el-tag>
                <div class="min-w-0 flex-1">
                  <div class="truncate text-sm font-medium">{{ item.title }}</div>
                  <div class="truncate text-[14px] opacity-75">{{ item.sub }}</div>
                </div>
              </button>
            </div>
            <div v-else class="py-5 text-center text-sm text-slate-400">
              未找到匹配「{{ searchKeyword }}」的记录
            </div>
          </el-popover>
        </div>

        <!-- Right: Data Updated Time, Messages, Fullscreen, User, Low-key Demo Toolbox Icon -->
        <div class="flex shrink-0 items-center gap-2.5">
          <!-- Fixed Data Updated Timestamp -->
          <div
            class="tabular-nums hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] xl:flex"
            :class="
              isDarkRoute
                ? 'border-cockpit-border bg-cockpit-panel text-[#CBD5E1]'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            "
          >
            <span class="h-2 w-2 rounded-full bg-risk-normal" />
            <span>数据更新时间：</span>
            <span class="font-mono font-semibold" :class="isDarkRoute ? 'text-[#F8FAFC]' : 'text-slate-800'">
              {{ platformStore.lastUpdatedAt }}
            </span>
          </div>

          <!-- Global Sound Mute/Unmute Toggle -->
          <el-tooltip
            :content="platformStore.soundEnabled ? '告警声音提醒已开启（点击静音）' : '告警声音已静音（点击开启）'"
            placement="bottom"
          >
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-full border transition"
              :class="
                platformStore.soundEnabled
                  ? isDarkRoute
                    ? 'border-brand-indicator/50 bg-[rgba(37,99,235,0.22)] text-brand-indicator hover:bg-brand/30'
                    : 'border-blue-200 bg-blue-50 text-brand hover:bg-blue-100'
                  : isDarkRoute
                    ? 'border-cockpit-border text-[#94A3B8] hover:text-[#F8FAFC]'
                    : 'border-slate-200 text-slate-400 hover:text-slate-700'
              "
              :aria-label="platformStore.soundEnabled ? '静音告警提示音' : '开启告警提示音'"
              @click="
                () => {
                  platformStore.toggleSound()
                  ElMessage.info(platformStore.soundEnabled ? '已开启分级告警声音提醒' : '已切换为全局静音模式')
                }
              "
            >
              <svg v-if="platformStore.soundEnabled" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke-linecap="round" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke-linecap="round" />
              </svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" stroke-linecap="round" />
                <line x1="17" y1="9" x2="23" y2="15" stroke-linecap="round" />
              </svg>
            </button>
          </el-tooltip>

          <!-- Message Center -->
          <el-popover placement="bottom-end" :width="400" trigger="click">
            <template #reference>
              <el-badge
                :value="platformStore.unhandledCount"
                :hidden="platformStore.unhandledCount === 0"
                :max="99"
              >
                <el-button circle :icon="Bell" title="消息与未处置告警" />
              </el-badge>
            </template>
            <div>
              <div class="mb-2.5 flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-cockpit-border">
                <span class="text-sm font-semibold">未处置高危告警（{{ platformStore.unhandledCount }}）</span>
                <el-button link type="primary" @click="router.push('/alarms')">进入告警中心</el-button>
              </div>
              <div v-if="recentUnhandledAlarms.length" class="max-h-80 space-y-2 overflow-y-auto">
                <div
                  v-for="alm in recentUnhandledAlarms"
                  :key="alm.id"
                  class="cursor-pointer rounded-lg border border-slate-200 p-3 transition hover:border-brand-hover dark:border-cockpit-border dark:bg-cockpit-surface"
                  @click="router.push({ path: '/alarms', query: { alarmId: alm.id } })"
                >
                  <div class="flex items-center justify-between gap-2">
                    <RiskTag :level="alm.level" mode="alarm" />
                    <span class="tabular-nums text-[13px] opacity-75">{{ alm.triggeredAt }}</span>
                  </div>
                  <div class="mt-1.5 line-clamp-2 text-sm font-medium">{{ alm.title }}</div>
                </div>
              </div>
              <el-empty v-else description="当前暂无未处置告警" :image-size="52" />
            </div>
          </el-popover>

          <!-- Fullscreen -->
          <el-button
            circle
            :icon="FullScreen"
            :title="isFullscreen ? '退出全屏' : '全屏显示'"
            @click="toggleFullscreen"
          />

          <!-- User Menu -->
          <el-dropdown trigger="click" @command="handleUserCommand">
            <button
              type="button"
              class="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition"
              :class="isDarkRoute ? 'hover:bg-cockpit-panel' : 'hover:bg-slate-100'"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
                {{ authStore.user?.avatarInitials || '安' }}
              </div>
              <div class="hidden text-left sm:block">
                <div class="text-sm font-semibold leading-tight">{{ authStore.user?.name }}</div>
                <div
                  class="mt-0.5 text-[13px] leading-tight"
                  :class="isDarkRoute ? 'text-[#CBD5E1]' : 'text-slate-500'"
                >
                  {{ authStore.user?.roleName }}
                </div>
              </div>
              <el-icon class="text-sm opacity-75"><ArrowDown /></el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <div class="border-b border-slate-200 px-3.5 py-2.5 text-sm dark:border-cockpit-border">
                  <div class="font-semibold">{{ authStore.user?.name }}（{{ authStore.user?.username }}）</div>
                  <div class="mt-0.5 text-[13px] opacity-75">{{ authStore.user?.department }}</div>
                </div>
                <el-dropdown-item command="dashboard">返回综合驾驶舱</el-dropdown-item>
                <el-dropdown-item command="logout" divided>
                  <el-icon><SwitchButton /></el-icon>
                  <span>退出登录</span>
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>

          <!-- Discreet Demo Toolbox Icon Button (Default Collapsed) -->
          <el-tooltip content="演示工具箱（剧本触发 / 断网自治 / 数据重置）" placement="bottom-end">
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-lg border transition"
              :class="
                isDarkRoute
                  ? 'border-cockpit-border/80 text-[#94A3B8] hover:border-brand-indicator hover:text-brand-indicator'
                  : 'border-slate-200 text-slate-400 hover:border-brand hover:text-brand'
              "
              aria-label="打开演示工具箱"
              @click="toolboxOpen = true"
            >
              <el-icon class="text-base"><Operation /></el-icon>
            </button>
          </el-tooltip>
        </div>
      </header>

      <!-- Breadcrumb Bar with Unified Online Rate Tooltip -->
      <div
        class="flex h-11 shrink-0 items-center justify-between border-b px-5 text-[14px]"
        :class="
          isDarkRoute
            ? 'border-cockpit-border bg-cockpit-surface text-[#CBD5E1]'
            : 'border-slate-200 bg-white text-slate-600'
        "
      >
        <el-breadcrumb separator="/">
          <el-breadcrumb-item
            v-for="(bc, idx) in breadcrumbs"
            :key="bc.title"
            :to="idx < breadcrumbs.length - 1 ? bc.path : undefined"
          >
            {{ bc.title }}
          </el-breadcrumb-item>
        </el-breadcrumb>

        <div class="flex items-center gap-4">
          <el-tooltip :content="onlineStats.tooltip" placement="bottom">
            <span class="hidden cursor-help items-center gap-1 sm:inline-flex">
              <span>设备在线率：</span>
              <strong class="tabular-nums font-mono text-sm text-risk-normal">
                {{ onlineStats.rate }}%
              </strong>
              <span class="tabular-nums text-[13px] opacity-75">
                ({{ onlineStats.online }}/{{ onlineStats.total }})
              </span>
              <el-icon class="text-xs opacity-60"><InfoFilled /></el-icon>
            </span>
          </el-tooltip>

          <span
            class="rounded-md px-2.5 py-0.5 text-[13px] font-medium"
            :class="
              isDarkRoute
                ? 'border border-cockpit-border bg-cockpit-panel text-brand-indicator'
                : 'border border-blue-200 bg-blue-50 text-brand'
            "
          >
            {{ isDarkRoute ? '深色监管态' : '浅色管理态' }}
          </span>
        </div>
      </div>

      <!-- Main Workspace View -->
      <main
        class="flex-1 overflow-y-auto p-5"
        :class="isDarkRoute ? 'cockpit-tech-bg' : 'bg-admin-bg'"
      >
        <router-view />
      </main>
    </div>

    <!-- Collapsible Demo Toolbox Drawer -->
    <DemoToolboxDrawer v-model="toolboxOpen" />

    <!-- Global Live Alarm Popup Dialog (triggered by Demo Toolbox scripts) -->
    <el-dialog
      :model-value="Boolean(popupAlarm)"
      width="620px"
      align-center
      :show-close="true"
      @close="platformStore.dismissPopup()"
    >
      <template #header>
        <div class="flex items-center gap-2.5 text-risk-critical">
          <span class="relative flex h-3.5 w-3.5">
            <span class="status-pulse absolute inline-flex h-full w-full rounded-full bg-red-500" />
            <span class="relative inline-flex h-3.5 w-3.5 rounded-full bg-red-600" />
          </span>
          <span class="text-lg font-bold">实时安全红线紧急告警</span>
          <RiskTag v-if="popupAlarm" :red-line="popupAlarm.redLine" />
        </div>
      </template>

      <div v-if="popupAlarm" class="space-y-3.5 text-sm">
        <div class="rounded-lg border border-red-500/45 bg-red-500/10 p-4">
          <div class="text-base font-semibold text-red-500 dark:text-red-400">
            {{ popupAlarm.title }}
          </div>
          <div class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] opacity-90">
            <span>告警编号：{{ popupAlarm.code }}</span>
            <span>触发点位：{{ popupAlarm.zoneName }}</span>
            <span class="tabular-nums">时间：{{ popupAlarm.triggeredAt }}</span>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 text-[14px]">
          <div class="rounded-lg border border-slate-200 p-3 dark:border-cockpit-border dark:bg-cockpit-surface">
            <div class="opacity-75">融合研判规则</div>
            <div class="mt-1.5 text-sm font-medium">{{ popupAlarm.fusionRule }}</div>
          </div>
          <div class="rounded-lg border border-slate-200 p-3 dark:border-cockpit-border dark:bg-cockpit-surface">
            <div class="opacity-75">关联传感/设备读数</div>
            <div class="tabular-nums mt-1.5 font-mono text-sm font-medium">
              {{ popupAlarm.sensorReading || popupAlarm.cameraName || 'AI 视觉置信度 ' + Math.round(popupAlarm.confidence * 100) + '%' }}
            </div>
          </div>
        </div>

        <div v-if="popupRegulation" class="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-[14px]">
          <div class="text-sm font-semibold text-amber-600 dark:text-amber-300">
            法规判定依据：{{ popupRegulation.documentName }} {{ popupRegulation.clauseNo }}
          </div>
          <div class="mt-1 leading-relaxed opacity-90">{{ popupRegulation.summary }}</div>
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-between">
          <el-button v-perm="'alarm:emergency'" type="warning" plain @click="handleQuickEmergencyBeacon">
            下发声光报警
          </el-button>
          <span v-if="authStore.isSupervisor" class="text-[13px] text-slate-400">
            省局监管视角 · 请进入告警详情下发督办/约谈
          </span>
          <div class="flex gap-2.5">
            <el-button @click="platformStore.dismissPopup()">稍后处理</el-button>
            <el-button type="danger" @click="handleGoToPopupAlarm">
              立即前往闭环处置
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>
