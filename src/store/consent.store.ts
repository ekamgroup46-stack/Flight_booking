import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { type ConsentChoice, updateConsent } from '@/lib/gtag'

/**
 * The visitor's cookie choice. Until they choose (choice === null) only essential storage is used and the
 * cookie banner shows; "Cookie settings" in the footer reopens it to change the choice at any time.
 */
interface ConsentState {
  choice: ConsentChoice | null
  decidedAt: string | null
  /** The banner reopened from the footer (with the choice already made). */
  settingsOpen: boolean
  decide: (choice: ConsentChoice) => void
  openSettings: () => void
  closeSettings: () => void
}

export const useConsentStore = create<ConsentState>()(
  persist(
    (set) => ({
      choice: null,
      decidedAt: null,
      settingsOpen: false,
      decide: (choice) => {
        updateConsent(choice)
        set({ choice, decidedAt: new Date().toISOString(), settingsOpen: false })
      },
      openSettings: () => set({ settingsOpen: true }),
      closeSettings: () => set({ settingsOpen: false }),
    }),
    {
      name: 'ekam.consent',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (s) => ({ choice: s.choice, decidedAt: s.decidedAt }),
    },
  ),
)
