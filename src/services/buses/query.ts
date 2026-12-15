import { appConfig } from '@/config/app.config'
import { addDays, isValidISODate, todayISO } from '@/lib/dates'
import { findCity } from '@/services/locations/api'
import { BUS_KIND_LABEL, type BusKind, type BusSearchParams } from './types'

export const defaultBusSearch = (): BusSearchParams => ({ from: 'bengaluru', to: 'goa', date: addDays(todayISO(), 1) })

export function busSearchToQuery(p: BusSearchParams): Record<string, string> {
  const q: Record<string, string> = { from: p.from, to: p.to, date: p.date }
  if (p.seats && p.seats > 1) q.seats = String(p.seats)
  if (p.type) q.type = p.type
  if (p.ac) q.ac = '1'
  if (p.sleeper) q.sleeper = '1'
  return q
}

export function validateBusSearch(p: BusSearchParams): string | null {
  if (!findCity(p.from) || !findCity(p.to)) return 'Choose valid cities.'
  if (p.from === p.to) return 'Origin and destination can’t be the same.'
  if (!isValidISODate(p.date) || p.date < todayISO()) return 'Pick a travel date from today onwards.'
  const max = appConfig.booking.maxBusSeats
  if (p.seats !== undefined && (!Number.isInteger(p.seats) || p.seats < 1 || p.seats > max)) return `Book 1–${max} seats at a time.`
  if (p.sleeper && p.type === 'seater') return 'Sleeper only can’t be combined with seater buses.'
  return null
}

export function parseBusSearch(sp: URLSearchParams): BusSearchParams | null {
  const type = sp.get('type')
  const p: BusSearchParams = {
    from: sp.get('from') ?? '',
    to: sp.get('to') ?? '',
    date: sp.get('date') ?? '',
    seats: sp.has('seats') ? Number(sp.get('seats')) : undefined,
    type: type && type in BUS_KIND_LABEL ? (type as BusKind) : undefined,
    ac: sp.get('ac') === '1' || undefined,
    sleeper: sp.get('sleeper') === '1' || undefined,
  }
  return validateBusSearch(p) ? null : p
}
