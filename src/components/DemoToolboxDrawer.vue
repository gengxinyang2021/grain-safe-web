<script setup lang="ts">
import { Cpu, RefreshLeft, Upload, User, VideoPlay } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import RiskTag from '@/components/RiskTag.vue'
import { useDemoScript } from '@/hooks'
import { MOCK_ACCOUNTS } from '@/mocks'
import { resetAllDemoData, useAuthStore, usePlatformStore } from '@/stores'
import type { EdgeNodeDevice } from '@/types'

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [val: boolean]
}>()

const router = useRouter()
const authStore = useAuthStore()
const platformStore = usePlatformStore()
const { scripts, runScript } = useDemoScript()

function handleRunScript(eventNo: number) {
  emit('update:modelValue', false)
  runScript(eventNo)
}

function handleToggleOffline(node: EdgeNodeDevice, val: string | number | boolean) {
  const offline = Boolean(val)
  platformStore.toggleEdgeOfflineAutonomy(node.id, offline)
  if (offline) {
    ElMessage.warning(`${node.code} 已切入断网自治缓存模式（本地缓存 ${node.cachedAlarmCount} 条）`)
  } else {
    ElMessage.info(`${node.code} 已恢复联网，可在下方或设备页点击断点续传`)
  }
}

function handleCaptureOfflineAlarm(node: EdgeNodeDevice) {
  platformStore.captureOfflineEdgeAlarm(node.id)
  ElMessage.warning(`${node.code} 断网期间本地捕获 1 条 AI 告警（累计缓存 ${node.cachedAlarmCount} 条）`)
}

function handleSyncEdgeCache(node: EdgeNodeDevice) {
  const count = platformStore.syncEdgeCachedAlarms(node.id)
  if (count > 0) {
    platformStore.appendLog({
      type: 'operation',
      operator: authStore.user?.name || '管理员',
      role: authStore.user?.roleName || '运维',
      module: '设备与边缘节点',
      action: `RK3588 节点 ${node.code} 断点续传同步 ${count} 条缓存告警`,
      ip: node.ip,
      result: 'success'
    })
    ElMessage.success(`${node.code} 已完成 ${count} 条本地缓存告警断点续传`)
  }
}

function handleSwitchPersona(username: string) {
  const profile = authStore.switchDemoAccount(username)
  if (!profile) return
  emit('update:modelValue', false)
  ElMessage.success(`已切换当前视角：${profile.name}（${profile.roleName}）`)
  router.push('/dashboard')
}

async function handleResetData() {
  try {
    await ElMessageBox.confirm(
      '将清空 localStorage 持久化状态，并按当前系统时间重新初始化全部点位、作业票、告警、隐患、人员与规则数据。是否继续？',
      '一键重置初始数据',
      {
        confirmButtonText: '确认重置',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    resetAllDemoData({ keepAuth: true })
    emit('update:modelValue', false)
    ElMessage.success('已重置为最新系统时间基准的初始演示数据')
  } catch {
    // cancelled
  }
}
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    title="演示工具箱（内部演练与场景控制）"
    size="460px"
    @close="emit('update:modelValue', false)"
  >
    <div class="space-y-6 text-sm">
      <!-- 1. 7 大预设演示剧本 -->
      <section class="space-y-2.5">
        <div class="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
          <el-icon class="text-risk-critical"><VideoPlay /></el-icon>
          <span>预设安全红线演示剧本（一键触发实时告警）</span>
        </div>
        <div class="space-y-2">
          <button
            v-for="s in scripts"
            :key="s.id"
            type="button"
            class="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-brand dark:border-cockpit-border dark:bg-cockpit-surface"
            @click="handleRunScript(s.eventNo)"
          >
            <span class="truncate font-medium">{{ s.title }}</span>
            <RiskTag :red-line="s.redLine" />
          </button>
        </div>
      </section>

      <!-- 2. RK3588 模拟断网自治 -->
      <section class="space-y-2.5 border-t border-slate-200 pt-5 dark:border-cockpit-border">
        <div class="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
          <el-icon class="text-brand"><Cpu /></el-icon>
          <span>RK3588 边缘节点「模拟断网自治」演练</span>
        </div>
        <div class="space-y-2.5">
          <div
            v-for="node in platformStore.edgeNodes.slice(0, 4)"
            :key="node.id"
            class="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-cockpit-border dark:bg-cockpit-surface"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="truncate font-semibold">{{ node.code }}</div>
                <div class="truncate text-[12px] opacity-75">{{ node.name }}</div>
              </div>
              <el-switch
                :model-value="node.offlineAutonomyMode"
                active-text="断网"
                inactive-text="在线"
                @change="(v: string | number | boolean) => handleToggleOffline(node, v)"
              />
            </div>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span>本地缓存：<strong>{{ node.cachedAlarmCount }}</strong> 条</span>
              <div class="flex gap-1.5">
                <el-button
                  v-if="node.offlineAutonomyMode"
                  size="small"
                  type="warning"
                  plain
                  @click="handleCaptureOfflineAlarm(node)"
                >
                  + 捕获 1 条
                </el-button>
                <el-button
                  v-if="node.cachedAlarmCount > 0"
                  size="small"
                  type="primary"
                  @click="handleSyncEdgeCache(node)"
                >
                  <el-icon class="mr-0.5"><Upload /></el-icon>
                  断点续传
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. 应急联锁指令链路回执模式 -->
      <section class="space-y-2.5 border-t border-slate-200 pt-5 dark:border-cockpit-border">
        <div class="font-bold text-slate-900 dark:text-[#F8FAFC]">应急联动回执演练模式（下一次指令生效）</div>
        <el-radio-group
          :model-value="platformStore.nextCommandOutcome"
          @change="(v: string | number | boolean | undefined) => platformStore.setNextCommandOutcome(String(v) as 'normal' | 'timeout' | 'failed')"
        >
          <el-radio-button value="normal">正常执行</el-radio-button>
          <el-radio-button value="timeout">模拟链路超时</el-radio-button>
          <el-radio-button value="failed">模拟执行失败</el-radio-button>
        </el-radio-group>
      </section>

      <!-- 4. 体验视角快速切换 -->
      <section class="space-y-2.5 border-t border-slate-200 pt-5 dark:border-cockpit-border">
        <div class="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
          <el-icon class="text-brand"><User /></el-icon>
          <span>快速切换角色视角</span>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <el-button
            v-for="acc in MOCK_ACCOUNTS"
            :key="acc.username"
            :type="authStore.user?.username === acc.username ? 'primary' : 'default'"
            plain
            @click="handleSwitchPersona(acc.username)"
          >
            {{ acc.role === 'admin' ? '管理员' : acc.role === 'safety' ? '安全员' : '监管员' }}
          </el-button>
        </div>
      </section>

      <!-- 5. 一键重置初始数据 -->
      <section class="border-t border-slate-200 pt-5 dark:border-cockpit-border">
        <el-button type="danger" plain class="w-full" @click="handleResetData">
          <el-icon class="mr-1.5"><RefreshLeft /></el-icon>
          一键重置初始数据（按当前系统时间重建）
        </el-button>
      </section>
    </div>
  </el-drawer>
</template>
