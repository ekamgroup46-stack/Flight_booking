import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { randomCode } from '@/lib/random'
import { accountStorage } from '@/lib/storage'
import { accountApi } from '@/services/account/api'
import type { CheckoutItem } from '@/services/bookings/types'
import { isDemo, onAccount, saveAccount } from './account'

/**
 * Fare locks (flights): the traveller pays a small fee to hold today's fare for a day. The fee comes off the
 * price when they book from the lock. With a backend the lock, its price and the fee are the server's; in demo
 * mode they stay on this device.
 */
export interface FareLock {
  id: string
  /** "Bengaluru → Goa · Sun, 27 Dec" */
  label: string
  fareName: string
  /** The locked total for everyone travelling, before add-ons. */
  price: number
  fee: number
  lockedAt: number
  expiresAt: number
  /** The exact selection, so booking from the lock skips the search. */
  item: CheckoutItem
  status: 'active' | 'used'
}

interface FareLocksState {
  locks: FareLock[]
  /** Pays the fee and holds the fare. Resolves to the new lock, or null if it didn't work. */
  add: (lock: Omit<FareLock, 'id' | 'lockedAt' | 'status'>) => Promise<FareLock | null>
  /** Demo mode only: a backend marks the lock when the booking is made. */
  markUsed: (id: string) => void
  remove: (id: string) => void
}

export const useFareLocksStore = create<FareLocksState>()(
  persist(
    (set, get) => ({
      locks: [],
      add: async (lock) => {
        if (!isDemo) {
          const { source } = lock.item
          const ok = !!source && (await saveAccount(() => accountApi.lockFare({ source, label: lock.label, fareName: lock.fareName })))
          return ok ? get().locks[0] : null
        }
        const full: FareLock = { ...lock, id: `FL${randomCode(6)}`, lockedAt: Date.now(), status: 'active' }
        set((s) => ({ locks: [full, ...s.locks].slice(0, 10) }))
        return full
      },
      markUsed: (id) => set((s) => ({ locks: s.locks.map((l) => (l.id === id ? { ...l, status: 'used' } : l)) })),
      remove: (id) => {
        set((s) => ({ locks: s.locks.filter((l) => l.id !== id) }))
        void saveAccount(() => accountApi.removeFareLock(id))
      },
    }),
    { name: 'ekam.fareLocks', storage: createJSONStorage(accountStorage), version: 1 },
  ),
)

onAccount(({ fareLocks }) => useFareLocksStore.setState({ locks: fareLocks }))

export const isLockLive = (l: FareLock, now = Date.now()) => l.status === 'active' && l.expiresAt > now

/** The checkout item for booking from a lock: the paid fee comes off as a price line. */
export function itemFromLock(l: FareLock): CheckoutItem {
  return {
    ...l.item,
    fareLines: [...l.item.fareLines.filter((x) => x.id !== 'fare-lock'), { id: 'fare-lock', label: 'Fare lock fee already paid', amount: -l.fee, kind: 'discount' }],
    meta: { ...l.item.meta, 'Fare lock': l.id },
  }
}
