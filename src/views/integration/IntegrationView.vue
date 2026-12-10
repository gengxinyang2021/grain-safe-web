<script setup lang="ts">
import { Connection, Document, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useSystemStore } from '@/stores'
import type { IntegrationSystemItem } from '@/types'
import { generateId, nowDateTime } from '@/utils/format'

const systemStore = useSystemStore()

const logDrawerVisible = ref(false)
const activeIntegration = ref<IntegrationSystemItem | null>(null)
const testingId = ref<string | null>(null)

const kpis = computed(() => {
  const list = systemStore.integrations
  const connected = list.filter((i) => i.status === 'connected').length
  const avgRate = list.length
    ? Number((list.reduce((acc, i) => acc + i.successRate, 0) / list.length).toFixed(1))
    : 100
  const avgLatency = list.length
    ? Math.round(list.reduce((acc, i) => acc + i.avgLatencyMs, 0) / list.length)
    : 0
  return [
    { label: '已对接外部平台', value: `${list.length} 套`, color: '#2563EB' },
    { label: '链路运行正常', value: `${connected} / ${list.length}`, color: '#22C55E' },
    { label: '接口平均成功率', value: `${avgRate}%`, color: '#0EA5E9' },
    { label: '平均响应延迟', value: `${avgLatency} ms`, color: '#3B82F6' }
  ]
})

function openLogs(item: IntegrationSystemItem) {
  activeIntegration.value = item
  logDrawerVisible.value = true
}

function handlePingTest(item: IntegrationSystemItem) {
  testingId.value = item.id
  window.setTimeout(() => {
    testingId.value = null
    const duration = 45 + Math.floor(Math.random() * 80)
    const time = nowDateTime()
    item.status = 'connected'
    item.lastSyncTime = time
    item.avgLatencyMs = duration
    item.logs.unshift({
      id: generateId('il'),
      time: time.slice(11),
      direction: 'push',
      summary: `手动执行心跳探活与数据通道验证（HTTP 200 OK）`,
      status: 'success',
      durationMs: duration
    })
    ElMessage.success(`${item.name} 链路探活成功，响应延迟 ${duration}ms`)
  }, 500)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Top KPI Strip -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <div
        v-for="k in kpis"
        :key="k.label"
        class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm"
      >
        <div class="text-sm font-medium text-slate-600">{{ k.label }}</div>
        <div class="kpi-number mt-2" :style="{ color: k.color }">{{ k.value }}</div>
      </div>
    </div>

    <!-- Integration Systems Cards -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div
        v-for="item in systemStore.integrations"
        :key="item.id"
        class="rounded-xl border border-admin-border bg-white p-5 shadow-sm transition hover:border-brand-hover"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-brand">
              <el-icon class="text-xl"><Connection /></el-icon>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-base font-bold text-slate-900">{{ item.name }}</span>
                <el-tag
                  :type="item.status === 'connected' ? 'success' : item.status === 'degraded' ? 'warning' : 'danger'"
                  size="small"
                >
                  {{ item.status === 'connected' ? '对接正常' : item.status === 'degraded' ? '延迟波动' : '断开' }}
                </el-tag>
              </div>
              <div class="mt-0.5 text-[13px] text-slate-500">
                {{ item.vendor }} · {{ item.category }}
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 space-y-2 rounded-lg bg-slate-50 p-3.5 text-sm text-slate-700">
          <div><strong>通讯协议：</strong>{{ item.protocol }}</div>
          <div class="truncate"><strong>接口地址：</strong><span class="font-mono text-[13px]">{{ item.endpoint }}</span></div>
          <div class="flex flex-wrap items-center gap-5">
            <span><strong>调用成功率：</strong><strong class="text-emerald-600">{{ item.successRate }}%</strong></span>
            <span><strong>平均延迟：</strong><span class="tabular-nums font-mono">{{ item.avgLatencyMs }} ms</span></span>
            <span><strong>最近同步：</strong><span class="tabular-nums font-mono">{{ item.lastSyncTime }}</span></span>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-end gap-2.5">
          <el-button plain :loading="testingId === item.id" @click="handlePingTest(item)">
            <el-icon class="mr-1"><Refresh /></el-icon>
            链路探活测试
          </el-button>
          <el-button type="primary" plain @click="openLogs(item)">
            <el-icon class="mr-1"><Document /></el-icon>
            接口日志（{{ item.logs.length }}）
          </el-button>
        </div>
      </div>
    </div>

    <!-- Interface Log Drawer -->
    <el-drawer
      v-model="logDrawerVisible"
      :title="activeIntegration ? `接口同步日志 · ${activeIntegration.name}` : '接口日志'"
      size="600px"
    >
      <div v-if="activeIntegration" class="space-y-4">
        <div class="rounded-lg border border-blue-200 bg-blue-50 p-3.5 text-sm text-blue-900">
          <div><strong>对接协议：</strong>{{ activeIntegration.protocol }}</div>
          <div class="mt-1 font-mono text-[13px]">{{ activeIntegration.endpoint }}</div>
        </div>
        <el-table :data="activeIntegration.logs" stripe class="w-full">
          <el-table-column prop="time" label="时间" width="100" />
          <el-table-column label="方向" width="80">
            <template #default="{ row }">
              <el-tag size="small" :type="row.direction === 'push' ? 'primary' : 'info'">
                {{ row.direction === 'push' ? '推送' : '拉取' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="summary" label="报文摘要" min-width="220" />
          <el-table-column label="耗时" width="85">
            <template #default="{ row }">{{ row.durationMs }}ms</template>
          </el-table-column>
          <el-table-column label="结果" width="85">
            <template #default="{ row }">
              <el-tag :type="row.status === 'success' ? 'success' : 'danger'" size="small">
                {{ row.status === 'success' ? '成功' : '重试' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </div>
</template>
