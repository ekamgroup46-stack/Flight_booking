import { FAQS } from '../content/faqs'
import { CONTACT } from './contact'

/**
 * What search engines and AI answer engines (GEO) get for each public address. Used twice: in the browser (meta
 * description, canonical, robots on every navigation, src/app/Seo.tsx) and at build time (vite.config.ts writes a
 * ready-made HTML page per address, plus sitemap.xml, robots.txt and llms.txt), because most AI crawlers don't run
 * JavaScript. Relative imports only: vite.config.ts reads this file too.
 */
export const SITE_URL = 'https://www.ekamgo.com'
export const SITE_NAME = 'Ekam'
export const DEFAULT_IMAGE = '/images/hero/home.webp'

type FaqKey = keyof typeof FAQS

/**
 * FAQs published to search engines and AI answers: true today or general travel facts. Left out until they are true
 * outside the prototype: payment certification, a 24×7 line, cab flight tracking and driver messages, cargo e-way
 * bills and a shipping API, and fare or refund promises that depend on real suppliers.
 */
const PUBLISHED_FAQS = new Set(['g1', 'g2', 'g3', 'f3', 'f4', 't1', 't2', 't3', 't4', 'b1', 'b2', 'x1', 'x2'])
export const publishedFaqs = (key?: FaqKey) => (key ? FAQS[key].filter((f) => PUBLISHED_FAQS.has(f.id)) : [])

export interface SeoPage {
  /** The whole <title>. */
  title: string
  description: string
  h1: string
  intro: string
  faqs?: FaqKey
  /** In the breadcrumb trail, after Home. */
  crumb?: string
  changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly'
  priority?: number
}

export const SEO_PAGES: Record<string, SeoPage> = {
  '/': {
    title: 'Ekam · Book flights, trains, buses, cabs & cargo in India',
    description: 'Compare and book flights, trains, buses, cabs and cargo across India in one place. Full price upfront, no convenience fee, one checkout for every way to go.',
    h1: 'Every way to go, one place to book it',
    intro: 'Ekam lets you search and book flights, trains, buses, cabs and cargo across India from one account, with the full price shown before you pay and no convenience fee.',
    faqs: 'general',
    changefreq: 'daily',
    priority: 1,
  },
  '/flights': {
    title: 'Book cheap flights in India · Domestic & international · Ekam',
    description: 'Search domestic and international flights, compare Saver, Flexi and Super Flexi fares, see baggage upfront and book with no convenience fee on Ekam.',
    h1: 'Flights',
    intro: 'Compare flights across Indian and international routes. Every fare card shows the baggage allowance, change and cancellation rules and the final price, taxes included.',
    faqs: 'flights',
    crumb: 'Flights',
    changefreq: 'daily',
    priority: 0.9,
  },
  '/trains': {
    title: 'Train ticket booking · Seat availability & PNR status · Ekam',
    description: 'Search Indian Railways trains, check seat availability (AVL, RAC, WL) and PNR status, and book train tickets across classes on Ekam.',
    h1: 'Trains',
    intro: 'Search trains between Indian stations, compare classes and availability, check PNR status and order food to your seat for booked journeys.',
    faqs: 'trains',
    crumb: 'Trains',
    changefreq: 'daily',
    priority: 0.9,
  },
  '/buses': {
    title: 'Bus ticket booking · AC sleeper & seater buses across India · Ekam',
    description: 'Book AC and non-AC sleeper and seater buses between Indian cities. Pick your seat, see boarding and dropping points and track your bus on Ekam.',
    h1: 'Buses',
    intro: 'Find intercity buses with seat maps, boarding and dropping points, amenities and ratings, and pick the exact seat or berth you want.',
    faqs: 'buses',
    crumb: 'Buses',
    changefreq: 'daily',
    priority: 0.9,
  },
  /* Cabs and cargo are hidden for now (see SERVICE_ORDER in config/services.ts)
  '/cabs': {
    title: 'Cab booking · Airport transfers, outstation & local rentals · Ekam',
    description: 'Book airport transfers, outstation one-way and round-trip cabs and hourly rentals across India, with the fare and inclusions shown before you book.',
    h1: 'Cabs',
    intro: 'Book a cab for the airport, an outstation trip or hourly rental. See the car type, what the fare includes and the driver’s details before your ride.',
    crumb: 'Cabs',
    changefreq: 'weekly',
    priority: 0.8,
  },
  '/cargo': {
    title: 'Parcel & cargo delivery across India · Instant quotes · Ekam',
    description: 'Send parcels, documents and household goods across India. Compare delivery quotes, schedule a pickup and track every shipment on Ekam.',
    h1: 'Cargo',
    intro: 'Get instant quotes to send parcels and goods between Indian cities, choose a pickup slot and follow your shipment at every scan.',
    faqs: 'cargo',
    crumb: 'Cargo',
    changefreq: 'weekly',
    priority: 0.8,
  },
  '/cargo/track': {
    title: 'Track your parcel · Ekam Cargo',
    description: 'Enter your Ekam Cargo tracking ID to see where your shipment is, every scan and the expected delivery date.',
    h1: 'Track a shipment',
    intro: 'Enter the tracking ID from your booking to see every scan, the current location and when your parcel is expected.',
    crumb: 'Track a shipment',
    changefreq: 'monthly',
    priority: 0.5,
  },
  */
  '/offers': {
    title: 'Travel offers & coupon codes · Flights, trains, buses, cabs · Ekam',
    description: 'Current Ekam coupon codes and offers on flights, trains, buses, cabs and cargo, with the minimum booking value and terms for each.',
    h1: 'Offers',
    intro: 'Coupon codes for every way to travel. Each offer lists the services it covers, the minimum booking value and its terms.',
    crumb: 'Offers',
    changefreq: 'weekly',
    priority: 0.7,
  },
  '/support': {
    title: 'Help & support · Cancellations, refunds and booking questions · Ekam',
    description: 'Answers about cancellations, refunds, date changes, baggage and payments on Ekam, and how to reach our support team.',
    h1: 'Help & support',
    intro: 'Find answers about cancelling or changing a booking, refunds and payments, or raise a request with our support team.',
    faqs: 'general',
    crumb: 'Support',
    changefreq: 'monthly',
    priority: 0.6,
  },
  '/about': {
    title: 'About Ekam · One place for every way to travel in India',
    description: 'Ekam brings flights, trains, buses, cabs and cargo together in one booking app for India, with honest prices and one account for every trip.',
    h1: 'About Ekam',
    intro: 'Ekam is an online travel agent that brings every way to travel in India into one app: one search, one account and one checkout for flights, trains, buses, cabs and cargo.',
    crumb: 'About',
    changefreq: 'yearly',
    priority: 0.5,
  },
  '/contact': {
    title: 'Contact Ekam · Customer support',
    description: 'How to reach Ekam customer support about a booking, a refund or anything else.',
    h1: 'Contact us',
    intro: 'Reach Ekam’s support team about a booking, a refund or anything else.',
    crumb: 'Contact',
    changefreq: 'yearly',
    priority: 0.4,
  },
  '/policies/booking': {
    title: 'Booking, cancellation & refund policy · Ekam',
    description: 'Ekam’s rules for bookings, cancellations, date changes and refunds across flights, trains, buses, cabs and cargo.',
    h1: 'Booking & cancellation policy',
    intro: 'How bookings, cancellations, date changes and refunds work on Ekam for each way to travel.',
    crumb: 'Booking policy',
    changefreq: 'yearly',
    priority: 0.3,
  },
  '/terms': {
    title: 'Terms of use · Ekam',
    description: 'The terms for using Ekam to search and book travel.',
    h1: 'Terms of use',
    intro: 'The terms that apply when you use Ekam to search and book travel.',
    crumb: 'Terms',
    changefreq: 'yearly',
    priority: 0.2,
  },
  '/privacy': {
    title: 'Privacy policy · Ekam',
    description: 'What personal data Ekam collects, why, how long it is kept and how to exercise your rights.',
    h1: 'Privacy policy',
    intro: 'What Ekam collects when you search and book, why, how long it is kept and how you can see, correct or delete it.',
    crumb: 'Privacy',
    changefreq: 'yearly',
    priority: 0.2,
  },
}

