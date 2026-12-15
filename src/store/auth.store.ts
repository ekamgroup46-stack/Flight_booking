import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { setAuthTokenProvider } from '@/lib/api/http'
import { authApi, type Session, type User } from '@/services/auth/api'

interface AuthState {
  user: User | null
  token: string | null
  setSession: (session: Session) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      setSession: ({ user, token }) => set({ user, token }),
      logout: () => {
        const { token } = get()
        set({ user: null, token: null })
        // the token is already gone from this device; offline, the backend's copy simply runs out
        if (token) authApi.logout(token).catch(() => {})
      },
    }),
    { name: 'ekam.auth', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)

// Every HTTP request picks up the current session token.
setAuthTokenProvider(() => useAuthStore.getState().token)
