import { useLocaleStore } from '@/store/locale.store'

/**
 * Shell translations, keyed by the English text. Anything without an entry falls back to English, so a page
 * can adopt `t()` string by string. Phase 1 covers the header, menus, bell and the mobile dock.
 */
const HI: Record<string, string> = {
  Flights: 'फ़्लाइट',
  Trains: 'ट्रेन',
  Buses: 'बस',
  Cabs: 'कैब',
  Cargo: 'कार्गो',
  Offers: 'ऑफ़र',
  New: 'नया',
  'Offers & deals': 'ऑफ़र और डील',
  'Track shipment': 'शिपमेंट ट्रैक करें',
  'Choose your line': 'अपनी सेवा चुनें',
  'Welcome to Ekam': 'एकम् में आपका स्वागत है',
  'Trips booked on this device': 'इस डिवाइस पर बुक की गई यात्राएँ',
  'Upcoming trips': 'आने वाली यात्राएँ',
  'Past trips': 'पिछली यात्राएँ',
  'Wallet & rewards': 'वॉलेट और रिवॉर्ड',
  'Saved travellers': 'सेव किए गए यात्री',
  'Fare locks': 'फ़ेयर लॉक',
  'Refer & earn': 'रेफ़र करें, कमाएँ',
  Notifications: 'सूचनाएँ',
  'Price alerts': 'कीमत अलर्ट',
  'Was from': 'पहले से',
  'Log out': 'लॉग आउट',
  'Log in / Sign up': 'लॉग इन / साइन अप',
  Language: 'भाषा',
  'Mark all read': 'सब पढ़ लिया',
  'See all': 'सभी देखें',
  'You’re all caught up': 'कोई नई सूचना नहीं',
  Account: 'खाता',
  'Open menu': 'मेन्यू खोलें',
  'Close menu': 'मेन्यू बंद करें',
}

export function useT() {
  const locale = useLocaleStore((s) => s.locale)
  return (en: string) => (locale === 'hi' ? (HI[en] ?? en) : en)
}
