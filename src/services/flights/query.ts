import { appConfig } from '@/config/app.config'
import { addDays, isValidISODate, todayISO } from '@/lib/dates'
import { findAirport } from '@/services/locations/api'
import type { CabinClass, FlightSearchParams, SpecialFare, TripLeg, TripType } from './types'

const CABINS: CabinClass[] = ['economy', 'premium', 'business', 'first']
const FARES: SpecialFare[] = ['regular', 'student', 'senior', 'armed']
const TRIPS: TripType[] = ['oneway', 'round', 'multi']

export function defaultFlightSearch(): FlightSearchParams {
  return {
    trip: 'oneway',
    from: 'DEL',
    to: 'BOM',
    depart: addDays(todayISO(), 7),
    adults: 1,
    children: 0,
    infants: 0,
    cabin: 'economy',
    fare: 'regular',
  }
}

/** Every flight of the trip in order: the first one, then any multi-city legs. */
export function tripFlights(p: FlightSearchParams): TripLeg[] {
  return [{ from: p.from, to: p.to, depart: p.depart }, ...(p.trip === 'multi' ? (p.legs ?? []) : [])]
}

/** A new multi-city leg that carries on from the last flight, two days later. */
export function nextLeg(p: FlightSearchParams): TripLeg {
  const last = tripFlights(p).at(-1)!
  return { from: last.to, to: '', depart: addDays(last.depart, 2) }
}

/** Multi-city legs are kept in date order: a leg never leaves before the one before it. */
export function cascadeLegDates(p: FlightSearchParams): FlightSearchParams {
  if (!p.legs?.length) return p
  let prev = p.depart
  const legs = p.legs.map((l) => {
    const leg = isValidISODate(l.depart) && l.depart >= prev ? l : { ...l, depart: prev }
    prev = leg.depart
    return leg
  })
  return { ...p, legs }
}

/** The search for one flight of a multi-city trip, as a plain one-way search. */
export function legSearch(p: FlightSearchParams, index: number): FlightSearchParams {
  const leg = tripFlights(p)[index] ?? tripFlights(p)[0]
  return { ...p, trip: 'oneway', ...leg, ret: undefined, legs: undefined }
}

/** Moves one flight of a multi-city trip to a new date (later legs follow if needed). */
export function withLegDate(p: FlightSearchParams, index: number, date: string): FlightSearchParams {
  if (index === 0) return cascadeLegDates({ ...p, depart: date })
  return cascadeLegDates({ ...p, legs: p.legs?.map((l, i) => (i === index - 1 ? { ...l, depart: date } : l)) })
}

export function flightSearchToQuery(p: FlightSearchParams): Record<string, string> {
  const q: Record<string, string> = {
    trip: p.trip,
    from: p.from,
    to: p.to,
    depart: p.depart,
    adults: String(p.adults),
    cabin: p.cabin,
  }
  if (p.trip === 'round' && p.ret) q.ret = p.ret
  // legs=BOM_GOI_2026-12-24,GOI_DEL_2026-12-28
  if (p.trip === 'multi' && p.legs?.length) q.legs = p.legs.map((l) => `${l.from}_${l.to}_${l.depart}`).join(',')
  if (p.children) q.children = String(p.children)
  if (p.infants) q.infants = String(p.infants)
  if (p.fare !== 'regular') q.fare = p.fare
  if (p.nonstop) q.nonstop = '1'
  if (p.nearby) q.nearby = '1'
  if (p.flex) q.flex = '1'
  return q
}

const int = (v: string | null, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 ? n : fallback
}

function parseLegs(raw: string | null): TripLeg[] | undefined {
  if (!raw) return undefined
  return raw.split(',').map((part) => {
    const [from = '', to = '', depart = ''] = part.split('_')
    return { from: from.toUpperCase(), to: to.toUpperCase(), depart }
  })
}

export function validateFlightSearch(p: FlightSearchParams): string | null {
  const multi = p.trip === 'multi'
  const first = multi ? 'Flight 1: ' : ''
  if (!findAirport(p.from) || !findAirport(p.to)) return `${first}Choose valid airports.`
  if (p.from === p.to) return `${first}Origin and destination can’t be the same.`
  if (!isValidISODate(p.depart) || p.depart < todayISO()) return `${first}Pick a departure date from today onwards.`
  if (p.trip === 'round' && (!p.ret || !isValidISODate(p.ret) || p.ret < p.depart)) return 'Return must be on or after departure.'
  if (multi) {
    const max = appConfig.search.maxMultiCityFlights
    if (!p.legs?.length) return 'Add at least one more flight for a multi-city trip.'
    if (p.legs.length + 1 > max) return `Up to ${max} flights in one multi-city search.`
    const last = addDays(todayISO(), appConfig.search.maxAdvanceDays)
    let prev = p.depart
    for (const [i, leg] of p.legs.entries()) {
      const n = i + 2
      if (!findAirport(leg.from) || !findAirport(leg.to)) return `Flight ${n}: choose where it leaves from and where it goes.`
      if (leg.from === leg.to) return `Flight ${n}: origin and destination can’t be the same.`
      if (!isValidISODate(leg.depart) || leg.depart < prev) return `Flight ${n}: pick a date on or after flight ${n - 1}.`
      if (leg.depart > last) return `Flight ${n}: bookings open ${appConfig.search.maxAdvanceDays} days ahead.`
      prev = leg.depart
    }
  }
  if (p.adults < 1) return 'At least one adult is required.'
  if (p.adults + p.children > appConfig.booking.maxPassengers) return `Up to ${appConfig.booking.maxPassengers} travellers per booking.`
  if (p.infants > p.adults) return 'Each infant must travel with an adult.'
  return null
}

/** Returns parsed params, or null when the URL doesn't describe a valid search. */
export function parseFlightSearch(sp: URLSearchParams): FlightSearchParams | null {
  const tripRaw = sp.get('trip') as TripType
  const trip: TripType = TRIPS.includes(tripRaw) ? tripRaw : 'oneway'
  const cabin = sp.get('cabin') as CabinClass
  const fare = sp.get('fare') as SpecialFare
  const params: FlightSearchParams = {
    trip,
    from: (sp.get('from') ?? '').toUpperCase(),
    to: (sp.get('to') ?? '').toUpperCase(),
    depart: sp.get('depart') ?? '',
    ret: trip === 'round' ? (sp.get('ret') ?? undefined) : undefined,
    legs: trip === 'multi' ? parseLegs(sp.get('legs')) : undefined,
    adults: int(sp.get('adults'), 1),
    children: int(sp.get('children'), 0),
    infants: int(sp.get('infants'), 0),
    cabin: CABINS.includes(cabin) ? cabin : 'economy',
    fare: FARES.includes(fare) ? fare : 'regular',
    nonstop: sp.get('nonstop') === '1' ? true : undefined,
    nearby: sp.get('nearby') === '1' ? true : undefined,
    flex: sp.get('flex') === '1' ? true : undefined,
  }
  return validateFlightSearch(params) ? null : params
}
