import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, Spinner } from '@/components/ui/Feedback'
import { ROUTES } from '@/config/routes'
import { useDocumentTitle } from '@/hooks'
import { getErrorMessage } from '@/lib/api/errors'
import { storage } from '@/lib/storage'
import { bookingKeys } from '@/services/bookings/api'
import { PENDING_PAYMENT, paymentsApi, type PendingPayment } from '@/services/payments/api'
import { refreshAccount } from '@/store/account'
import { useCheckoutStore } from '@/store/checkout.store'
import { afterBooking } from './afterBooking'

/**
 * Where Cashfree sends the traveller back when its window couldn't open over the page (in-app browsers):
 * /payment?order_id=… asks the backend to finish the order and goes on to what was paid for.
 */
export default function PaymentReturnPage() {
  useDocumentTitle('Payment')
  const [params] = useSearchParams()
  const orderId = params.get('order_id') ?? ''
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(orderId ? null : 'This payment link is incomplete.')

  useEffect(() => {
    if (!orderId) return
    let gone = false
    const pending = storage.get<PendingPayment>(PENDING_PAYMENT, 'session')
    paymentsApi
      .complete(orderId)
      .then((done) => {
        if (gone) return
        storage.remove(PENDING_PAYMENT, 'session')
        if (done.booking) {
          qc.setQueryData(bookingKeys.detail(done.booking.id), done.booking)
          void qc.invalidateQueries({ queryKey: bookingKeys.all })
          if (pending?.purpose === 'date-change') return navigate(ROUTES.bookings, { replace: true })
          afterBooking(done.booking, { saveTravellers: true })
          useCheckoutStore.getState().clear()
          return navigate(ROUTES.confirmation(done.booking.id), { replace: true })
        }
        void refreshAccount()
        navigate(pending?.purpose === 'fare-lock' ? ROUTES.fareLocks : ROUTES.wallet, { replace: true })
      })
      .catch((e: unknown) => !gone && setError(getErrorMessage(e)))
    return () => {
      gone = true
    }
  }, [orderId, navigate, qc])

  return (
    <div className="container" style={{ paddingTop: 72, paddingBottom: 72 }}>
      {error ? (
        <EmptyState
          title="The payment didn’t finish"
          body={error}
          action={
            <ButtonLink to={useCheckoutStore.getState().draft ? ROUTES.checkout : ROUTES.bookings} variant="accent">
              {useCheckoutStore.getState().draft ? 'Back to checkout' : 'Go to My Bookings'}
            </ButtonLink>
          }
        />
      ) : (
        <div style={{ display: 'grid', placeItems: 'center', gap: 16, textAlign: 'center' }}>
          <Spinner size={28} label="Confirming your payment" />
          <p>Confirming your payment with the bank…</p>
        </div>
      )}
    </div>
  )
}
