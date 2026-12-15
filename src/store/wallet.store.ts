import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { appConfig } from '@/config/app.config'
import { randomCode } from '@/lib/random'

/**
 * Ekam Wallet: Ekam Cash (rupees, spendable at checkout) and reward points (redeemed into Ekam Cash).
 * Phase 1 keeps it on this device; a real wallet is a regulated ledger on the backend.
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
  record: (kind: WalletKind, label: string, amount: number) => void
  addPoints: (n: number) => void
  /** Turns every point into Ekam Cash; returns the rupees credited (0 if below the minimum). */
  redeemPoints: () => number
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
      balance: SEED.reduce((s, e) => s + e.amount, 0),
      points: 480,
      entries: SEED,
      record: (kind, label, amount) =>
        set((s) => ({
          balance: Math.max(0, s.balance + amount),
          entries: [{ id: randomCode(8), at: Date.now(), kind, label, amount }, ...s.entries].slice(0, 60),
        })),
      addPoints: (n) => set((s) => ({ points: s.points + n })),
      redeemPoints: () => {
        const { points } = get()
        if (points < minRedeemPoints) return 0
        const cash = pointsWorth(points)
        set({ points: 0 })
        get().record('points', `Redeemed ${points} reward points`, cash)
        return cash
      },
    }),
    { name: 'ekam.wallet', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
)
