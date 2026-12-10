import type { RiskLevel, SafetyRedLine, TimelineItem } from './common'

export type AlarmType =
  | 'no_permit'
  | 'unauthorized_entry'
  | 'solo_entry'
  | 'guardian_absent'
  | 'person_fallen'
  | 'no_helmet'
  | 'no_harness'
  | 'no_gas_mask'
  | 'smoke_fire'
  | 'zone_intrusion'
  | 'loitering'
  | 'ph3_exceed'
  | 'o2_low'
  | 'dust_exceed'
  | 'sensor_offline'

export type AlarmStatus =
  | 'unhandled'
  | 'in_review'
  | 'confirmed_violation'
  | 'confirmed_major_hazard'
  | 'converted_hazard'
  | 'false_positive'
  | 'ignored_test'
  | 'closed'

export interface AiBoundingBox {
  label: string
  confidence: number
  x: number
  y: number
  w: number
  h: number
  color: string
}

export type EmergencyActionType =
  | 'beacon'
  | 'fan'
  | 'access_lock'
  | 'access_lock_outer_only'
  | 'access_unlock'
  | 'broadcast'

export type CommandReceiptStatus = 'dispatched' | 'executed' | 'failed' | 'timeout'

export interface EmergencyActionRecord {
  id: string
  time: string
  actionType: EmergencyActionType
  tier: 1 | 2
  label: string
  operator: string
  result: string
  receiptStatus: CommandReceiptStatus
  receiptDetail?: string
}

export interface AlarmReviewAudit {
  previousStatus: AlarmStatus
  targetStatus: AlarmStatus
  reason: string
  evidences: string[]
  operatorName: string
  operatorAccount: string
  reviewedAt: string
}

export interface AlarmEvent {
  id: string
  code: string
  title: string
  type: AlarmType
  redLine: SafetyRedLine
  level: RiskLevel
  status: AlarmStatus
  depotId: string
  zoneId: string
  zoneName: string
  cameraId?: string
  cameraName?: string
  sensorId?: string
  sensorReading?: string
  permitId?: string
  permitCode?: string
  personIds: string[]
  personNames: string[]
  confidence: number
  triggeredAt: string
  fusionRule: string
  regulationId: string
  boxes: AiBoundingBox[]
  emergencyActions: EmergencyActionRecord[]
  reviewAudit?: AlarmReviewAudit
  escapeDoorLatched?: boolean
  timeline: TimelineItem[]
  linkedHazardId?: string
  linkedMajorHazardId?: string
  demoEventNo?: number
}
