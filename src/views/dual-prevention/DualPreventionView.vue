<script setup lang="ts">
import { Check, Printer } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import DepotSvgMap from '@/components/DepotSvgMap.vue'
import RiskTag from '@/components/RiskTag.vue'
import { RED_LINE_META, RISK_LEVEL_META } from '@/constants'
import { useAuthStore, useDeviceStore, useSystemStore } from '@/stores'
import type { DepotZone, RiskLevel } from '@/types'

const authStore = useAuthStore()
const deviceStore = useDeviceStore()
const systemStore = useSystemStore()

const activeTab = ref<'map' | 'units' | 'plans' | 'cards'>('map')
const selectedZone = ref<DepotZone | null>(null)
const checklistDialogVisible = ref(false)
const activePlanName = ref('')
const checklistItems = ref([
  { id: 'c1', text: '固定式 PH3 / O2 / 粉尘在线监测仪表显示正常且在强制标定有效期内', checked: true },
  { id: 'c2', text: '仓房门禁与防爆声光报警器、轴流/除尘风机联锁信号正常', checked: true },
  { id: 'c3', text: '有限空间救援三脚架、正压式空气呼吸器（≥28MPa）及防毒面具配置齐全', checked: true },
  { id: 'c4', text: '粉尘涉爆区无超 1mm 积尘堆积，防爆电器接地完好', checked: true },
  { id: 'c5', text: '高处作业生命线锚点及双钩五点式安全带检定合格', checked: true }
])

const activeDepot = computed(() => {
  const id = authStore.currentDepotId === 'all' ? 'depot-01' : authStore.currentDepotId
  return deviceStore.getDepotById(id) || deviceStore.depots[0]
})

const fourColorStats = computed(() => {
  const zones = activeDepot.value.zones
  const levels: RiskLevel[] = ['critical', 'high', 'medium', 'low']
  return levels.map((lv) => ({
    level: lv,
    meta: RISK_LEVEL_META[lv],
    count: zones.filter((z) => z.riskLevel === lv).length
  }))
})

const highlightedRiskUnit = computed(() => {
  if (!selectedZone.value) return systemStore.riskUnits[0]
  return (
    systemStore.riskUnits.find((u) => u.zoneId === selectedZone.value!.id) ||
    systemStore.riskUnits[0]
  )
})

function openChecklist(planName: string) {
  activePlanName.value = planName
  checklistDialogVisible.value = true
}

function submitChecklist() {
  checklistDialogVisible.value = false
  ElMessage.success(`已完成「${activePlanName.value}」数字化安全检查表点检并自动归档`)
}

