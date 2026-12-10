import type {
  DemoScriptItem,
  FusionRuleConfig,
  InspectionPlanItem,
  IntegrationSystemItem,
  RiskUnitItem,
  SystemLogItem
} from '@/types'
import { relDateTime, relShortDateTime, relTimeOnly } from '@/utils/timeBase'

export const DEMO_SCRIPTS: DemoScriptItem[] = [
  {
    id: 'script-01',
    eventNo: 1,
    title: '事件1：3号平房仓无票闯入有限空间',
    shortLabel: '3号仓无票入仓（核心闭环）',
    redLine: 'confined_space',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-w3',
    zoneName: '3号平房仓',
    description: '3号平房仓检测到人员进入，但当前无有效有限空间作业票，可直达告警处置 → 防误联动 → 复核留痕确认重大隐患 → 证据包全闭环。',
    targetRoute: '/alarms',
    alarmId: 'alm-demo-01'
  },
  {
    id: 'script-02',
    eventNo: 2,
    title: '事件2：6号仓 PH3 超限 + 未戴防毒面具',
    shortLabel: '6号仓 PH3 0.38ppm 违规',
    redLine: 'fumigation',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-s6',
    zoneName: '6号浅圆仓',
    description: '6号浅圆仓 PH3 浓度达 0.38ppm（超限 0.20ppm），同时 AI 识别人员未佩戴防毒面具。',
    targetRoute: '/alarms',
    alarmId: 'alm-demo-02',
    permitId: 'prm-005'
  },
  {
    id: 'script-03',
    eventNo: 3,
    title: '事件3：仓顶高处作业未系安全带',
    shortLabel: '仓顶高处作业未系安全带',
    redLine: 'high_altitude',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-ha',
    zoneName: '仓顶高处作业区',
    description: '24米浅圆仓仓顶高处作业区 AI 识别到人员未系安全带，置信度 92%。',
    targetRoute: '/alarms',
    alarmId: 'alm-demo-03',
    permitId: 'prm-006'
  },
  {
    id: 'script-04',
    eventNo: 4,
    title: '事件4：2号仓有效票期间监护人离岗',
    shortLabel: '2号仓监护人离开监护区',
    redLine: 'confined_space',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-w2',
    zoneName: '2号平房仓',
    description: '2号平房仓有限空间作业票有效，仓内有 2 人作业，但监护人离开指定仓门监护区超 120 秒。',
    targetRoute: '/alarms',
    alarmId: 'alm-demo-04',
    permitId: 'prm-001'
  },
  {
    id: 'script-05',
    eventNo: 5,
    title: '事件5：4号仓 O2=18.2% 阻断开工',
    shortLabel: '4号仓缺氧阻断与通风恢复',
    redLine: 'confined_space',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-w4',
    zoneName: '4号平房仓',
    description: '4号平房仓实测 O2=18.2% (<19.5%)，平台自动禁用“允许开工”，可在详情页一键开启轴流风机通风恢复至 20.6%。',
    targetRoute: '/permits',
    alarmId: 'alm-demo-05',
    permitId: 'prm-002'
  },
  {
    id: 'script-06',
    eventNo: 6,
    title: '事件6：1号仓 PH3 传感器标定超期阻断',
    shortLabel: '1号仓 PH3 传感器超期未标定',
    redLine: 'fumigation',
    level: 'high',
    depotId: 'depot-01',
    zoneId: 'zone-d1-w1',
    zoneName: '1号平房仓',
    description: 'SEN-PH3-YD01 已超过强制标定有效期 47 天，平台判定 1号仓散气作业不具备安全开工条件。',
    targetRoute: '/permits',
    alarmId: 'alm-demo-06',
    permitId: 'prm-003'
  },
  {
    id: 'script-07',
    eventNo: 7,
    title: '事件7：工作塔粉尘超限 + 违规动火触发重大隐患',
    shortLabel: '工作塔粉尘超限动火阻断',
    redLine: 'dust_explosion',
    level: 'critical',
    depotId: 'depot-01',
    zoneId: 'zone-d1-ct',
    zoneName: '输粮地沟与工作塔',
    description: '输粮地沟粉尘 32.6mg/m³ 且除尘风机停运，检测到焊机火花，平台阻断开工并触发重大隐患 MH-2026-001。',
    targetRoute: '/major-hazards',
    alarmId: 'alm-demo-07',
    permitId: 'prm-004'
  }
]

