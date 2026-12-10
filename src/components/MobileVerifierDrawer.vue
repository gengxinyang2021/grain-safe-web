<script setup lang="ts">
import { Camera, Check, EditPen, Iphone, UserFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { usePermitStore } from '@/stores'

const props = defineProps<{
  modelValue: boolean
  permitId: string
}>()

const emit = defineEmits<{
  'update:modelValue': [val: boolean]
}>()

const permitStore = usePermitStore()
const scanningFace = ref(false)
const reportingGas = ref(false)
const signingShift = ref(false)

const permit = computed(() => permitStore.getPermitById(props.permitId))

function handleGuardianFaceVerify() {
  if (!permit.value) return
  scanningFace.value = true
  window.setTimeout(() => {
    scanningFace.value = false
    permitStore.completeMobileStep(
      permit.value!.id,
      'guardian_face',
      permit.value!.guardianName
    )
    ElMessage.success('移动端活体刷脸通过！PC 端“专职监护人刷脸到场”核验项已实时变绿')
  }, 600)
}

function handleGasReport() {
  if (!permit.value) return
  reportingGas.value = true
  window.setTimeout(() => {
    reportingGas.value = false
    permitStore.completeMobileStep(
      permit.value!.id,
      'gas_report',
      permit.value!.guardianName
    )
    ElMessage.success('便携式四合一气体检测仪拍照上报成功，已同步写入作业日志')
  }, 500)
}

function handlePreShiftSign() {
  if (!permit.value) return
  signingShift.value = true
  window.setTimeout(() => {
    signingShift.value = false
    permitStore.completeMobileStep(
      permit.value!.id,
      'pre_shift_sign',
      permit.value!.guardianName
    )
    ElMessage.success('班前安全交底电子签字完成！PC 端“应急装备确认”核验项已实时变绿')
  }, 500)
}
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    title="模拟现场移动端（粮安智控 App）"
    size="440px"
    destroy-on-close
    @close="emit('update:modelValue', false)"
  >
    <div v-if="permit" class="flex flex-col items-center">
      <!-- Realistic Smartphone Frame -->
      <div class="w-full max-w-[360px] overflow-hidden rounded-[32px] border-[6px] border-slate-800 bg-slate-100 shadow-2xl">
        <!-- Phone Status Bar -->
        <div class="flex items-center justify-between bg-slate-900 px-5 py-2.5 text-[13px] text-white">
          <span class="font-mono font-semibold">15:26</span>
          <div class="h-4 w-20 rounded-full bg-black" />
          <span class="flex items-center gap-1 text-emerald-400">
            <el-icon><Iphone /></el-icon>
            5G
          </span>
        </div>

        <!-- Mobile App Header -->
        <div class="bg-brand px-4 py-4 text-white">
          <div class="text-[13px] text-blue-100">现场作业开工核验 · 实时同步 PC 监管端</div>
          <div class="mt-1 text-base font-bold">{{ permit.zoneName }}</div>
          <div class="mt-0.5 font-mono text-[13px] text-blue-100">{{ permit.code }}</div>
        </div>

        <!-- Mobile Interactive Steps -->
        <div class="space-y-3.5 p-4">
          <!-- Step 1: Guardian Face Check-in -->
          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-sm font-bold text-slate-800">
                <el-icon class="text-brand"><UserFilled /></el-icon>
                <span>1. 监护人刷脸到场打卡</span>
              </div>
              <el-tag :type="permit.mobileState.guardianFaceVerified ? 'success' : 'warning'" size="small">
                {{ permit.mobileState.guardianFaceVerified ? '已到岗' : '待核验' }}
              </el-tag>
            </div>
            <p class="mt-1.5 text-[13px] text-slate-600">
              指定监护人：<strong>{{ permit.guardianName }}</strong>（活体识别 + GPS 仓口定位）
            </p>
            <div
              v-if="permit.mobileState.guardianFaceVerified"
              class="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700"
            >
              <el-icon><Check /></el-icon>
              <span>刷脸通过：{{ permit.mobileState.guardianVerifyTime }}</span>
            </div>
            <el-button
              v-else
              type="primary"
              class="mt-3 w-full"
              :loading="scanningFace"
              @click="handleGuardianFaceVerify"
            >
              {{ scanningFace ? '正在活体人脸比对...' : '一键模拟监护人刷脸到场' }}
            </el-button>
          </div>

          <!-- Step 2: Portable Gas Detector Photo Upload -->
          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-sm font-bold text-slate-800">
                <el-icon class="text-brand"><Camera /></el-icon>
                <span>2. 便携式气体仪拍照上报</span>
              </div>
              <el-tag :type="permit.mobileState.gasDetectorReported ? 'success' : 'info'" size="small">
                {{ permit.mobileState.gasDetectorReported ? '已上报' : '待上报' }}
              </el-tag>
            </div>
            <p class="mt-1.5 text-[13px] text-slate-600">
              现场便携四合一检测仪读数拍照存证（O2 / PH3 / 可燃气）
            </p>
            <div
              v-if="permit.mobileState.gasDetectorReported"
              class="mt-2.5 rounded-lg bg-blue-50 px-3 py-2 text-[13px] text-blue-800"
            >
              {{ permit.mobileState.gasReportSummary || '已回传现场检测仪读数照' }}
            </div>
            <el-button
              v-else
              type="primary"
              plain
              class="mt-3 w-full"
              :loading="reportingGas"
              @click="handleGasReport"
            >
              {{ reportingGas ? '正在上传 OCR 读数...' : '一键模拟拍照上报气体读数' }}
            </el-button>
          </div>

          <!-- Step 3: Pre-shift Briefing Electronic Signature -->
          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-sm font-bold text-slate-800">
                <el-icon class="text-brand"><EditPen /></el-icon>
                <span>3. 班前安全交底电子签字</span>
              </div>
              <el-tag :type="permit.mobileState.preShiftSigned ? 'success' : 'warning'" size="small">
                {{ permit.mobileState.preShiftSigned ? '已签字' : '待签字' }}
              </el-tag>
            </div>
            <p class="mt-1.5 text-[13px] text-slate-600">
              确认呼吸器、三脚架、防坠装备齐全并告知四大红线应急措施
            </p>
            <div
              v-if="permit.mobileState.preShiftSigned"
              class="mt-2.5 rounded-lg border border-dashed border-emerald-300 bg-emerald-50 p-2.5 text-center"
            >
              <svg viewBox="0 0 220 44" class="mx-auto h-9 w-44">
                <path
                  d="M18 30 C 32 10, 48 10, 56 26 C 64 38, 76 12, 92 22 C 110 34, 128 14, 146 24 C 166 34, 184 18, 202 22"
                  fill="none"
                  stroke="#1D4ED8"
                  stroke-width="2.5"
                  stroke-linecap="round"
                />
              </svg>
              <div class="text-[13px] text-emerald-700">
                电子签字已完成 · {{ permit.mobileState.preShiftSignTime }}
              </div>
            </div>
            <el-button
              v-else
              type="primary"
              class="mt-3 w-full"
              :loading="signingShift"
              @click="handlePreShiftSign"
            >
              {{ signingShift ? '正在写入电子签名...' : '一键完成班前交底电子签字' }}
            </el-button>
          </div>
        </div>
      </div>

      <div class="mt-4 w-full max-w-[360px] rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-[13px] text-blue-800">
        提示：移动端每完成一项操作，左侧 PC 端「开工条件核验」面板将实时刷新状态，9 项全绿即可点击「允许开工」。
      </div>
    </div>
  </el-drawer>
</template>
