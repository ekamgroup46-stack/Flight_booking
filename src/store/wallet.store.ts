import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { appConfig } from '@/config/app.config'
import { randomCode } from '@/lib/random'
import { accountStorage } from '@/lib/storage'
import { accountApi } from '@/services/account/api'
import { isDemo, onAccount, saveAccount } from './account'

/**
 * Ekam Wallet: Ekam Cash (rupees, spendable at checkout) and reward points (redeemed into Ekam Cash).
 * In demo mode it is kept on this device; with a backend, the ledger there is the only one that counts.
 */
export type WalletKind = 'bonus' | 'cashback' | 'payment' | 'refund' | 'topup' | 'referral' | 'points'

export interface WalletEntry {
  id: string
  at: number
  kind: WalletKind
  label: string
  /** Positive = credit, negative = debit. */
  amount: number
}

interface WalletState {
  balance: number
  points: number
  entries: WalletEntry[]
  /** Demo mode only: with a backend, money moves there. */
  record: (kind: WalletKind, label: string, amount: number) => void
  /** Demo mode only. */
  addPoints: (n: number) => void
  /** Resolves to whether the money was added. */
  topUp: (amount: number) => Promise<boolean>
  /** Turns every point into Ekam Cash; resolves to the rupees credited (0 if below the minimum). */
  redeemPoints: () => Promise<number>
}

const { cashbackPct, cashbackCap, pointsPer100, pointValue, minRedeemPoints } = appConfig.rewards

export const cashbackFor = (paid: number) => Math.min(cashbackCap, Math.round((paid * cashbackPct) / 100))
export const pointsFor = (paid: number) => Math.floor(paid / 100) * pointsPer100
export const pointsWorth = (points: number) => Math.floor(points * pointValue)

const DAY = 86_400_000
const SEED: WalletEntry[] = [
  { id: 'seed-cb', at: Date.now() - 9 * DAY, kind: 'cashback', label: 'Festive cashback', amount: 1000 },
  { id: 'seed-bonus', at: Date.now() - 30 * DAY, kind: 'bonus', label: 'Welcome bonus', amount: 250 },
]

export const useWalletStore = create<WalletState>()(
  persist(
    (set, get) => ({
      balance: isDemo ? SEED.reduce((s, e) => s + e.amount, 0) : 0,
      points: isDemo ? 480 : 0,
      entries: isDemo ? SEED : [],
      record: (kind, label, amount) =>
        set((s) => ({
          balance: Math.max(0, s.balance + amount),
          entries: [{ id: randomCode(8), at: Date.now(), kind, label, amount }, ...s.entries].slice(0, 60),
        })),
      addPoints: (n) => set((s) => ({ points: s.points + n })),
      topUp: async (amount) => {
        if (!isDemo) return saveAccount(() => accountApi.topUp(amount))
        get().record('topup', 'Added money (demo)', amount)
        return true
      },
      redeemPoints: async () => {
        const { points } = get()
        if (points < minRedeemPoints) return 0
        const cash = pointsWorth(points)
        if (!isDemo) return (await saveAccount(accountApi.redeemPoints)) ? cash : 0
        set({ points: 0 })
        get().record('points', `Redeemed ${points} reward points`, cash)
        return cash
      },
    }),
    { name: 'ekam.wallet', storage: createJSONStorage(accountStorage), version: 1 },
  ),
)

onAccount(({ wallet }) => useWalletStore.setState(wallet))
