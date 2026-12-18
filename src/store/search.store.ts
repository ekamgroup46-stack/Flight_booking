import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ServiceId } from '@/config/services'
import { accountApi } from '@/services/account/api'
import { isMember, onAccount } from './account'

/**
 * Remembers the last search per service so forms reopen where you left off. With a backend, a member's searches are
 * also kept in their account, for their other devices.
 */
interface SearchState {
  recent: Partial<Record<ServiceId, Record<string, string>>>
  last?: ServiceId
  remember: (service: ServiceId, query: Record<string, string>) => void
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      recent: {},
      last: undefined,
      remember: (service, query) => {
        set((s) => ({ recent: { ...s.recent, [service]: query }, last: service }))
        // only a convenience: if it can't be saved, the search itself goes on
        if (isMember()) accountApi.saveSearch(service, query).catch(() => {})
      },
    }),
    { name: 'ekam.search', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)

// the account fills in services that weren't searched on this device
onAccount(({ searches }) => {
  if (Object.keys(searches).length) useSearchStore.setState((s) => ({ recent: { ...searches, ...s.recent } }))
})
