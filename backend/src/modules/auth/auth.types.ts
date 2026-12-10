export interface UserPayload {
  userId: string
  username: string
  email: string
  fullName: string
  roles: string[]
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface LoginInput {
  username: string
  password: string
}

export interface AuthUser {
  userId: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  passwordHash: string
  roles: string[]
}