/** Personal or one-off pages: kept out of search results and away from crawlers. */
export const PRIVATE_PREFIXES = ['/checkout', '/payment', '/booking/', '/bookings', '/account', '/login', '/signup']
/** Search results depend on the query in the address: endless combinations, so not indexed (the service page is). */
const postal = (o: { street: string; city: string; region: string; postalCode: string }) => ({ '@type': 'PostalAddress', streetAddress: o.street, addressLocality: o.city, addressRegion: o.region, postalCode: o.postalCode, addressCountry: 'IN' })

export const RESULTS_PATHS = ['/flights/results', '/trains/results', '/buses/results', '/cabs/results', '/cargo/quotes']

export const isPrivatePath = (path: string) => PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`))
export const isIndexable = (path: string) => !isPrivatePath(path) && !RESULTS_PATHS.includes(path) && path in SEO_PAGES

/** schema.org data for a page: the organisation and site on every page, plus breadcrumbs and FAQs where they apply. */
export function structuredData(path: string): object[] {
  const page = SEO_PAGES[path]
  if (!page) return []
  const org = { '@type': 'TravelAgency', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icons/icon-512.png`, areaServed: { '@type': 'Country', name: 'India' }, telephone: CONTACT.phoneHref.slice(4), email: CONTACT.email, address: postal(CONTACT.corporateOffice) }
  const site = { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, inLanguage: 'en-IN', publisher: { '@id': `${SITE_URL}/#org` } }
  const graph: object[] = [org, site, { '@type': 'WebPage', '@id': `${SITE_URL}${path}#page`, url: `${SITE_URL}${path}`, name: page.title, description: page.description, isPartOf: { '@id': `${SITE_URL}/#site` }, inLanguage: 'en-IN' }]
  if (page.crumb) {
    const parts = path.split('/').filter(Boolean)
    const trail = [{ name: 'Home', path: '/' }, ...parts.map((_, i) => '/' + parts.slice(0, i + 1).join('/')).filter((p) => SEO_PAGES[p]).map((p) => ({ name: SEO_PAGES[p].crumb ?? SEO_PAGES[p].h1, path: p }))]
    graph.push({ '@type': 'BreadcrumbList', itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE_URL}${c.path === '/' ? '' : c.path}` })) })
  }
  const faqs = publishedFaqs(page.faqs)
  if (faqs.length) graph.push({ '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
  return graph
}

/** The canonical address of a page: always the www site, without the query (search results aren't indexed). */
export const canonicalUrl = (path: string) => `${SITE_URL}${path === '/' ? '/' : path}`
