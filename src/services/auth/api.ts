import { appConfig } from '@/config/app.config'
import { ApiError } from '@/lib/api/errors'
import { http } from '@/lib/api/http'
import { createMockTable, mockResponse } from '@/lib/api/mock'
import { todayISO } from '@/lib/dates'
import { randomCode } from '@/lib/random'
import { isEmail, isIndianMobile } from '@/lib/validation'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  memberSince: string
}

export interface Session {
  user: User
  token: string
}

/** Demo OTP accepted by the mock backend. */
const DEMO_OTP = '123456'

const users = createMockTable<User>('users')
const normalizePhone = (p: string) => p.replace(/\D/g, '').slice(-10)

function upsertUser(patch: Partial<User> & { phone?: string; email?: string }): User {
  const existing = users.all().find((u) => (patch.phone && u.phone === patch.phone) || (patch.email && u.email === patch.email))
  if (existing) return users.update(existing.id, { ...patch, name: patch.name || existing.name }) ?? existing
  return users.insert({
    id: `U${randomCode(8)}`,
    name: patch.name || 'Ekam traveller',
    email: patch.email ?? '',
    phone: patch.phone ?? '',
    memberSince: todayISO(),
  })
}

const GOOGLE_EMAIL_IN_USE = 'This email is already on an Ekam account. Log in with your mobile number, then connect Google under Account → Login and security.'

/** Demo mode only: the claims in a Google ID token, unchecked (the backend verifies the signature). */
function readGoogleClaims(credential: string): { email?: string; email_verified?: boolean; name?: string } | null {
  try {
    const part = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

export const authApi = {
  /** `demoCode`: the code to type while no real SMS is sent. */
  requestOtp(phone: string): Promise<{ sentTo: string; resendIn: number; demoCode?: string }> {
    if (!isIndianMobile(phone)) return Promise.reject(new ApiError('Enter a valid 10-digit mobile number.', 422, 'INVALID_PHONE'))
    if (appConfig.api.useMocks) return mockResponse(() => ({ sentTo: normalizePhone(phone), resendIn: 30, demoCode: DEMO_OTP }), { latency: [500, 900], failureRate: 0 })
    return http.post('/auth/otp', { phone })
  },

  verifyOtp(phone: string, code: string, profile?: { name?: string; email?: string }): Promise<Session> {
    if (appConfig.api.useMocks)
      return mockResponse(
        () => {
          if (code !== DEMO_OTP) throw new ApiError('That code doesn’t match. Check the SMS and try again.', 401, 'INVALID_OTP')
          const user = upsertUser({ phone: normalizePhone(phone), ...profile })
          return { user, token: `mock.${randomCode(24)}` }
        },
        { latency: [600, 1000], failureRate: 0 },
      )
    return http.post('/auth/otp/verify', { phone, code, ...profile })
  },

  loginWithPassword(email: string, password: string): Promise<Session> {
    if (appConfig.api.useMocks)
      return mockResponse(
        () => {
          if (!isEmail(email)) throw new ApiError('Enter a valid email address.', 422, 'INVALID_EMAIL')
          if (password.length < 6) throw new ApiError('Email or password is incorrect.', 401, 'INVALID_CREDENTIALS')
          const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
          const user = upsertUser({ email: email.toLowerCase(), name })
          return { user, token: `mock.${randomCode(24)}` }
        },
        { latency: [600, 1000], failureRate: 0 },
      )
    return http.post('/auth/login', { email, password })
  },

  /**
   * "Continue with Google": `credential` is the ID token Google's button hands the page. The backend checks it with
   * Google and logs in, or creates, the account with that email. Demo mode only reads the name and email from it.
   */
  loginWithGoogle(credential: string): Promise<Session> {
    if (appConfig.api.useMocks)
      return mockResponse(
        () => {
          const claims = readGoogleClaims(credential)
          if (!claims?.email || claims.email_verified === false) throw new ApiError('Google didn’t confirm that email. Try another way to log in.', 401, 'INVALID_GOOGLE_TOKEN')
          const email = claims.email.toLowerCase()
          // as the backend: an email typed into an account is never joined to a Google login by itself
          if (users.all().some((u) => u.email === email && u.phone)) throw new ApiError(GOOGLE_EMAIL_IN_USE, 409, 'GOOGLE_EMAIL_IN_USE')
          const user = upsertUser({ email, name: claims.name })
          return { user, token: `mock.${randomCode(24)}` }
        },
        { latency: [500, 900], failureRate: 0 },
      )
    return http.post('/auth/google', { credential })
  },

  /** Ends the session on the backend. The token is passed in because the store has already let go of it. */
  logout(token: string): Promise<void> {
    if (appConfig.api.useMocks) return Promise.resolve()
    return http.post('/auth/logout', undefined, { headers: { Authorization: `Bearer ${token}` } })
  },

  /** Sets or changes the password for email login (needs the backend: in demo mode any password works). */
  setPassword(password: string, email?: string): Promise<User> {
    return http.put('/account/password', { password, email })
  },

  /** Connects a Google account to the logged-in account, so "Continue with Google" opens it (needs the backend). */
  connectGoogle(credential: string): Promise<User> {
    return http.post('/account/google', { credential })
  },

  /** Adds or changes the mobile number, with a code from `requestOtp` sent to it (needs the backend). */
  setPhone(phone: string, code: string): Promise<User> {
    return http.put('/account/phone', { phone, code })
  },
}
