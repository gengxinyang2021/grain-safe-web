import dayjs from 'dayjs'
import type { AlarmEvent, AlarmStatus, AlarmType, RiskLevel, SafetyRedLine } from '@/types'
import { relDate, relDateTime } from '@/utils/timeBase'

interface AlarmSeed {
  type: AlarmType
  title: string
  redLine: SafetyRedLine
  level: RiskLevel
  status: AlarmStatus
  depotId: string
  zoneId: string
  zoneName: string
  cameraId: string
  cameraName: string
  regId: string
  offsetMinutes: number
  personName: string
}

const EXTRA_SEEDS: AlarmSeed[] = [
  { type: 'solo_entry', title: '1号平房仓检测到单人违规入仓作业', redLine: 'confined_space', level: 'high', status: 'converted_hazard', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', cameraId: 'cam-01', cameraName: '1号平房仓仓内全景球机', regId: 'REG-CS-01', offsetMinutes: -140, personName: '钱宏伟' },
  { type: 'no_helmet', title: '工作塔三层提升机房人员未佩戴安全帽', redLine: 'high_altitude', level: 'medium', status: 'confirmed_violation', depotId: 'depot-01', zoneId: 'zone-d1-ct', zoneName: '输粮地沟与工作塔', cameraId: 'cam-10', cameraName: '工作塔三层提升机房防爆枪机', regId: 'REG-HA-01', offsetMinutes: -175, personName: '周铁柱' },
  { type: 'unauthorized_entry', title: '磷化铝药品库检测到非许可人员刷卡试探进入', redLine: 'fumigation', level: 'high', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-chem', zoneName: '磷化铝药品库', cameraId: 'cam-13', cameraName: '磷化铝药品库双锁门禁摄像机', regId: 'REG-FM-01', offsetMinutes: -220, personName: '马大勇' },
  { type: 'smoke_fire', title: '淮北库东区工作塔二层清理筛疑似烟雾预警', redLine: 'dust_explosion', level: 'critical', status: 'unhandled', depotId: 'depot-02', zoneId: 'zone-d2-ct', zoneName: '东区提升工作塔', cameraId: 'cam-18', cameraName: '淮北库东区工作塔防爆摄像机', regId: 'REG-DUST-01', offsetMinutes: -65, personName: '尤建平' },
  { type: 'dust_exceed', title: '淮北库东区工作塔粉尘浓度 23.4mg/m³ 超限', redLine: 'dust_explosion', level: 'high', status: 'in_review', depotId: 'depot-02', zoneId: 'zone-d2-ct', zoneName: '东区提升工作塔', cameraId: 'cam-18', cameraName: '淮北库东区工作塔防爆摄像机', regId: 'REG-DUST-01', offsetMinutes: -82, personName: '许国庆' },
  { type: 'sensor_offline', title: '淮北库充氮机房 O2 传感器通讯中断超时', redLine: 'confined_space', level: 'high', status: 'converted_hazard', depotId: 'depot-02', zoneId: 'zone-d2-n2', zoneName: '充氮气调机房', cameraId: 'cam-19', cameraName: '淮北库充氮机房摄像机', regId: 'REG-FM-02', offsetMinutes: -125, personName: '系统监测' },
  { type: 'zone_intrusion', title: '6号浅圆仓熏蒸警戒隔离区外部人员闯入', redLine: 'fumigation', level: 'high', status: 'confirmed_violation', depotId: 'depot-01', zoneId: 'zone-d1-s6', zoneName: '6号浅圆仓', cameraId: 'cam-08', cameraName: '6号浅圆仓熏蒸检测口摄像机', regId: 'REG-FM-01', offsetMinutes: -260, personName: '王强' },
  { type: 'loitering', title: '2号平房仓粮面作业人员单点滞留超 20 分钟', redLine: 'confined_space', level: 'medium', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-w2', zoneName: '2号平房仓', cameraId: 'cam-03', cameraName: '2号平房仓粮面监控枪机', regId: 'REG-CS-02', offsetMinutes: -300, personName: '赵明远' },
  { type: 'person_fallen', title: '制氮机房巡检人员疑似弯腰滑倒预警（已核实为弯腰查表）', redLine: 'confined_space', level: 'high', status: 'false_positive', depotId: 'depot-01', zoneId: 'zone-d1-n2', zoneName: '制氮与气调机房', cameraId: 'cam-14', cameraName: '制氮与气调机房监控枪机', regId: 'REG-CS-01', offsetMinutes: -330, personName: '陈晓峰' },
  { type: 'ph3_exceed', title: '6号浅圆仓环流管阀口短时 PH3 波动 0.24ppm', redLine: 'fumigation', level: 'high', status: 'converted_hazard', depotId: 'depot-01', zoneId: 'zone-d1-s6', zoneName: '6号浅圆仓', cameraId: 'cam-08', cameraName: '6号浅圆仓熏蒸检测口摄像机', regId: 'REG-FM-01', offsetMinutes: -60 * 24 - 90, personName: '刘建华' },
  { type: 'no_helmet', title: '荆楚库3号浅圆仓仓顶作业人员临时摘帽', redLine: 'high_altitude', level: 'medium', status: 'closed', depotId: 'depot-03', zoneId: 'zone-d3-s3', zoneName: '3号浅圆仓', cameraId: 'cam-21', cameraName: '荆楚库3号浅圆仓仓顶摄像机', regId: 'REG-HA-01', offsetMinutes: -60 * 24 - 160, personName: '施建军' },
  { type: 'no_harness', title: '工作塔外爬梯攀爬未挂防坠自锁器', redLine: 'high_altitude', level: 'critical', status: 'confirmed_major_hazard', depotId: 'depot-01', zoneId: 'zone-d1-ha', zoneName: '仓顶高处作业区', cameraId: 'cam-12', cameraName: '工作塔外爬梯防坠监控', regId: 'REG-HA-01', offsetMinutes: -60 * 24 - 240, personName: '王强' },
  { type: 'guardian_absent', title: '淮北库2号平房仓监护人短暂离开监护位', redLine: 'confined_space', level: 'high', status: 'closed', depotId: 'depot-02', zoneId: 'zone-d2-w2', zoneName: '2号平房仓', cameraId: 'cam-17', cameraName: '淮北库2号平房仓监控', regId: 'REG-CS-02', offsetMinutes: -60 * 24 - 380, personName: '朱晓明' },
  { type: 'no_gas_mask', title: '1号平房仓散气预检人员未规范密合佩戴防毒面具', redLine: 'fumigation', level: 'high', status: 'converted_hazard', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', cameraId: 'cam-01', cameraName: '1号平房仓仓内全景球机', regId: 'REG-FM-01', offsetMinutes: -60 * 48 - 110, personName: '吴振邦' },
  { type: 'no_permit', title: '淮北库1号平房仓夜间巡检未关联临时入仓票', redLine: 'confined_space', level: 'medium', status: 'closed', depotId: 'depot-02', zoneId: 'zone-d2-w1', zoneName: '1号平房仓', cameraId: 'cam-16', cameraName: '淮北库1号平房仓监控', regId: 'REG-CS-01', offsetMinutes: -60 * 48 - 220, personName: '杨海峰' },
  { type: 'smoke_fire', title: '输粮地沟设备调试误触发反光烟火告警', redLine: 'dust_explosion', level: 'low', status: 'false_positive', depotId: 'depot-01', zoneId: 'zone-d1-ct', zoneName: '输粮地沟与工作塔', cameraId: 'cam-09', cameraName: '输粮地沟防爆高清摄像机', regId: 'REG-DUST-01', offsetMinutes: -60 * 48 - 310, personName: '系统测试' },
  { type: 'zone_intrusion', title: '荆楚库1号平房仓仓外禁行区误闯', redLine: 'confined_space', level: 'low', status: 'closed', depotId: 'depot-03', zoneId: 'zone-d3-w1', zoneName: '1号平房仓', cameraId: 'cam-20', cameraName: '荆楚库1号平房仓球机', regId: 'REG-CS-01', offsetMinutes: -60 * 72 - 90, personName: '张立新' },
  { type: 'dust_exceed', title: '5号浅圆仓入仓口短时扬尘超标 21.8mg/m³', redLine: 'dust_explosion', level: 'high', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-s5', zoneName: '5号浅圆仓', cameraId: 'cam-07', cameraName: '5号浅圆仓仓顶巡检球机', regId: 'REG-DUST-01', offsetMinutes: -60 * 72 - 200, personName: '赵明远' },
  { type: 'o2_low', title: '制氮机房排空阀测试期间局部 O2 降至 19.1%', redLine: 'confined_space', level: 'high', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-n2', zoneName: '制氮与气调机房', cameraId: 'cam-14', cameraName: '制氮与气调机房监控枪机', regId: 'REG-CS-01', offsetMinutes: -60 * 96 - 80, personName: '陈晓峰' },
  { type: 'solo_entry', title: '4号平房仓测温单人入仓违规拦截', redLine: 'confined_space', level: 'high', status: 'converted_hazard', depotId: 'depot-01', zoneId: 'zone-d1-w4', zoneName: '4号平房仓', cameraId: 'cam-05', cameraName: '4号平房仓东侧入口摄像机', regId: 'REG-CS-01', offsetMinutes: -60 * 96 - 190, personName: '李国栋' },
  { type: 'no_helmet', title: '1号平房仓装卸通道外包人员未戴安全帽', redLine: 'high_altitude', level: 'medium', status: 'closed', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', cameraId: 'cam-15', cameraName: '1号平房仓西门装卸监控', regId: 'REG-HA-01', offsetMinutes: -60 * 120 - 120, personName: '马大勇' },
  { type: 'sensor_offline', title: '1号平房仓西门摄像机夜间 PoE 供电闪断', redLine: 'fumigation', level: 'medium', status: 'in_review', depotId: 'depot-01', zoneId: 'zone-d1-w1', zoneName: '1号平房仓', cameraId: 'cam-15', cameraName: '1号平房仓西门装卸监控', regId: 'REG-FM-02', offsetMinutes: -60 * 120 - 240, personName: '运维中心' },
  { type: 'no_harness', title: '5号浅圆仓顶巡检安全带未扣挂生命线', redLine: 'high_altitude', level: 'high', status: 'converted_hazard', depotId: 'depot-01', zoneId: 'zone-d1-s5', zoneName: '5号浅圆仓', cameraId: 'cam-07', cameraName: '5号浅圆仓仓顶巡检球机', regId: 'REG-HA-01', offsetMinutes: -60 * 144 - 60, personName: '褚卫东' },
  { type: 'ph3_exceed', title: '磷化铝药品库残药回收箱微渗告警测试', redLine: 'fumigation', level: 'low', status: 'ignored_test', depotId: 'depot-01', zoneId: 'zone-d1-chem', zoneName: '磷化铝药品库', cameraId: 'cam-13', cameraName: '磷化铝药品库双锁门禁摄像机', regId: 'REG-FM-01', offsetMinutes: -60 * 144 - 180, personName: '刘建华' },
  { type: 'loitering', title: '荆楚库码头工作塔巡检滞留提醒', redLine: 'dust_explosion', level: 'low', status: 'closed', depotId: 'depot-03', zoneId: 'zone-d3-ct', zoneName: '码头输粮工作塔', cameraId: 'cam-22', cameraName: '荆楚库码头工作塔防爆枪机', regId: 'REG-DUST-01', offsetMinutes: -60 * 144 - 300, personName: '孔祥瑞' }
]

export function createInitialAlarms(): AlarmEvent[] {
  const todayTag = dayjs().format('YYYYMMDD')
  const expiredCalDate = relDate(-47)

  const demoAlarms: AlarmEvent[] = [
    {
      id: 'alm-demo-01',
      code: `ALM-${todayTag}-001`,
      title: '3号平房仓检测到人员进入，但当前无有效有限空间作业票',
      type: 'no_permit',
      redLine: 'confined_space',
      level: 'critical',
      status: 'unhandled',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w3',
      zoneName: '3号平房仓',
      cameraId: 'cam-04',
      cameraName: '3号平房仓入口及仓内防爆摄像机',
      sensorId: 'sen-o2-03',
      sensorReading: 'O2 19.8%VOL · PH3 0.11ppm',
      personIds: ['per-002'],
      personNames: ['李国栋'],
      confidence: 0.96,
      triggeredAt: relDateTime(-12),
      fusionRule: 'AI 人员入仓检测 ∧ 电子作业票引擎(有效有限空间票 = 0) → 触发一级红线告警',
      regulationId: 'REG-CS-01',
      boxes: [
        { label: 'Person 0.96', confidence: 0.96, x: 38, y: 34, w: 18, h: 42, color: '#EF4444' },
        { label: 'No Permit Zone', confidence: 0.99, x: 26, y: 24, w: 46, h: 58, color: '#F97316' }
      ],
      emergencyActions: [],
      timeline: [
        {
          id: 'tl-a1-1',
          time: relDateTime(-12),
          actor: 'RK3588-YD-01',
          role: 'AI 边缘节点',
          action: '触发融合告警',
          detail: '识别到 1 名人员（疑似李国栋）擅自进入3号平房仓，系统核查当前无有效有限空间作业票',
          tone: 'danger'
        }
      ],
      demoEventNo: 1
    },
    {
      id: 'alm-demo-02',
      code: `ALM-${todayTag}-002`,
      title: '6号浅圆仓 PH3 浓度 0.38ppm 超限，同时检测到人员未佩戴防毒面具',
      type: 'no_gas_mask',
      redLine: 'fumigation',
      level: 'critical',
      status: 'unhandled',
      depotId: 'depot-01',
      zoneId: 'zone-d1-s6',
      zoneName: '6号浅圆仓',
      cameraId: 'cam-08',
      cameraName: '6号浅圆仓熏蒸检测口摄像机',
      sensorId: 'sen-ph3-06',
      sensorReading: 'PH3 0.38 ppm (安全阈值 ≤ 0.20 ppm)',
      permitId: 'prm-005',
      permitCode: `YD-FM-${todayTag}-005`,
      personIds: ['per-004'],
      personNames: ['刘建华'],
      confidence: 0.94,
      triggeredAt: relDateTime(-26),
      fusionRule: 'PH3 传感器(>0.20ppm) ∧ AI 识别(未佩戴防毒面具) → 熏蒸中毒红线紧急告警',
      regulationId: 'REG-FM-01',
      boxes: [
        { label: 'Person 0.95', confidence: 0.95, x: 42, y: 28, w: 20, h: 46, color: '#F97316' },
        { label: 'No Gas Mask 0.94', confidence: 0.94, x: 46, y: 30, w: 11, h: 12, color: '#EF4444' }
      ],
      emergencyActions: [
        {
          id: 'ea-a2-1',
          time: relDateTime(-25),
          actionType: 'beacon',
          tier: 1,
          label: '联动开启 6号仓防爆声光报警器',
          operator: '系统自动联锁',
          result: '已启动蜂鸣闪灯警示',
          receiptStatus: 'executed',
          receiptDetail: '边缘节点确认回执：声光报警器 IO 继电器闭合正常'
        }
      ],
      timeline: [
        {
          id: 'tl-a2-1',
          time: relDateTime(-26),
          actor: 'RK3588-YD-02',
          role: 'AI 边缘节点',
          action: '多模态融合告警',
          detail: 'PH3 实测 0.38ppm 超标 90%，同时抓拍仓顶巡检人员未佩戴防毒面具',
          tone: 'danger'
        },
        {
          id: 'tl-a2-2',
          time: relDateTime(-25),
          actor: '应急联动中心',
          role: '自动联锁',
          action: '开启声光报警 [已执行]',
          detail: '已自动下发指令开启 ALM-BCN-YD06 声光报警器提醒撤离',
          tone: 'warning'
        }
      ],
      demoEventNo: 2
    },
    {
      id: 'alm-demo-03',
      code: `ALM-${todayTag}-003`,
      title: '仓顶高处作业区域检测到作业人员未系安全带',
      type: 'no_harness',
      redLine: 'high_altitude',
      level: 'critical',
      status: 'unhandled',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      cameraId: 'cam-11',
      cameraName: '仓顶高处作业区云台球机',
      permitId: 'prm-006',
      permitCode: `YD-HA-${todayTag}-006`,
      personIds: ['per-013'],
      personNames: ['冯国华'],
      confidence: 0.92,
      triggeredAt: relDateTime(-38),
      fusionRule: '高处临边区域(≥2m) ∧ AI 识别(安全带缺失 > 15s) → 高处坠落红线告警',
      regulationId: 'REG-HA-01',
      boxes: [
        { label: 'Person 0.97', confidence: 0.97, x: 52, y: 26, w: 16, h: 42, color: '#3B82F6' },
        { label: 'No Safety Harness 0.92', confidence: 0.92, x: 53, y: 40, w: 14, h: 16, color: '#EF4444' }
      ],
      emergencyActions: [],
      timeline: [
        {
          id: 'tl-a3-1',
          time: relDateTime(-38),
          actor: 'RK3588-YD-02',
          role: 'AI 边缘节点',
          action: '触发高处坠落告警',
          detail: '24米仓顶栈桥作业区识别到人员未系挂双钩安全带',
          tone: 'danger'
        }
      ],
      demoEventNo: 3
    },
    {
      id: 'alm-demo-04',
      code: `ALM-${todayTag}-004`,
      title: '2号平房仓有限空间作业票有效，但监护人离开指定监护区域',
      type: 'guardian_absent',
      redLine: 'confined_space',
      level: 'critical',
      status: 'unhandled',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w2',
      zoneName: '2号平房仓',
      cameraId: 'cam-02',
      cameraName: '2号平房仓仓门监护位摄像机',
      sensorId: 'sen-o2-02',
      sensorReading: 'O2 20.6%VOL · 仓内作业人数 2 人',
      permitId: 'prm-001',
      permitCode: `YD-CS-${todayTag}-001`,
      personIds: ['per-005'],
      personNames: ['孙志刚'],
      confidence: 0.95,
      triggeredAt: relDateTime(-48),
      fusionRule: '有效有限空间票(作业中) ∧ 仓内人数≥1 ∧ 监护ROI区域人数=0 持续≥120s → 监护人离岗告警',
      regulationId: 'REG-CS-02',
      boxes: [
        { label: 'Guardian ROI Empty 128s', confidence: 0.95, x: 22, y: 36, w: 38, h: 46, color: '#EF4444' }
      ],
      emergencyActions: [],
      timeline: [
        {
          id: 'tl-a4-1',
          time: relDateTime(-48),
          actor: 'RK3588-YD-01',
          role: 'AI 边缘节点',
          action: '触发监护人离岗告警',
          detail: '2号仓仓内有 2 名作业人员，但仓门指定监护位连续 128 秒无人值守',
          tone: 'danger'
        }
      ],
      demoEventNo: 4
    },
    {
      id: 'alm-demo-05',
      code: `ALM-${todayTag}-005`,
      title: '4号平房仓 O2 浓度 18.2% 低于 19.5%，平台已阻止待开工作业票开工',
      type: 'o2_low',
      redLine: 'confined_space',
      level: 'critical',
      status: 'in_review',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w4',
      zoneName: '4号平房仓',
      cameraId: 'cam-05',
      cameraName: '4号平房仓东侧入口摄像机',
      sensorId: 'sen-o2-04',
      sensorReading: 'O2 18.2 %VOL (红线下限 19.5%)',
      permitId: 'prm-002',
      permitCode: `YD-CS-${todayTag}-002`,
      personIds: ['per-008'],
      personNames: ['陈晓峰'],
      confidence: 0.99,
      triggeredAt: relDateTime(-18),
      fusionRule: 'O2 传感器(<19.5%) ∧ 存在待开工有限空间票 → 自动阻断开工并上报告警',
      regulationId: 'REG-CS-01',
      boxes: [{ label: 'O2 18.2% LOW', confidence: 0.99, x: 64, y: 16, w: 28, h: 16, color: '#EF4444' }],
      emergencyActions: [],
      timeline: [
        {
          id: 'tl-a5-1',
          time: relDateTime(-18),
          actor: 'SEN-O2-YD04',
          role: '气体监测联锁',
          action: '缺氧阻断开工',
          detail: `检测到 4号平房仓 O2 浓度为 18.2%，低于 19.5% 强制红线，已锁定作业票 YD-CS-${todayTag}-002 开工权限`,
          tone: 'danger'
        }
      ],
      demoEventNo: 5
    },
    {
      id: 'alm-demo-06',
      code: `ALM-${todayTag}-006`,
      title: '1号平房仓 PH3 传感器超过标定有效期，平台判定不具备安全开工条件',
      type: 'sensor_offline',
      redLine: 'fumigation',
      level: 'high',
      status: 'in_review',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w1',
      zoneName: '1号平房仓',
      cameraId: 'cam-01',
      cameraName: '1号平房仓仓内全景球机',
      sensorId: 'sen-ph3-01',
      sensorReading: `标定到期日 ${expiredCalDate}（已超期 47 天）`,
      permitId: 'prm-003',
      permitCode: `YD-FM-${todayTag}-003`,
      personIds: ['per-004'],
      personNames: ['刘建华'],
      confidence: 1.0,
      triggeredAt: relDateTime(-30),
      fusionRule: 'PH3 传感器(强制标定超期) ∧ 熏蒸散气作业核验 → 阻断开工并预警',
      regulationId: 'REG-FM-02',
      boxes: [
        { label: 'Sensor Calibration Expired', confidence: 1.0, x: 56, y: 18, w: 36, h: 14, color: '#F97316' }
      ],
      emergencyActions: [],
      timeline: [
        {
          id: 'tl-a6-1',
          time: relDateTime(-30),
          actor: '设备全生命周期引擎',
          role: '系统核验',
          action: '传感器标定失效阻断',
          detail: 'SEN-PH3-YD01 超过强制检定周期，已阻断 1号平房仓散气作业票开工',
          tone: 'warning'
        }
      ],
      demoEventNo: 6
    },
    {
      id: 'alm-demo-07',
      code: `ALM-${todayTag}-007`,
      title: '输粮地沟/工作塔粉尘浓度 32.6mg/m³ 超限，且检测到违规动火/未开启除尘系统',
      type: 'dust_exceed',
      redLine: 'dust_explosion',
      level: 'critical',
      status: 'confirmed_major_hazard',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ct',
      zoneName: '输粮地沟与工作塔',
      cameraId: 'cam-09',
      cameraName: '输粮地沟防爆高清摄像机',
      sensorId: 'sen-dust-01',
      sensorReading: '粉尘 32.6 mg/m³ (上限 20) · 除尘风机：停运',
      permitId: 'prm-004',
      permitCode: `YD-HW-${todayTag}-004`,
      personIds: ['per-006'],
      personNames: ['周铁柱'],
      confidence: 0.97,
      triggeredAt: relDateTime(-52),
      fusionRule: '粉尘浓度(>20mg/m³) ∧ 除尘PLC(停运) ∧ AI烟火/焊渣检测 → 阻断开工并直接触发重大隐患',
      regulationId: 'REG-DUST-01',
      boxes: [
        { label: 'Welding Spark 0.97', confidence: 0.97, x: 44, y: 52, w: 18, h: 18, color: '#EF4444' },
        { label: 'Dust 32.6 mg/m³', confidence: 0.99, x: 14, y: 14, w: 34, h: 14, color: '#EAB308' }
      ],
      emergencyActions: [
        {
          id: 'ea-a7-1',
          time: relDateTime(-51),
          actionType: 'broadcast',
          tier: 1,
          label: '触发工作塔防爆广播紧急叫停动火',
          operator: '林建军',
          result: '现场人员已停止焊接并撤离地沟',
          receiptStatus: 'executed',
          receiptDetail: '防爆广播通道回执：播报完成（音量 95dB）'
        }
      ],
      timeline: [
        {
          id: 'tl-a7-1',
          time: relDateTime(-52),
          actor: 'RK3588-YD-02',
          role: 'AI 边缘节点',
          action: '粉尘涉爆违章动火告警',
          detail: '输粮地沟粉尘浓度达 32.6mg/m³，除尘风机停运且检测到电焊火花',
          tone: 'danger'
        },
        {
          id: 'tl-a7-2',
          time: relDateTime(-49),
          actor: '林建军',
          role: '专职安全员',
          action: '确认重大隐患',
          detail: '已关联生成重大隐患 MH-2026-001 并下发停工整改单',
          tone: 'danger'
        }
      ],
      linkedHazardId: 'haz-001',
      linkedMajorHazardId: 'mh-001',
      demoEventNo: 7
    }
  ]

  const extraAlarms: AlarmEvent[] = EXTRA_SEEDS.map((seed, idx) => {
    const t = relDateTime(seed.offsetMinutes)
    const dayTag = dayjs().add(seed.offsetMinutes, 'minute').format('YYYYMMDD')
    return {
      id: `alm-his-${String(idx + 8).padStart(3, '0')}`,
      code: `ALM-${dayTag}-${String(108 + idx)}`,
      title: seed.title,
      type: seed.type,
      redLine: seed.redLine,
      level: seed.level,
      status: seed.status,
      depotId: seed.depotId,
      zoneId: seed.zoneId,
      zoneName: seed.zoneName,
      cameraId: seed.cameraId,
      cameraName: seed.cameraName,
      personIds: [],
      personNames: [seed.personName],
      confidence: Number((0.86 + (idx % 12) * 0.01).toFixed(2)),
      triggeredAt: t,
      fusionRule: 'RK3588 边缘视觉算法 ∧ 业务规则引擎实时研判',
      regulationId: seed.regId,
      boxes: [
        {
          label: `${seed.type} ${(0.88 + (idx % 10) * 0.01).toFixed(2)}`,
          confidence: Number((0.88 + (idx % 10) * 0.01).toFixed(2)),
          x: 32 + (idx % 20),
          y: 28 + (idx % 14),
          w: 22,
          h: 36,
          color: seed.level === 'critical' ? '#EF4444' : seed.level === 'high' ? '#F97316' : '#EAB308'
        }
      ],
      emergencyActions: [],
      timeline: [
        {
          id: `tl-his-${idx}`,
          time: t,
          actor: 'AI 融合告警中心',
          role: '边缘推理',
          action: '生成告警事件',
          detail: seed.title,
          tone: seed.level === 'critical' ? 'danger' : 'warning'
        }
      ]
    }
  })

  return [...demoAlarms, ...extraAlarms]
}

export const INITIAL_ALARMS = createInitialAlarms()
