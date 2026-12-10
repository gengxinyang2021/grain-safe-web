export type ThemeMode = 'dark' | 'light'

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low'

export type SafetyRedLine = 'fumigation' | 'confined_space' | 'dust_explosion' | 'high_altitude'

export type ZoneCategory =
  | 'flat_warehouse'
  | 'silo'
  | 'chemical_store'
  | 'nitrogen_room'
  | 'conveyor_tower'
  | 'high_work_area'

export type ZoneStatus = 'normal' | 'working' | 'alarm' | 'offline'

export interface DepotZone {
  id: string
  depotId: string
  code: string
  name: string
  category: ZoneCategory
  status: ZoneStatus
  riskLevel: RiskLevel
  isDustExplosionZone: boolean
  adjacentZoneIds: string[]
  svgRect: { x: number; y: number; w: number; h: number }
  capacityTon?: number
  grainType?: string
}

export interface Depot {
  id: string
  code: string
  name: string
  shortName: string
  region: string
  address: string
  manager: string
  phone: string
  riskBadge: 'red' | 'yellow' | 'green'
  riskScore: number
  supervisedCount: number
  majorHazardReportRate: number
  zones: DepotZone[]
}

export interface TimelineItem {
  id: string
  time: string
  actor: string
  role?: string
  action: string
  detail: string
  tone?: 'info' | 'success' | 'warning' | 'danger'
}

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
  timestamp: string
}

export interface RegulationReference {
  id: string
  documentName: string
  clauseNo: string
  redLine: SafetyRedLine
  summary: string
  fullText: string
}
