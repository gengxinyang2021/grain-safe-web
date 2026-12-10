import type { ContractorCompany, Personnel, PreShiftMeeting } from '@/types'
import { relDate, relDateTime, relShortDateTime } from '@/utils/timeBase'

const GENERATED_NAMES = [
  '赵明远', '钱宏伟', '吴振邦', '郑晓东', '冯国华', '褚卫东', '卫建国', '蒋文博',
  '沈俊杰', '韩志强', '杨海峰', '朱晓明', '秦永刚', '尤建平', '许国庆', '何文涛',
  '吕兴华', '施建军', '张立新', '孔祥瑞', '曹德明', '严晓军', '华建斌', '金国平'
]

export function createInitialPersonnel(): Personnel[] {
  const base: Personnel[] = [
    {
      id: 'per-001',
      employeeNo: 'YD-1001',
      name: '张伟明',
      type: 'employee',
      company: '中储粮豫东直属库',
      department: '仓储保管一科',
      depotId: 'depot-01',
      roleTitle: '高级粮油保管员',
      phone: '138-3781-0011',
      idCardMasked: '4102241986****231X',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-001',
          name: '有限空间作业监护资格证',
          code: 'CS-2025-8812',
          category: 'confined_space',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-520),
          expireDate: relDate(575),
          status: 'valid'
        },
        {
          id: 'cert-002',
          name: '磷化氢环流熏蒸特种操作证',
          code: 'FM-2024-5521',
          category: 'fumigation',
          issuer: '国家粮食和物资储备局培训中心',
          issueDate: relDate(-620),
          expireDate: relDate(475),
          status: 'valid'
        }
      ],
      trainings: [
        { id: 'tr-01', title: '有限空间应急救援实操演练', date: relDate(-48), hours: 8, score: 96, passed: true, trainer: '林建军' },
        { id: 'tr-02', title: '磷化氢熏蒸个人防护与中毒急救', date: relDate(-102), hours: 6, score: 92, passed: true, trainer: '赵国强' }
      ],
      accessRecords: [
        { id: 'acc-01', time: relDateTime(-320), zoneId: 'zone-d1-w2', zoneName: '2号平房仓', direction: 'in', method: 'face', verified: true },
        { id: 'acc-02', time: relDateTime(-240), zoneId: 'zone-d1-w2', zoneName: '2号平房仓', direction: 'out', method: 'face', verified: true }
      ],
      violationCount: 0,
      historyPermitCount: 28
    },
    {
      id: 'per-002',
      employeeNo: 'YD-1002',
      name: '李国栋',
      type: 'employee',
      company: '中储粮豫东直属库',
      department: '仓储保管一科',
      depotId: 'depot-01',
      roleTitle: '仓储保管员',
      phone: '138-3781-0012',
      idCardMasked: '4102241990****4412',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-003',
          name: '有限空间特种作业操作证',
          code: 'CS-2024-1182',
          category: 'confined_space',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-580),
          expireDate: relDate(515),
          status: 'valid'
        }
      ],
      trainings: [
        { id: 'tr-03', title: '有限空间应急救援实操演练', date: relDate(-48), hours: 8, score: 90, passed: true, trainer: '林建军' }
      ],
      accessRecords: [
        { id: 'acc-03', time: relDateTime(-14), zoneId: 'zone-d1-w3', zoneName: '3号平房仓', direction: 'in', method: 'card', verified: false }
      ],
      violationCount: 1,
      historyPermitCount: 19
    },
    {
      id: 'per-003',
      employeeNo: 'YD-1003',
      name: '王强',
      type: 'contractor',
      company: '河南豫安粮机维保有限公司',
      department: '特种作业班组',
      depotId: 'depot-01',
      roleTitle: '高处及维保技工',
      phone: '139-3781-2209',
      idCardMasked: '4101051988****7739',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-004',
          name: '高处安装维护拆除作业证',
          code: 'HA-2023-3309',
          category: 'high_altitude',
          issuer: '郑州市应急管理局',
          issueDate: relDate(-1150),
          expireDate: relDate(-55),
          status: 'expired'
        },
        {
          id: 'cert-005',
          name: '有限空间作业安全合格证',
          code: 'CS-2023-3310',
          category: 'confined_space',
          issuer: '郑州市应急管理局',
          issueDate: relDate(-1120),
          expireDate: relDate(-38),
          status: 'expired'
        }
      ],
      trainings: [
        { id: 'tr-04', title: '外包单位入库安全交底培训', date: relDate(-165), hours: 4, score: 78, passed: true, trainer: '林建军' }
      ],
      accessRecords: [
        { id: 'acc-04', time: relDateTime(-210), zoneId: 'zone-d1-ha', zoneName: '仓顶高处作业区', direction: 'in', method: 'face', verified: true }
      ],
      violationCount: 3,
      historyPermitCount: 14
    },
    {
      id: 'per-004',
      employeeNo: 'YD-1004',
      name: '刘建华',
      type: 'employee',
      company: '中储粮豫东直属库',
      department: '熏蒸防治专班',
      depotId: 'depot-01',
      roleTitle: '熏蒸专职技术员',
      phone: '137-3781-4402',
      idCardMasked: '4102211985****6190',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-006',
          name: '磷化氢环流熏蒸特种操作证',
          code: 'FM-2024-7710',
          category: 'fumigation',
          issuer: '国家粮食和物资储备局培训中心',
          issueDate: relDate(-1075),
          expireDate: relDate(18),
          status: 'expiring'
        }
      ],
      trainings: [
        { id: 'tr-05', title: '磷化氢熏蒸与散气检测规范培训', date: relDate(-26), hours: 6, score: 94, passed: true, trainer: '赵国强' }
      ],
      accessRecords: [
        { id: 'acc-05', time: relDateTime(-42), zoneId: 'zone-d1-s6', zoneName: '6号浅圆仓', direction: 'in', method: 'face', verified: true }
      ],
      violationCount: 1,
      historyPermitCount: 35
    },
    {
      id: 'per-005',
      employeeNo: 'YD-1005',
      name: '孙志刚',
      type: 'employee',
      company: '中储粮豫东直属库',
      department: '安全保卫科',
      depotId: 'depot-01',
      roleTitle: '专职监护员',
      phone: '135-2501-8891',
      idCardMasked: '4102231989****1025',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-007',
          name: '注册安全员与有限空间监护证',
          code: 'SO-2025-1102',
          category: 'safety_officer',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-560),
          expireDate: relDate(535),
          status: 'valid'
        },
        {
          id: 'cert-008',
          name: '有限空间作业监护资格证',
          code: 'CS-2025-1103',
          category: 'confined_space',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-560),
          expireDate: relDate(535),
          status: 'valid'
        }
      ],
      trainings: [
        { id: 'tr-06', title: '危险作业监护人履职考核', date: relDate(-21), hours: 8, score: 98, passed: true, trainer: '林建军' }
      ],
      accessRecords: [
        { id: 'acc-06', time: relDateTime(-300), zoneId: 'zone-d1-w2', zoneName: '2号平房仓', direction: 'in', method: 'face', verified: true }
      ],
      violationCount: 1,
      historyPermitCount: 41
    },
    {
      id: 'per-006',
      employeeNo: 'WB-2006',
      name: '周铁柱',
      type: 'contractor',
      company: '中原鼎盛机电安装工程部',
      department: '焊工检修班',
      depotId: 'depot-01',
      roleTitle: '电焊与设备检修工',
      phone: '150-3781-9932',
      idCardMasked: '4102111983****5541',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-009',
          name: '熔化焊接与热切割作业证',
          code: 'HW-2025-6011',
          category: 'hot_work',
          issuer: '开封市应急管理局',
          issueDate: relDate(-490),
          expireDate: relDate(605),
          status: 'valid'
        }
      ],
      trainings: [
        { id: 'tr-07', title: '粉尘涉爆区动火作业防爆安全专题', date: relDate(-70), hours: 4, score: 85, passed: true, trainer: '林建军' }
      ],
      accessRecords: [
        { id: 'acc-07', time: relDateTime(-85), zoneId: 'zone-d1-ct', zoneName: '输粮地沟与工作塔', direction: 'in', method: 'face', verified: true }
      ],
      violationCount: 2,
      historyPermitCount: 11
    },
    {
      id: 'per-007',
      employeeNo: 'WB-2007',
      name: '马大勇',
      type: 'contractor',
      company: '开封鑫源劳务装卸队',
      department: '装卸清仓班',
      depotId: 'depot-01',
      roleTitle: '临时清仓工',
      phone: '158-3780-1123',
      idCardMasked: '4102251992****3098',
      faceEnrolled: false,
      blacklisted: true,
      blacklistReason: '曾无票擅入熏蒸隔离仓房并翻越警戒线，列入集团黑名单 12 个月',
      trainingMissing: true,
      certificates: [
        {
          id: 'cert-010',
          name: '高处作业操作证',
          code: 'HA-2022-0041',
          category: 'high_altitude',
          issuer: '开封市应急管理局',
          issueDate: relDate(-1500),
          expireDate: relDate(-400),
          status: 'expired'
        }
      ],
      trainings: [],
      accessRecords: [],
      violationCount: 4,
      historyPermitCount: 3
    },
    {
      id: 'per-008',
      employeeNo: 'YD-1008',
      name: '陈晓峰',
      type: 'employee',
      company: '中储粮豫东直属库',
      department: '设备动力科',
      depotId: 'depot-01',
      roleTitle: '高级电工/PLC技师',
      phone: '138-3781-5508',
      idCardMasked: '4102021987****8823',
      faceEnrolled: true,
      blacklisted: false,
      trainingMissing: false,
      certificates: [
        {
          id: 'cert-011',
          name: '低压电工作业特种操作证',
          code: 'EL-2025-4410',
          category: 'electric',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-420),
          expireDate: relDate(675),
          status: 'valid'
        },
        {
          id: 'cert-012',
          name: '有限空间作业操作证',
          code: 'CS-2025-4411',
          category: 'confined_space',
          issuer: '河南省应急管理厅',
          issueDate: relDate(-420),
          expireDate: relDate(675),
          status: 'valid'
        }
      ],
      trainings: [
        { id: 'tr-08', title: '粮仓风机与除尘联锁维护培训', date: relDate(-36), hours: 6, score: 95, passed: true, trainer: '赵国强' }
      ],
      accessRecords: [
        { id: 'acc-08', time: relDateTime(-350), zoneId: 'zone-d1-n2', zoneName: '制氮与气调机房', direction: 'in', method: 'face', verified: true }
      ],
      violationCount: 0,
      historyPermitCount: 23
    }
  ]

  const extras: Personnel[] = GENERATED_NAMES.map((name, idx) => {
    const num = idx + 9
    const depotId = idx < 10 ? 'depot-01' : idx < 17 ? 'depot-02' : 'depot-03'
    const isContractor = idx % 3 === 0
    const isExpired = idx === 4 || idx === 12
    const isExpiring = idx === 2 || idx === 7 || idx === 15
    const status = isExpired ? 'expired' : isExpiring ? 'expiring' : 'valid'
    const categoryList = [
      'confined_space',
      'fumigation',
      'high_altitude',
      'hot_work',
      'electric',
      'lifting',
      'safety_officer'
    ] as const
    const category = categoryList[idx % categoryList.length]
    const certTitleMap: Record<(typeof categoryList)[number], string> = {
      confined_space: '有限空间作业安全资格证',
      fumigation: '磷化氢环流熏蒸操作证',
      high_altitude: '高处作业特种操作证',
      hot_work: '焊接与热切割作业证',
      electric: '电工作业特种操作证',
      lifting: '起重吊装指挥操作证',
      safety_officer: '安全生产管理人员合格证'
    }
    const companyMap: Record<string, string> = {
      'depot-01': isContractor ? '河南豫安粮机维保有限公司' : '中储粮豫东直属库',
      'depot-02': isContractor ? '皖北粮储机电服务公司' : '淮北国家粮食储备库',
      'depot-03': isContractor ? '江汉粮港设备维保中心' : '荆楚直属粮食储备库'
    }

    return {
      id: `per-${String(num).padStart(3, '0')}`,
      employeeNo: `${isContractor ? 'WB' : 'YD'}-${1000 + num}`,
      name,
      type: isContractor ? 'contractor' : 'employee',
      company: companyMap[depotId],
      department: isContractor ? '外包专业班组' : idx % 2 === 0 ? '仓储保管科' : '设备安环科',
      depotId,
      roleTitle: isContractor ? '外包特种作业员' : idx % 4 === 0 ? '专职监护人' : '仓储作业员',
      phone: `13${(num % 7) + 3}-3781-${String(3100 + num * 17).slice(0, 4)}`,
      idCardMasked: `41022419${80 + (idx % 16)}****${1200 + num}`,
      faceEnrolled: idx !== 11,
      blacklisted: idx === 19,
      blacklistReason: idx === 19 ? '外包作业期间擅自拆除警示隔离带且未系安全带' : undefined,
      trainingMissing: idx === 5 || idx === 14,
      certificates: [
        {
          id: `cert-${String(num + 20).padStart(3, '0')}`,
          name: certTitleMap[category],
          code: `${category.slice(0, 2).toUpperCase()}-2025-${4000 + num}`,
          category,
          issuer: '省级应急管理与粮储考评中心',
          issueDate: isExpired ? relDate(-1140) : relDate(-400),
          expireDate: isExpired ? relDate(-45) : isExpiring ? relDate(22) : relDate(695),
          status
        }
      ],
      trainings:
        idx === 5 || idx === 14
          ? []
          : [
              {
                id: `tr-${num}`,
                title: '粮库四大安全红线专题复训',
                date: relDate(-42),
                hours: 6,
                score: 84 + (idx % 15),
                passed: true,
                trainer: '林建军'
              }
            ],
      accessRecords: [
        {
          id: `acc-${num}`,
          time: relDateTime(-(180 + idx * 12)),
          zoneId: depotId === 'depot-01' ? 'zone-d1-w1' : depotId === 'depot-02' ? 'zone-d2-w2' : 'zone-d3-s3',
          zoneName: depotId === 'depot-01' ? '1号平房仓' : depotId === 'depot-02' ? '2号平房仓' : '3号浅圆仓',
          direction: 'in',
          method: 'face',
          verified: true
        }
      ],
      violationCount: idx % 5 === 0 ? 1 : 0,
      historyPermitCount: 6 + (idx % 18)
    }
  })

  return [...base, ...extras]
}

