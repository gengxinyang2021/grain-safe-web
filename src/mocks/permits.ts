import dayjs from 'dayjs'
import type { PreStartCheckItem, WorkPermit } from '@/types'
import { relDate, relDateTime, relShortDateTime } from '@/utils/timeBase'

function makeStandardChecks(
  overrides: Partial<Record<PreStartCheckItem['key'], Partial<PreStartCheckItem>>> = {}
): PreStartCheckItem[] {
  const t = relDateTime(-15)
  const base: PreStartCheckItem[] = [
    { key: 'permit_valid', label: '电子作业票审批有效', passed: true, valueText: '三级审批已通过', updatedAt: t },
    { key: 'personnel_cert', label: '作业人员特种资质有效', passed: true, valueText: '全部持证在有效期内', updatedAt: t },
    { key: 'guardian_present', label: '专职监护人刷脸到场', passed: true, valueText: '已人脸核验到岗', updatedAt: t },
    { key: 'o2_safe', label: 'O2 氧气浓度合格 (≥19.5%)', passed: true, valueText: '20.6 %VOL', updatedAt: t },
    { key: 'ph3_safe', label: 'PH3 磷化氢浓度合格 (≤0.20ppm)', passed: true, valueText: '0.03 ppm', updatedAt: t },
    { key: 'dust_safe', label: '粉尘浓度与除尘联锁正常', passed: true, valueText: '6.2 mg/m³ · 除尘运行', updatedAt: t },
    { key: 'camera_online', label: '现场 AI 监护摄像机在线', passed: true, valueText: '高清流在线 · AI开启', updatedAt: t },
    { key: 'sensor_calibrated', label: '气体/粉尘传感器标定有效', passed: true, valueText: '强制检定有效', updatedAt: t },
    { key: 'emergency_gear', label: '呼吸器/三脚架/应急装备确认', passed: true, valueText: '现场点检齐全', updatedAt: t }
  ]
  return base.map((item) => ({ ...item, ...(overrides[item.key] ?? {}) }))
}

