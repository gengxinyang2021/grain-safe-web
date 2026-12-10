<script setup lang="ts">
import dayjs from 'dayjs'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { AiBoundingBox, CameraDevice } from '@/types'

const props = withDefaults(
  defineProps<{
    camera?: CameraDevice
    boxes?: AiBoundingBox[]
    sensorBadge?: string
    sensorReadings?: string[]
    compact?: boolean
    active?: boolean
    snapshotMode?: boolean
    defaultExpanded?: boolean
  }>(),
  {
    boxes: () => [],
    sensorBadge: '',
    sensorReadings: () => [],
    compact: false,
    active: false,
    snapshotMode: false,
    defaultExpanded: false
  }
)

const canvasRef = ref<HTMLCanvasElement>()
const timestampText = ref(dayjs().format('YYYY-MM-DD HH:mm:ss'))
const overlayExpanded = ref(props.snapshotMode || props.defaultExpanded)
const showDetails = computed(() => props.snapshotMode || overlayExpanded.value)

watch(
  () => [props.snapshotMode, props.defaultExpanded],
  ([snap, defExp]) => {
    if (snap) overlayExpanded.value = true
    else if (defExp) overlayExpanded.value = true
  }
)

function handleCanvasClick() {
  if (props.snapshotMode || props.camera?.status === 'offline') return
  overlayExpanded.value = !overlayExpanded.value
}

let rafId = 0
let frameTick = 0

