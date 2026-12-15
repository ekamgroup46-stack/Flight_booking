import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ServiceId } from '@/config/services'
import { accountStorage } from '@/lib/storage'
import { accountApi } from '@/services/account/api'
import { onAccount, saveAccount } from './account'

/**
 * Price alerts: routes the traveller asked us to watch ("tell me when fares drop"). So far they are only
 * remembered (listed in the profile menu with a link back to the search); sending the actual SMS / email /
 * push when a fare drops is still to be built on the backend.
 */
export interface PriceAlert {
  /** service + route + date, so one search has at most one alert */
  id: string
  service: ServiceId
  /** "New Delhi → Mumbai · Sun, 20 Dec" */
  label: string
  /** The results page to reopen (path + query). */
  url: string
  /** Lowest fare when the alert was set. */
  price: number | null
  createdAt: number
}

interface AlertsState {
  alerts: PriceAlert[]
  toggle: (alert: Omit<PriceAlert, 'createdAt'>) => boolean
  remove: (id: string) => void
}

/** The most alerts kept; the oldest goes first. */
const MAX_ALERTS = 10

export const useAlertsStore = create<AlertsState>()(
  persist(
    (set, get) => ({
      alerts: [],
      /** Adds the alert, or removes it if it is already on. Returns whether it is on now. */
      toggle: (alert) => {
        const on = get().alerts.some((a) => a.id === alert.id)
        set((s) => ({ alerts: on ? s.alerts.filter((a) => a.id !== alert.id) : [{ ...alert, createdAt: Date.now() }, ...s.alerts].slice(0, MAX_ALERTS) }))
        void saveAccount(() => (on ? accountApi.removeAlert(alert.id) : accountApi.setAlert(alert)))
        return !on
      },
      remove: (id) => {
        set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) }))
        void saveAccount(() => accountApi.removeAlert(id))
      },
    }),
    { name: 'ekam.priceAlerts', storage: createJSONStorage(accountStorage), version: 1 },
  ),
)

onAccount(({ alerts }) => useAlertsStore.setState({ alerts }))
