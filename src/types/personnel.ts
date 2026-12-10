export type PersonType = 'employee' | 'contractor'

export type CertificateCategory =
  | 'fumigation'
  | 'confined_space'
  | 'high_altitude'
  | 'hot_work'
  | 'electric'
  | 'lifting'
  | 'safety_officer'

export type CertificateStatus = 'valid' | 'expiring' | 'expired'

export interface Certificate {
  id: string
  name: string
  code: string
  category: CertificateCategory
  issuer: string
  issueDate: string
  expireDate: string
  status: CertificateStatus
}

export interface TrainingRecord {
  id: string
  title: string
  date: string
  hours: number
  score: number
  passed: boolean
  trainer: string
}

export interface AccessRecord {
  id: string
  time: string
  zoneId: string
  zoneName: string
  direction: 'in' | 'out'
  method: 'face' | 'card'
  verified: boolean
}

export interface Personnel {
  id: string
  employeeNo: string
  name: string
  type: PersonType
  company: string
  department: string
  depotId: string
  roleTitle: string
  phone: string
  idCardMasked: string
  faceEnrolled: boolean
  blacklisted: boolean
  blacklistReason?: string
  trainingMissing: boolean
  certificates: Certificate[]
  trainings: TrainingRecord[]
  accessRecords: AccessRecord[]
  violationCount: number
  historyPermitCount: number
}

export interface ContractorCompany {
  id: string
  name: string
  unifiedCode: string
  qualificationLevel: string
  expireDate: string
  contactName: string
  contactPhone: string
  workerCount: number
  status: 'qualified' | 'expiring' | 'suspended'
}

export interface PreShiftMeeting {
  id: string
  depotId: string
  date: string
  topic: string
  hostName: string
  zoneName: string
  attendeeCount: number
  signedCount: number
  status: 'completed' | 'in_progress'
}
