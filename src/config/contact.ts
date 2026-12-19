/**
 * Ekam's real contact details. Plain data (no import.meta.env), so the build's search-engine pages
 * (config/seo.ts, loaded by vite.config.ts) can read them too.
 */
export const CONTACT = {
  phone: '+91 77998 46677',
  phoneHref: 'tel:+917799846677',
  email: 'support@ekamgo.com',
  /** The registered office (footer, invoices, policies). */
  registeredOffice: {
    lines: ['D.No. 2-2-15/B-61, Office No. 1', 'Tanuku, Tanuku Mandal', 'West Godavari District', 'Andhra Pradesh 534211, India'],
    street: 'D.No. 2-2-15/B-61, Office No. 1, Tanuku, Tanuku Mandal, West Godavari District',
    city: 'Tanuku',
    region: 'Andhra Pradesh',
    postalCode: '534211',
  },
  /** The corporate office (contact page, search engines). */
  corporateOffice: {
    lines: ['203, Second Floor, Manjeer Trinity Corporate', 'JNTU, Hitech City Road, KPHB Phase-3', 'Kukatpally, Hyderabad, Tirumalagiri', 'Telangana 500072, India'],
    street: '203, Second Floor, Manjeer Trinity Corporate, JNTU, Hitech City Road, KPHB Phase-3, Kukatpally, Tirumalagiri',
    city: 'Hyderabad',
    region: 'Telangana',
    postalCode: '500072',
  },
} as const
