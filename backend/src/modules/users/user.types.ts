export interface User {
  userId: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  lastLoginAt: string | null
  roles: string[]
  createdAt: string
  updatedAt: string
}

export interface CreateUserInput {
  username: string
  email: string
  password: string
  fullName: string
  isActive: boolean
  roleNames: string[]
}

export interface UpdateUserInput {
  email?: string | undefined
  fullName?: string | undefined
  isActive?: boolean | undefined
  roleNames?: string[] | undefined
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}