function drawScene() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  frameTick += 1

  if (!props.snapshotMode) {
    timestampText.value = dayjs().format('YYYY-MM-DD HH:mm:ss')
  }

  // Dark surveillance camera base background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h)
  bgGrad.addColorStop(0, '#071122')
  bgGrad.addColorStop(0.55, '#0C1A33')
  bgGrad.addColorStop(1, '#050B16')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  // Subtle camera perspective floor grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)'
  ctx.lineWidth = 1
  for (let i = 1; i <= 6; i += 1) {
    const y = h * 0.56 + (i / 6) * (h * 0.44)
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
  for (let i = -4; i <= 4; i += 1) {
    ctx.beginPath()
    ctx.moveTo(w / 2 + i * 36, h * 0.56)
    ctx.lineTo(w / 2 + i * 140, h)
    ctx.stroke()
  }

  // Grain warehouse / silo / conveyor wireframe tailored by sceneType
  const scene = props.camera?.sceneType ?? 'flat_warehouse'
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.34)'
  ctx.lineWidth = 1.5
  if (scene === 'flat_warehouse') {
    ctx.beginPath()
    ctx.moveTo(0, h * 0.25)
    ctx.lineTo(w * 0.5, h * 0.08)
    ctx.lineTo(w, h * 0.25)
    ctx.stroke()
    ctx.fillStyle = 'rgba(30, 58, 138, 0.26)'
    ctx.beginPath()
    ctx.moveTo(w * 0.06, h * 0.88)
    ctx.lineTo(w * 0.24, h * 0.54)
    ctx.lineTo(w * 0.76, h * 0.54)
    ctx.lineTo(w * 0.94, h * 0.88)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (scene === 'silo_top') {
    ctx.strokeRect(w * 0.12, h * 0.34, w * 0.76, h * 0.34)
    for (let x = w * 0.18; x < w * 0.86; x += 48) {
      ctx.beginPath()
      ctx.moveTo(x, h * 0.34)
      ctx.lineTo(x, h * 0.68)
      ctx.stroke()
    }
  } else if (scene === 'conveyor_pit') {
    ctx.strokeRect(w * 0.1, h * 0.2, w * 0.22, h * 0.72)
    ctx.beginPath()
    ctx.moveTo(w * 0.32, h * 0.76)
    ctx.lineTo(w * 0.92, h * 0.48)
    ctx.lineTo(w * 0.92, h * 0.58)
    ctx.lineTo(w * 0.32, h * 0.86)
    ctx.closePath()
    ctx.stroke()
  } else {
    ctx.strokeRect(w * 0.28, h * 0.2, w * 0.44, h * 0.68)
    ctx.setLineDash([6, 4])
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'
    ctx.strokeRect(w * 0.16, h * 0.52, w * 0.3, h * 0.36)
    ctx.setLineDash([])
  }

  // Animated subtle scan line
  if (!props.snapshotMode && props.camera?.status !== 'offline') {
    const scanY = (frameTick * 1.6) % h
    const scanGrad = ctx.createLinearGradient(0, scanY - 14, 0, scanY + 14)
    scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)')
    scanGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)')
    scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)')
    ctx.fillStyle = scanGrad
    ctx.fillRect(0, scanY - 14, w, 28)
  }

  // Draw AI Detection Bounding Boxes ONLY when expanded (or snapshotMode)
  if (showDetails.value) {
    const effectiveBoxes: AiBoundingBox[] =
      props.boxes.length > 0
        ? props.boxes
        : props.camera && props.camera.aiEnabled && props.camera.status === 'online'
          ? props.camera.hasActiveAlarm
            ? [
                { label: 'Person 0.96', confidence: 0.96, x: 40, y: 34, w: 18, h: 40, color: '#EF4444' },
                {
                  label: `${props.camera.aiAlgorithms[0] || 'Violation'} 0.93`,
                  confidence: 0.93,
                  x: 34,
                  y: 26,
                  w: 32,
                  h: 52,
                  color: '#F97316'
                }
              ]
            : props.camera.currentPersonCount > 0
              ? [
                  { label: 'Person 0.95', confidence: 0.95, x: 32, y: 38, w: 15, h: 36, color: '#22C55E' },
                  { label: 'Helmet OK 0.94', confidence: 0.94, x: 35, y: 36, w: 9, h: 9, color: '#38BDF8' }
                ]
              : []
          : []

    const driftX = props.snapshotMode ? 0 : Math.sin(frameTick * 0.035) * 6

    effectiveBoxes.forEach((box, idx) => {
      const bx = (box.x / 100) * w + (idx === 0 ? driftX : driftX * 0.4)
      const by = (box.y / 100) * h
      const bw = (box.w / 100) * w
      const bh = (box.h / 100) * h

      if (box.label.toLowerCase().includes('person')) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)'
        ctx.beginPath()
        ctx.arc(bx + bw / 2, by + bh * 0.16, Math.min(bw, bh) * 0.16, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillRect(bx + bw * 0.28, by + bh * 0.3, bw * 0.44, bh * 0.42)
      }

      ctx.save()
      ctx.strokeStyle = box.color
      ctx.lineWidth = 2
      ctx.shadowColor = box.color
      ctx.shadowBlur = 10
      ctx.strokeRect(bx, by, bw, bh)
      ctx.restore()

      const tick = 10
      ctx.strokeStyle = '#F8FAFC'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(bx, by + tick)
      ctx.lineTo(bx, by)
      ctx.lineTo(bx + tick, by)
      ctx.moveTo(bx + bw - tick, by)
      ctx.lineTo(bx + bw, by)
      ctx.lineTo(bx + bw, by + tick)
      ctx.stroke()

      ctx.font = '600 12px "JetBrains Mono", Consolas, monospace'
      const textW = ctx.measureText(box.label).width + 12
      const tagY = Math.max(22, by - 22)
      ctx.fillStyle = box.color
      ctx.fillRect(bx, tagY, textW, 20)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(box.label, bx + 6, tagY + 14)
    })
  }

  if (!props.snapshotMode) {
    rafId = window.requestAnimationFrame(drawScene)
  }
}

function captureScreenshot(): string {
  return canvasRef.value ? canvasRef.value.toDataURL('image/png') : ''
}

defineExpose({ captureScreenshot })

onMounted(() => {
  drawScene()
})

