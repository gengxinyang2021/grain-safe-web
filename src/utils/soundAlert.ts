import type { RiskLevel } from '@/types'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume()
  }
  return sharedAudioCtx
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const now = ctx.currentTime + startOffsetSec

  osc.type = type
  osc.frequency.setValueAtTime(freq, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

/**
 * 基于 Web Audio API 的工业分级告警提示音（零外部音频依赖）
 */
export function playAlarmSound(level: RiskLevel, enabled: boolean) {
  if (!enabled) return
  try {
    const ctx = getAudioContext()
    if (!ctx) return

    if (level === 'critical') {
      // 紧急一级红线：三连双音急促警示
      scheduleTone(ctx, 880, 0.0, 0.14, 0.16, 'sawtooth')
      scheduleTone(ctx, 660, 0.16, 0.14, 0.16, 'sawtooth')
      scheduleTone(ctx, 880, 0.34, 0.14, 0.16, 'sawtooth')
      scheduleTone(ctx, 660, 0.50, 0.16, 0.16, 'sawtooth')
    } else if (level === 'high') {
      // 严重二级告警：双连清脆提示音
      scheduleTone(ctx, 740, 0.0, 0.15, 0.12, 'triangle')
      scheduleTone(ctx, 740, 0.22, 0.18, 0.12, 'triangle')
    } else {
      // 一般/提示：单声柔和提醒
      scheduleTone(ctx, 540, 0.0, 0.18, 0.09, 'sine')
    }
  } catch {
    // 浏览器自动播放策略限制时静默忽略，不抛控制台 Error
  }
}
