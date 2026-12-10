import { clearAllDemoStorage } from '@/utils/storage'
import { useAuthStore } from './auth'
import { usePlatformStore } from './platform'

export * from './auth'
export * from './platform'

// 统一收口到单一 Pinia Store (usePlatformStore)，保留语义化别名确保模块引用无缝一致
export const useDeviceStore = usePlatformStore
export const usePersonnelStore = usePlatformStore
export const usePermitStore = usePlatformStore
export const useAlarmStore = usePlatformStore
export const useHazardStore = usePlatformStore
export const useSystemStore = usePlatformStore

export function resetAllDemoData(options?: { keepAuth?: boolean }) {
  const authStore = useAuthStore()
  const savedAuth = options?.keepAuth
    ? {
        token: authStore.token,
        user: authStore.user,
        remember: authStore.remember
      }
    : null

  clearAllDemoStorage()
  usePlatformStore().resetAllPlatformData()

  if (savedAuth && savedAuth.user) {
    authStore.token = savedAuth.token
    authStore.user = savedAuth.user
    authStore.remember = savedAuth.remember
    authStore.resetDepotSelection()
  } else {
    authStore.logout()
  }
}
