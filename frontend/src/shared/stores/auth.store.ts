import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { UserPayload } from '../types/api.types'

const ACCESS_TOKEN_KEY = 'mep_access_token'
const REFRESH_TOKEN_KEY = 'mep_refresh_token'
const LEGACY_ACCESS_TOKEN_KEY = 'foms_access_token'
const LEGACY_REFRESH_TOKEN_KEY = 'foms_refresh_token'

// One-time, non-destructive migration from the former product namespace.
if (!localStorage.getItem('mep-auth') && localStorage.getItem('foms-auth')) {
  localStorage.setItem('mep-auth', localStorage.getItem('foms-auth')!)
}
if (!localStorage.getItem(ACCESS_TOKEN_KEY) && localStorage.getItem(LEGACY_ACCESS_TOKEN_KEY)) {
  localStorage.setItem(ACCESS_TOKEN_KEY, localStorage.getItem(LEGACY_ACCESS_TOKEN_KEY)!)
}
if (!localStorage.getItem(REFRESH_TOKEN_KEY) && localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY)) {
  localStorage.setItem(REFRESH_TOKEN_KEY, localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY)!)
}

interface AuthState {
  user: UserPayload | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  setTokens: (access: string, refresh: string, user: UserPayload) => void
  clearAuth: () => void
  hasRole: (role: string) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,

      setTokens: (access, refresh, user) => {
        localStorage.setItem(ACCESS_TOKEN_KEY, access)
        localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
        localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
        localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY)
        set({ accessToken: access, refreshToken: refresh, user, isAuthenticated: true })
      },

      clearAuth: () => {
        localStorage.removeItem(ACCESS_TOKEN_KEY)
        localStorage.removeItem(REFRESH_TOKEN_KEY)
        localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
        localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY)
        set({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
      },

      hasRole: (role: string) => {
        return get().user?.roles.includes(role) ?? false
      },
    }),
    {
      name: 'mep-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
)
