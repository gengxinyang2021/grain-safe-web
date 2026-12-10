import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { loginApi } from '@/api'
import { ROLE_PERMISSION_MAP, type PermissionCode } from '@/constants'
import { INITIAL_DEPOTS, MOCK_ACCOUNTS } from '@/mocks'
import type { LoginPayload, UserProfile, UserRole } from '@/types'
import { loadFromStorage, removeFromStorage, saveToStorage } from '@/utils/storage'

interface StoredAuthState {
  token: string
  user: UserProfile | null
  currentDepotId: string
  remember: boolean
}

const DEFAULT_AUTH: StoredAuthState = {
  token: '',
  user: null,
  currentDepotId: 'depot-01',
  remember: true
}

export const useAuthStore = defineStore('auth', () => {
  const initial = loadFromStorage<StoredAuthState>('auth', DEFAULT_AUTH)
  const token = ref<string>(initial.token)
  const user = ref<UserProfile | null>(initial.user)
  const currentDepotId = ref<string>(initial.currentDepotId || 'depot-01')
  const remember = ref<boolean>(initial.remember)

  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  const userRole = computed<UserRole | null>(() => user.value?.role ?? null)
  const isSupervisor = computed(() => user.value?.role === 'supervisor')

  function hasPerm(required: PermissionCode | PermissionCode[]): boolean {
    if (!user.value) return false
    const granted = ROLE_PERMISSION_MAP[user.value.role]
    if (!granted) return false
    if (granted[0] === '*') return true
    const list = Array.isArray(required) ? required : [required]
    return list.some((code) => (granted as PermissionCode[]).includes(code))
  }

  const accessibleDepots = computed(() => {
    if (!user.value) return INITIAL_DEPOTS
    return INITIAL_DEPOTS.filter((d) => user.value!.depotIds.includes(d.id))
  })

  function persist() {
    saveToStorage<StoredAuthState>('auth', {
      token: token.value,
      user: user.value,
      currentDepotId: currentDepotId.value,
      remember: remember.value
    })
  }

  async function login(payload: LoginPayload): Promise<UserProfile> {
    const res = await loginApi(payload)
    token.value = res.data.token
    user.value = res.data.user
    remember.value = payload.remember
    currentDepotId.value =
      res.data.user.role === 'supervisor' ? 'all' : res.data.user.defaultDepotId
    persist()
    return res.data.user
  }

  function switchDemoAccount(username: string): UserProfile | null {
    const matched = MOCK_ACCOUNTS.find((a) => a.username === username)
    if (!matched) return null
    const { password: _password, personaTip: _personaTip, ...profile } = matched
    token.value = `mock-jwt-${profile.role}-${Date.now()}`
    user.value = profile
    currentDepotId.value =
      profile.role === 'supervisor' ? 'all' : profile.defaultDepotId
    persist()
    return profile
  }

  function logout() {
    token.value = ''
    user.value = null
    currentDepotId.value = 'depot-01'
    removeFromStorage('auth')
  }

  function setCurrentDepot(depotId: string) {
    currentDepotId.value = depotId
    persist()
  }

  function hasRole(roles?: UserRole[]): boolean {
    if (!roles || roles.length === 0) return true
    if (!user.value) return false
    return roles.includes(user.value.role)
  }

  function resetDepotSelection() {
    if (!user.value) {
      currentDepotId.value = 'depot-01'
    } else {
      currentDepotId.value =
        user.value.role === 'supervisor' ? 'all' : user.value.defaultDepotId
    }
    persist()
  }

  return {
    token,
    user,
    currentDepotId,
    remember,
    isAuthenticated,
    userRole,
    isSupervisor,
    accessibleDepots,
    login,
    switchDemoAccount,
    logout,
    setCurrentDepot,
    hasRole,
    hasPerm,
    resetDepotSelection
  }
})
