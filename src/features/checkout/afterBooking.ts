import { ROUTES } from '@/config/routes'
import { SERVICES } from '@/config/services'
import { formatDate, formatMoney } from '@/lib/format'
import { trackPurchase } from '@/lib/gtag'
import type { Booking } from '@/services/bookings/types'
import { isDemo, refreshAccount } from '@/store/account'
import { useFareLocksStore } from '@/store/fareLocks.store'
import { notify } from '@/store/notifications.store'
import { useTravellersStore } from '@/store/travellers.store'
import { cashbackFor, pointsFor, useWalletStore } from '@/store/wallet.store'
import { payLaterDue } from './PaymentStep'

/**
 * What follows a confirmed booking: wallet debit and cashback, reward points, saving the travellers, closing a
 * fare lock and a notice in the bell. A backend does all of that together with the booking, so here the site
 * only loads the result; in demo mode it happens on this device.
 */
export function afterBooking(booking: Booking, { saveTravellers }: { saveTravellers: boolean }) {
  trackPurchase({ id: booking.id, total: booking.pricing.total })
  if (!isDemo) {
    void refreshAccount()
    return
  }

  const wallet = useWalletStore.getState()
  const paid = booking.pricing.total
  const title = booking.item.title
  if (booking.payment.method === 'wallet') wallet.record('payment', `Paid · ${title}`, -paid)
  const cashback = cashbackFor(paid)
  if (cashback > 0) wallet.record('cashback', `Cashback · ${title}`, cashback)
  const points = pointsFor(paid)
  if (points) wallet.addPoints(points)

  if (saveTravellers && booking.item.details === 'passengers') void useTravellersStore.getState().saveMany(booking.travellers)

  const lockId = booking.item.meta['Fare lock']
  if (lockId) useFareLocksStore.getState().markUsed(lockId)

  notify({
    kind: 'booking',
    title: `${SERVICES[booking.service].label} booked · ${title}`,
    body: `${booking.reference.label} ${booking.reference.value}. ${cashback ? `${formatMoney(cashback)} cashback is in your wallet.` : ''}`.trim(),
    href: ROUTES.confirmation(booking.id),
  })
  if (booking.payment.method === 'paylater')
    notify({ kind: 'wallet', title: `Pay ${formatMoney(paid)} by ${formatDate(payLaterDue(), 'medium')}`, body: `Pay-later bill for ${title}. No interest if you pay on time.`, href: ROUTES.wallet })
}
