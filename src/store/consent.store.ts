import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { type ConsentChoice, updateConsent } from '@/lib/gtag'
import { randomCode } from '@/lib/random'
import { supportApi } from '@/services/support/api'

/**
 * The visitor's cookie choice. Until they choose (choice === null) only essential storage is used and the
 * cookie banner shows; "Cookie settings" in the footer reopens it to change the choice at any time.
 * The backend keeps a record of each choice, under a random ID made here.
 */
interface ConsentState {
  choice: ConsentChoice | null
  decidedAt: string | null
  visitorId: string | null
  /** The banner reopened from the footer (with the choice already made). */
  settingsOpen: boolean
  decide: (choice: ConsentChoice) => void
  openSettings: () => void
  closeSettings: () => void
}

export const useConsentStore = create<ConsentState>()(
  persist(
    (set, get) => ({
      choice: null,
      decidedAt: null,
      visitorId: null,
      settingsOpen: false,
      decide: (choice) => {
        updateConsent(choice)
        const visitorId = get().visitorId ?? randomCode(12)
        set({ choice, decidedAt: new Date().toISOString(), visitorId, settingsOpen: false })
        // the choice already counts here, whether or not the record arrives
        supportApi.recordCookieChoice({ visitorId, ...choice }).catch(() => {})
      },
      openSettings: () => set({ settingsOpen: true }),
      closeSettings: () => set({ settingsOpen: false }),
    }),
    {
      name: 'ekam.consent',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // A choice made before 19 Dec 2026 has no visitorId, so the CRM's tracker skipped it and the backend kept no
      // record of it. Give it one, once, and record that same choice (nothing about it changes).
      migrate: (old, version) => {
        const s = (old ?? {}) as Partial<Pick<ConsentState, 'choice' | 'decidedAt' | 'visitorId'>>
        if (version < 2 && s.choice && !s.visitorId) {
          const visitorId = randomCode(12)
          const { analytics, ads } = s.choice
          supportApi.recordCookieChoice({ visitorId, analytics, ads }).catch(() => {})
          return { ...s, visitorId }
        }
        return s
      },
      partialize: (s) => ({ choice: s.choice, decidedAt: s.decidedAt, visitorId: s.visitorId }),
    },
  ),
)
