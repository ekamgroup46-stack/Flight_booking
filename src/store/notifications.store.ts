import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { randomCode } from '@/lib/random'

/**
 * The notifications centre (the bell in the header). Filled by things that happen on this device:
 * bookings, cancellations, price alerts, fare locks, check-in reminders and wallet credits.
 * Push / SMS / email delivery is a backend job.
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

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set) => ({
      items: [
        {
          id: 'welcome',
          at: Date.now() - 2 * 86_400_000,
          kind: 'offer',
          title: 'Welcome to Ekam',
          body: 'Your ₹250 welcome bonus is in your wallet. It works on any booking, with no minimum.',
          href: '/account/wallet',
          read: false,
        },
      ],
      push: (n) =>
        set((s) => (n.key && s.items.some((x) => x.key === n.key) ? s : { items: [{ ...n, id: randomCode(8), at: Date.now(), read: false }, ...s.items].slice(0, MAX) })),
      markRead: (id) => set((s) => ({ items: s.items.map((x) => (x.id === id ? { ...x, read: true } : x)) })),
      markAllRead: () => set((s) => ({ items: s.items.map((x) => ({ ...x, read: true })) })),
      remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'ekam.notifications', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)

/** Adds a notice from anywhere (event handlers, mutation callbacks). */
export const notify = (n: Omit<AppNotice, 'id' | 'at' | 'read'>) => useNotificationsStore.getState().push(n)
