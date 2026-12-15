import { useLocation } from 'react-router'
import { ROUTES } from '@/config/routes'
import type { ServiceId } from '@/config/services'
import { useBooking } from '@/services/bookings/api'
import { useCheckoutStore } from '@/store/checkout.store'

/**
 * The service being booked, on the checkout and on a booking's confirmation page: those pages live outside the
 * services' own paths, so the navbar and the bottom dock use this to keep that service's chip lit there.
 */
export function useBookingService(): ServiceId | undefined {
  const { pathname } = useLocation()
  const draftService = useCheckoutStore((st) => st.draft?.item.service)
  const confirmedId = /^\/booking\/([^/]+)\/confirmed/.exec(pathname)?.[1]
  const confirmed = useBooking(confirmedId ? decodeURIComponent(confirmedId) : undefined)
  if (pathname.startsWith(ROUTES.checkout)) return draftService
  return confirmedId ? confirmed.data?.service : undefined
}
