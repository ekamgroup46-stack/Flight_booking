import type { Airport } from '@/services/locations/types'

export type CabinClass = 'economy' | 'premium' | 'business' | 'first'
export type TripType = 'oneway' | 'round' | 'multi'
export type SpecialFare = 'regular' | 'student' | 'senior' | 'armed'

/** One flight of a multi-city trip. */
export interface TripLeg {
  from: string
  to: string
  depart: string
}

export interface FlightSearchParams {
  trip: TripType
  from: string
  to: string
  depart: string
  ret?: string
  /** Multi-city only: the flights after the first one (the first is from / to / depart). */
  legs?: TripLeg[]
  adults: number
  children: number
  infants: number
  cabin: CabinClass
  fare: SpecialFare
  /** Only show non-stop flights (applied as the starting filter on the results page). */
  nonstop?: boolean
  /** One way: also search airports near the origin and destination (within NEARBY_KM), in the same list. */
  nearby?: boolean
  /** Point at the cheapest day within ±3 days of the chosen date. */
  flex?: boolean
}

export interface Airline {
  code: string
  name: string
  color: string
  tone: 'full' | 'low'
}

export interface FlightLeg {
  from: string
  to: string
  departAt: string
  arriveAt: string
  flightNo: string
  aircraft: string
  durationMin: number
}

export type FareId = 'saver' | 'flexi' | 'super'

export interface FareOption {
  id: FareId
  name: string
  price: number
  cabinBag: string
  checkinBag: string
  change: string
  cancellation: string
  refundable: boolean
  perks: string[]
}

export interface Flight {
  id: string
  airline: Airline
  legs: FlightLeg[]
  layovers: { airport: string; durationMin: number }[]
  stops: number
  departAt: string
  arriveAt: string
  durationMin: number
  /** Lowest fare per adult. */
  price: number
  fares: FareOption[]
  seatsLeft?: number
  co2Kg: number
  onTimePct: number
}

export interface FlightSearchResult {
  from: Airport
  to: Airport
  international: boolean
  outbound: Flight[]
  inbound: Flight[] | null
}

export interface FareDay {
  date: string
  price: number | null
}

export const CABIN_LABEL: Record<CabinClass, string> = {
  economy: 'Economy',
  premium: 'Premium Economy',
  business: 'Business',
  first: 'First',
}

export const SPECIAL_FARE_LABEL: Record<SpecialFare, string> = {
  regular: 'Regular',
  student: 'Student',
  senior: 'Senior citizen',
  armed: 'Armed forces',
}
