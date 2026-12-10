import { MOCK_ACCOUNTS } from '@/mocks'
import type { LoginPayload, UserProfile } from '@/types'
import { runMockRequest } from './mockService'

export interface LoginResult {
  token: string
  user: UserProfile
}

export async function loginApi(payload: LoginPayload) {
  return runMockRequest<LoginResult>(() => {
    const matched = MOCK_ACCOUNTS.find(
      (acc) => acc.username === payload.username.trim() && acc.password === payload.password
    )
    if (!matched) {
      throw new Error('账号或密码错误，请核对后重新登录')
    }
    const { password: _password, personaTip: _personaTip, ...profile } = matched
    return {
      token: `mock-jwt-${profile.role}-${Date.now()}`,
      user: profile
    }
  })
}
