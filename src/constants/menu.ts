import type { ThemeMode, UserRole } from '@/types'

export interface MenuItemConfig {
  path: string
  name: string
  title: string
  icon: string
  theme: ThemeMode
  roles: UserRole[]
  badgeKey?: 'alarms' | 'majorHazards' | 'pendingPermits' | 'overdueHazards'
}

export const SIDEBAR_MENUS: MenuItemConfig[] = [
  {
    path: '/dashboard',
    name: 'Dashboard',
    title: '综合驾驶舱',
    icon: 'DataAnalysis',
    theme: 'dark',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/monitor',
    name: 'Monitor',
    title: '实时安全监控',
    icon: 'VideoCamera',
    theme: 'dark',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/permits',
    name: 'Permits',
    title: '危险作业许可',
    icon: 'DocumentChecked',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor'],
    badgeKey: 'pendingPermits'
  },
  {
    path: '/alarms',
    name: 'Alarms',
    title: 'AI告警中心',
    icon: 'Bell',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor'],
    badgeKey: 'alarms'
  },
  {
    path: '/hazards',
    name: 'Hazards',
    title: '隐患排查治理',
    icon: 'Warning',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor'],
    badgeKey: 'overdueHazards'
  },
  {
    path: '/dual-prevention',
    name: 'DualPrevention',
    title: '双重预防机制',
    icon: 'Grid',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/major-hazards',
    name: 'MajorHazards',
    title: '重大隐患监管',
    icon: 'Stamp',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor'],
    badgeKey: 'majorHazards'
  },
  {
    path: '/personnel',
    name: 'Personnel',
    title: '人员与资质',
    icon: 'UserFilled',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/devices',
    name: 'Devices',
    title: '设备与边缘节点',
    icon: 'Cpu',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/analytics',
    name: 'Analytics',
    title: '统计分析',
    icon: 'TrendCharts',
    theme: 'light',
    roles: ['admin', 'safety', 'supervisor']
  },
  {
    path: '/integration',
    name: 'Integration',
    title: '系统集成',
    icon: 'Connection',
    theme: 'light',
    roles: ['admin', 'supervisor']
  },
  {
    path: '/system',
    name: 'System',
    title: '系统管理',
    icon: 'Setting',
    theme: 'light',
    roles: ['admin']
  }
]