onUnmounted(() => {
  if (rafId) window.cancelAnimationFrame(rafId)
})
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-lg border bg-[#060C18] transition-all"
    :class="[
      !snapshotMode && camera?.status !== 'offline' ? 'cursor-pointer' : '',
      active
        ? 'border-brand-indicator ring-2 ring-brand-indicator/40'
        : camera?.hasActiveAlarm
          ? 'border-risk-critical/80'
          : 'border-cockpit-border'
    ]"
    @click="handleCanvasClick"
  >
    <canvas
      ref="canvasRef"
      :width="compact ? 480 : 640"
      :height="compact ? 270 : 360"
      class="block aspect-video w-full"
    />

    <!-- Top-Left HUD (Always visible): 点位名 -->
    <div class="pointer-events-none absolute left-2.5 top-2 flex max-w-[60%] items-center gap-1.5 rounded bg-[#070D19]/80 px-2.5 py-1 text-[13px] backdrop-blur-sm">
      <span
        v-if="!snapshotMode && camera?.status !== 'offline'"
        class="h-2 w-2 shrink-0 rounded-full"
        :class="camera?.hasActiveAlarm ? 'animate-ping bg-red-500' : 'bg-emerald-400'"
      />
      <span class="truncate font-medium text-[#F8FAFC]">
        {{ camera?.name || camera?.code || 'CAM-AI-LIVE' }}
      </span>
    </div>

    <!-- Top-Right HUD (Always visible): 当前时间 -->
    <div
      class="tabular-nums pointer-events-none absolute right-2.5 top-2 rounded bg-[#070D19]/80 px-2 py-1 font-mono text-[12px] text-brand-indicator backdrop-blur-sm"
    >
      {{ timestampText }}
    </div>

    <!-- Subtle hover hint when collapsed -->
    <div
      v-if="!showDetails && camera?.status !== 'offline'"
      class="pointer-events-none absolute bottom-2 right-2.5 rounded bg-[#070D19]/80 px-2 py-0.5 text-[12px] text-[#CBD5E1] opacity-0 transition-opacity group-hover:opacity-100"
    >
      点击展开 AI 识别框与实时气体读数
    </div>

    <!-- Expanded Bottom HUD Strip: AI 状态 + 实时气体读数 -->
    <div
      v-if="showDetails && camera?.status !== 'offline'"
      class="pointer-events-none absolute inset-x-2.5 bottom-2 flex flex-wrap items-center justify-between gap-1.5"
    >
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          v-if="camera?.aiEnabled"
          class="rounded bg-[rgba(37,99,235,0.45)] px-2 py-0.5 text-[12px] font-medium text-[#E0F2FE] backdrop-blur-sm"
        >
          AI 识别已展开
        </span>
        <span
          v-if="sensorBadge"
          class="tabular-nums rounded bg-red-500/85 px-2 py-0.5 font-mono text-[12px] font-semibold text-white"
        >
          {{ sensorBadge }}
        </span>
        <span
          v-for="reading in sensorReadings"
          :key="reading"
          class="tabular-nums rounded bg-[#070D19]/85 px-2 py-0.5 font-mono text-[12px] text-[#E2E8F0] ring-1 ring-cockpit-border/80"
        >
          {{ reading }}
        </span>
      </div>
      <span v-if="!snapshotMode && !compact" class="rounded bg-[#070D19]/75 px-2 py-0.5 text-[12px] text-brand-indicator">
        点击收起叠层
      </span>
    </div>

    <!-- Offline Overlay -->
    <div
      v-if="camera?.status === 'offline'"
      class="absolute inset-0 flex flex-col items-center justify-center bg-[#070D19]/85 text-[#CBD5E1]"
    >
      <div class="rounded-full border border-slate-600 px-3 py-1 text-sm font-semibold text-slate-300">
        信号离线 · NO SIGNAL
      </div>
      <div class="mt-2 text-[13px] text-slate-400">{{ camera.name }}（请检查 PoE 供电或边缘盒链路）</div>
    </div>
  </div>
</template>
