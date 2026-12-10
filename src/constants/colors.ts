import type {
  AlarmStatus,
  AlarmType,
  DeviceOnlineStatus,
  HazardSource,
  HazardStatus,
  PermitStatus,
  PermitType,
  RiskLevel,
  SafetyRedLine,
  ZoneStatus
} from '@/types'

export const STATUS_COLORS = {
  critical: '#EF4444',
  high: '#F97316',
  medium: '#EAB308',
  low: '#3B82F6',
  normal: '#22C55E',
  offline: '#6B7280'
} as const

export const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; alarmLabel: string; color: string; elType: 'danger' | 'warning' | 'info' | 'primary' }
> = {
  critical: { label: '重大风险', alarmLabel: '紧急', color: '#EF4444', elType: 'danger' },
  high: { label: '较大风险', alarmLabel: '严重', color: '#F97316', elType: 'warning' },
  medium: { label: '一般风险', alarmLabel: '一般', color: '#EAB308', elType: 'warning' },
  low: { label: '低风险', alarmLabel: '提示', color: '#3B82F6', elType: 'primary' }
}

export const RED_LINE_META: Record<
  SafetyRedLine,
  { label: string; shortLabel: string; keyword: string; color: string; thresholdHint: string }
> = {
  fumigation: {
    label: '熏蒸中毒红线',
    shortLabel: '熏蒸中毒',
    keyword: 'PH3 磷化氢',
    color: '#EF4444',
    thresholdHint: 'PH3 安全限值 ≤ 0.20 ppm'
  },
  confined_space: {
    label: '有限空间窒息红线',
    shortLabel: '有限空间窒息',
    keyword: 'O2 氧气浓度',
    color: '#F97316',
    thresholdHint: 'O2 安全范围 19.5% ~ 23.5%'
  },
  dust_explosion: {
    label: '粉尘爆炸红线',
    shortLabel: '粉尘爆炸',
    keyword: '粉尘/除尘/机电温升',
    color: '#EAB308',
    thresholdHint: '粉尘浓度 ≤ 20 mg/m³，除尘联锁开启'
  },
  high_altitude: {
    label: '高处坠落红线',
    shortLabel: '高处坠落',
    keyword: '安全带/防坠落',
    color: '#3B82F6',
    thresholdHint: '≥2m 作业强制双钩安全带与防坠器'
  }
}

export const ZONE_STATUS_META: Record<ZoneStatus, { label: string; color: string }> = {
  normal: { label: '正常', color: '#22C55E' },
  working: { label: '作业中', color: '#3B82F6' },
  alarm: { label: '告警中', color: '#EF4444' },
  offline: { label: '离线', color: '#6B7280' }
}

export const DEVICE_STATUS_META: Record<DeviceOnlineStatus, { label: string; color: string }> = {
  online: { label: '在线', color: '#22C55E' },
  offline: { label: '离线', color: '#6B7280' },
  fault: { label: '故障', color: '#EF4444' },
  maintenance: { label: '维护中', color: '#EAB308' }
}

export const PERMIT_TYPE_META: Record<PermitType, { label: string; redLine: SafetyRedLine }> = {
  fumigation: { label: '熏蒸及散气作业', redLine: 'fumigation' },
  confined_space: { label: '有限空间作业', redLine: 'confined_space' },
  high_altitude: { label: '高处作业', redLine: 'high_altitude' },
  grain_in: { label: '粮食入仓作业', redLine: 'dust_explosion' },
  grain_out: { label: '粮食出仓作业', redLine: 'confined_space' },
  hot_work: { label: '动火作业', redLine: 'dust_explosion' },
  temp_electric: { label: '临时用电作业', redLine: 'dust_explosion' },
  lifting: { label: '吊装作业', redLine: 'high_altitude' },
  maintenance: { label: '检维修作业', redLine: 'dust_explosion' },
  nitrogen_ca: { label: '气调和充氮作业', redLine: 'confined_space' }
}

export const PERMIT_STATUS_META: Record<PermitStatus, { label: string; color: string }> = {
  draft: { label: '草稿', color: '#6B7280' },
  pending_approval: { label: '待审批', color: '#3B82F6' },
  pending_verify: { label: '待开工核验', color: '#EAB308' },
  in_progress: { label: '作业中', color: '#22C55E' },
  paused: { label: '已暂停', color: '#F97316' },
  overdue: { label: '已超时', color: '#EF4444' },
  finished: { label: '已结束', color: '#38BDF8' },
  closed: { label: '已关闭', color: '#6B7280' },
  rejected: { label: '已驳回', color: '#EF4444' }
}

export const ALARM_TYPE_META: Record<AlarmType, { label: string; redLine: SafetyRedLine }> = {
  no_permit: { label: '无票作业', redLine: 'confined_space' },
  unauthorized_entry: { label: '非许可人员进入', redLine: 'confined_space' },
  solo_entry: { label: '单人入仓', redLine: 'confined_space' },
  guardian_absent: { label: '监护人离岗', redLine: 'confined_space' },
  person_fallen: { label: '人员倒地', redLine: 'confined_space' },
  no_helmet: { label: '未戴安全帽', redLine: 'high_altitude' },
  no_harness: { label: '未系安全带', redLine: 'high_altitude' },
  no_gas_mask: { label: '未佩戴防毒面具', redLine: 'fumigation' },
  smoke_fire: { label: '烟火识别', redLine: 'dust_explosion' },
  zone_intrusion: { label: '危险区域入侵', redLine: 'fumigation' },
  loitering: { label: '人员滞留', redLine: 'confined_space' },
  ph3_exceed: { label: 'PH3 浓度超限', redLine: 'fumigation' },
  o2_low: { label: 'O2 浓度不足', redLine: 'confined_space' },
  dust_exceed: { label: '粉尘浓度超限', redLine: 'dust_explosion' },
  sensor_offline: { label: '传感器离线/失效', redLine: 'fumigation' }
}

export const ALARM_STATUS_META: Record<AlarmStatus, { label: string; color: string }> = {
  unhandled: { label: '未处置', color: '#EF4444' },
  in_review: { label: '复核中', color: '#F97316' },
  confirmed_violation: { label: '已确认违规', color: '#F97316' },
  confirmed_major_hazard: { label: '已确认重大隐患', color: '#EF4444' },
  converted_hazard: { label: '已转隐患整改', color: '#EAB308' },
  false_positive: { label: '误报', color: '#6B7280' },
  ignored_test: { label: '忽略测试', color: '#6B7280' },
  closed: { label: '已闭环', color: '#22C55E' }
}

export const HAZARD_STATUS_META: Record<HazardStatus, { label: string; color: string }> = {
  pending_assign: { label: '待指派', color: '#3B82F6' },
  in_rectification: { label: '整改中', color: '#EAB308' },
  pending_review: { label: '待复查', color: '#F97316' },
  overdue: { label: '超期未改', color: '#EF4444' },
  closed: { label: '已销项', color: '#22C55E' },
  supervised: { label: '挂牌督办', color: '#EF4444' }
}

export const HAZARD_SOURCE_META: Record<HazardSource, string> = {
  ai_auto: 'AI 自动发现',
  sensor_alarm: '传感器告警',
  manual_inspection: '人工巡检',
  superior_check: '上级检查',
  third_party: '第三方检查'
}

export const SAFETY_THRESHOLDS = {
  PH3_WARNING: 0.15,
  PH3_DANGER: 0.2,
  O2_LOW_DANGER: 19.5,
  O2_HIGH_DANGER: 23.5,
  DUST_WARNING: 15,
  DUST_DANGER: 20
} as const
