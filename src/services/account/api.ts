import type { ServiceId } from '@/config/services'
import { http } from '@/lib/api/http'
import type { BookingSource } from '@/services/bookings/types'
import type { PriceAlert } from '@/store/alerts.store'
import type { FareLock } from '@/store/fareLocks.store'
import type { Locale } from '@/store/locale.store'
import type { AppNotice } from '@/store/notifications.store'
import type { SavedTraveller } from '@/store/travellers.store'
import type { WalletEntry } from '@/store/wallet.store'

/** Everything the backend keeps for one person. */
export interface AccountSnapshot {
  wallet: { balance: number; points: number; entries: WalletEntry[] }
  travellers: SavedTraveller[]
  fareLocks: FareLock[]
  alerts: PriceAlert[]
  notifications: AppNotice[]
  /** The last search in each service. */
  searches: Partial<Record<ServiceId, Record<string, string>>>
  /** Once a member has chosen one. */
  language?: Locale
}

const at = encodeURIComponent

/**
 * The account on the backend. Every change answers with the whole account, which store/account.ts hands to the
 * stores. Not used in demo mode: there the stores keep everything on this device.
 */
export const accountApi = {
  get: () => http.get<AccountSnapshot>('/account'),

  topUp: (amount: number) => http.post<AccountSnapshot>('/wallet/top-ups', { amount }),
  redeemPoints: () => http.post<AccountSnapshot>('/wallet/redeem'),

  saveTravellers: (people: Array<Pick<SavedTraveller, 'firstName' | 'lastName' | 'age' | 'gender'>>) =>
    http.post<AccountSnapshot>('/travellers', { people: people.map(({ firstName, lastName, age, gender }) => ({ firstName, lastName, age, gender })) }),
  removeTraveller: (id: string) => http.delete<AccountSnapshot>(`/travellers/${at(id)}`),

  lockFare: (lock: { source: BookingSource; label: string; fareName: string }) => http.post<AccountSnapshot>('/fare-locks', lock),
  removeFareLock: (id: string) => http.delete<AccountSnapshot>(`/fare-locks/${at(id)}`),

  setAlert: ({ id, service, label, url, price }: Omit<PriceAlert, 'createdAt'>) => http.put<AccountSnapshot>(`/alerts/${at(id)}`, { service, label, url, price }),
  removeAlert: (id: string) => http.delete<AccountSnapshot>(`/alerts/${at(id)}`),

  addNotice: ({ kind, title, body, href, key }: Omit<AppNotice, 'id' | 'at' | 'read'>) => http.post<AccountSnapshot>('/notifications', { kind, title, body, href, key }),
  /** Members only, like the language. Answers nothing: the search form doesn't wait for it. */
  saveSearch: (service: ServiceId, query: Record<string, string>) => http.put<void>(`/searches/${service}`, { query }),
  saveLanguage: (language: Locale) => http.put<AccountSnapshot>('/settings', { language }),

  /** One notice, or all of them without an id. */
  readNotices: (id?: string) => http.post<AccountSnapshot>('/notifications/read', { id }),
  removeNotices: (id?: string) => http.delete<AccountSnapshot>(id ? `/notifications/${at(id)}` : '/notifications'),
}