export function createInitialRiskUnits(): RiskUnitItem[] {
  return [
    {
      id: 'ru-01',
      depotId: 'depot-01',
      zoneId: 'zone-d1-s6',
      zoneName: '6号浅圆仓',
      unitName: '浅圆仓磷化氢环流熏蒸系统',
      redLine: 'fumigation',
      riskLevel: 'critical',
      hazardFactors: ['PH3 剧毒气体泄露中毒', '熏蒸散气期间无防护入仓', '磷化铝遇水自燃'],
      controlMeasures: ['固定式+便携式双重 PH3 监测', '强制佩戴正压空气呼吸器', '下风向 30m 禁火警戒'],
      responsiblePerson: '刘建华',
      inspectFrequency: '每班 2 次',
      lastInspectDate: relShortDateTime(-180)
    },
    {
      id: 'ru-02',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ct',
      zoneName: '输粮地沟与工作塔',
      unitName: '斗式提升机及地下输粮地沟粉尘涉爆区',
      redLine: 'dust_explosion',
      riskLevel: 'critical',
      hazardFactors: ['粮食粉尘云遇火花爆炸', '提升机轴承过热引燃积尘', '除尘风机未联锁启动'],
      controlMeasures: ['粉尘浓度 >20mg/m³ 联锁停机', '每日班后清扫积尘', '严禁未审批动火与非防爆工具'],
      responsiblePerson: '陈晓峰',
      inspectFrequency: '每日 1 次',
      lastInspectDate: relShortDateTime(-150)
    },
    {
      id: 'ru-03',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w3',
      zoneName: '3号平房仓',
      unitName: '平房仓有限空间入仓与清仓作业单元',
      redLine: 'confined_space',
      riskLevel: 'critical',
      hazardFactors: ['气调后缺氧窒息（O2<19.5%）', '无票擅入与单人作业', '监护人离岗'],
      controlMeasures: ['严格执行先通风、再检测、后作业', '人脸门禁与作业票联锁', 'AI 实时识别监护位在岗状态'],
      responsiblePerson: '张伟明',
      inspectFrequency: '作业前必检',
      lastInspectDate: relShortDateTime(-200)
    },
    {
      id: 'ru-04',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      unitName: '浅圆仓 24m 仓顶栈桥与外爬梯',
      redLine: 'high_altitude',
      riskLevel: 'high',
      hazardFactors: ['临边高处坠落', '高空工具坠物打击下方出仓人员'],
      controlMeasures: ['双钩五点式安全带高挂低用', 'AI 实时监测安全带系挂', '禁止与下方出仓交叉作业'],
      responsiblePerson: '卫建国',
      inspectFrequency: '作业前必检',
      lastInspectDate: relShortDateTime(-140)
    },
    {
      id: 'ru-05',
      depotId: 'depot-01',
      zoneId: 'zone-d1-chem',
      zoneName: '磷化铝药品库',
      unitName: '危化品（磷化铝）储存专库',
      redLine: 'fumigation',
      riskLevel: 'high',
      hazardFactors: ['药品受潮分解产生 PH3', '单人取药失控风险'],
      controlMeasures: ['五双管理（双人双锁）', '温湿度与 PH3 连续在线监测'],
      responsiblePerson: '刘建华',
      inspectFrequency: '每日 2 次',
      lastInspectDate: relShortDateTime(-210)
    },
    {
      id: 'ru-06',
      depotId: 'depot-01',
      zoneId: 'zone-d1-n2',
      zoneName: '制氮与气调机房',
      unitName: '碳分子筛制氮与富氮管网',
      redLine: 'confined_space',
      riskLevel: 'medium',
      hazardFactors: ['高纯氮气泄露致局部缺氧'],
      controlMeasures: ['O2 传感器低于 19.5% 自动联锁排风机'],
      responsiblePerson: '陈晓峰',
      inspectFrequency: '每日 1 次',
      lastInspectDate: relShortDateTime(-190)
    }
  ]
}

