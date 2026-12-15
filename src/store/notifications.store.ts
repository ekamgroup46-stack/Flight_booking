import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { randomCode } from '@/lib/random'
import { accountStorage } from '@/lib/storage'
import { accountApi } from '@/services/account/api'
import { isDemo, onAccount, refreshAccount, saveAccount } from './account'

/**
 * The notifications centre (the bell in the header): bookings, cancellations, fare locks, check-in reminders
 * and wallet credits. With a backend, the notices about things it does (a booking, a refund, a lock) come from
 * there; the site only adds the reminders it works out itself. Push / SMS / email delivery is still to be built.
 */
export type NoticeKind = 'booking' | 'cancel' | 'alert' | 'lock' | 'checkin' | 'wallet' | 'offer'

export interface AppNotice {
  id: string
  at: number
  kind: NoticeKind
  title: string
  body: string
  /** Where tapping it goes (path + query). */
  href?: string
  read: boolean
  /** Optional de-duplication key: a notice whose key is already listed is not added again. */
  key?: string
}

interface NotificationsState {
  items: AppNotice[]
  push: (n: Omit<AppNotice, 'id' | 'at' | 'read'>) => void
  markRead: (id: string) => void
  markAllRead: () => void
  remove: (id: string) => void
  clear: () => void
}

const MAX = 40

const WELCOME: AppNotice = {
  id: 'welcome',
  at: Date.now() - 2 * 86_400_000,
  kind: 'offer',
  title: 'Welcome to Ekam',
  body: 'Your ₹250 welcome bonus is in your wallet. It works on any booking, with no minimum.',
  href: '/account/wallet',
  read: false,
}

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set, get) => ({
      items: isDemo ? [WELCOME] : [],
      push: (n) => {
        if (n.key && get().items.some((x) => x.key === n.key)) return
        set((s) => ({ items: [{ ...n, id: randomCode(8), at: Date.now(), read: false }, ...s.items].slice(0, MAX) }))
        void saveAccount(() => accountApi.addNotice(n))
      },
      markRead: (id) => {
        if (get().items.find((x) => x.id === id)?.read) return
        set((s) => ({ items: s.items.map((x) => (x.id === id ? { ...x, read: true } : x)) }))
        void saveAccount(() => accountApi.readNotices(id))
      },
      markAllRead: () => {
        set((s) => ({ items: s.items.map((x) => ({ ...x, read: true })) }))
        void saveAccount(() => accountApi.readNotices())
      },
      remove: (id) => {
        set((s) => ({ items: s.items.filter((x) => x.id !== id) }))
        void saveAccount(() => accountApi.removeNotices(id))
      },
      clear: () => {
        set({ items: [] })
        void saveAccount(() => accountApi.removeNotices())
      },
    }),
    { name: 'ekam.notifications', storage: createJSONStorage(accountStorage), version: 1 },
  ),
)

onAccount(({ notifications }) => useNotificationsStore.setState({ items: notifications }))

/** Adds a notice from anywhere (event handlers, mutation callbacks). */
export const notify = (n: Omit<AppNotice, 'id' | 'at' | 'read'>) => useNotificationsStore.getState().push(n)

/** For something the backend has just done and noted itself (a refund, a date change): loads its notice, or adds `n` in demo mode. */
export function notifyOrRefresh(n: Omit<AppNotice, 'id' | 'at' | 'read'>) {
  if (isDemo) notify(n)
  else void refreshAccount()
}
