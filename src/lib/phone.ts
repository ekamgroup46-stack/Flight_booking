import { dialCountry } from '@/config/countries'
import { isIndianMobile } from './validation'

/**
 * What a mobile field keeps of what was typed or pasted: digits only, at most the country's length.
 * A pasted "+91 98450 12345" or "098450 12345" loses its dialling code / trunk 0 first.
 */
export function cleanPhone(raw: string, iso?: string): string {
  const c = dialCountry(iso)
  const max = c.digits[1]
  let d = raw.replace(/\D/g, '')
  const code = c.dial.replace(/\D/g, '')
  if (d.length > max && d.startsWith(code)) d = d.slice(code.length)
  if (d.length > max && d.startsWith('0')) d = d.slice(1)
  return d.slice(0, max)
}

/** A complete mobile number for the country (India: 10 digits starting 6–9). */
export function isMobileFor(phone: string, iso?: string): boolean {
  const c = dialCountry(iso)
  if (c.iso === 'IN') return isIndianMobile(phone)
  const n = phone.replace(/\D/g, '').length
  return n >= c.digits[0] && n <= c.digits[1]
}

/** "Enter a 10-digit mobile number", or "an 8–10-digit" one where the length varies. */
export function mobileError(iso?: string): string {
  const [min, max] = dialCountry(iso).digits
  const len = min === max ? `${min}` : `${min}–${max}`
  return `Enter ${/^8|^11|^18/.test(len) ? 'an' : 'a'} ${len}-digit mobile number`
}

/** "+91 98450 12345" for display. */
export const formatPhone = (phone: string, iso?: string) => `${dialCountry(iso).dial} ${phone}`
