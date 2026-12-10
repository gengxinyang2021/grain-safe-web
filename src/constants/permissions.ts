import type { UserRole } from '@/types'

export type PermissionCode =
  | 'permit:create'
  | 'permit:approve'
  | 'permit:start'
  | 'permit:lifecycle'
  | 'permit:mobile_verify'
  | 'alarm:emergency'
  | 'alarm:review'
  | 'hazard:create'
  | 'hazard:assign'
  | 'hazard:rectify'
  | 'hazard:review'
  | 'hazard:extend'
  | 'device:control'
  | 'device:calibrate'
  | 'device:ai_toggle'
  | 'major_hazard:report'
  | 'supervision:supervise'
  | 'supervision:interview'
  | 'supervision:return'
  | 'supervision:evidence'
  | 'system:config'

export const ROLE_PERMISSION_MAP: Record<UserRole, PermissionCode[] | ['*']> = {
  admin: ['*'],
  safety: [
    'permit:create',
    'permit:approve',
    'permit:start',
    'permit:lifecycle',
    'permit:mobile_verify',
    'alarm:emergency',
    'alarm:review',
    'hazard:create',
    'hazard:assign',
    'hazard:rectify',
    'hazard:review',
    'hazard:extend',
    'device:control',
    'device:calibrate',
    'device:ai_toggle',
    'major_hazard:report',
    'supervision:evidence'
  ],
  // 省局安全监管员：严格禁用库端写操作，仅保留省级监管“督办、约谈、退回、证据核查”
  supervisor: [
    'supervision:supervise',
    'supervision:interview',
    'supervision:return',
    'supervision:evidence'
  ]
}
