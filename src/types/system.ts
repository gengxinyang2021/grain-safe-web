import type { RiskLevel, SafetyRedLine } from './common'

export interface DemoScriptItem {
  id: string
  eventNo: number
  title: string
  shortLabel: string
  redLine: SafetyRedLine
  level: RiskLevel
  depotId: string
  zoneId: string
  zoneName: string
  description: string
  targetRoute: string
  alarmId?: string
  permitId?: string
}

export interface RiskUnitItem {
  id: string
  depotId: string
  zoneId: string
  zoneName: string
  unitName: string
  redLine: SafetyRedLine
  riskLevel: RiskLevel
  hazardFactors: string[]
  controlMeasures: string[]
  responsiblePerson: string
  inspectFrequency: string
  lastInspectDate: string
}

export interface InspectionPlanItem {
  id: string
  depotId: string
  name: string
  frequency: string
  scope: string
  executor: string
  completionRate: number
  nextRunDate: string
  status: 'active' | 'paused'
}

export interface IntegrationSystemItem {
  id: string
  name: string
  vendor: string
  category: string
  protocol: string
  endpoint: string
  status: 'connected' | 'degraded' | 'disconnected'
  successRate: number
  avgLatencyMs: number
  lastSyncTime: string
  logs: {
    id: string
    time: string
    direction: 'push' | 'pull'
    summary: string
    status: 'success' | 'error'
    durationMs: number
  }[]
}

export interface FusionRuleConfig {
  id: string
  name: string
  redLine: SafetyRedLine
  level: RiskLevel
  conditionExpr: string
  autoActions: string[]
  enabled: boolean
  regulationId: string
}

export interface SystemLogItem {
  id: string
  time: string
  type: 'operation' | 'login'
  operator: string
  role: string
  module: string
  action: string
  ip: string
  result: 'success' | 'failed'
}
