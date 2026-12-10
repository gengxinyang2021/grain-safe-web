import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { applyTheme } from '@/hooks/useTheme'
import { useAuthStore } from '@/stores/auth'
import type { ThemeMode, UserRole } from '@/types'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    theme?: ThemeMode
    requiresAuth?: boolean
    roles?: UserRole[]
    parentTitle?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/LoginView.vue'),
    meta: {
      title: '登录',
      theme: 'dark',
      requiresAuth: false
    }
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    redirect: '/dashboard',
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: {
          title: '综合驾驶舱',
          theme: 'dark',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'monitor',
        name: 'Monitor',
        component: () => import('@/views/monitor/MonitorView.vue'),
        meta: {
          title: '实时安全监控',
          theme: 'dark',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'permits',
        name: 'Permits',
        component: () => import('@/views/permits/PermitsView.vue'),
        meta: {
          title: '危险作业许可',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'permits/:id',
        name: 'PermitDetail',
        component: () => import('@/views/permits/PermitDetailView.vue'),
        meta: {
          title: '作业票详情与开工核验',
          parentTitle: '危险作业许可',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'alarms',
        name: 'Alarms',
        component: () => import('@/views/alarms/AlarmsView.vue'),
        meta: {
          title: 'AI告警中心',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'hazards',
        name: 'Hazards',
        component: () => import('@/views/hazards/HazardsView.vue'),
        meta: {
          title: '隐患排查治理',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'dual-prevention',
        name: 'DualPrevention',
        component: () => import('@/views/dual-prevention/DualPreventionView.vue'),
        meta: {
          title: '双重预防机制',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'major-hazards',
        name: 'MajorHazards',
        component: () => import('@/views/major-hazards/MajorHazardsView.vue'),
        meta: {
          title: '重大隐患监管',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'personnel',
        name: 'Personnel',
        component: () => import('@/views/personnel/PersonnelView.vue'),
        meta: {
          title: '人员与资质',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'devices',
        name: 'Devices',
        component: () => import('@/views/devices/DevicesView.vue'),
        meta: {
          title: '设备与边缘节点',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'analytics',
        name: 'Analytics',
        component: () => import('@/views/analytics/AnalyticsView.vue'),
        meta: {
          title: '统计分析',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'safety', 'supervisor']
        }
      },
      {
        path: 'integration',
        name: 'Integration',
        component: () => import('@/views/integration/IntegrationView.vue'),
        meta: {
          title: '系统集成',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin', 'supervisor']
        }
      },
      {
        path: 'system',
        name: 'System',
        component: () => import('@/views/system/SystemView.vue'),
        meta: {
          title: '系统管理',
          theme: 'light',
          requiresAuth: true,
          roles: ['admin']
        }
      }
    ]
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/ForbiddenView.vue'),
    meta: {
      title: '无访问权限',
      theme: 'light',
      requiresAuth: false
    }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/NotFoundView.vue'),
    meta: {
      title: '页面不存在',
      theme: 'light',
      requiresAuth: false
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const authStore = useAuthStore()

  // Switch theme synchronously before view mounts to avoid flash
  applyTheme(to.meta.theme ?? 'light')

  if (to.meta.title) {
    document.title = `${to.meta.title} - 粮安智控`
  }

  if (to.path === '/login') {
    if (authStore.isAuthenticated) {
      return '/dashboard'
    }
    return true
  }

  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)
  if (requiresAuth && !authStore.isAuthenticated) {
    return {
      path: '/login',
      query: { redirect: to.fullPath }
    }
  }

  if (to.meta.roles && !authStore.hasRole(to.meta.roles)) {
    return '/403'
  }

  return true
})

export default router