export function createInitialPermits(): WorkPermit[] {
  const todayTag = dayjs().format('YYYYMMDD')
  const yestTag = dayjs().subtract(1, 'day').format('YYYYMMDD')
  const prev2Tag = dayjs().subtract(2, 'day').format('YYYYMMDD')
  const prev3Tag = dayjs().subtract(3, 'day').format('YYYYMMDD')
  const expiredCalDate = relDate(-47)

  return [
    {
      id: 'prm-001',
      code: `YD-CS-${todayTag}-001`,
      title: '2号平房仓粮面平整与局部清仓有限空间作业',
      type: 'confined_space',
      redLine: 'confined_space',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w2',
      zoneName: '2号平房仓',
      status: 'in_progress',
      riskLevel: 'critical',
      applicantId: 'per-001',
      applicantName: '张伟明',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-001', 'per-009'],
      workerNames: ['张伟明', '赵明远'],
      plannedStart: relShortDateTime(-240),
      plannedEnd: relShortDateTime(180),
      actualStart: relShortDateTime(-230),
      description: '对2号平房仓北侧粮面结块进行人工翻倒平整与挡粮门清理，作业全程须专人仓口连续监护。',
      riskIdentifications: ['仓内局部缺氧窒息风险', '谷物埋压与粮堆塌陷风险', '监护人离岗导致应急响应延误'],
      safetyMeasures: [
        { id: 'sm-1', text: '作业前强制机械通风不少于 30 分钟，实测 O2 ≥ 19.5%', checked: true, mandatory: true },
        { id: 'sm-2', text: '仓口配置便携式四合一气体检测仪、救援三脚架与安全绳', checked: true, mandatory: true },
        { id: 'sm-3', text: '专职监护人全程在仓门监护区值守，严禁擅离职守', checked: true, mandatory: true }
      ],
      preStartChecks: makeStandardChecks(),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-238),
        gasDetectorReported: true,
        gasReportTime: relDateTime(-235),
        gasReportSummary: '便携仪实测 O2 20.6% / PH3 0.01ppm',
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-233)
      },
      approvals: [
        { id: 'ap-1', stepName: '仓储科初审', approverName: '张伟明', approverRole: '科长', status: 'approved', time: relShortDateTime(-265), comment: '措施齐全，人员持证有效' },
        { id: 'ap-2', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-255), comment: '已确认无交叉作业冲突，准予核验开工' },
        { id: 'ap-3', stepName: '库领导终审', approverName: '赵国强', approverRole: '库主任', status: 'approved', time: relShortDateTime(-248), comment: '同意，严格执行全程监护' }
      ],
      logs: [
        { id: 'lg-1', time: relDateTime(-248), actor: '赵国强', role: '库主任', action: '审批通过', detail: '电子作业票签发完成', tone: 'success' },
        { id: 'lg-2', time: relDateTime(-230), actor: '林建军', role: '安全员', action: '允许开工', detail: '9项开工核验全部通过，已进入AI实时监护', tone: 'info' },
        { id: 'lg-3', time: relDateTime(-48), actor: 'RK3588-YD-01', role: 'AI边缘节点', action: '触发告警', detail: '检测到监护人孙志刚离开2号仓仓口指定监护区超 120 秒', tone: 'danger' }
      ],
      cameraIds: ['cam-02', 'cam-03'],
      sensorIds: ['sen-o2-02'],
      conflictWarnings: [],
      photoStages: {
        before: ['作业前仓口通风与气体检测读数留证', '救援三脚架与呼吸器就位照片'],
        during: ['仓内双人协同作业与安全帽佩戴抓拍'],
        after: []
      },
      demoEventNo: 4
    },
    {
      id: 'prm-002',
      code: `YD-CS-${todayTag}-002`,
      title: '4号平房仓通风地笼检修有限空间作业',
      type: 'confined_space',
      redLine: 'confined_space',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w4',
      zoneName: '4号平房仓',
      status: 'pending_verify',
      riskLevel: 'critical',
      applicantId: 'per-008',
      applicantName: '陈晓峰',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-008', 'per-010'],
      workerNames: ['陈晓峰', '钱宏伟'],
      plannedStart: relShortDateTime(20),
      plannedEnd: relShortDateTime(220),
      description: '进入4号平房仓检修通风地笼风道阀门与防鼠网，须先强制通风确保 O2 ≥ 19.5% 方可开工。',
      riskIdentifications: ['充氮气调后残留低氧窒息风险（当前 O2 18.2%）', '仓内照明电气安全风险'],
      safetyMeasures: [
        { id: 'sm-21', text: '开启大功率轴流风机持续置换空气至 O2 ≥ 19.5%', checked: true, mandatory: true },
        { id: 'sm-22', text: '作业人员佩戴便携式氧气报警仪与对讲机', checked: true, mandatory: true },
        { id: 'sm-23', text: '使用 12V 防爆安全行灯', checked: true, mandatory: true }
      ],
      preStartChecks: makeStandardChecks({
        o2_safe: {
          passed: false,
          valueText: '18.2 %VOL（低于红线 19.5%）',
          reason: '实测氧气浓度 18.2% 低于 19.5% 安全红线，平台已自动阻断开工！请先开启轴流风机通风置换。',
          updatedAt: relDateTime(-18)
        }
      }),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-24),
        gasDetectorReported: true,
        gasReportTime: relDateTime(-20),
        gasReportSummary: '实测 O2 18.2%（不合格）/ PH3 0.04ppm',
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-22)
      },
      approvals: [
        { id: 'ap-21', stepName: '设备科初审', approverName: '陈晓峰', approverRole: '技师', status: 'approved', time: relShortDateTime(-110), comment: '检修方案确认' },
        { id: 'ap-22', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-92), comment: '需严格落实开工前通风测氧核验' },
        { id: 'ap-23', stepName: '库领导终审', approverName: '赵国强', approverRole: '库主任', status: 'approved', time: relShortDateTime(-80), comment: '同意审批，O2未达标严禁入仓' }
      ],
      logs: [
        { id: 'lg-21', time: relDateTime(-80), actor: '赵国强', role: '库主任', action: '审批通过', detail: '进入待开工核验阶段', tone: 'success' },
        { id: 'lg-22', time: relDateTime(-18), actor: '安全联锁引擎', role: '系统自动核验', action: '阻断开工', detail: '4号平房仓 O2=18.2% (<19.5%)，禁止点击允许开工', tone: 'danger' }
      ],
      cameraIds: ['cam-05', 'cam-06'],
      sensorIds: ['sen-o2-04', 'sen-ph3-04'],
      conflictWarnings: [],
      photoStages: { before: ['通风风机就位确认照'], during: [], after: [] },
      demoEventNo: 5
    },
    {
      id: 'prm-003',
      code: `YD-FM-${todayTag}-003`,
      title: '1号平房仓磷化氢熏蒸散气与膜下残气复测作业',
      type: 'fumigation',
      redLine: 'fumigation',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w1',
      zoneName: '1号平房仓',
      status: 'pending_verify',
      riskLevel: 'critical',
      applicantId: 'per-004',
      applicantName: '刘建华',
      guardianId: 'per-001',
      guardianName: '张伟明',
      workerIds: ['per-004', 'per-011'],
      workerNames: ['刘建华', '吴振邦'],
      plannedStart: relShortDateTime(40),
      plannedEnd: relShortDateTime(260),
      description: '1号平房仓熏蒸期满拟实施揭膜散气与残渣收集，须确认固定式 PH3 传感器标定在有效期内。',
      riskIdentifications: ['磷化氢残气中毒风险', '传感器超期未标定导致读数漂移漏报风险'],
      safetyMeasures: [
        { id: 'sm-31', text: '全员佩戴正压式空气呼吸器或经检验合格的 PH3 专用防毒面具', checked: true, mandatory: true },
        { id: 'sm-32', text: '拉设 30 米警戒隔离带并开启下风向排风扇', checked: true, mandatory: true }
      ],
      preStartChecks: makeStandardChecks({
        sensor_calibrated: {
          passed: false,
          valueText: `SEN-PH3-YD01 已超期 47 天 (到期 ${expiredCalDate})`,
          reason: '1号仓 PH3 传感器超过强制标定有效期，依据重大隐患判定标准第四条（二），不具备安全开工条件！',
          updatedAt: relDateTime(-30)
        },
        guardian_present: {
          passed: false,
          valueText: '待监护人移动端刷脸到场',
          reason: '监护人尚未完成现场刷脸签到',
          updatedAt: relDateTime(-30)
        }
      }),
      mobileState: {
        guardianFaceVerified: false,
        gasDetectorReported: false,
        preShiftSigned: false
      },
      approvals: [
        { id: 'ap-31', stepName: '熏蒸专班初审', approverName: '刘建华', approverRole: '技术员', status: 'approved', time: relShortDateTime(-140), comment: '已制定散气排风路线' },
        { id: 'ap-32', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-110), comment: '审批通过，需待传感器标定复检合格后开工' }
      ],
      logs: [
        { id: 'lg-31', time: relDateTime(-30), actor: '设备标定校验引擎', role: '系统自动核验', action: '阻断开工', detail: 'SEN-PH3-YD01 超期未标定，判定不具备安全开工条件', tone: 'danger' }
      ],
      cameraIds: ['cam-01'],
      sensorIds: ['sen-ph3-01'],
      conflictWarnings: [],
      photoStages: { before: [], during: [], after: [] },
      demoEventNo: 6
    },
    {
      id: 'prm-004',
      code: `YD-HW-${todayTag}-004`,
      title: '输粮地沟斗提机机座焊接动火检维修作业',
      type: 'hot_work',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ct',
      zoneName: '输粮地沟与工作塔',
      status: 'paused',
      riskLevel: 'critical',
      applicantId: 'per-006',
      applicantName: '周铁柱',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-006', 'per-008'],
      workerNames: ['周铁柱', '陈晓峰'],
      plannedStart: relShortDateTime(-90),
      plannedEnd: relShortDateTime(120),
      description: '对输粮地沟 1# 斗式提升机底部导粮槽裂纹进行点焊加固（粉尘涉爆区动火）。',
      riskIdentifications: ['粮食粉尘云遇电焊火花爆炸风险', '除尘风机未运行导致地沟粉尘积聚'],
      safetyMeasures: [
        { id: 'sm-41', text: '彻底清扫工作塔及地沟 10 米范围内全部积尘', checked: false, mandatory: true },
        { id: 'sm-42', text: '开启脉冲袋式除尘系统并保持粉尘浓度 ≤ 15 mg/m³', checked: false, mandatory: true },
        { id: 'sm-43', text: '配备无火花防爆工具与 4 具干粉灭火器', checked: true, mandatory: true }
      ],
      dustCleaningConfirmed: false,
      explosionProofToolsConfirmed: true,
      preStartChecks: makeStandardChecks({
        dust_safe: {
          passed: false,
          valueText: '32.6 mg/m³（超限 20 mg/m³）· 除尘风机未开启',
          reason: '粉尘浓度严重超标且除尘风机停运，严禁涉爆区动火，已自动触发重大隐患！',
          updatedAt: relDateTime(-52)
        }
      }),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-70),
        gasDetectorReported: false,
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-68)
      },
      approvals: [
        { id: 'ap-41', stepName: '设备科初审', approverName: '陈晓峰', approverRole: '技师', status: 'approved', time: relShortDateTime(-180), comment: '需停机清尘后实施' },
        { id: 'ap-42', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-150), comment: '粉尘涉爆一级动火，强制联锁除尘器' }
      ],
      logs: [
        { id: 'lg-41', time: relDateTime(-52), actor: '粉尘涉爆融合规则', role: '系统阻断', action: '强制暂停并上报重大隐患', detail: '输粮地沟粉尘浓度达 32.6 mg/m³ 且除尘未开，检测到焊机火花，立即叫停并生成重大隐患 MH-2026-001', tone: 'danger' }
      ],
      cameraIds: ['cam-09', 'cam-10'],
      sensorIds: ['sen-dust-01', 'sen-temp-01'],
      conflictWarnings: ['粉尘涉爆区未确认积尘清扫与除尘系统运行'],
      photoStages: { before: ['地沟积尘未清理抓拍（整改前证据）'], during: [], after: [] },
      demoEventNo: 7
    },
    {
      id: 'prm-005',
      code: `YD-FM-${todayTag}-005`,
      title: '6号浅圆仓磷化氢环流熏蒸密闭保气监测',
      type: 'fumigation',
      redLine: 'fumigation',
      depotId: 'depot-01',
      zoneId: 'zone-d1-s6',
      zoneName: '6号浅圆仓',
      status: 'in_progress',
      riskLevel: 'critical',
      applicantId: 'per-004',
      applicantName: '刘建华',
      guardianId: 'per-001',
      guardianName: '张伟明',
      workerIds: ['per-004', 'per-012'],
      workerNames: ['刘建华', '郑晓东'],
      plannedStart: relShortDateTime(-320),
      plannedEnd: relShortDateTime(260),
      actualStart: relShortDateTime(-310),
      description: '6号浅圆仓环流熏蒸密闭阶段浓度巡检与仓顶管阀查漏，周边 20m 设为警戒区禁止邻仓动火。',
      riskIdentifications: ['PH3 高浓度泄露中毒风险', '相邻区域动火交叉作业风险'],
      safetyMeasures: [
        { id: 'sm-51', text: '作业全程佩戴正压式空气呼吸器或 PH3 防毒面具', checked: true, mandatory: true },
        { id: 'sm-52', text: '相邻 5号仓及输粮工作塔下风向禁止动火', checked: true, mandatory: true }
      ],
      preStartChecks: makeStandardChecks({
        ph3_safe: {
          passed: false,
          valueText: '0.38 ppm（作业期间出现泄露超限）',
          reason: '环流阀接口渗漏导致局域 PH3 升至 0.38 ppm',
          updatedAt: relDateTime(-26)
        }
      }),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-315),
        gasDetectorReported: true,
        gasReportTime: relDateTime(-313),
        gasReportSummary: '入场前仓外浓度 0.05ppm',
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-312)
      },
      approvals: [
        { id: 'ap-51', stepName: '库领导审批', approverName: '赵国强', approverRole: '库主任', status: 'approved', time: relShortDateTime(-340), comment: '批准熏蒸监测' }
      ],
      logs: [
        { id: 'lg-51', time: relDateTime(-310), actor: '张伟明', role: '监护人', action: '开工确认', detail: '6号浅圆仓环流熏蒸监测开始', tone: 'info' },
        { id: 'lg-52', time: relDateTime(-26), actor: 'AI融合引擎', role: '系统告警', action: '触发高危告警', detail: 'PH3=0.38ppm 且检测到作业人员未佩戴防毒面具', tone: 'danger' }
      ],
      cameraIds: ['cam-08'],
      sensorIds: ['sen-ph3-06'],
      conflictWarnings: [],
      photoStages: { before: ['熏蒸警戒牌与呼吸器点检照'], during: ['AI 抓拍未佩戴防毒面具违规图'], after: [] },
      demoEventNo: 2
    },
    {
      id: 'prm-006',
      code: `YD-HA-${todayTag}-006`,
      title: '浅圆仓仓顶栈桥防雨檐高处维修作业',
      type: 'high_altitude',
      redLine: 'high_altitude',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      status: 'in_progress',
      riskLevel: 'high',
      applicantId: 'per-013',
      applicantName: '冯国华',
      guardianId: 'per-001',
      guardianName: '张伟明',
      workerIds: ['per-013', 'per-014'],
      workerNames: ['冯国华', '褚卫东'],
      plannedStart: relShortDateTime(-200),
      plannedEnd: relShortDateTime(160),
      actualStart: relShortDateTime(-190),
      description: '对浅圆仓仓顶 24m 高度栈桥挡雨板螺栓进行紧固与防锈涂装，作业期间严禁下方 5号仓开展出仓作业。',
      riskIdentifications: ['高处临边坠落风险（24米）', '工具高空坠物交叉打击风险'],
      safetyMeasures: [
        { id: 'sm-61', text: '全员穿戴五点式双钩安全带并高挂低用', checked: true, mandatory: true },
        { id: 'sm-62', text: '下方出仓通道封闭隔离，禁止同步出仓作业', checked: true, mandatory: true }
      ],
      preStartChecks: makeStandardChecks(),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-195),
        gasDetectorReported: true,
        gasReportTime: relDateTime(-193),
        gasReportSummary: '室外风力 3 级，满足高处作业条件',
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-192)
      },
      approvals: [
        { id: 'ap-61', stepName: '安全科审批', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-220), comment: '批准，注意双钩交替挂点' }
      ],
      logs: [
        { id: 'lg-61', time: relDateTime(-38), actor: 'RK3588-YD-02', role: 'AI边缘节点', action: '触发违规告警', detail: '仓顶高处作业区检测到人员未系安全带', tone: 'danger' }
      ],
      cameraIds: ['cam-11', 'cam-12'],
      sensorIds: [],
      conflictWarnings: [],
      photoStages: { before: ['安全带挂点与防坠器检查照'], during: ['AI 识别未系安全带抓拍'], after: [] },
      demoEventNo: 3
    },
    {
      id: 'prm-007',
      code: `YD-N2-${todayTag}-007`,
      title: '制氮机房分子筛吸附塔压力校验与充氮作业',
      type: 'nitrogen_ca',
      redLine: 'confined_space',
      depotId: 'depot-01',
      zoneId: 'zone-d1-n2',
      zoneName: '制氮与气调机房',
      status: 'in_progress',
      riskLevel: 'high',
      applicantId: 'per-008',
      applicantName: '陈晓峰',
      guardianId: 'per-015',
      guardianName: '卫建国',
      workerIds: ['per-008', 'per-016'],
      workerNames: ['陈晓峰', '蒋文博'],
      plannedStart: relShortDateTime(-160),
      plannedEnd: relShortDateTime(140),
      actualStart: relShortDateTime(-152),
      description: '制氮机组充氮管路压力表校验及排空阀密封测试。',
      riskIdentifications: ['高纯氮气泄露造成机房瞬时缺氧窒息'],
      safetyMeasures: [{ id: 'sm-71', text: '机房排风机常开且 O2 联锁报警器正常', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: {
        guardianFaceVerified: true,
        guardianVerifyTime: relDateTime(-158),
        gasDetectorReported: true,
        gasReportTime: relDateTime(-155),
        gasReportSummary: 'O2 20.8%VOL',
        preShiftSigned: true,
        preShiftSignTime: relDateTime(-154)
      },
      approvals: [
        { id: 'ap-71', stepName: '安全科审批', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-185), comment: '批准' }
      ],
      logs: [],
      cameraIds: ['cam-14'],
      sensorIds: ['sen-o2-n2'],
      conflictWarnings: [],
      photoStages: { before: ['机房排风联锁确认照'], during: [], after: [] }
    },
    {
      id: 'prm-008',
      code: `YD-GI-${todayTag}-008`,
      title: '5号浅圆仓秋粮玉米机械化入仓输送作业',
      type: 'grain_in',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      zoneId: 'zone-d1-s5',
      zoneName: '5号浅圆仓',
      status: 'pending_approval',
      riskLevel: 'medium',
      applicantId: 'per-009',
      applicantName: '赵明远',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-009', 'per-010'],
      workerNames: ['赵明远', '钱宏伟'],
      plannedStart: relShortDateTime(60 * 18),
      plannedEnd: relShortDateTime(60 * 26),
      description: '开启封闭式皮带输送线及脉冲除尘器进行玉米入仓。',
      riskIdentifications: ['入仓扬尘粉尘爆炸风险', '输送机皮带卷入机械伤害风险'],
      safetyMeasures: [{ id: 'sm-81', text: '先启除尘系统再启输送线，联锁有效', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks({
        permit_valid: { passed: false, valueText: '待审批', reason: '尚未完成安全科审批' }
      }),
      mobileState: { guardianFaceVerified: false, gasDetectorReported: false, preShiftSigned: false },
      approvals: [
        { id: 'ap-81', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'pending' },
        { id: 'ap-82', stepName: '库领导终审', approverName: '赵国强', approverRole: '库主任', status: 'pending' }
      ],
      logs: [],
      cameraIds: ['cam-07'],
      sensorIds: ['sen-dust-01'],
      conflictWarnings: [],
      photoStages: { before: [], during: [], after: [] }
    },
    {
      id: 'prm-009',
      code: `YD-EL-${todayTag}-009`,
      title: '磷化铝药品库照明线路防爆改造临时用电',
      type: 'temp_electric',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      zoneId: 'zone-d1-chem',
      zoneName: '磷化铝药品库',
      status: 'draft',
      riskLevel: 'high',
      applicantId: 'per-008',
      applicantName: '陈晓峰',
      guardianId: 'per-001',
      guardianName: '张伟明',
      workerIds: ['per-008'],
      workerNames: ['陈晓峰'],
      plannedStart: relShortDateTime(60 * 24),
      plannedEnd: relShortDateTime(60 * 28),
      description: '更换药品库老旧防爆接线盒与 LED 防爆灯具。',
      riskIdentifications: ['电气火花引燃磷化氢残气风险', '触电伤害风险'],
      safetyMeasures: [{ id: 'sm-91', text: '停电挂牌上锁（LOTO）并检测 PH3=0.00ppm', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks({
        permit_valid: { passed: false, valueText: '草稿未提交' }
      }),
      mobileState: { guardianFaceVerified: false, gasDetectorReported: false, preShiftSigned: false },
      approvals: [],
      logs: [],
      cameraIds: ['cam-13'],
      sensorIds: ['sen-ph3-chem'],
      conflictWarnings: [],
      photoStages: { before: [], during: [], after: [] }
    },
    {
      id: 'prm-010',
      code: `YD-GO-${yestTag}-010`,
      title: '1号平房仓散装小麦出仓清底作业',
      type: 'grain_out',
      redLine: 'confined_space',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w1',
      zoneName: '1号平房仓',
      status: 'overdue',
      riskLevel: 'high',
      applicantId: 'per-010',
      applicantName: '钱宏伟',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-010', 'per-011'],
      workerNames: ['钱宏伟', '吴振邦'],
      plannedStart: relShortDateTime(-720),
      plannedEnd: relShortDateTime(-180),
      actualStart: relShortDateTime(-710),
      description: '出仓清底作业超出计划结束时间 3 小时，系统已触发超时告警要求立即申请延期或收工关闭。',
      riskIdentifications: ['粮堆滑坡埋压风险', '疲劳作业风险'],
      safetyMeasures: [{ id: 'sm-101', text: '禁止人员站立在粮堆陡坡下方', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: { guardianFaceVerified: true, gasDetectorReported: true, preShiftSigned: true },
      approvals: [
        { id: 'ap-101', stepName: '库领导审批', approverName: '赵国强', approverRole: '库主任', status: 'approved', time: relShortDateTime(-780) }
      ],
      logs: [
        { id: 'lg-101', time: relDateTime(-175), actor: '系统计时引擎', role: '系统', action: '作业超时预警', detail: '已超过计划结束时间，请核实撤离或办理延期', tone: 'warning' }
      ],
      cameraIds: ['cam-01'],
      sensorIds: ['sen-ph3-01'],
      conflictWarnings: [],
      photoStages: { before: ['出仓前现场确认照'], during: ['清仓机械作业抓拍'], after: [] }
    },
    {
      id: 'prm-011',
      code: `YD-LF-${prev2Tag}-011`,
      title: '工作塔顶部除尘电机吊装更换作业',
      type: 'lifting',
      redLine: 'high_altitude',
      depotId: 'depot-01',
      zoneId: 'zone-d1-ha',
      zoneName: '仓顶高处作业区',
      status: 'finished',
      riskLevel: 'high',
      applicantId: 'per-015',
      applicantName: '卫建国',
      guardianId: 'per-001',
      guardianName: '张伟明',
      workerIds: ['per-015', 'per-016'],
      workerNames: ['卫建国', '蒋文博'],
      plannedStart: relShortDateTime(-60 * 50),
      plannedEnd: relShortDateTime(-60 * 44),
      actualStart: relShortDateTime(-60 * 50),
      actualEnd: relShortDateTime(-60 * 45),
      description: '使用 25T 汽车吊吊装防爆除尘电机至工作塔四层平台。',
      riskIdentifications: ['重物坠落与司索脱钩风险', '高空大风摇摆风险'],
      safetyMeasures: [{ id: 'sm-111', text: '吊装半径内严禁人员停留并设专人指挥', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: { guardianFaceVerified: true, gasDetectorReported: true, preShiftSigned: true },
      approvals: [{ id: 'ap-111', stepName: '库领导审批', approverName: '赵国强', approverRole: '库主任', status: 'approved', time: relShortDateTime(-60 * 51) }],
      logs: [],
      cameraIds: ['cam-11'],
      sensorIds: [],
      conflictWarnings: [],
      photoStages: { before: ['吊车支腿垫板核查'], during: ['司索起吊监控截图'], after: ['完工工完料尽验收照'] }
    },
    {
      id: 'prm-012',
      code: `YD-MT-${prev3Tag}-012`,
      title: '2号平房仓粮情测温电缆检修作业',
      type: 'maintenance',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      zoneId: 'zone-d1-w2',
      zoneName: '2号平房仓',
      status: 'closed',
      riskLevel: 'medium',
      applicantId: 'per-008',
      applicantName: '陈晓峰',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-008'],
      workerNames: ['陈晓峰'],
      plannedStart: relShortDateTime(-60 * 74),
      plannedEnd: relShortDateTime(-60 * 70),
      actualStart: relShortDateTime(-60 * 74),
      actualEnd: relShortDateTime(-60 * 71),
      description: '更换2号平房仓 3 号测温分机损坏探头。',
      riskIdentifications: ['弱电接线短路风险'],
      safetyMeasures: [{ id: 'sm-121', text: '断电作业并使用防爆螺丝刀', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: { guardianFaceVerified: true, gasDetectorReported: true, preShiftSigned: true },
      approvals: [{ id: 'ap-121', stepName: '安全科审批', approverName: '林建军', approverRole: '专职安全员', status: 'approved', time: relShortDateTime(-60 * 75) }],
      logs: [],
      cameraIds: ['cam-03'],
      sensorIds: ['sen-o2-02'],
      conflictWarnings: [],
      photoStages: { before: ['断电挂牌照'], during: ['接线检查照'], after: ['闭环归档照'] }
    },
    {
      id: 'prm-013',
      code: `YD-HW-${prev3Tag}-013`,
      title: '5号浅圆仓外梯护笼焊接补强（交叉冲突驳回）',
      type: 'hot_work',
      redLine: 'dust_explosion',
      depotId: 'depot-01',
      zoneId: 'zone-d1-s5',
      zoneName: '5号浅圆仓',
      status: 'rejected',
      riskLevel: 'critical',
      applicantId: 'per-003',
      applicantName: '王强',
      guardianId: 'per-005',
      guardianName: '孙志刚',
      workerIds: ['per-003'],
      workerNames: ['王强'],
      plannedStart: relShortDateTime(-60 * 96),
      plannedEnd: relShortDateTime(-60 * 92),
      description: '拟对 5号浅圆仓外梯焊接补强，因相邻 6号仓正在熏蒸散气且作业人证书已过期被系统自动驳回。',
      riskIdentifications: ['邻仓熏蒸下风向动火燃爆风险', '外包人员证书过期'],
      safetyMeasures: [{ id: 'sm-131', text: '待 6号仓散气结束且更换持证人员后重报', checked: false, mandatory: true }],
      preStartChecks: makeStandardChecks({
        personnel_cert: { passed: false, valueText: '王强特种证书已过期' }
      }),
      mobileState: { guardianFaceVerified: false, gasDetectorReported: false, preShiftSigned: false },
      approvals: [
        { id: 'ap-131', stepName: '安全科复核', approverName: '林建军', approverRole: '专职安全员', status: 'rejected', time: relShortDateTime(-60 * 98), comment: '存在邻仓熏蒸交叉作业冲突且焊工证书过期，驳回！' }
      ],
      logs: [],
      cameraIds: ['cam-07'],
      sensorIds: ['sen-ph3-06'],
      conflictWarnings: ['交叉作业冲突：相邻6号浅圆仓处于熏蒸散气期，严禁动火', '作业人员王强高处/有限空间证书已过期'],
      photoStages: { before: [], during: [], after: [] }
    },
    {
      id: 'prm-014',
      code: `HB-CS-${todayTag}-014`,
      title: '淮北库2号平房仓挡粮门检修有限空间作业',
      type: 'confined_space',
      redLine: 'confined_space',
      depotId: 'depot-02',
      zoneId: 'zone-d2-w2',
      zoneName: '2号平房仓',
      status: 'in_progress',
      riskLevel: 'high',
      applicantId: 'per-019',
      applicantName: '杨海峰',
      guardianId: 'per-020',
      guardianName: '朱晓明',
      workerIds: ['per-019', 'per-021'],
      workerNames: ['杨海峰', '秦永刚'],
      plannedStart: relShortDateTime(-210),
      plannedEnd: relShortDateTime(170),
      actualStart: relShortDateTime(-200),
      description: '对淮北库2号仓东侧挡粮门密封胶条进行更换。',
      riskIdentifications: ['有限空间通风不良风险'],
      safetyMeasures: [{ id: 'sm-141', text: '仓门常开并开启轴流通风', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: { guardianFaceVerified: true, gasDetectorReported: true, preShiftSigned: true },
      approvals: [{ id: 'ap-141', stepName: '库领导审批', approverName: '孙立新', approverRole: '库主任', status: 'approved', time: relShortDateTime(-235) }],
      logs: [],
      cameraIds: ['cam-17'],
      sensorIds: ['sen-ph3-hb02'],
      conflictWarnings: [],
      photoStages: { before: ['通风检测照'], during: [], after: [] }
    },
    {
      id: 'prm-015',
      code: `HB-MT-${todayTag}-015`,
      title: '淮北库东区提升工作塔清理筛检修',
      type: 'maintenance',
      redLine: 'dust_explosion',
      depotId: 'depot-02',
      zoneId: 'zone-d2-ct',
      zoneName: '东区提升工作塔',
      status: 'pending_approval',
      riskLevel: 'high',
      applicantId: 'per-022',
      applicantName: '尤建平',
      guardianId: 'per-020',
      guardianName: '朱晓明',
      workerIds: ['per-022', 'per-023'],
      workerNames: ['尤建平', '许国庆'],
      plannedStart: relShortDateTime(60 * 18),
      plannedEnd: relShortDateTime(60 * 24),
      description: '更换东区工作塔二层初清筛筛网并清理积尘。',
      riskIdentifications: ['工作塔粉尘浓度超限爆炸风险'],
      safetyMeasures: [{ id: 'sm-151', text: '停机清尘，使用铜质防爆工具', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks({
        dust_safe: { passed: false, valueText: '23.4 mg/m³（超限）', reason: '当前粉尘超标，需先除尘降尘' }
      }),
      mobileState: { guardianFaceVerified: false, gasDetectorReported: false, preShiftSigned: false },
      approvals: [{ id: 'ap-151', stepName: '库领导审批', approverName: '孙立新', approverRole: '库主任', status: 'pending' }],
      logs: [],
      cameraIds: ['cam-18'],
      sensorIds: ['sen-dust-hb01'],
      conflictWarnings: [],
      photoStages: { before: [], during: [], after: [] }
    },
    {
      id: 'prm-016',
      code: `JC-HA-${todayTag}-016`,
      title: '荆楚库3号浅圆仓仓顶通风帽高处巡检',
      type: 'high_altitude',
      redLine: 'high_altitude',
      depotId: 'depot-03',
      zoneId: 'zone-d3-s3',
      zoneName: '3号浅圆仓',
      status: 'in_progress',
      riskLevel: 'medium',
      applicantId: 'per-026',
      applicantName: '施建军',
      guardianId: 'per-027',
      guardianName: '张立新',
      workerIds: ['per-026', 'per-028'],
      workerNames: ['施建军', '孔祥瑞'],
      plannedStart: relShortDateTime(-90),
      plannedEnd: relShortDateTime(120),
      actualStart: relShortDateTime(-82),
      description: '仓顶轴流排风帽螺栓紧固与防水密封检查。',
      riskIdentifications: ['高处坠落风险'],
      safetyMeasures: [{ id: 'sm-161', text: '双钩安全带高挂低用', checked: true, mandatory: true }],
      preStartChecks: makeStandardChecks(),
      mobileState: { guardianFaceVerified: true, gasDetectorReported: true, preShiftSigned: true },
      approvals: [{ id: 'ap-161', stepName: '库领导审批', approverName: '吴海涛', approverRole: '库主任', status: 'approved', time: relShortDateTime(-120) }],
      logs: [],
      cameraIds: ['cam-21'],
      sensorIds: ['sen-dust-jc01'],
      conflictWarnings: [],
      photoStages: { before: ['安全带点检照'], during: [], after: [] }
    }
  ]
}

export const INITIAL_PERMITS = createInitialPermits()
