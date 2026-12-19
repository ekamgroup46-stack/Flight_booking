/**
 * Centralised application configuration.
 * Everything environment-specific is read here once, so the rest of the app
 * never touches `import.meta.env` directly.
 *
 * NOTE: Brand contact details below are placeholders for this design phase.
 */

import { CONTACT } from './contact'

const env = import.meta.env

function parseLatency(value: string | undefined): [number, number] {
  const [min, max] = (value ?? '350,900').split(',').map((n) => Number(n.trim()))
  const lo = Number.isFinite(min) ? Math.max(0, min) : 350
  const hi = Number.isFinite(max) ? Math.max(lo, max) : 900
  return [lo, hi]
}

export const appConfig = {
  brand: {
    name: 'Ekam',
    legalName: 'Ekam Groups Travel Pvt. Ltd.',
    devanagari: 'एकम्',
    meaning: 'one',
    tagline: 'Every way to go, one place to book it.',
    support: {
      phone: CONTACT.phone,
      phoneHref: CONTACT.phoneHref,
      email: CONTACT.email,
      whatsapp: CONTACT.phone,
      hours: '24 × 7, every day of the year',
    },
    businessEmail: CONTACT.email,
    pressEmail: CONTACT.email,
    /** The registered office, on one line. */
    address: CONTACT.registeredOffice.lines.join(', '),
    /** The corporate office, on one line. */
    officeAddress: CONTACT.corporateOffice.lines.join(', '),
    /** Company registration shown in the footer (Google Ads and Indian e-commerce rules expect a verifiable
     *  business identity). Empty values are not shown. Fill these with the real numbers before launch. */
    cin: '',
    gstin: '',
    /** Grievance Officer (IT Rules 2021, Consumer Protection (E-Commerce) Rules 2020, DPDP Act 2023): a named
     *  person, published in the privacy policy. Replace the placeholder name before launch. */
    grievanceOfficer: { name: 'Grievance Officer', email: CONTACT.email },
    /** Social profiles: only links to a real profile (a path after the domain) are shown in the footer. */
    socials: [
      { label: 'Instagram', href: 'https://instagram.com/' },
      { label: 'X / Twitter', href: 'https://x.com/' },
      { label: 'LinkedIn', href: 'https://linkedin.com/' },
      { label: 'YouTube', href: 'https://youtube.com/' },
    ],
  },

  /**
   * Google tag (Google Ads conversions / Analytics), loaded only when an ID is set, always behind Consent Mode
   * v2 (src/lib/gtag.ts): nothing is stored until the visitor accepts in the cookie banner.
   */
  ads: {
    /** e.g. AW-123456789 (Google Ads) or G-XXXXXXX (GA4). Empty = no Google tag at all. */
    googleTagId: env.VITE_GOOGLE_TAG_ID ?? '',
    /** Google Ads purchase conversion, as its send_to value: AW-123456789/AbCdEfGhIj. Empty = not sent. */
    purchaseConversion: env.VITE_GOOGLE_ADS_CONVERSION ?? '',
  },

  locale: 'en-IN',
  currency: 'INR',
  timeZone: 'Asia/Kolkata',

  api: {
    baseUrl: env.VITE_API_BASE_URL ?? '/api',
    /** When true, every service module resolves from local mock data. */
    useMocks: (env.VITE_USE_MOCKS ?? 'true') !== 'false',
    timeoutMs: 15_000,
  },

  payments: {
    /** 'cashfree' once the backend takes payments through Cashfree: checkout then leaves card, UPI and bank details to
     *  Cashfree's window. Empty: the details are asked here (demo mode, simulated payments). */
    gateway: env.VITE_PAYMENT_GATEWAY ?? '',
  },

  auth: {
    /** "Continue with Google" (Google Identity Services): the OAuth web client ID. Empty = no Google button. */
    googleClientId: env.VITE_GOOGLE_CLIENT_ID ?? '',
  },

  mock: {
    latency: parseLatency(env.VITE_MOCK_LATENCY),
    failureRate: Math.min(1, Math.max(0, Number(env.VITE_MOCK_FAILURE_RATE ?? 0) || 0)),
  },

  booking: {
    /** Minutes a fare is held while the traveller completes checkout. */
    holdMinutes: 15,
    maxPassengers: 9,
    maxBusSeats: 6,
    /** Ekam's pricing promise: no convenience fee. */
    convenienceFee: 0,
    /** Flights: hold today's fare for a fee that comes off the price when you book. */
    fareLock: { fee: 299, hours: 24 },
    /** Smallest amount that can be split into card EMIs. */
    emiMinAmount: 3000,
    /** Pay later: spending limit and days to pay. */
    payLater: { limit: 15_000, days: 15 },
    /** Free change of travel date up to this many hours before departure (the fare difference still applies). */
    rescheduleCutoffHours: 4,
  },

  /** Ekam Cash and reward points (Wallet page). */
  rewards: {
    cashbackPct: 2,
    cashbackCap: 300,
    /** Points earned per ₹100 paid; each point is worth `pointValue` rupees when redeemed. */
    pointsPer100: 2,
    pointValue: 0.25,
    minRedeemPoints: 200,
    /** Refer & earn: Ekam Cash for you and for your friend after their first trip. */
    referralBonus: 200,
  },

  search: {
    /** How far ahead (days) travellers can book. */
    maxAdvanceDays: 330,
    /** Most flights in one multi-city search (the first flight included). */
    maxMultiCityFlights: 5,
    /** Days in the nearby-dates strip on results pages (it scrolls sideways, with ‹ › buttons). */
    dateStripDays: 30,
  },
} as const

export type AppConfig = typeof appConfig
