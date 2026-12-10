<script setup lang="ts">
import { ArrowDown, Checked, Lock, User } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_ACCOUNTS } from '@/mocks'
import { useAuthStore, usePlatformStore } from '@/stores'
import type { LoginPayload } from '@/types'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const platformStore = usePlatformStore()

const formRef = ref<FormInstance>()
const captchaCanvasRef = ref<HTMLCanvasElement>()
const submitting = ref(false)
const captchaCode = ref('')

const form = reactive<LoginPayload>({
  username: '',
  password: '',
  captcha: '',
  remember: true
})

const redLineTags = [
  { label: '熏蒸中毒', color: '#EF4444' },
  { label: '有限空间', color: '#F97316' },
  { label: '粉尘爆炸', color: '#EAB308' },
  { label: '高处坠落', color: '#38BDF8' }
]

function generateCaptchaCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

function drawCaptchaCanvas() {
  const code = generateCaptchaCode()
  captchaCode.value = code
  const canvas = captchaCanvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height

  // Deep blueprint background
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#0B162C')
  bg.addColorStop(1, '#142646')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)'
  ctx.lineWidth = 1
  for (let x = 14; x < w; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }

  // Interference curves
  const lineColors = ['#38BDF8', '#60A5FA', '#93C5FD', '#818CF8']
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = lineColors[i % lineColors.length]
    ctx.globalAlpha = 0.42
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(Math.random() * 20, Math.random() * h)
    ctx.bezierCurveTo(
      w * 0.3,
      Math.random() * h,
      w * 0.7,
      Math.random() * h,
      w - Math.random() * 15,
      Math.random() * h
    )
    ctx.stroke()
  }

  // Noise dots
  for (let i = 0; i < 36; i += 1) {
    ctx.fillStyle = lineColors[i % lineColors.length]
    ctx.globalAlpha = 0.45
    ctx.beginPath()
    ctx.arc(Math.random() * w, Math.random() * h, 1.1, 0, Math.PI * 2)
    ctx.fill()
  }

  // Distorted rotated characters
  ctx.globalAlpha = 1
  const charPalette = ['#F8FAFC', '#7DD3FC', '#BAE6FD', '#93C5FD']
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i]
    const x = 18 + i * 28
    const y = 29 + (Math.random() * 6 - 3)
    const angle = (Math.random() - 0.5) * 0.46
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.font = '700 22px "JetBrains Mono", Consolas, monospace'
    ctx.fillStyle = charPalette[i % charPalette.length]
    ctx.shadowColor = 'rgba(56, 189, 248, 0.55)'
    ctx.shadowBlur = 6
    ctx.fillText(ch, 0, 0)
    ctx.restore()
  }
}

function refreshCaptcha() {
  form.captcha = ''
  drawCaptchaCanvas()
}

