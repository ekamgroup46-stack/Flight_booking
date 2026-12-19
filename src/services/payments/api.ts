import { ApiError } from '@/lib/api/errors'
import { http } from '@/lib/api/http'
import { storage } from '@/lib/storage'
import type { AccountSnapshot } from '@/services/account/api'
import type { Booking, BookingRequest } from '@/services/bookings/types'

/**
 * Paying with the backend (backend/README.md, "Payments with Cashfree"): an order first, then Cashfree's own window
 * when there is something to pay, then "complete", which makes the booking (or the change, lock or top-up) once the
 * order is paid. With simulated payments there is no window. Demo mode never comes here.
 */
export type OrderRequest =
  | { purpose: 'booking'; booking: BookingRequest }
  | { purpose: 'date-change'; bookingId: string; date: string }
  | { purpose: 'fare-lock'; lock: { source: unknown; label: string; fareName: string }; method?: string; phone?: string }
  | { purpose: 'top-up'; amount: number; method?: string; phone?: string }

export interface PaymentDone {
  status: 'done'
  booking?: Booking
  account?: AccountSnapshot
}
interface PaymentDue {
  status: 'pay'
  orderId: string
  amount: number
  gateway: 'cashfree' | 'simulated'
  mode: 'sandbox' | 'production'
  paymentSessionId: string
}

/** Kept while Cashfree's window is open, for /payment when Cashfree sends the traveller back to the site instead. */
export const PENDING_PAYMENT = 'ekam.payment'
export interface PendingPayment {
  orderId: string
  purpose: OrderRequest['purpose']
}

/** True when the backend in use predates payment orders: the caller then pays the old way, at once. */
export const isOrdersMissing = (e: unknown) => e instanceof ApiError && e.status === 404 && /^Route /.test(e.message)

interface CashfreeCheckout {
  checkout(options: { paymentSessionId: string; redirectTarget: '_modal' | '_self' }): Promise<{ error?: { message?: string }; redirect?: boolean; paymentDetails?: unknown }>
}
declare global {
  interface Window {
    Cashfree?: (options: { mode: 'sandbox' | 'production' }) => CashfreeCheckout
  }
}

let sdk: Promise<NonNullable<Window['Cashfree']>> | null = null
function loadCashfree() {
  if (window.Cashfree) return Promise.resolve(window.Cashfree)
  sdk ??= new Promise<NonNullable<Window['Cashfree']>>((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: 'https://sdk.cashfree.com/js/v3/cashfree.js', async: true })
    script.onload = () => (window.Cashfree ? resolve(window.Cashfree) : reject(new Error('no Cashfree')))
    script.onerror = () => reject(new Error('Cashfree did not load'))
    document.head.append(script)
  }).catch(() => {
    sdk = null
    throw new ApiError('The payment window couldn’t open. Check your connection and try again.', 0, 'GATEWAY_UNAVAILABLE')
  })
  return sdk
}

export const paymentsApi = {
  /** Asks the backend whether the order is paid, and makes what it was for. Safe to ask again: same answer. */
  complete: (orderId: string) => http.post<PaymentDone>(`/payments/orders/${encodeURIComponent(orderId)}/complete`),

  /** The whole payment: order, Cashfree's window if needed, complete. Resolves once it is done; throws otherwise. */
  async pay(request: OrderRequest): Promise<PaymentDone> {
    let order: PaymentDone | PaymentDue
    try {
      order = await http.post<PaymentDone | PaymentDue>('/payments/orders', request)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PHONE_REQUIRED')
        throw new ApiError('Payments need a mobile number. Add yours under Account → Login & security, then try again.', e.status, e.code, e.details)
      throw e
    }
    if (order.status === 'done') return order
    if (order.gateway === 'cashfree') {
      const Cashfree = await loadCashfree()
      storage.set(PENDING_PAYMENT, { orderId: order.orderId, purpose: request.purpose } satisfies PendingPayment, 'session')
      // closing the window without paying resolves too: "complete" then says so
      const result = await Cashfree({ mode: order.mode }).checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: '_modal' })
      // on its way to Cashfree's own page: /payment finishes it when the traveller comes back
      if (result?.redirect) return new Promise<never>(() => {})
      storage.remove(PENDING_PAYMENT, 'session')
    }
    return paymentsApi.complete(order.orderId)
  },
}