export function createInitialInspectionPlans(): InspectionPlanItem[] {
  return [
    {
      id: 'ip-01',
      depotId: 'depot-01',
      name: '熏蒸期间 PH3 浓度与呼吸防护专项日检',
      frequency: '每日 08:30 / 15:30',
      scope: '1号、6号仓及药品库',
      executor: '刘建华',
      completionRate: 94,
      nextRunDate: relShortDateTime(45),
      status: 'active'
    },
    {
      id: 'ip-02',
      depotId: 'depot-01',
      name: '粉尘涉爆区积尘厚度与除尘风机联锁巡检',
      frequency: '每日 17:00',
      scope: '输粮地沟与工作塔、5号/6号浅圆仓',
      executor: '陈晓峰',
      completionRate: 88,
      nextRunDate: relShortDateTime(120),
      status: 'active'
    },
    {
      id: 'ip-03',
      depotId: 'depot-01',
      name: '气体传感器强制标定周期与门禁联锁周检',
      frequency: '每周一 09:00',
      scope: '全库 11 路气体/粉尘传感器',
      executor: '林建军',
      completionRate: 100,
      nextRunDate: relShortDateTime(60 * 24 * 4),
      status: 'active'
    }
  ]
}

export function createInitialIntegrations(): IntegrationSystemItem[] {
  return [
    {
      id: 'int-01',
      name: '海康威视综合安防视频平台（ISC）',
      vendor: '杭州海康威视',
      category: '视频与 AI 取流',
      protocol: 'GB/T 28181 + RTSP / OpenAPI',
      endpoint: 'https://isc.yudong-grain.local:443/artemis',
      status: 'connected',
      successRate: 99.6,
      avgLatencyMs: 84,
      lastSyncTime: relDateTime(-1),
      logs: [
        { id: 'il-1', time: relTimeOnly(-1), direction: 'pull', summary: '同步 22 路摄像机在线状态与 PTZ 控制通道', status: 'success', durationMs: 76 },
        { id: 'il-2', time: relTimeOnly(-12), direction: 'pull', summary: '获取 CAM-YD-P03-IN 抓拍快照（3号仓无票告警）', status: 'success', durationMs: 112 }
      ]
    },
    {
      id: 'int-02',
      name: '省级粮食安全监管与重大隐患上报平台',
      vendor: '省粮食和物资储备局',
      category: '政府监管对接',
      protocol: 'HTTPS JSON + SM4 国密签名',
      endpoint: 'https://safety-gov.henan-grain.gov.cn/api/v2/hazards',
      status: 'connected',
      successRate: 99.2,
      avgLatencyMs: 215,
      lastSyncTime: relDateTime(-18),
      logs: [
        { id: 'il-3', time: relTimeOnly(-18), direction: 'push', summary: '上报重大隐患 MH-2026-002 及关联标定记录', status: 'success', durationMs: 230 },
        { id: 'il-4', time: relTimeOnly(-45), direction: 'push', summary: '上报重大隐患 MH-2026-001 证据链摘要', status: 'success', durationMs: 198 }
      ]
    },
    {
      id: 'int-03',
      name: '智慧粮库粮情测控与智能通风系统',
      vendor: '中储粮科技研究院',
      category: '粮情与环控',
      protocol: 'MQTT / Modbus-TCP',
      endpoint: 'mqtt://iot-grain.local:1883/depot/telemetry',
      status: 'connected',
      successRate: 98.9,
      avgLatencyMs: 42,
      lastSyncTime: relDateTime(-1),
      logs: [
        { id: 'il-5', time: relTimeOnly(-1), direction: 'pull', summary: '采集 15 路 PH3/O2/粉尘/测温实时遥测数据', status: 'success', durationMs: 38 }
      ]
    },
    {
      id: 'int-04',
      name: '库区人脸识别防爆门禁与人员定位系统',
      vendor: '大华股份 / 宇视',
      category: '门禁与人员核验',
      protocol: 'HTTP Webhook + ISUP',
      endpoint: 'http://10.18.12.10:8080/acs/callback',
      status: 'connected',
      successRate: 99.4,
      avgLatencyMs: 65,
      lastSyncTime: relDateTime(-5),
      logs: [
        { id: 'il-6', time: relTimeOnly(-5), direction: 'push', summary: '同步 16 张有效作业票白名单至仓门人脸闸机', status: 'success', durationMs: 61 }
      ]
    },
    {
      id: 'int-05',
      name: '企业短信与语音应急外呼网关',
      vendor: '中国移动政企网关',
      category: '消息与应急通知',
      protocol: 'CMPP 3.0 / REST',
      endpoint: 'https://sms-gw.yudong-grain.local/send',
      status: 'degraded',
      successRate: 94.5,
      avgLatencyMs: 480,
      lastSyncTime: relDateTime(-12),
      logs: [
        { id: 'il-7', time: relTimeOnly(-12), direction: 'push', summary: '向林建军、赵国强推送3号仓紧急告警短信', status: 'success', durationMs: 410 },
        { id: 'il-8', time: relTimeOnly(-52), direction: 'push', summary: '应急语音外呼重试一次后接通', status: 'error', durationMs: 1200 }
      ]
    }
  ]
}

