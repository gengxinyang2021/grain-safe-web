<script setup lang="ts">
import { Clock, RefreshLeft, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import RiskTag from '@/components/RiskTag.vue'
import { PERMIT_TYPE_META, REGULATION_MAP } from '@/constants'
import { MOCK_ACCOUNTS } from '@/mocks'
import { useAuthStore, usePlatformStore, type ThresholdVersionRecord } from '@/stores'

const authStore = useAuthStore()
const platformStore = usePlatformStore()

const activeTab = ref<'rules' | 'org' | 'dict' | 'notify' | 'logs'>('rules')
const logTypeFilter = ref<'' | 'operation' | 'login'>('')
const logKeyword = ref('')

// 绑定单一数据源的阈值草稿
const draftThresholds = reactive({ ...platformStore.thresholdConfig })
const confirmThresholdDialog = ref(false)
const thresholdChangeReason = ref('')
const historyDrawerOpen = ref(false)

watch(
  () => platformStore.thresholdConfig,
  (val) => {
    draftThresholds.ph3Danger = val.ph3Danger
    draftThresholds.o2LowDanger = val.o2LowDanger
    draftThresholds.dustDanger = val.dustDanger
    draftThresholds.guardianAbsentSec = val.guardianAbsentSec
  },
  { deep: true }
)

const thresholdDiffs = computed(() => {
  const cur = platformStore.thresholdConfig
  const items: { label: string; before: string; after: string }[] = []
  if (draftThresholds.ph3Danger !== cur.ph3Danger) {
    items.push({ label: 'PH3 磷化氢红线', before: `${cur.ph3Danger} ppm`, after: `${draftThresholds.ph3Danger} ppm` })
  }
  if (draftThresholds.o2LowDanger !== cur.o2LowDanger) {
    items.push({ label: 'O2 氧气下限', before: `${cur.o2LowDanger} %VOL`, after: `${draftThresholds.o2LowDanger} %VOL` })
  }
  if (draftThresholds.dustDanger !== cur.dustDanger) {
    items.push({ label: '粉尘涉爆上限', before: `${cur.dustDanger} mg/m³`, after: `${draftThresholds.dustDanger} mg/m³` })
  }
  if (draftThresholds.guardianAbsentSec !== cur.guardianAbsentSec) {
    items.push({ label: '监护人离岗容忍', before: `${cur.guardianAbsentSec} 秒`, after: `${draftThresholds.guardianAbsentSec} 秒` })
  }
  return items
})

function openThresholdConfirm() {
  if (thresholdDiffs.value.length === 0) {
    ElMessage.info('当前阈值参数未发生变化，无需变更下发')
    return
  }
  thresholdChangeReason.value = ''
  confirmThresholdDialog.value = true
}

function submitThresholdChange() {
  if (thresholdChangeReason.value.trim().length < 4) {
    ElMessage.warning('请填写至少 4 个字的阈值变更依据说明')
    return
  }
  const rec = platformStore.updateThresholds(
    { ...draftThresholds },
    thresholdChangeReason.value,
    `${authStore.user?.name || '陈志远'} (${authStore.user?.username || 'admin'})`
  )
  confirmThresholdDialog.value = false
  ElMessage.success(`阈值已更新至 ${rec.version} 并同步下发至全部 RK3588 边缘计算节点！`)
}

async function handleRollbackVersion(ver: ThresholdVersionRecord) {
  try {
    await ElMessageBox.confirm(
      `确认将全局四大红线阈值一键回滚至历史版本 ${ver.version}（PH3≤${ver.values.ph3Danger}ppm / O2≥${ver.values.o2LowDanger}% / 粉尘≤${ver.values.dustDanger}mg/m³ / 离岗${ver.values.guardianAbsentSec}s）？`,
      '确认回滚历史阈值版本',
      { confirmButtonText: '确认回滚', cancelButtonText: '取消', type: 'warning' }
    )
    const nextRec = platformStore.rollbackThresholds(
      ver.id,
      `${authStore.user?.name || '陈志远'} (${authStore.user?.username || 'admin'})`
    )
    if (nextRec) {
      ElMessage.success(`已回滚至 ${ver.version}（生成审计记录 ${nextRec.version}）`)
    }
  } catch {
    // cancelled
  }
}

const messageTemplates = ref([
  {
    id: 'mt-1',
    name: '一级安全红线紧急告警短信模板',
    channel: '短信 + 语音外呼',
    content: '【粮安智控紧急告警】${depotName}${zoneName}触发${alarmType}（${reading}），请立即启动声光报警并核查现场撤离！'
  },
  {
    id: 'mt-2',
    name: '危险作业待审批与开工核验通知',
    channel: '移动端 App 推送',
    content: '【作业许可】${zoneName}提交了${permitType}（${code}），请安全科及库领导及时审批并监督 9 项开工条件核验。'
  },
  {
    id: 'mt-3',
    name: '重大事故隐患挂牌督办限期预警',
    channel: '短信 + 站内消息',
    content: '【挂牌督办】重大隐患 ${code} 距整改期限不足 12 小时，请责任人 ${assignee} 尽快上传整改佐证并申请复查销项。'
  }
])

const filteredLogs = computed(() => {
  const kw = logKeyword.value.trim().toLowerCase()
  return platformStore.systemLogs.filter((l) => {
    if (logTypeFilter.value && l.type !== logTypeFilter.value) return false
    if (kw && !l.action.toLowerCase().includes(kw) && !l.operator.toLowerCase().includes(kw) && !l.module.toLowerCase().includes(kw)) {
      return false
    }
    return true
  })
})

function sendTestTemplate(name: string) {
  ElMessage.success(`已发送「${name}」测试消息至当前管理员手机`)
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-xl border border-admin-border bg-white p-4 shadow-sm sm:p-5">
      <!-- Tabs -->
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <button
          v-for="tab in [
            { label: '告警等级与融合规则', value: 'rules' },
            { label: '组织机构与角色权限', value: 'org' },
            { label: '数据字典与审批流程', value: 'dict' },
            { label: '消息模板与参数配置', value: 'notify' },
            { label: '操作与登录审计日志', value: 'logs' }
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

      <!-- Tab 1: Fusion Rules (939px Safe) & Threshold Versioning/Rollback -->
      <div v-if="activeTab === 'rules'" class="mt-4 space-y-5">
        <div class="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-base font-bold text-slate-900">四大安全红线全局硬联锁阈值配置</span>
              <el-tag size="small" type="primary" effect="plain">
                当前生效：{{ platformStore.thresholdHistory[0]?.version || 'v1.0' }}
              </el-tag>
              <el-tag v-if="thresholdDiffs.length" size="small" type="warning">
                有 {{ thresholdDiffs.length }} 项待确认变更
              </el-tag>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <el-button size="small" plain @click="historyDrawerOpen = true">
                <el-icon class="mr-1"><Clock /></el-icon>
                变更历史与回滚（{{ platformStore.thresholdHistory.length }}）
              </el-button>
              <el-button type="primary" size="small" @click="openThresholdConfirm">
                保存并下发边缘节点
              </el-button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700">PH3 磷化氢红线 (ppm)</label>
              <el-input-number v-model="draftThresholds.ph3Danger" :step="0.05" :min="0.05" :max="1" class="w-full" />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700">O2 氧气下限 (%VOL)</label>
              <el-input-number v-model="draftThresholds.o2LowDanger" :step="0.1" :min="18" :max="20.5" class="w-full" />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700">粉尘涉爆上限 (mg/m³)</label>
              <el-input-number v-model="draftThresholds.dustDanger" :step="1" :min="10" :max="50" class="w-full" />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700">监护人离岗容忍 (秒)</label>
              <el-input-number v-model="draftThresholds.guardianAbsentSec" :step="10" :min="30" :max="300" class="w-full" />
            </div>
          </div>
        </div>

        <!-- 规则配置表：939px 下固定启停状态列在右侧，彻底避免裁切 -->
        <el-table :data="platformStore.fusionRules" stripe class="always-show-x-scroll w-full">
          <el-table-column prop="name" label="多模态融合规则名称" min-width="200" show-overflow-tooltip />
          <el-table-column label="关联红线" width="128">
            <template #default="{ row }">
              <RiskTag :red-line="row.redLine" />
            </template>
          </el-table-column>
          <el-table-column label="触发逻辑表达式" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <code class="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] text-slate-800">
                {{ row.conditionExpr }}
              </code>
            </template>
          </el-table-column>
          <el-table-column label="绑定法规条款" width="150" show-overflow-tooltip>
            <template #default="{ row }">
              {{ REGULATION_MAP[row.regulationId]?.clauseNo || row.regulationId }}
            </template>
          </el-table-column>
          <el-table-column label="启停状态" width="96" fixed="right" align="center">
            <template #default="{ row }">
              <el-switch
                :model-value="row.enabled"
                @change="
                  (v: string | number | boolean) => {
                    platformStore.toggleFusionRule(row.id, Boolean(v))
                    ElMessage.success(`规则「${row.name}」已${v ? '启用' : '停用'}`)
                  }
                "
              />
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Tab 2: Organizations & RBAC -->
      <div v-else-if="activeTab === 'org'" class="mt-4 space-y-5">
        <div>
          <h3 class="mb-2.5 text-base font-bold text-slate-900">在管组织机构与粮库清单</h3>
          <el-table :data="platformStore.depots" stripe class="w-full">
            <el-table-column prop="code" label="机构编码" width="120" />
            <el-table-column prop="name" label="粮库全称" min-width="190" />
            <el-table-column prop="region" label="所在地区" width="140" />
            <el-table-column prop="manager" label="库主任/安全第一责任人" width="160" />
            <el-table-column prop="phone" label="值班电话" width="145" />
            <el-table-column label="下辖仓房/风险区" width="130">
              <template #default="{ row }">{{ row.zones.length }} 个区域</template>
            </el-table-column>
          </el-table>
        </div>

        <div>
          <h3 class="mb-2.5 text-base font-bold text-slate-900">系统角色与操作权限边界矩阵</h3>
          <el-table :data="MOCK_ACCOUNTS" stripe class="w-full">
            <el-table-column prop="username" label="登录账号" width="120" />
            <el-table-column prop="name" label="姓名" width="100" />
            <el-table-column prop="roleName" label="角色名称" width="145" />
            <el-table-column prop="department" label="所属部门" min-width="180" />
            <el-table-column prop="personaTip" label="数据范围与操作权限边界" min-width="260" />
          </el-table>
        </div>
      </div>

      <!-- Tab 3: Dictionary & Approval Flow -->
      <div v-else-if="activeTab === 'dict'" class="mt-4 space-y-5">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-5">
          <h3 class="mb-4 text-base font-bold text-slate-900">电子危险作业票分级审批与硬联锁流程</h3>
          <el-steps :active="4" finish-status="success" align-center>
            <el-step title="1. 作业申请与冲突预检" description="校验特种证、黑名单与时段/空间冲突" />
            <el-step title="2. 部门/安全科复核" description="审核风险辨识与强制安全措施" />
            <el-step title="3. 库领导分级终审" description="一级高危作业由库主任签批" />
            <el-step title="4. 9项开工硬联锁核验" description="移动端刷脸 + PH3/O2/粉尘/标定全绿开工" />
            <el-step title="5. 全过程 AI 监护与关闭" description="作业中实时告警联动，完工留证归档" />
          </el-steps>
        </div>

        <div>
          <h3 class="mb-2.5 text-base font-bold text-slate-900">作业类型数据字典（10 大粮库危险作业）</h3>
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div
              v-for="(meta, key) in PERMIT_TYPE_META"
              :key="key"
              class="rounded-lg border border-slate-200 bg-white p-3"
            >
              <div class="font-semibold text-slate-900">{{ meta.label }}</div>
              <div class="mt-1.5 flex items-center justify-between">
                <span class="font-mono text-[13px] text-slate-400">{{ key }}</span>
                <RiskTag :red-line="meta.redLine" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 4: Message Templates -->
      <div v-else-if="activeTab === 'notify'" class="mt-4 space-y-3">
        <div
          v-for="tpl in messageTemplates"
          :key="tpl.id"
          class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-slate-900">{{ tpl.name }}</span>
              <el-tag size="small" effect="plain">{{ tpl.channel }}</el-tag>
            </div>
            <div class="mt-1.5 font-mono text-[13px] text-slate-600">{{ tpl.content }}</div>
          </div>
          <el-button type="primary" plain @click="sendTestTemplate(tpl.name)">发送测试通知</el-button>
        </div>
      </div>

      <!-- Tab 5: Audit Logs -->
      <div v-else class="mt-4 space-y-3">
        <div class="flex flex-wrap items-center gap-2.5">
          <el-input
            v-model="logKeyword"
            clearable
            placeholder="搜索操作人、模块或行为..."
            :prefix-icon="Search"
            class="w-64"
          />
          <el-radio-group v-model="logTypeFilter">
            <el-radio-button value="">全部日志</el-radio-button>
            <el-radio-button value="operation">操作日志</el-radio-button>
            <el-radio-button value="login">登录日志</el-radio-button>
          </el-radio-group>
        </div>

        <el-table :data="filteredLogs" stripe class="w-full">
          <el-table-column prop="time" label="时间" width="175" />
          <el-table-column label="类型" width="96">
            <template #default="{ row }">
              <el-tag :type="row.type === 'login' ? 'info' : 'primary'" size="small">
                {{ row.type === 'login' ? '登录日志' : '操作日志' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="operator" label="操作人" width="130" />
          <el-table-column prop="module" label="业务模块" width="135" />
          <el-table-column prop="action" label="具体操作内容" min-width="240" show-overflow-tooltip />
          <el-table-column prop="ip" label="终端 IP" width="130" />
          <el-table-column label="结果" width="82">
            <template #default="{ row }">
              <el-tag :type="row.result === 'success' ? 'success' : 'danger'" size="small">
                {{ row.result === 'success' ? '成功' : '失败' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- 阈值变更确认弹窗 -->
    <el-dialog v-model="confirmThresholdDialog" title="四大安全红线阈值变更二次确认" width="540px">
      <div class="space-y-4 text-sm">
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
          修改安全红线阈值将直接影响全部 6 台 RK3588 边缘节点的实时告警研判与作业票开工联锁，请核对以下变更差异：
        </div>

        <el-table :data="thresholdDiffs" border size="small">
          <el-table-column prop="label" label="参数项" />
          <el-table-column prop="before" label="变更前" />
          <el-table-column prop="after" label="变更后">
            <template #default="{ row }">
              <strong class="text-brand">{{ row.after }}</strong>
            </template>
          </el-table-column>
        </el-table>

        <div>
          <label class="mb-1.5 block font-semibold text-slate-700">变更依据与说明（必填）</label>
          <el-input
            v-model="thresholdChangeReason"
            type="textarea"
            :rows="2"
            placeholder="例如：根据夏季高温熏蒸专项防毒要求，从严收紧 PH3 安全阈值"
          />
        </div>
      </div>
      <template #footer>
        <el-button @click="confirmThresholdDialog = false">取消</el-button>
        <el-button type="primary" @click="submitThresholdChange">确认变更并下发</el-button>
      </template>
    </el-dialog>

    <!-- 阈值历史版本与一键回滚抽屉 -->
    <el-drawer v-model="historyDrawerOpen" title="四大红线阈值变更历史与一键回滚" size="560px">
      <div class="space-y-3 text-sm">
        <div
          v-for="(ver, idx) in platformStore.thresholdHistory"
          :key="ver.id"
          class="rounded-xl border p-4"
          :class="idx === 0 ? 'border-brand bg-blue-50/50' : 'border-slate-200 bg-white'"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="font-mono text-base font-bold text-brand">{{ ver.version }}</span>
              <el-tag v-if="idx === 0" size="small" type="success">当前生效</el-tag>
              <el-tag v-if="ver.isRollback" size="small" type="warning">回滚生成</el-tag>
            </div>
            <el-button
              v-if="idx > 0"
              size="small"
              type="warning"
              plain
              @click="handleRollbackVersion(ver)"
            >
              <el-icon class="mr-1"><RefreshLeft /></el-icon>
              一键回滚至此版本
            </el-button>
          </div>
          <div class="mt-2 font-mono text-[13px] text-slate-700">
            PH3 ≤ {{ ver.values.ph3Danger }}ppm ｜ O2 ≥ {{ ver.values.o2LowDanger }}% ｜ 粉尘 ≤ {{ ver.values.dustDanger }}mg/m³ ｜ 离岗 {{ ver.values.guardianAbsentSec }}s
          </div>
          <div class="mt-1.5 text-slate-600">变更说明：{{ ver.reason }}</div>
          <div class="mt-1 text-[12px] text-slate-400">
            操作人：{{ ver.operator }} · 时间：{{ ver.updatedAt }}
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
