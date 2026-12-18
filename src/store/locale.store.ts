import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { accountApi } from '@/services/account/api'
import { isMember, onAccount, saveAccount } from './account'

/** The interface language. Phase 1 translates the app shell (header, menus, dock, notifications); pages stay in English. */
export type Locale = 'en' | 'hi'

export const LOCALES: Array<{ id: Locale; label: string; native: string }> = [
  { id: 'en', label: 'English', native: 'English' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी' },
]

const applyLang = (l: Locale) => {
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'hi' ? 'hi' : 'en-IN'
}

interface LocaleState {
  locale: Locale
  setLocale: (l: Locale) => void
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: 'en',
      setLocale: (locale) => {
        applyLang(locale)
        set({ locale })
        if (isMember()) void saveAccount(() => accountApi.saveLanguage(locale))
      },
    }),
    {
      name: 'ekam.locale',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      onRehydrateStorage: () => (state) => state && applyLang(state.locale),
    },
  ),
)

// a member's own choice follows them to every device
onAccount(({ language }) => {
  if (!language || language === useLocaleStore.getState().locale) return
  applyLang(language)
  useLocaleStore.setState({ locale: language })
})