const rules = computed<FormRules<LoginPayload>>(() => ({
  username: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }],
  captcha: [
    { required: true, message: '请输入右侧图形验证码', trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) => {
        if (!value || value.trim().toUpperCase() !== captchaCode.value) {
          callback(new Error('图形验证码错误，请核对或点击图片刷新'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}))

// 隐蔽的快捷体验账号填充（界面不暴露明文密码，图形验证码仍需核对）
function handleSelectQuickRole(username: string) {
  const matched = MOCK_ACCOUNTS.find((a) => a.username === username)
  if (!matched) return
  form.username = matched.username
  form.password = matched.password
  ElMessage.info(`已填入「${matched.roleName}」凭据，请输入图形验证码登录`)
}

async function handleSubmit() {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitting.value = true
  try {
    const profile = await authStore.login({ ...form })
    platformStore.appendLog({
      type: 'login',
      operator: profile.name,
      role: profile.roleName,
      module: '身份认证',
      action: `账号 ${profile.username} 登录平台`,
      ip: '10.18.1.100',
      result: 'success'
    })
    ElMessage.success(`欢迎登录，${profile.name}（${profile.roleName}）`)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
    await router.push(redirect)
  } catch (err) {
    const message = err instanceof Error ? err.message : '登录失败，请重试'
    ElMessage.error(message)
    refreshCaptcha()
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  drawCaptchaCanvas()
})
</script>

<template>
  <div class="relative flex h-screen w-screen items-center overflow-hidden bg-cockpit-bg text-[#F8FAFC]">
    <!-- Subtle radial industrial-blue ambient glow layers -->
    <div
      class="pointer-events-none absolute inset-0"
      style="
        background:
          radial-gradient(circle at 22% 32%, rgba(37, 99, 235, 0.25) 0%, rgba(7, 13, 25, 0) 52%),
          radial-gradient(circle at 78% 68%, rgba(56, 189, 248, 0.16) 0%, rgba(7, 13, 25, 0) 48%),
          radial-gradient(circle at 50% 100%, rgba(37, 99, 235, 0.2) 0%, rgba(7, 13, 25, 0) 55%);
      "
      aria-hidden="true"
    />

    <!-- Brightened vector grain silo & flat warehouse wireframe blueprint background -->
    <svg
      class="pointer-events-none absolute inset-0 h-full w-full opacity-65"
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id="bpGrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#283E63" stroke-width="0.9" stroke-opacity="0.55" />
        </pattern>
        <linearGradient id="siloBlueFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#0E172A" stop-opacity="0.06" />
        </linearGradient>
        <linearGradient id="horizonLine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#2563EB" stop-opacity="0.1" />
          <stop offset="35%" stop-color="#38BDF8" stop-opacity="0.72" />
          <stop offset="70%" stop-color="#2563EB" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#2563EB" stop-opacity="0.1" />
        </linearGradient>
      </defs>

      <rect width="1920" height="1080" fill="url(#bpGrid)" />

      <line x1="0" y1="880" x2="1920" y2="880" stroke="url(#horizonLine)" stroke-width="1.5" />
      <line x1="0" y1="920" x2="1920" y2="920" stroke="#283E63" stroke-dasharray="8 8" stroke-width="1" />

      <circle cx="340" cy="300" r="240" fill="none" stroke="#38BDF8" stroke-opacity="0.18" stroke-dasharray="6 10" />
      <circle cx="1560" cy="240" r="290" fill="none" stroke="#2563EB" stroke-opacity="0.2" stroke-dasharray="4 10" />

      <g stroke="#38BDF8" stroke-opacity="0.6" fill="none" stroke-width="1.5">
        <ellipse cx="220" cy="590" rx="92" ry="26" />
        <path d="M128 590 L128 880 A92 26 0 0 0 312 880 L312 590" fill="url(#siloBlueFill)" />
        <path d="M128 590 L220 520 L312 590" />
        <line x1="128" y1="680" x2="312" y2="680" stroke-opacity="0.3" />
        <line x1="128" y1="780" x2="312" y2="780" stroke-opacity="0.3" />

        <ellipse cx="430" cy="560" rx="102" ry="28" />
        <path d="M328 560 L328 880 A102 28 0 0 0 532 880 L532 560" fill="url(#siloBlueFill)" />
        <path d="M328 560 L430 484 L532 560" />
        <line x1="328" y1="665" x2="532" y2="665" stroke-opacity="0.3" />
        <line x1="328" y1="775" x2="532" y2="775" stroke-opacity="0.3" />

        <rect x="572" y="405" width="124" height="475" stroke="#60A5FA" stroke-opacity="0.65" fill="rgba(37,99,235,0.08)" />
        <line x1="572" y1="495" x2="696" y2="495" stroke="#60A5FA" stroke-opacity="0.4" />
        <line x1="572" y1="590" x2="696" y2="590" stroke="#60A5FA" stroke-opacity="0.4" />
        <line x1="572" y1="685" x2="696" y2="685" stroke="#60A5FA" stroke-opacity="0.4" />
        <line x1="572" y1="780" x2="696" y2="780" stroke="#60A5FA" stroke-opacity="0.4" />
        <path d="M220 520 L634 435" stroke="#38BDF8" stroke-dasharray="8 5" stroke-width="1.6" />
        <path d="M430 484 L634 435" stroke="#38BDF8" stroke-dasharray="8 5" stroke-width="1.6" />

        <polygon points="738,700 946,635 1154,700 1154,880 738,880" stroke="#3B82F6" stroke-opacity="0.54" fill="rgba(20,33,61,0.34)" />
        <line x1="738" y1="700" x2="1154" y2="700" stroke="#38BDF8" stroke-opacity="0.4" />
        <rect x="900" y="766" width="92" height="114" stroke="#38BDF8" stroke-opacity="0.5" />

        <polygon points="1460,720 1650,664 1840,720 1840,880 1460,880" stroke="#2563EB" stroke-opacity="0.42" fill="rgba(20,33,61,0.28)" />
        <line x1="1460" y1="720" x2="1840" y2="720" stroke="#3B82F6" stroke-opacity="0.34" />
      </g>

      <g>
        <circle cx="220" cy="520" r="6" fill="#38BDF8" />
        <circle cx="430" cy="484" r="6" fill="#EF4444" />
        <circle cx="634" cy="435" r="6" fill="#EAB308" />
        <circle cx="946" cy="635" r="6" fill="#22C55E" />
        <circle cx="1650" cy="664" r="5" fill="#38BDF8" />
      </g>
    </svg>

    <!-- Centered single-screen container (max-w 1280px) -->
    <div class="relative z-10 mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-10 px-8 lg:flex-row lg:gap-16">
      <!-- Left Hero -->
      <div class="max-w-xl space-y-6">
        <div class="inline-flex items-center gap-2.5 rounded-full border border-brand-indicator/45 bg-[rgba(37,99,235,0.22)] px-4 py-1.5 text-[14px] font-medium text-[#E0F2FE]">
          <span class="h-2 w-2 rounded-full bg-brand-indicator" />
          RK3588 边缘视觉 AI · 电子作业票闭环监管
        </div>

        <div class="flex items-center gap-5">
          <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-brand-indicator/50 bg-gradient-to-br from-brand/45 to-cockpit-panel shadow-xl shadow-blue-950/60">
            <svg class="h-9 w-9 text-brand-indicator" viewBox="0 0 36 36" fill="none">
              <path
                d="M18 3L5 8.5V17.5C5 25.4 10.6 31.8 18 34C25.4 31.8 31 25.4 31 17.5V8.5L18 3Z"
                stroke="currentColor"
                stroke-width="2.2"
                fill="rgba(37, 99, 235, 0.32)"
              />
              <path
                d="M18 10V26M18 14C15.5 14 13.5 12.2 13.5 10M18 18C20.5 18 22.5 16.2 22.5 14M18 22C15.5 22 13.5 20.2 13.5 18"
                stroke="#F8FAFC"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <div>
            <h1 class="text-[48px] font-bold leading-none tracking-tight text-[#F8FAFC]">
              粮安智控
            </h1>
            <p class="mt-2.5 text-[18px] font-medium text-[#CBD5E1]">
              粮库危险作业智能许可与重大隐患闭环监管平台
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2.5 pt-2 text-[20px] font-semibold tracking-wide text-brand-indicator">
          <el-icon class="text-[22px]"><Checked /></el-icon>
          <span>守住粮库安全生产四大红线</span>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <span
            v-for="tag in redLineTags"
            :key="tag.label"
            class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-[14px] font-medium backdrop-blur-sm"
            :style="{
              color: '#F8FAFC',
              borderColor: `${tag.color}66`,
              backgroundColor: `${tag.color}20`
            }"
          >
            <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: tag.color }" />
            {{ tag.label }}
          </span>
        </div>
      </div>

      <!-- Right Login Box (460px width, production-grade clean UI) -->
      <div class="w-full max-w-[460px] shrink-0 lg:w-[460px]">
        <div class="login-form rounded-2xl border border-cockpit-border bg-cockpit-panel/95 px-8 py-7 shadow-2xl shadow-black/50 backdrop-blur">
          <h2 class="mb-5 text-[24px] font-bold text-[#F8FAFC]">账号安全登录</h2>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            @keyup.enter="handleSubmit"
          >
            <el-form-item label="登录账号" prop="username">
              <el-input
                v-model="form.username"
                placeholder="请输入登录账号"
                :prefix-icon="User"
                clearable
              />
            </el-form-item>

            <el-form-item label="登录密码" prop="password">
              <el-input
                v-model="form.password"
                type="password"
                show-password
                placeholder="请输入登录密码"
                :prefix-icon="Lock"
              />
            </el-form-item>

            <el-form-item label="图形验证码" prop="captcha">
              <div class="flex w-full items-center gap-3">
                <el-input
                  v-model="form.captcha"
                  placeholder="请输入右侧 4 位字符"
                  maxlength="4"
                  class="flex-1"
                />
                <button
                  type="button"
                  class="shrink-0 overflow-hidden rounded-lg border border-brand-indicator/45 transition hover:border-brand-indicator"
                  title="点击刷新图形验证码"
                  @click="refreshCaptcha"
                >
                  <canvas ref="captchaCanvasRef" width="132" height="44" class="block h-[44px] w-[132px]" />
                </button>
              </div>
            </el-form-item>

            <div class="mb-5 flex items-center justify-between text-[14px] text-[#CBD5E1]">
              <el-checkbox v-model="form.remember">保持登录状态</el-checkbox>

              <!-- 低调收纳的快捷角色切换入口（无明文密码） -->
              <el-dropdown trigger="click" @command="(u: string) => handleSelectQuickRole(u)">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 text-[13px] text-[#94A3B8] transition hover:text-brand-indicator"
                >
                  <span>快捷切换账号</span>
                  <el-icon class="text-xs"><ArrowDown /></el-icon>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item
                      v-for="acc in MOCK_ACCOUNTS"
                      :key="acc.username"
                      :command="acc.username"
                    >
                      <span>{{ acc.roleName }}（{{ acc.name }}）</span>
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>

            <el-button
              type="primary"
              class="login-submit-btn w-full"
              :loading="submitting"
              @click="handleSubmit"
            >
              {{ submitting ? '正在核验身份...' : '登录粮安智控平台' }}
            </el-button>
          </el-form>

          <div class="mt-5 border-t border-cockpit-border/70 pt-3.5 text-center text-[13px] text-[#94A3B8]">
            粮食仓储行业安全生产监管专网 · 等保三级认证接入
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-form :deep(.el-form-item) {
  margin-bottom: 18px;
}

.login-form :deep(.el-form-item__label) {
  font-size: 15px;
  line-height: 22px;
  font-weight: 500;
  color: #e2e8f0;
  padding-bottom: 6px;
}

.login-form :deep(.el-input__wrapper) {
  min-height: 44px;
  font-size: 15px;
}

.login-form :deep(.el-input__inner) {
  font-size: 15px;
}

.login-form :deep(.el-checkbox__label) {
  font-size: 14px;
  color: #cbd5e1;
}

.login-form :deep(.login-submit-btn) {
  height: 46px;
  font-size: 16px;
  font-weight: 600;
}
</style>
