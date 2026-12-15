import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { randomCode } from '@/lib/random'
import type { Traveller } from '@/services/bookings/types'

/**
 * Saved travellers: people this device has booked for, offered as one-tap fills at checkout.
 * Saved after a booking (when "save travellers" is ticked) and managed on the Account page.
 */
export interface SavedTraveller {
  id: string
  firstName: string
  lastName: string
  age: string
  gender: Traveller['gender']
  savedAt: number
}

interface TravellersState {
  list: SavedTraveller[]
  /** Adds new people and refreshes the age / gender of people already saved (matched by name). */
  saveMany: (people: Array<Pick<SavedTraveller, 'firstName' | 'lastName' | 'age' | 'gender'>>) => number
  remove: (id: string) => void
}

const nameKey = (t: { firstName: string; lastName: string }) => `${t.firstName} ${t.lastName}`.trim().toLowerCase().replace(/\s+/g, ' ')
const MAX = 20

export const useTravellersStore = create<TravellersState>()(
  persist(
    (set, get) => ({
      list: [
        { id: 'seed-aarav', firstName: 'Aarav', lastName: 'Sharma', age: '34', gender: 'male', savedAt: Date.now() - 20 * 86_400_000 },
        { id: 'seed-isha', firstName: 'Isha', lastName: 'Sharma', age: '31', gender: 'female', savedAt: Date.now() - 20 * 86_400_000 },
      ],
      saveMany: (people) => {
        const list = [...get().list]
        let added = 0
        for (const p of people) {
          if (!p.firstName.trim() || !p.lastName.trim()) continue
          const i = list.findIndex((x) => nameKey(x) === nameKey(p))
          const clean = { firstName: p.firstName.trim(), lastName: p.lastName.trim(), age: p.age, gender: p.gender }
          if (i >= 0) list[i] = { ...list[i], ...clean }
          else {
            list.unshift({ id: randomCode(8), ...clean, savedAt: Date.now() })
            added++
          }
        }
        set({ list: list.slice(0, MAX) })
        return added
      },
      remove: (id) => set((s) => ({ list: s.list.filter((t) => t.id !== id) })),
    }),
    { name: 'ekam.travellers', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)

export const sameTraveller = (a: { firstName: string; lastName: string }, b: { firstName: string; lastName: string }) => nameKey(a) === nameKey(b)