function printNoticeCard(unitName: string) {
  ElMessage.success(`已生成「${unitName}」岗位风险告知卡（支持张贴仓门二维码联动）`)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Four-Color Risk Summary Strip -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <div
        v-for="item in fourColorStats"
        :key="item.level"
        class="rounded-xl border border-admin-border bg-white px-5 py-4 shadow-sm"
      >
        <div class="flex items-center justify-between">
          <span class="text-sm font-semibold text-slate-700">{{ item.meta.label }}区域</span>
          <span class="h-3 w-3 rounded-full" :style="{ backgroundColor: item.meta.color }" />
        </div>
        <div class="kpi-number mt-2" :style="{ color: item.meta.color }">
          {{ item.count }} <span class="text-sm font-normal text-slate-500">个单元</span>
        </div>
      </div>
    </div>

    <!-- Main Tabbed Workspace -->
    <div class="rounded-xl border border-admin-border bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <button
          v-for="tab in [
            { label: '库区风险四色图', value: 'map' },
            { label: '风险单元与管控台账', value: 'units' },
            { label: '巡检计划与检查表', value: 'plans' },
            { label: '岗位风险告知卡', value: 'cards' }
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

      <!-- Tab 1: Four-Color Risk Vector Map -->
      <div v-if="activeTab === 'map'" class="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div class="xl:col-span-8">
          <DepotSvgMap
            :depot="activeDepot"
            :selected-zone-id="selectedZone?.id"
            color-mode="risk"
            :dark-surface="false"
            @select-zone="(z) => (selectedZone = z)"
          />
        </div>
        <div class="xl:col-span-4">
          <div class="h-full rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-base font-bold text-slate-900">
                {{ selectedZone?.name || highlightedRiskUnit.zoneName }} · 风险辨识卡
              </span>
              <RiskTag :level="selectedZone?.riskLevel || highlightedRiskUnit.riskLevel" />
            </div>
            <div class="mt-2 text-sm text-slate-600">
              所属单元：<strong>{{ highlightedRiskUnit.unitName }}</strong>
            </div>
            <div class="mt-3">
              <RiskTag :red-line="highlightedRiskUnit.redLine" />
            </div>
            <div class="mt-4 space-y-3 text-sm">
              <div>
                <div class="font-semibold text-slate-800">主要致险因素</div>
                <ul class="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  <li v-for="f in highlightedRiskUnit.hazardFactors" :key="f">{{ f }}</li>
                </ul>
              </div>
              <div>
                <div class="font-semibold text-slate-800">工程与管理管控措施</div>
                <ul class="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  <li v-for="m in highlightedRiskUnit.controlMeasures" :key="m">{{ m }}</li>
                </ul>
              </div>
              <div class="rounded-lg border border-blue-200 bg-blue-50 p-3 text-[13px] text-blue-900">
                责任人：<strong>{{ highlightedRiskUnit.responsiblePerson }}</strong> ｜
                巡检频次：{{ highlightedRiskUnit.inspectFrequency }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 2: Risk Units Table -->
      <div v-else-if="activeTab === 'units'" class="mt-4">
        <el-table :data="systemStore.riskUnits" stripe class="w-full">
          <el-table-column prop="unitName" label="风险单元名称" min-width="220" />
          <el-table-column prop="zoneName" label="所在仓房" width="145" />
          <el-table-column label="四色分级" width="120">
            <template #default="{ row }">
              <RiskTag :level="row.riskLevel" />
            </template>
          </el-table-column>
          <el-table-column label="关联红线" width="140">
            <template #default="{ row }">
              <RiskTag :red-line="row.redLine" />
            </template>
          </el-table-column>
          <el-table-column label="核心管控措施" min-width="260">
            <template #default="{ row }">{{ row.controlMeasures.join('；') }}</template>
          </el-table-column>
          <el-table-column prop="responsiblePerson" label="包保责任人" width="110" />
          <el-table-column prop="inspectFrequency" label="巡检频次" width="110" />
        </el-table>
      </div>

      <!-- Tab 3: Inspection Plans & Checklists -->
      <div v-else-if="activeTab === 'plans'" class="mt-4">
        <el-table :data="systemStore.inspectionPlans" stripe class="w-full">
          <el-table-column prop="name" label="专项巡检计划" min-width="240" />
          <el-table-column prop="scope" label="覆盖范围" min-width="190" />
          <el-table-column prop="frequency" label="执行频次" width="160" />
          <el-table-column prop="executor" label="执行人" width="100" />
          <el-table-column label="当月完成率" width="180">
            <template #default="{ row }">
              <el-progress :percentage="row.completionRate" />
            </template>
          </el-table-column>
          <el-table-column prop="nextRunDate" label="下次执行时间" width="160" />
          <el-table-column label="操作" width="140">
            <template #default="{ row }">
              <el-button link type="primary" @click="openChecklist(row.name)">
                <el-icon class="mr-1"><Check /></el-icon>
                填报检查表
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Tab 4: Risk Notice Cards -->
      <div v-else class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div
          v-for="u in systemStore.riskUnits"
          :key="u.id"
          class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div
            class="flex items-center justify-between px-4 py-2.5 text-white"
            :style="{ backgroundColor: RISK_LEVEL_META[u.riskLevel].color }"
          >
            <span class="font-bold">{{ u.zoneName }} · 风险告知卡</span>
            <span class="text-[13px] font-semibold">{{ RISK_LEVEL_META[u.riskLevel].label }}</span>
          </div>
          <div class="space-y-2.5 p-4 text-sm">
            <div class="font-bold text-slate-900">{{ u.unitName }}</div>
            <div class="text-[13px] text-slate-600">
              <strong>红线阈值：</strong>{{ RED_LINE_META[u.redLine].thresholdHint }}
            </div>
            <div>
              <div class="font-semibold text-slate-800">主要危险因素：</div>
              <div class="text-slate-600">{{ u.hazardFactors.join('、') }}</div>
            </div>
            <div>
              <div class="font-semibold text-slate-800">必须落实措施：</div>
              <div class="text-slate-600">{{ u.controlMeasures.join('；') }}</div>
            </div>
            <div class="flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span class="text-[13px] text-slate-500">责任人：{{ u.responsiblePerson }}</span>
              <el-button link type="primary" @click="printNoticeCard(u.unitName)">
                <el-icon class="mr-1"><Printer /></el-icon>
                打印告知牌
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Digital Checklist Dialog -->
    <el-dialog v-model="checklistDialogVisible" :title="`安全风险分级管控检查表 · ${activePlanName}`" width="600px">
      <div class="space-y-2.5">
        <div
          v-for="item in checklistItems"
          :key="item.id"
          class="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <el-checkbox v-model="item.checked">{{ item.text }}</el-checkbox>
        </div>
      </div>
      <template #footer>
        <el-button @click="checklistDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitChecklist">提交检查记录</el-button>
      </template>
    </el-dialog>
  </div>
</template>
