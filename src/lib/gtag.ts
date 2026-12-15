/**
 * Google tag (Google Ads conversions, Analytics) behind Consent Mode v2.
 *
 * - Consent defaults to "denied" for analytics and every advertising signal, before any Google script loads.
 *   The visitor's choice in the cookie banner (store/consent.store.ts) updates it. With consent denied,
 *   Google tags send only cookieless pings: this is what Google's EU user consent policy and
 *   India's DPDP Act 2023 expect.
 * - gtag.js is loaded only when appConfig.ads.googleTagId is set (VITE_GOOGLE_TAG_ID); otherwise every call
 *   here is a no-op beyond queueing into window.dataLayer.
 */
import { appConfig } from '@/config/app.config'

export interface ConsentChoice {
  /** Analytics cookies: measure how the site is used. */
  analytics: boolean
  /** Advertising cookies: Google Ads conversion measurement and remarketing. */
  ads: boolean
}

declare global {
  interface Window {
    dataLayer: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

const tagId = appConfig.ads.googleTagId
let started = false

/** The standard gtag shim: gtag.js reads the Arguments object itself, so it is pushed as-is (not copied). */
const gtag: (...args: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments)
}

const consentFields = (c: ConsentChoice) => ({
  analytics_storage: c.analytics ? 'granted' : 'denied',
  ad_storage: c.ads ? 'granted' : 'denied',
  ad_user_data: c.ads ? 'granted' : 'denied',
  ad_personalization: c.ads ? 'granted' : 'denied',
})

/** Call once at start-up, before the app renders, with the visitor's saved choice (null if none yet). */
export function initGoogleTag(saved: ConsentChoice | null) {
  if (started || typeof window === 'undefined') return
  started = true
  window.dataLayer = window.dataLayer || []
  window.gtag = gtag
  gtag('consent', 'default', {
    ...consentFields({ analytics: false, ads: false }),
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500,
  })
  // with ad storage denied, strip ad click identifiers from requests
  gtag('set', 'ads_data_redaction', true)
  if (saved) gtag('consent', 'update', consentFields(saved))
  if (!tagId) return
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`
  document.head.appendChild(script)
  gtag('js', new Date())
  // page views are sent by trackPageView on every route change (this is a single-page app)
  gtag('config', tagId, { send_page_view: false })
}

/** The visitor accepted, rejected or changed their cookie choice. */
export function updateConsent(choice: ConsentChoice) {
  if (started) gtag('consent', 'update', consentFields(choice))
}

/** A route change in the single-page app. */
export function trackPageView() {
  if (!started || !tagId) return
  gtag('event', 'page_view', { page_location: window.location.href, page_title: document.title })
}

/** A confirmed booking: the Google Ads purchase conversion (Consent Mode decides what may be stored). */
export function trackPurchase(booking: { id: string; total: number; currency?: string }) {
  const sendTo = appConfig.ads.purchaseConversion
  if (!started || !tagId || !sendTo) return
  gtag('event', 'conversion', {
    send_to: sendTo,
    value: booking.total,
    currency: booking.currency ?? appConfig.currency,
    transaction_id: booking.id,
  })
}
