import type { RiskLevel, SafetyRedLine, TimelineItem } from './common'

export type PermitType =
  | 'fumigation'
  | 'confined_space'
  | 'high_altitude'
  | 'grain_in'
  | 'grain_out'
  | 'hot_work'
  | 'temp_electric'
  | 'lifting'
  | 'maintenance'
  | 'nitrogen_ca'

export type PermitStatus =
  | 'draft'
  | 'pending_approval'
  | 'pending_verify'
  | 'in_progress'
  | 'paused'
  | 'overdue'
  | 'finished'
  | 'closed'
  | 'rejected'

export type PreStartCheckKey =
  | 'permit_valid'
  | 'personnel_cert'
  | 'guardian_present'
  | 'o2_safe'
  | 'ph3_safe'
  | 'dust_safe'
  | 'camera_online'
  | 'sensor_calibrated'
  | 'emergency_gear'

export interface PreStartCheckItem {
  key: PreStartCheckKey
  label: string
  passed: boolean
  valueText: string
  reason?: string
  updatedAt: string
}

export interface MobileVerifierState {
  guardianFaceVerified: boolean
  guardianVerifyTime?: string
  gasDetectorReported: boolean
  gasReportTime?: string
  gasReportSummary?: string
  preShiftSigned: boolean
  preShiftSignTime?: string
}

export interface PermitApprovalStep {
  id: string
  stepName: string
  approverName: string
  approverRole: string
  status: 'pending' | 'approved' | 'rejected'
  time?: string
  comment?: string
}

export interface SafetyMeasureItem {
  id: string
  text: string
  checked: boolean
  mandatory: boolean
}

export interface WorkPermit {
  id: string
  code: string
  title: string
  type: PermitType
  redLine: SafetyRedLine
  depotId: string
  zoneId: string
  zoneName: string
  status: PermitStatus
  riskLevel: RiskLevel
  applicantId: string
  applicantName: string
  guardianId: string
  guardianName: string
  workerIds: string[]
  workerNames: string[]
  plannedStart: string
  plannedEnd: string
  actualStart?: string
  actualEnd?: string
  description: string
  riskIdentifications: string[]
  safetyMeasures: SafetyMeasureItem[]
  dustCleaningConfirmed?: boolean
  explosionProofToolsConfirmed?: boolean
  preStartChecks: PreStartCheckItem[]
  mobileState: MobileVerifierState
  approvals: PermitApprovalStep[]
  logs: TimelineItem[]
  cameraIds: string[]
  sensorIds: string[]
  conflictWarnings: string[]
  photoStages: {
    before: string[]
    during: string[]
    after: string[]
  }
  demoEventNo?: number
}