export function createInitialContractors(): ContractorCompany[] {
  return [
    {
      id: 'con-01',
      name: '河南豫安粮机维保有限公司',
      unifiedCode: '91410100MA9F22810K',
      qualificationLevel: '机电工程施工总承包二级',
      expireDate: relDate(580),
      contactName: '胡正德',
      contactPhone: '139-0371-6621',
      workerCount: 14,
      status: 'qualified'
    },
    {
      id: 'con-02',
      name: '中原鼎盛机电安装工程部',
      unifiedCode: '91410200MA4519082X',
      qualificationLevel: '工业防爆检修专业资质',
      expireDate: relDate(24),
      contactName: '宋长青',
      contactPhone: '137-0378-8820',
      workerCount: 9,
      status: 'expiring'
    },
    {
      id: 'con-03',
      name: '开封鑫源劳务装卸队',
      unifiedCode: '91410211MA4477129P',
      qualificationLevel: '粮油仓储辅助装卸备案',
      expireDate: relDate(-18),
      contactName: '马建财',
      contactPhone: '158-3780-1100',
      workerCount: 6,
      status: 'suspended'
    },
    {
      id: 'con-04',
      name: '皖北粮储机电服务公司',
      unifiedCode: '91340600MA2U91204M',
      qualificationLevel: '粮仓除尘与熏蒸设备维保资质',
      expireDate: relDate(310),
      contactName: '许广才',
      contactPhone: '136-5561-9002',
      workerCount: 11,
      status: 'qualified'
    }
  ]
}

