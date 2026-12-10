export type DeviceCategory =
  | 'rk3588'
  | 'camera'
  | 'nvr'
  | 'sensor'
  | 'access_control'
  | 'alarm_beacon'
  | 'fan_plc'
  | 'gateway'

export type DeviceOnlineStatus = 'online' | 'offline' | 'fault' | 'maintenance'

export type SensorType = 'PH3' | 'O2' | 'DUST' | 'TEMP'

export interface SensorPoint {
  time: string
  value: number
}

export interface SensorDevice {
  id: string
  code: string
  name: string
  depotId: string
  zoneId: string
  zoneName: string
  sensorType: SensorType
  unit: string
  currentValue: number
  warningThreshold: number
  dangerThreshold: number
  lowDangerThreshold?: number
  status: DeviceOnlineStatus
  lastCalibrationDate: string
  nextCalibrationDate: string
  calibrationExpired: boolean
  lifeMonthsRemaining: number
  faultCode?: string
  protocol: string
  installLocation: string
  history: SensorPoint[]
}

export interface CameraDevice {
  id: string
  code: string
  name: string
  depotId: string
  zoneId: string
  zoneName: string
  status: DeviceOnlineStatus
  resolution: string
  edgeNodeId: string
  aiEnabled: boolean
  aiAlgorithms: string[]
  detectionZoneConfigured: boolean
  hasActiveAlarm: boolean
  currentPersonCount: number
  ptzSupported: boolean
  sceneType: 'flat_warehouse' | 'silo_top' | 'conveyor_pit' | 'chemical_store' | 'gate'
}

export interface EdgeAlgorithmInfo {
  name: string
  version: string
  enabled: boolean
}

export interface EdgeNodeDevice {
  id: string
  code: string
  name: string
  depotId: string
  ip: string
  status: DeviceOnlineStatus
  cpuUsage: number
  memUsage: number
  npuUsage: number
  temperature: number
  storageUsedPct: number
  connectedChannels: number
  maxChannels: number
  algorithms: EdgeAlgorithmInfo[]
  lastHeartbeat: string
  cachedAlarmCount: number
  offlineAutonomyMode: boolean
}

export interface ActuatorDevice {
  id: string
  code: string
  name: string
  category: Exclude<DeviceCategory, 'rk3588' | 'camera' | 'sensor'>
  depotId: string
  zoneId: string
  zoneName: string
  status: DeviceOnlineStatus
  activeState: boolean
  stateLabel: string
  ip: string
  protocol: string
  lastUpdated: string
}
