export type UserRole = 'admin' | 'safety' | 'supervisor'

export interface UserProfile {
  id: string
  username: string
  name: string
  role: UserRole
  roleName: string
  department: string
  title: string
  phone: string
  avatarInitials: string
  depotIds: string[]
  defaultDepotId: string
  permissions: string[]
}

export interface LoginPayload {
  username: string
  password: string
  captcha: string
  remember: boolean
}