export function createInitialFusionRules(): FusionRuleConfig[] {
  return [
    {
      id: 'fr-01',
      name: '有限空间无票闯入一级红线规则',
      redLine: 'confined_space',
      level: 'critical',
      conditionExpr: 'AI.person_in_warehouse == true && Permit.active_confined_space == 0',
      autoActions: ['大屏置顶告警', '推送安全员短信', '允许一键声光报警与门禁闭锁'],
      enabled: true,
      regulationId: 'REG-CS-01'
    },
    {
      id: 'fr-02',
      name: '熏蒸 PH3 超限叠加未佩戴防毒面具规则',
      redLine: 'fumigation',
      level: 'critical',
      conditionExpr: 'Sensor.PH3 > 0.20 && AI.no_gas_mask == true',
      autoActions: ['自动开启现场声光报警', '触发应急广播撤离', '立项重大隐患预警'],
      enabled: true,
      regulationId: 'REG-FM-01'
    },
    {
      id: 'fr-03',
      name: '粉尘涉爆区浓度超限违规动火联锁阻断规则',
      redLine: 'dust_explosion',
      level: 'critical',
      conditionExpr: 'Sensor.DUST > 20 && PLC.dust_fan == OFF && (Permit.hot_work || AI.spark)',
      autoActions: ['强制阻断开工/暂停作业票', '自动生成重大隐患', '上报监管平台'],
      enabled: true,
      regulationId: 'REG-DUST-01'
    },
    {
      id: 'fr-04',
      name: '高处作业未系安全带 AI 实时研判规则',
      redLine: 'high_altitude',
      level: 'critical',
      conditionExpr: 'Zone.height >= 2m && AI.no_harness_duration >= 15s',
      autoActions: ['大屏弹窗告警', '通知现场监护人核查'],
      enabled: true,
      regulationId: 'REG-HA-01'
    },
    {
      id: 'fr-05',
      name: '有效有限空间票期间监护人离岗规则',
      redLine: 'confined_space',
      level: 'critical',
      conditionExpr: 'Permit.in_progress && AI.indoor_person >= 1 && AI.guardian_roi_empty >= 120s',
      autoActions: ['向监护人手机推送强提醒', '通知中控室喊话复核'],
      enabled: true,
      regulationId: 'REG-CS-02'
    }
  ]
}

export function createInitialSystemLogs(): SystemLogItem[] {
  return [
    { id: 'sl-01', time: relDateTime(-12), type: 'operation', operator: 'RK3588-YD-01', role: '边缘节点', module: 'AI告警中心', action: '上报一级告警 ALM-TODAY-001（3号仓无票入仓）', ip: '10.18.10.101', result: 'success' },
    { id: 'sl-02', time: relDateTime(-48), type: 'operation', operator: '林建军', role: '专职安全员', module: '重大隐患监管', action: '确认并上报重大隐患 MH-2026-001 至省局平台', ip: '10.18.1.45', result: 'success' },
    { id: 'sl-03', time: relDateTime(-85), type: 'operation', operator: '赵国强', role: '库主任', module: '危险作业许可', action: '审批通过 4号仓有限空间作业票', ip: '10.18.1.12', result: 'success' },
    { id: 'sl-04', time: relDateTime(-360), type: 'login', operator: '林建军', role: '专职安全员', module: '身份认证', action: '账号 safety 登录豫东直属库控制台', ip: '10.18.1.45', result: 'success' },
    { id: 'sl-05', time: relDateTime(-390), type: 'login', operator: '周明华', role: '省局监管员', module: '身份认证', action: '账号 supervisor 登录省级多库区监管总览', ip: '172.16.8.20', result: 'success' }
  ]
}

export const INITIAL_RISK_UNITS = createInitialRiskUnits()
export const INITIAL_INSPECTION_PLANS = createInitialInspectionPlans()
export const INITIAL_INTEGRATIONS = createInitialIntegrations()
export const INITIAL_FUSION_RULES = createInitialFusionRules()
export const INITIAL_SYSTEM_LOGS = createInitialSystemLogs()
