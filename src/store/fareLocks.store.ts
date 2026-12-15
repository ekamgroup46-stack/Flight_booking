import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { randomCode } from '@/lib/random'
import type { CheckoutItem } from '@/services/bookings/types'

/**
 * Fare locks (flights): the traveller pays a small fee to hold today's fare for a day. The fee comes off the
 * price when they book from the lock. Phase 1 keeps locks on this device and takes no real payment; holding
 * inventory with an airline is a backend job.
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
  add: (lock: Omit<FareLock, 'id' | 'lockedAt' | 'status'>) => FareLock
  markUsed: (id: string) => void
  remove: (id: string) => void
}

export const useFareLocksStore = create<FareLocksState>()(
  persist(
    (set) => ({
      locks: [],
      add: (lock) => {
        const full: FareLock = { ...lock, id: `FL${randomCode(6)}`, lockedAt: Date.now(), status: 'active' }
        set((s) => ({ locks: [full, ...s.locks].slice(0, 10) }))
        return full
      },
      markUsed: (id) => set((s) => ({ locks: s.locks.map((l) => (l.id === id ? { ...l, status: 'used' } : l)) })),
      remove: (id) => set((s) => ({ locks: s.locks.filter((l) => l.id !== id) })),
    }),
    { name: 'ekam.fareLocks', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)

export const isLockLive = (l: FareLock, now = Date.now()) => l.status === 'active' && l.expiresAt > now

/** The checkout item for booking from a lock: the paid fee comes off as a price line. */
export function itemFromLock(l: FareLock): CheckoutItem {
  return {
    ...l.item,
    fareLines: [...l.item.fareLines.filter((x) => x.id !== 'fare-lock'), { id: 'fare-lock', label: 'Fare lock fee already paid', amount: -l.fee, kind: 'discount' }],
    meta: { ...l.item.meta, 'Fare lock': l.id },
  }
}
