import { appConfig } from '@/config/app.config'
import { addMinutes, parseDateTime } from '@/lib/dates'
import { createRng } from '@/lib/random'
import type { Booking } from './types'

/**
 * Day-of-travel helpers shared by My Bookings and the mock API: web check-in windows, driver details and
 * live-trip progress. All of it is derived from the booking (deterministic), since phase 1 has no live feeds.
 */

/** Web check-in opens this long before departure and closes this long before. */
export const CHECKIN_OPENS_HOURS = 48
export const CHECKIN_CLOSES_MIN = 60

export type CheckinState = { state: 'soon'; opensAt: string } | { state: 'open'; closesAt: string } | { state: 'closed' } | { state: 'done'; at: string }

export function checkinState(b: Booking, now = new Date()): CheckinState {
  if (b.checkedIn) return { state: 'done', at: b.checkedIn.at }
  const opensAt = addMinutes(b.item.start, -CHECKIN_OPENS_HOURS * 60)
  const closesAt = addMinutes(b.item.start, -CHECKIN_CLOSES_MIN)
  if (now < parseDateTime(opensAt)) return { state: 'soon', opensAt }
  if (now < parseDateTime(closesAt)) return { state: 'open', closesAt }
  return { state: 'closed' }
}

/** A free seat the airline gives at check-in to someone who didn't pick one. */
export function assignedSeat(bookingId: string, travellerId: string): string {
  const rng = createRng(`seat|${bookingId}|${travellerId}`)
  return `${rng.int(8, 31)}${rng.pick(['B', 'E', 'A', 'F', 'C', 'D'])}`
}

/** Hours before departure until which the date can be changed online. */
export const rescheduleCutoff = (b: Booking) => addMinutes(b.item.start, -appConfig.booking.rescheduleCutoffHours * 60)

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

const DRIVER_NAMES = ['Ramesh Kumar', 'Suresh Yadav', 'Imran Shaikh', 'Prakash Nair', 'Gurpreet Singh', 'Venkatesh Rao', 'Anil Patil', 'Joseph D’Souza']
const COLOURS = ['White', 'Silver', 'Grey', 'Blue', 'Black']
const STATE_CODES: Record<string, string> = { BOM: 'MH', DEL: 'DL', BLR: 'KA', MAA: 'TN', HYD: 'TS', CCU: 'WB', PNQ: 'MH', GOI: 'GA' }

/** Cabs: the driver and car assigned to a booking (mock, stable per booking). */
export function driverFor(b: Booking): DriverDetails {
  const rng = createRng(`driver|${b.id}`)
  const fromCode = b.item.segments[0]?.from.code ?? ''
  const state = STATE_CODES[fromCode] ?? rng.pick(['MH', 'KA', 'DL', 'TN'])
  return {
    name: rng.pick(DRIVER_NAMES),
    rating: Math.round((4.5 + rng.next() * 0.45) * 10) / 10,
    trips: rng.int(400, 4200),
    phone: `+91 ${rng.int(70, 99)}XXX XX${rng.int(100, 999)}`,
    car: b.item.meta.Car ?? b.item.meta.Vehicle ?? b.item.title.split(' · ')[0],
    plate: `${state} ${String(rng.int(1, 50)).padStart(2, '0')} ${rng.pick(['AB', 'CD', 'EV', 'MK', 'TX'])} ${rng.int(1000, 9999)}`,
    colour: rng.pick(COLOURS),
    otp: String(rng.int(1000, 9999)),
  }
}

/** How far along the journey is (0–1) at `now`, and the minutes left. */
export function tripProgress(b: Booking, now = new Date()) {
  const start = parseDateTime(b.item.start).getTime()
  const end = parseDateTime(b.item.end).getTime()
  const t = now.getTime()
  const progress = Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start)))
  return { progress, started: t >= start, finished: t >= end, minutesLeft: Math.max(0, Math.round((end - t) / 60_000)) }
}