export function createInitialPreShiftMeetings(): PreShiftMeeting[] {
  return [
    {
      id: 'psm-01',
      depotId: 'depot-01',
      date: relShortDateTime(-420),
      topic: '2号平房仓有限空间清仓与1号仓散气班前安全交底',
      hostName: '林建军',
      zoneName: '1号、2号平房仓',
      attendeeCount: 12,
      signedCount: 12,
      status: 'completed'
    },
    {
      id: 'psm-02',
      depotId: 'depot-01',
      date: relShortDateTime(-310),
      topic: '浅圆仓仓顶高处防坠落装备专项检查交底',
      hostName: '张伟明',
      zoneName: '仓顶高处作业区',
      attendeeCount: 6,
      signedCount: 5,
      status: 'in_progress'
    },
    {
      id: 'psm-03',
      depotId: 'depot-02',
      date: relShortDateTime(-400),
      topic: '东区工作塔除尘联锁与积尘清扫班前会',
      hostName: '孙立新',
      zoneName: '东区提升工作塔',
      attendeeCount: 8,
      signedCount: 8,
      status: 'completed'
    }
  ]
}

export const INITIAL_PERSONNEL = createInitialPersonnel()
export const INITIAL_CONTRACTORS = createInitialContractors()
export const INITIAL_PRE_SHIFT_MEETINGS = createInitialPreShiftMeetings()
