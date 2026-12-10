import type { UserProfile } from '@/types'

export interface MockAccount extends UserProfile {
  password: string
  personaTip: string
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  {
    id: 'usr-admin',
    username: 'admin',
    password: '123456',
    name: '陈志远',
    role: 'admin',
    roleName: '平台系统管理员',
    department: '集团安环信息中心',
    title: '首席安全架构师',
    phone: '138-0371-8001',
    avatarInitials: '陈',
    depotIds: ['depot-01', 'depot-02', 'depot-03'],
    defaultDepotId: 'depot-01',
    permissions: ['*'],
    personaTip: '全菜单权限 · 支持切换全部 3 个粮库与系统配置'
  },
  {
    id: 'usr-safety',
    username: 'safety',
    password: '123456',
    name: '林建军',
    role: 'safety',
    roleName: '粮库专职安全员',
    department: '豫东直属库安全保卫科',
    title: '注册安全工程师',
    phone: '139-3780-6612',
    avatarInitials: '林',
    depotIds: ['depot-01'],
    defaultDepotId: 'depot-01',
    permissions: [
      'dashboard',
      'monitor',
      'permits',
      'alarms',
      'hazards',
      'dual-prevention',
      'major-hazards',
      'personnel',
      'devices',
      'analytics'
    ],
    personaTip: '单库区作业执行视角 · 聚焦豫东直属库现场许可与闭环处置'
  },
  {
    id: 'usr-supervisor',
    username: 'supervisor',
    password: '123456',
    name: '周明华',
    role: 'supervisor',
    roleName: '省局安全监管员',
    department: '省粮食和物资储备局安监处',
    title: '一级主任科员',
    phone: '136-0386-9920',
    avatarInitials: '周',
    depotIds: ['depot-01', 'depot-02', 'depot-03'],
    defaultDepotId: 'depot-01',
    permissions: [
      'dashboard',
      'monitor',
      'permits',
      'alarms',
      'hazards',
      'dual-prevention',
      'major-hazards',
      'personnel',
      'devices',
      'analytics',
      'integration'
    ],
    personaTip: '多库区监管总览视角 · 红黄牌排名、挂牌督办与证据包核查'
  }
]
