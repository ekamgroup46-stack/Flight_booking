import { appConfig } from '@/config/app.config'
import { http } from '@/lib/api/http'
import { mockResponse } from '@/lib/api/mock'
import { randomDigits } from '@/lib/random'

export interface SupportTicketInput {
  name: string
  email: string
  topic: string
  bookingId?: string
  message: string
}

export interface SupportTicket {
  ticketId: string
  responseWithin: string
}

export const supportApi = {
  createTicket(input: SupportTicketInput): Promise<SupportTicket> {
    if (appConfig.api.useMocks)
      return mockResponse(() => ({ ticketId: `SR-${randomDigits(7)}`, responseWithin: input.bookingId ? '30 minutes' : '2 hours' }), { latency: [700, 1200] })
    return http.post('/support/tickets', input)
  },
  /** "Fare alerts, once a week" at the foot of every page. */
  subscribeToFareAlerts(email: string): Promise<void> {
    if (appConfig.api.useMocks) return mockResponse(() => undefined, { latency: [200, 400], failureRate: 0 })
    return http.post('/fare-alert-emails', { email })
  },
  /** Proof of what a visitor allowed in the cookie banner, and when. */
  recordCookieChoice(choice: { visitorId: string; analytics: boolean; ads: boolean }): Promise<void> {
    if (appConfig.api.useMocks) return Promise.resolve()
    return http.post('/cookie-choices', choice)
  },
}
