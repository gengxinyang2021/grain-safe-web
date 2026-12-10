import type { RiskLevel, SafetyRedLine, TimelineItem } from './common'

export type HazardSource =
  | 'ai_auto'
  | 'sensor_alarm'
  | 'manual_inspection'
  | 'superior_check'
  | 'third_party'

export type HazardStatus =
  | 'pending_assign'
  | 'in_rectification'
  | 'pending_review'
  | 'overdue'
  | 'closed'
  | 'supervised'

export interface HazardItem {
  id: string
  code: string
  title: string
  description: string
  source: HazardSource
  level: RiskLevel
  redLine: SafetyRedLine
  status: HazardStatus
  isMajor: boolean
  isSupervised: boolean
  depotId: string
  zoneId: string
  zoneName: string
  discoveredAt: string
  deadline: string
  assigneeId?: string
  assigneeName?: string
  reviewerName?: string
  sourceAlarmId?: string
  sourcePermitId?: string
  regulationId?: string
  rectificationNote?: string
  rectificationPhotos: string[]
  reviewComment?: string
  extensionReason?: string
  timeline: TimelineItem[]
}

export interface MajorHazardItem {
  id: string
  code: string
  title: string
  redLine: SafetyRedLine
  depotId: string
  depotName: string
  zoneId: string
  zoneName: string
  regulationId: string
  regulationClause: string
  triggerRule: string
  occurredAt: string
  permitId?: string
  permitCode?: string
  personNames: string[]
  guardianName?: string
  cameraId?: string
  sensorSnapshot: {
    ph3: number
    o2: number
    dust: number
  }
  accessLogSummary: string
  rectificationConclusion: string
  reportedToRegulator: boolean
  reportedAt?: string
  linkedAlarmId?: string
  linkedHazardId?: string
  status: 'open' | 'rectifying' | 'closed'
  responsiblePerson: string
  timeline: TimelineItem[]
  demoEventNo?: number
}
