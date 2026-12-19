import { setSessionExpiredHandler } from '@/lib/api/http'
import { updateNotifications } from '@/lib/push'
import { bookingKeys } from '@/services/bookings/api'
import { isDemo, refreshAccount, switchAccount } from '@/store/account'
import { useAuthStore } from '@/store/auth.store'
import { useSearchStore } from '@/store/search.store'
import { toast } from '@/store/toast.store'
import { queryClient } from './queryClient'

/** With a backend: loads the account, and starts clean whenever a different person is logged in. */
export function startLiveSession() {
  if (isDemo) return
  setSessionExpiredHandler((token) => {
    // several requests can fail at once; only the first one ends the session
    if (useAuthStore.getState().token !== token) return
    useAuthStore.setState({ user: null, token: null })
    toast.info('Please log in again', 'Your login has expired.')
  })
  useAuthStore.subscribe((now, before) => {
    if (now.token === before.token) return
    // a member's searches stay in their account, not on a computer they have left
    if (!now.token) useSearchStore.setState({ recent: {}, last: undefined })
    void queryClient.resetQueries({ queryKey: bookingKeys.all })
    void switchAccount()
    // a phone with notifications on now belongs to whoever is logged in, or to nobody
    updateNotifications(undefined, now.token).catch(() => {})
  })
  void refreshAccount()
}
