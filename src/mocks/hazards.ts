import dayjs from 'dayjs'
import type { HazardItem, HazardSource, HazardStatus, MajorHazardItem, RiskLevel, SafetyRedLine } from '@/types'
import { relDate, relDateTime, relShortDateTime } from '@/utils/timeBase'

const EXTRA_HAZARD_SEEDS: {
  title: string
  source: HazardSource
  level: RiskLevel
  redLine: SafetyRedLine
  status: HazardStatus
  depotId: string
  zoneId: string
  zoneName: string
  assigneeName: string
  deadlineOffsetDays: number
}[] = [
  { title: '6号浅圆仓环流熏蒸阀门接口微渗 PH3 需更换四氟垫片', source: 'sensor_alarm', level: 'high', redLine: 'fumigation', status: 'in_rectification', depotId: 'depot-01', zoneId: 'zone-d1-s6', zoneName: '6号浅圆仓', assigneeName: '刘建华', deadlineOffsetDays: 2 },
  { title: '1号平房仓西门装卸摄像机 PoE 供电模块离线', source: 'manual_inspection', level: 'medium', redLine: 'fumigation', status: 'pending_assign', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', assigneeName: '陈晓峰', deadlineOffsetDays: 3 },
  { title: '淮北库充氮机房 O2 传感器通讯链路中断', source: 'sensor_alarm', level: 'high', redLine: 'confined_space', status: 'overdue', depotId: 'depot-02', zoneId: 'zone-d2-n2', zoneName: '充氮气调机房', assigneeName: '杨海峰', deadlineOffsetDays: -1 },
  { title: '磷化铝药品库防毒面具滤毒罐 2 套临近有效期', source: 'manual_inspection', level: 'medium', redLine: 'fumigation', status: 'pending_review', depotId: 'depot-01', zoneId: 'zone-d1-chem', zoneName: '磷化铝药品库', assigneeName: '刘建华', deadlineOffsetDays: 1 },
  { title: '2号平房仓仓门有限空间警示告知牌褪色不清', source: 'manual_inspection', level: 'low', redLine: 'confined_space', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-w2', zoneName: '2号平房仓', assigneeName: '张伟明', deadlineOffsetDays: -2 },
  { title: '5号浅圆仓仓顶生命线钢丝绳锚点锈蚀加固', source: 'third_party', level: 'high', redLine: 'high_altitude', status: 'in_rectification', depotId: 'depot-01', zoneId: 'zone-d1-s5', zoneName: '5号浅圆仓', assigneeName: '卫建国', deadlineOffsetDays: 4 },
  { title: '工作塔三层提升机防爆接线盒密封圈老化', source: 'third_party', level: 'high', redLine: 'dust_explosion', status: 'pending_review', depotId: 'depot-01', zoneId: 'zone-d1-ct', zoneName: '输粮地沟与工作塔', assigneeName: '陈晓峰', deadlineOffsetDays: 1 },
  { title: '1号平房仓散气预检人员未规范密合佩戴防毒面具', source: 'ai_auto', level: 'high', redLine: 'fumigation', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', assigneeName: '刘建华', deadlineOffsetDays: 0 },
  { title: '制氮机房应急正压呼吸器气瓶压力偏低（22MPa）', source: 'manual_inspection', level: 'medium', redLine: 'confined_space', status: 'in_rectification', depotId: 'depot-01', zoneId: 'zone-d1-n2', zoneName: '制氮与气调机房', assigneeName: '陈晓峰', deadlineOffsetDays: 2 },
  { title: '外包单位高处作业人员王强特种证超期未复审', source: 'manual_inspection', level: 'high', redLine: 'high_altitude', status: 'pending_assign', depotId: 'depot-01', zoneId: 'zone-d1-ha', zoneName: '仓顶高处作业区', assigneeName: '孙志刚', deadlineOffsetDays: 1 },
  { title: '淮北库2号平房仓救援三脚架绞盘钢丝绳磨损', source: 'superior_check', level: 'high', redLine: 'confined_space', status: 'in_rectification', depotId: 'depot-02', zoneId: 'zone-d2-w2', zoneName: '2号平房仓', assigneeName: '朱晓明', deadlineOffsetDays: 3 },
  { title: '淮北库药剂库双人双锁台账记录不完整', source: 'superior_check', level: 'medium', redLine: 'fumigation', status: 'closed', depotId: 'depot-02', zoneId: 'zone-d2-chem', zoneName: '熏蒸药剂库', assigneeName: '孙立新', deadlineOffsetDays: -3 },
  { title: '荆楚库码头工作塔防静电接地电阻检测超 10Ω', source: 'third_party', level: 'high', redLine: 'dust_explosion', status: 'pending_review', depotId: 'depot-03', zoneId: 'zone-d3-ct', zoneName: '码头输粮工作塔', assigneeName: '施建军', deadlineOffsetDays: 1 },
  { title: '荆楚库3号浅圆仓顶避雷带连接点松动', source: 'manual_inspection', level: 'medium', redLine: 'high_altitude', status: 'closed', depotId: 'depot-03', zoneId: 'zone-d3-s3', zoneName: '3号浅圆仓', assigneeName: '张立新', deadlineOffsetDays: -4 },
  { title: '3号平房仓挡粮门处缺少防爆手电应急配置', source: 'manual_inspection', level: 'low', redLine: 'confined_space', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-w3', zoneName: '3号平房仓', assigneeName: '赵明远', deadlineOffsetDays: -2 },
  { title: '工作塔 1# 提升机轴承温升接近预警值需加注润滑脂', source: 'sensor_alarm', level: 'medium', redLine: 'dust_explosion', status: 'pending_assign', depotId: 'depot-01', zoneId: 'zone-d1-ct', zoneName: '输粮地沟与工作塔', assigneeName: '陈晓峰', deadlineOffsetDays: 1 },
  { title: '5号浅圆仓下料口防尘帘破损导致入仓扬尘偏大', source: 'ai_auto', level: 'medium', redLine: 'dust_explosion', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-s5', zoneName: '5号浅圆仓', assigneeName: '赵明远', deadlineOffsetDays: -1 }
]

export function createInitialHazards(): HazardItem[] {
  const todayTag = dayjs().format('YYYYMMDD')
  const expiredCalDate = relDate(-47)

  const coreHazards: HazardItem[] = [
    {
      id: 'haz-001',
      code: `HZ-${todayTag}-001`,
      title: '输粮地沟/工作塔粉尘超限（32.6mg/m³）且除尘未启违规动火',
      description: '1#斗提机底部检修期间积尘未清扫、脉冲袋式除尘风机未运行即发生焊接动火行为，严重违反粉尘防爆红线。',
      source: 'ai_auto',
      level: 'critical',
      redLine: 'dust_explosion',
      status: 'supervised',
      isMajor: true,
      isSupervised: true,
      depotId: 'depot-01',
      zoneId: 'zone-d1-ct',
      zoneName: '输粮地沟与工作塔',
      discoveredAt: relDateTime(-49),
      deadline: `${relDate(1)} 18:00`,
      assigneeId: 'per-008',
      assigneeName: '陈晓峰',
      reviewerName: '林建军',
      sourceAlarmId: 'alm-demo-07',
      sourcePermitId: 'prm-004',
      regulationId: 'REG-DUST-01',
      rectificationPhotos: [],
      timeline: [
        { id: 'ht-1', time: relDateTime(-49), actor: '林建军', role: '专职安全员', action: '由告警转入重大隐患', detail: '已停工挂牌督办，责令彻底清尘并恢复除尘联锁', tone: 'danger' }
      ]
    },
    {
      id: 'haz-002',
      code: `HZ-${todayTag}-002`,
      title: '1号平房仓固定式 PH3 传感器超期 47 天未强制检定标定',
      description: `SEN-PH3-YD01 下次标定日期为 ${expiredCalDate}，已超期未标定，导致 1号平房仓散气作业不具备安全开工条件。`,
      source: 'sensor_alarm',
      level: 'critical',
      redLine: 'fumigation',
      status: 'in_rectification',
      isMajor: true,
      isSupervised: true,
      depotId: 'depot-01',
      zoneId: 'zone-d1-w1',
      zoneName: '1号平房仓',
      discoveredAt: relDateTime(-29),
      deadline: `${relDate(1)} 12:00`,
      assigneeId: 'per-008',
      assigneeName: '陈晓峰',
      reviewerName: '林建军',
      sourceAlarmId: 'alm-demo-06',
      sourcePermitId: 'prm-003',
      regulationId: 'REG-FM-02',
      rectificationNote: '已联系计量院携带标准 PH3 校准气到场标定，预计今日完成复检',
      rectificationPhotos: [],
      timeline: [
        { id: 'ht-2', time: relDateTime(-29), actor: '系统自动生成', role: '设备标定引擎', action: '派发整改任务', detail: '指派陈晓峰立即组织传感器标定或更换备件', tone: 'warning' }
      ]
    },
    {
      id: 'haz-003',
      code: `HZ-${dayjs().subtract(1, 'day').format('YYYYMMDD')}-003`,
      title: '工作塔外爬梯高处作业未系防坠自锁器',
      description: '外包人员王强攀爬 20m 工作塔外梯时未挂设防坠自锁器，AI 抓拍并确认构成高处坠落重大隐患。',
      source: 'ai_auto',
      level: 'critical',
      redLine: 'high_altitude',
      status: 'pending_review',
      isMajor: true,
      isSupervised: false,
      depotId: 'depot-01',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      discoveredAt: relDateTime(-60 * 24 - 230),
      deadline: `${relDate(0)} 18:00`,
      assigneeId: 'per-001',
      assigneeName: '张伟明',
      reviewerName: '林建军',
      sourceAlarmId: 'alm-his-019',
      regulationId: 'REG-HA-01',
      rectificationNote: '已对外包单位停工约谈并罚款，更换全部速差防坠器并重新开展高处实操考核',
      rectificationPhotos: ['整改后速差防坠器更换安装照', '外包人员安全交底签字表'],
      timeline: [
        { id: 'ht-3', time: relDateTime(-60 * 24 - 220), actor: '林建军', role: '专职安全员', action: '指派整改', detail: '要求 24 小时内整改并复查', tone: 'warning' },
        { id: 'ht-4', time: relDateTime(-240), actor: '张伟明', role: '整改责任人', action: '提交整改复查', detail: '已上传整改佐证照片等待安全员复查销项', tone: 'info' }
      ]
    },
    {
      id: 'haz-004',
      code: `HZ-${dayjs().subtract(5, 'day').format('YYYYMMDD')}-004`,
      title: '淮北库东区工作塔二层清理筛积尘厚度超过 3mm 未清扫',
      description: '上级督查发现清理筛周边存在明显粮尘堆积，除尘风管局部漏风，已超期未完成闭环复查。',
      source: 'superior_check',
      level: 'critical',
      redLine: 'dust_explosion',
      status: 'overdue',
      isMajor: true,
      isSupervised: true,
      depotId: 'depot-02',
      zoneId: 'zone-d2-ct',
      zoneName: '东区提升工作塔',
      discoveredAt: relDateTime(-60 * 24 * 5),
      deadline: `${relDate(-2)} 18:00`,
      assigneeId: 'per-022',
      assigneeName: '尤建平',
      reviewerName: '周明华',
      regulationId: 'REG-DUST-01',
      rectificationPhotos: [],
      timeline: [
        { id: 'ht-5', time: relDateTime(-60 * 24 * 5), actor: '周明华', role: '省局监管员', action: '挂牌督办下发', detail: '限期 3 日内彻底清尘并修复除尘管道法兰密封', tone: 'danger' }
      ]
    },
    {
      id: 'haz-005',
      code: `HZ-${dayjs().subtract(3, 'day').format('YYYYMMDD')}-005`,
      title: '4号平房仓测温单人入仓未配专职监护人',
      description: 'AI 识别到单人进入有限空间仓房，未落实双人协同及仓外专职监护制度。',
      source: 'ai_auto',
      level: 'high',
      redLine: 'confined_space',
      status: 'closed',
      isMajor: false,
      isSupervised: false,
      depotId: 'depot-01',
      zoneId: 'zone-d1-w4',
      zoneName: '4号平房仓',
      discoveredAt: relDateTime(-60 * 24 * 3),
      deadline: `${relDate(-1)} 18:00`,
      assigneeId: 'per-001',
      assigneeName: '张伟明',
      reviewerName: '林建军',
      regulationId: 'REG-CS-02',
      rectificationNote: '已完成仓门人脸双人刷脸联锁策略升级，并对当事班组通报教育',
      rectificationPhotos: ['门禁双人联锁策略截图'],
      reviewComment: '现场复测双人刷脸开门有效，同意销项',
      timeline: [
        { id: 'ht-6', time: relDateTime(-60 * 24 * 2), actor: '林建军', role: '专职安全员', action: '复查通过并销项', detail: '整改合格，闭环归档', tone: 'success' }
      ]
    }
  ]

  const extraHazards: HazardItem[] = EXTRA_HAZARD_SEEDS.map((s, idx) => {
    const discoveredOffset = -60 * 24 * (1 + (idx % 6)) - idx * 35
    const discTime = relDateTime(discoveredOffset)
    const dayTag = dayjs().add(discoveredOffset, 'minute').format('YYYYMMDD')
    return {
      id: `haz-${String(idx + 6).padStart(3, '0')}`,
      code: `HZ-${dayTag}-${String(106 + idx)}`,
      title: s.title,
      description: `现场核查发现：${s.title}，需按闭环治理要求限期完成整改并上传复查照片。`,
      source: s.source,
      level: s.level,
      redLine: s.redLine,
      status: s.status,
      isMajor: false,
      isSupervised: false,
      depotId: s.depotId,
      zoneId: s.zoneId,
      zoneName: s.zoneName,
      discoveredAt: discTime,
      deadline: `${relDate(s.deadlineOffsetDays)} 18:00`,
      assigneeName: s.assigneeName,
      reviewerName: s.depotId === 'depot-02' ? '孙立新' : s.depotId === 'depot-03' ? '吴海涛' : '林建军',
      rectificationNote: s.status === 'closed' || s.status === 'pending_review' ? '已完成现场整改并经班组自检合格' : undefined,
      rectificationPhotos: s.status === 'closed' || s.status === 'pending_review' ? ['整改完成后现场复核照'] : [],
      reviewComment: s.status === 'closed' ? '复查合格，准予销项' : undefined,
      timeline: [
        {
          id: `ht-ex-${idx}`,
          time: discTime,
          actor: '隐患治理中心',
          role: '系统',
          action: '登记隐患',
          detail: s.title,
          tone: s.status === 'overdue' ? 'danger' : 'info'
        }
      ]
    }
  })

  return [...coreHazards, ...extraHazards]
}

export function createInitialMajorHazards(): MajorHazardItem[] {
  const todayTag = dayjs().format('YYYYMMDD')
  const year = dayjs().format('YYYY')

  return [
    {
      id: 'mh-001',
      code: `MH-${year}-001`,
      title: '输粮地沟/工作塔粉尘浓度超限（32.6mg/m³）且未开启除尘系统违规动火',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      depotName: '中储粮豫东直属库',
      zoneId: 'zone-d1-ct',
      zoneName: '输粮地沟与工作塔',
      regulationId: 'REG-DUST-01',
      regulationClause: '《粮食仓储企业重大事故隐患判定标准（试行）》第五条（一）、（三）',
      triggerRule: '粉尘传感器(>20mg/m³) ∧ 除尘风机PLC(停运) ∧ AI烟火/焊渣检测',
      occurredAt: relDateTime(-52),
      permitId: 'prm-004',
      permitCode: `YD-HW-${todayTag}-004`,
      personNames: ['周铁柱', '陈晓峰'],
      guardianName: '孙志刚',
      cameraId: 'cam-09',
      sensorSnapshot: { ph3: 0.0, o2: 20.7, dust: 32.6 },
      accessLogSummary: `${relShortDateTime(-70)} 孙志刚、周铁柱人脸识别进入工作塔一层；${relShortDateTime(-51)} 广播叫停撤离`,
      rectificationConclusion: '整改中：已强制暂停动火作业票，组织清扫地沟积尘并检修脉冲除尘器联锁回路。',
      reportedToRegulator: true,
      reportedAt: relDateTime(-45),
      linkedAlarmId: 'alm-demo-07',
      linkedHazardId: 'haz-001',
      status: 'rectifying',
      responsiblePerson: '赵国强（库主任）/ 陈晓峰',
      timeline: [
        { id: 'mht-1', time: relDateTime(-52), actor: 'AI 融合规则引擎', role: '自动判定', action: '阻断开工并触发告警', detail: '粉尘 32.6mg/m³ + 除尘停运 + 焊机火花', tone: 'danger' },
        { id: 'mht-2', time: relDateTime(-49), actor: '林建军', role: '专职安全员', action: '确认重大隐患并停工', detail: `绑定法规第五条，下发挂牌督办整改单 HZ-${todayTag}-001`, tone: 'danger' },
        { id: 'mht-3', time: relDateTime(-45), actor: '省局监管对接网关', role: '自动上报', action: '完成监管平台上报', detail: '证据链同步至省粮食和物资储备局重大隐患库', tone: 'info' }
      ],
      demoEventNo: 7
    },
    {
      id: 'mh-002',
      code: `MH-${year}-002`,
      title: '1号平房仓固定式 PH3 传感器超过强制标定周期仍拟开展散气作业',
      redLine: 'fumigation',
      depotId: 'depot-01',
      depotName: '中储粮豫东直属库',
      zoneId: 'zone-d1-w1',
      zoneName: '1号平房仓',
      regulationId: 'REG-FM-02',
      regulationClause: '《粮食仓储企业重大事故隐患判定标准（试行）》第四条（二）',
      triggerRule: 'PH3 传感器超期未标定(>0天) ∧ 关联待开工熏蒸散气票',
      occurredAt: relDateTime(-30),
      permitId: 'prm-003',
      permitCode: `YD-FM-${todayTag}-003`,
      personNames: ['刘建华', '吴振邦'],
      guardianName: '张伟明',
      cameraId: 'cam-01',
      sensorSnapshot: { ph3: 0.08, o2: 20.5, dust: 5.4 },
      accessLogSummary: '尚无人员入仓，门禁受作业票核验策略保持闭锁',
      rectificationConclusion: '整改中：已阻断开工，计量检定机构正在现场实施标准气标定与校准证书录入。',
      reportedToRegulator: true,
      reportedAt: relDateTime(-18),
      linkedAlarmId: 'alm-demo-06',
      linkedHazardId: 'haz-002',
      status: 'rectifying',
      responsiblePerson: '林建军 / 陈晓峰',
      timeline: [
        { id: 'mht-21', time: relDateTime(-30), actor: '安全联锁引擎', role: '系统判定', action: '标定失效阻断开工', detail: 'SEN-PH3-YD01 超期 47 天，禁止启动熏蒸散气作业', tone: 'danger' }
      ],
      demoEventNo: 6
    },
    {
      id: 'mh-003',
      code: `MH-${year}-003`,
      title: '6号浅圆仓熏蒸期 PH3 浓度 0.38ppm 超限且作业人员未佩戴防毒面具',
      redLine: 'fumigation',
      depotId: 'depot-01',
      depotName: '中储粮豫东直属库',
      zoneId: 'zone-d1-s6',
      zoneName: '6号浅圆仓',
      regulationId: 'REG-FM-01',
      regulationClause: '《粮油储藏 磷化氢环流熏蒸技术规程》第 6.3 条、第 8.2 条',
      triggerRule: 'PH3 浓度(>0.20ppm) ∧ AI 视觉(未佩戴防毒面具)',
      occurredAt: relDateTime(-26),
      permitId: 'prm-005',
      permitCode: `YD-FM-${todayTag}-005`,
      personNames: ['刘建华'],
      guardianName: '张伟明',
      cameraId: 'cam-08',
      sensorSnapshot: { ph3: 0.38, o2: 20.6, dust: 4.1 },
      accessLogSummary: `${relShortDateTime(-42)} 刘建华刷脸进入6号浅圆仓顶部环流巡检区`,
      rectificationConclusion: '待复核处置：已联动开启声光报警器，待现场核查撤离与呼吸防护落实情况。',
      reportedToRegulator: false,
      linkedAlarmId: 'alm-demo-02',
      status: 'open',
      responsiblePerson: '赵国强 / 刘建华',
      timeline: [
        { id: 'mht-31', time: relDateTime(-26), actor: 'RK3588-YD-02', role: 'AI边缘节点', action: '生成重大隐患预警', detail: 'PH3 0.38ppm + 未戴防毒面具', tone: 'danger' }
      ],
      demoEventNo: 2
    },
    {
      id: 'mh-004',
      code: `MH-${year}-004`,
      title: '工作塔外爬梯 20 米高处作业未系挂防坠自锁器与安全带',
      redLine: 'high_altitude',
      depotId: 'depot-01',
      depotName: '中储粮豫东直属库',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      regulationId: 'REG-HA-01',
      regulationClause: '《粮食仓储企业重大事故隐患判定标准（试行）》第六条（二）',
      triggerRule: '高处攀爬区域(≥2m) ∧ AI 识别(未系安全带/防坠器)',
      occurredAt: relDateTime(-60 * 24 - 240),
      personNames: ['王强'],
      guardianName: '张伟明',
      cameraId: 'cam-12',
      sensorSnapshot: { ph3: 0.0, o2: 20.9, dust: 3.2 },
      accessLogSummary: '王强经工作塔东门刷脸入场后被外爬梯防坠摄像机抓拍',
      rectificationConclusion: '待复查：已完成速差防坠器更换并对涉事外包人员停工再培训。',
      reportedToRegulator: true,
      reportedAt: relDateTime(-60 * 24 - 180),
      linkedAlarmId: 'alm-his-019',
      linkedHazardId: 'haz-003',
      status: 'rectifying',
      responsiblePerson: '林建军 / 张伟明',
      timeline: [
        { id: 'mht-41', time: relDateTime(-60 * 24 - 230), actor: '林建军', role: '专职安全员', action: '立项重大隐患', detail: '暂停高处外包作业并下发整改通知', tone: 'danger' },
        { id: 'mht-42', time: relDateTime(-240), actor: '张伟明', role: '整改责任人', action: '提交复查申请', detail: '已更换防坠器并上传考核记录', tone: 'info' }
      ]
    },
    {
      id: 'mh-005',
      code: `MH-${year}-005`,
      title: '淮北库东区提升工作塔积尘超标且除尘管道漏风（超期挂牌督办）',
      redLine: 'dust_explosion',
      depotId: 'depot-02',
      depotName: '淮北国家粮食储备库',
      zoneId: 'zone-d2-ct',
      zoneName: '东区提升工作塔',
      regulationId: 'REG-DUST-01',
      regulationClause: '《粮食仓储企业重大事故隐患判定标准（试行）》第五条（一）',
      triggerRule: '省局专项检查判定 + 粉尘在线监测持续超 20mg/m³',
      occurredAt: relDateTime(-60 * 24 * 5),
      personNames: ['尤建平', '许国庆'],
      guardianName: '朱晓明',
      cameraId: 'cam-18',
      sensorSnapshot: { ph3: 0.0, o2: 20.8, dust: 23.4 },
      accessLogSummary: '省局督查组现场专项检查录入并挂牌督办',
      rectificationConclusion: '超期整改中：省局已挂牌督办，限期 48 小时内完成除尘风管密封与全塔清尘验收。',
      reportedToRegulator: true,
      reportedAt: relDateTime(-60 * 24 * 5 + 60),
      linkedHazardId: 'haz-004',
      status: 'open',
      responsiblePerson: '孙立新（淮北库主任）',
      timeline: [
        { id: 'mht-51', time: relDateTime(-60 * 24 * 5), actor: '周明华', role: '省局监管员', action: '挂牌督办', detail: '要求停运涉尘产线彻底清扫并修复除尘系统', tone: 'danger' }
      ]
    },
    {
      id: 'mh-006',
      code: `MH-${year}-006`,
      title: '4号平房仓既往低氧入仓未先通风检测重大隐患（已闭环销项）',
      redLine: 'confined_space',
      depotId: 'depot-01',
      depotName: '中储粮豫东直属库',
      zoneId: 'zone-d1-w4',
      zoneName: '4号平房仓',
      regulationId: 'REG-CS-01',
      regulationClause: '《工贸企业有限空间作业安全规定》第十三条、第十四条',
      triggerRule: 'O2 传感器(<19.5%) ∧ 门禁强行刷卡企图入仓',
      occurredAt: relDateTime(-60 * 24 * 6),
      personNames: ['李国栋'],
      guardianName: '孙志刚',
      cameraId: 'cam-05',
      sensorSnapshot: { ph3: 0.02, o2: 18.6, dust: 4.5 },
      accessLogSummary: '门禁自动拒开并联动声光警示，人员未实际入仓',
      rectificationConclusion: '已闭环销项：已完成门禁与 O2 传感器硬件联锁升级，复查合格并报省局备案。',
      reportedToRegulator: true,
      reportedAt: relDateTime(-60 * 24 * 6 + 90),
      status: 'closed',
      responsiblePerson: '赵国强 / 林建军',
      timeline: [
        { id: 'mht-61', time: relDateTime(-60 * 24 * 6), actor: '联锁门禁', role: '自动阻断', action: '拦截低氧入仓', detail: 'O2=18.6%，门禁拒开', tone: 'warning' },
        { id: 'mht-62', time: relDateTime(-60 * 24 * 4), actor: '周明华', role: '省局监管员', action: '复查验收销项', detail: '证据链完整，准予销项归档', tone: 'success' }
      ]
    }
  ]
}

export const INITIAL_HAZARDS = createInitialHazards()
export const INITIAL_MAJOR_HAZARDS = createInitialMajorHazards()
