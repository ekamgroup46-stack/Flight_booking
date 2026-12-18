import type { ServiceId } from '@/config/services'
import type { BusSearchParams } from '@/services/buses/types'
import type { CabSearchParams } from '@/services/cabs/types'
import type { CargoSearchParams } from '@/services/cargo/types'
import type { FareId, FlightSearchParams } from '@/services/flights/types'
import type { TrainClass, TrainSearchParams } from '@/services/trains/types'

/**
 * What the traveller picked: the search plus the ids of the chosen options. The backend rebuilds the item and
 * its price from this, so it never has to believe a price sent by the browser.
 */
export type BookingSource =
  | { service: 'flights'; params: FlightSearchParams; outbound: string; outboundFare: FareId; inbound?: string; inboundFare?: FareId }
  | { service: 'trains'; params: TrainSearchParams; train: string; cls: TrainClass }
  | { service: 'buses'; params: BusSearchParams; bus: string; seats: string[]; boarding: string; dropping: string }
  | { service: 'cabs'; params: CabSearchParams; option: string }
  | { service: 'cargo'; params: CargoSearchParams; quote: string; slot: string }

/**
 * The checkout contract. Every service module converts its own selection
 * (a flight + fare, a train class, bus seats, a cab, a cargo quote) into a
 * `CheckoutItem`, so checkout, confirmation and My Bookings stay generic.
 */

export type PriceLineKind = 'base' | 'tax' | 'fee' | 'addon' | 'discount'

export interface PriceLine {
  id: string
  label: string
  amount: number
  kind: PriceLineKind
  note?: string
}

export interface Addon {
  id: string
  label: string
  description: string
  price: number
  per: 'booking' | 'traveller'
  recommended?: boolean
}

export interface ItineraryPoint {
  code?: string
  name: string
  sub?: string
  /** Local datetime `YYYY-MM-DDTHH:MM` */
  at: string
}

export interface ItinerarySegment {
  from: ItineraryPoint
  to: ItineraryPoint
  carrier: string
  reference: string
  durationMin: number
  notes: string[]
}

export type DetailsKind = 'passengers' | 'cab' | 'cargo'

export interface PassengerRequirements {
  adults: number
  children: number
  infants: number
  /** Pre-selected seats/berths, assigned to travellers in order. */
  seats?: string[]
  berthPreference?: boolean
}

export interface CheckoutItem {
  service: ServiceId
  title: string
  subtitle: string
  start: string
  end: string
  segments: ItinerarySegment[]
  highlights: string[]
  fareLines: PriceLine[]
  addons: Addon[]
  details: DetailsKind
  passengers: PassengerRequirements
  policy: { refundable: boolean; summary: string; cancellationFeePct: number }
  couponTags: string[]
  referenceLabel: string
  /** Not confirmed yet by the operator, e.g. a train's 'WL 142' or 'RAC 28': shown in place of "Confirmed". */
  pending?: string
  /** Display-only facts, e.g. { Class: '3A', Quota: 'General' }. */
  meta: Record<string, string>
  source?: BookingSource
}

export interface Traveller {
  id: string
  type: 'adult' | 'child' | 'infant'
  firstName: string
  lastName: string
  age: string
  gender: '' | 'female' | 'male' | 'other'
  berth?: string
  seat?: string
  /** What the chosen seat cost (flights' seat map; 0 or absent = free). */
  seatFee?: number
}

export interface Contact {
  email: string
  /** National number, digits only. */
  phone: string
  /** ISO country of the phone's dialling code (config/countries); India when absent. */
  country?: string
  gstin?: string
}

export interface CabDetails {
  passengerName: string
  pickupAddress: string
  dropAddress?: string
  flightNumber?: string
  notes?: string
}

export interface CargoParty {
  name: string
  phone: string
  address: string
  pincode: string
}

export interface CargoDetails {
  sender: CargoParty
  receiver: CargoParty
  contents: string
  declaredValue: string
}

export interface DiscountRule {
  type: 'percent' | 'flat'
  value: number
  cap?: number
}

export interface AppliedCoupon {
  code: string
  title: string
  rule: DiscountRule
  minAmount: number
}

export interface PricingSummary {
  lines: PriceLine[]
  subtotal: number
  discount: number
  total: number
  couponNote?: string
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet' | 'emi' | 'paylater'

export interface Booking {
  id: string
  reference: { label: string; value: string }
  service: ServiceId
  status: 'confirmed' | 'cancelled'
  createdAt: string
  item: CheckoutItem
  travellers: Traveller[]
  contact: Contact
  cab?: CabDetails
  cargo?: CargoDetails
  addons: string[]
  coupon?: AppliedCoupon
  pricing: PricingSummary
  payment: { method: PaymentMethod; label: string; txnId: string; paidAt: string }
  cancellation?: { at: string; refundAmount: number; fee: number; status: 'processing' | 'refunded' }
  /** Flights: web check-in done (seats are then fixed on the travellers). */
  checkedIn?: { at: string }
  /** Date changes, oldest first. */
  changes?: DateChange[]
  driver?: DriverDetails
}

/** Cabs: who drives, and in which car. */
export interface DriverDetails {
  name: string
  rating: number
  trips: number
  phone: string
  car: string
  plate: string
  colour: string
  /** Shared with the driver to start the ride. */
  otp: string
}

export interface DateChange {
  at: string
  fromDate: string
  toDate: string
  fee: number
  fareDifference: number
  /** What the traveller paid for the change: the fee plus any higher fare. */
  paid: number
}

export interface RescheduleQuote {
  bookingId: string
  date: string
  /** The same flights, moved to the new date. */
  start: string
  end: string
  fee: number
  /** New fare minus the old one, for everyone travelling (a lower fare is not refunded). */
  fareDifference: number
  toPay: number
  allowed: boolean
  reason?: string
}

/** What checkout hands over; with a backend it is sent as a BookingRequest. */
export interface CreateBookingPayload {
  /** One per checkout, so pressing Pay twice can't book twice. */
  requestId: string
  item: CheckoutItem
  travellers: Traveller[]
  contact: Contact
  cab?: CabDetails
  cargo?: CargoDetails
  addons: string[]
  coupon?: AppliedCoupon
  /** The total on the Pay button. */
  expectedTotal: number
  payment: { method: PaymentMethod; label: string }
  saveTravellers?: boolean
  /** Demo hook: card numbers ending 0002 decline. */
  simulateDecline?: boolean
}

/** Body of POST /bookings: the selection instead of the item, so no price but the expected total. */
export interface BookingRequest {
  requestId: string
  source: BookingSource
  /** Booking from a fare lock: its price and fee apply. */
  lockId?: string
  travellers: Traveller[]
  contact: Contact
  cab?: CabDetails
  cargo?: CargoDetails
  addons: string[]
  couponCode?: string
  expectedTotal: number
  payment: { method: PaymentMethod; label: string }
  saveTravellers?: boolean
  simulateDecline?: boolean
}

/** Body of POST /checkout/reprice: the same selection at today's price, with any chosen seats. */
export interface RepriceRequest {
  source: BookingSource
  lockId?: string
  travellers: Array<Pick<Traveller, 'id' | 'type' | 'seat'>>
}

export interface CancellationQuote {
  bookingId: string
  paid: number
  fee: number
  refund: number
  cancellable: boolean
  reason?: string
}
