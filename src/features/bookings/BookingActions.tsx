import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BellPlus, Bus, CalendarSync, CarFront, Clock4, MapPin, Navigation, Phone, PlaneTakeoff, Play, Square, Star, UtensilsCrossed } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Display'
import { Field, Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Overlay'
import { ROUTES, withQuery } from '@/config/routes'
import { useNow } from '@/hooks'
import { getErrorMessage } from '@/lib/api/errors'
import { addDays, dateOf, timeOf, todayISO } from '@/lib/dates'
import { buildIcs, downloadFile } from '@/lib/files'
import { formatDate, formatDuration, formatMoney } from '@/lib/format'
import { bookingTab, useCheckIn, useReschedule, useRescheduleQuote } from '@/services/bookings/api'
import { CHECKIN_CLOSES_MIN, CHECKIN_OPENS_HOURS, checkinState, driverFor, tripProgress } from '@/services/bookings/trip'
import type { Booking } from '@/services/bookings/types'
import { notify, notifyOrRefresh } from '@/store/notifications.store'
import { toast } from '@/store/toast.store'
import s from './MyBookings.module.css'

/** Day-of-travel tools under a booking's ticket: check-in, date change, tracking, driver, invoice. */
export function BookingActions({ booking }: { booking: Booking }) {
  const upcoming = bookingTab(booking) === 'upcoming'
  const [tracking, setTracking] = useState(false)
  const [rescheduling, setRescheduling] = useState(false)
  return (
    <div className={s.actions}>
      {upcoming && booking.service === 'flights' && <CheckinCard booking={booking} />}
      {upcoming && booking.service === 'cabs' && <DriverCard booking={booking} />}
      <div className={s.actionRow}>
        {upcoming && booking.service === 'flights' && (
          <Button size="sm" variant="secondary" iconLeft={<CalendarSync />} onClick={() => setRescheduling(true)} disabled={!!booking.checkedIn}>
            Change date
          </Button>
        )}
        {upcoming && (booking.service === 'buses' || booking.service === 'cabs') && (
          <Button size="sm" variant="secondary" iconLeft={<Navigation />} onClick={() => setTracking(true)}>
            {booking.service === 'buses' ? 'Track bus' : 'Track ride'}
          </Button>
        )}
        {upcoming && booking.service === 'trains' && (
          <>
            <Link className={s.actionLink} to={withQuery(ROUTES.trains, { pnr: booking.reference.value }) + '#food'}>
              <UtensilsCrossed /> Order food on the train
            </Link>
            <Link className={s.actionLink} to={withQuery(ROUTES.trains, { train: booking.item.segments[0]?.reference.split(' ')[0] }) + '#coach'}>
              <Bus /> Coach position
            </Link>
          </>
        )}
      </div>
      {booking.changes?.length ? (
        <p className={s.changeNote}>
          <CalendarSync aria-hidden /> Date changed {booking.changes.map((c) => `${formatDate(c.fromDate, 'short')} → ${formatDate(c.toDate, 'short')}`).join(', ')}
        </p>
      ) : null}
      {rescheduling && <RescheduleDialog booking={booking} onClose={() => setRescheduling(false)} />}
      {tracking && <TrackDialog booking={booking} onClose={() => setTracking(false)} />}
    </div>
  )
}

/** Flights: web check-in, open from 48 hours to 60 minutes before departure. */
function CheckinCard({ booking }: { booking: Booking }) {
  useNow(60_000)
  const st = checkinState(booking)
  const checkIn = useCheckIn()
  const remind = () => {
    const opensAt = st.state === 'soon' ? st.opensAt : booking.item.start
    downloadFile(
      `ekam-checkin-${booking.id}.ics`,
      buildIcs({
        uid: `checkin-${booking.id}`,
        title: `Web check-in opens: ${booking.item.title}`,
        start: opensAt,
        end: opensAt,
        description: `${booking.reference.label} ${booking.reference.value}. Check in on Ekam → My bookings.`,
        alarmMinutes: 0,
      }),
      'text/calendar',
    )
    notify({ kind: 'checkin', title: `Check-in reminder set · ${booking.item.title}`, body: `Web check-in opens ${formatDate(dateOf(opensAt), 'medium')} at ${timeOf(opensAt)}.`, href: withQuery(ROUTES.bookings, { tab: 'upcoming' }), key: `checkin-remind:${booking.id}` })
    toast.success('Reminder added', 'Open the downloaded file to add it to your calendar.')
  }
  return (
    <div className={s.checkin}>
      <PlaneTakeoff aria-hidden />
      <div>
        <strong>Web check-in</strong>
        {st.state === 'soon' && (
          <span>
            Opens {formatDate(dateOf(st.opensAt), 'medium')} at {timeOf(st.opensAt)} ({CHECKIN_OPENS_HOURS} hours before departure).
          </span>
        )}
        {st.state === 'open' && <span>Open now · closes at {timeOf(st.closesAt)} ({CHECKIN_CLOSES_MIN} min before departure).</span>}
        {st.state === 'closed' && <span>Closed online. Check in at the airline counter.</span>}
        {st.state === 'done' && (
          <span>
            Checked in · seats{' '}
            {booking.travellers
              .filter((t) => t.seat)
              .map((t) => t.seat)
              .join(', ')}
            . Your boarding pass is the ticket above (print it or show it on your phone).
          </span>
        )}
      </div>
      {st.state === 'soon' && (
        <Button size="sm" variant="secondary" iconLeft={<BellPlus />} onClick={remind}>
          Remind me
        </Button>
      )}
      {st.state === 'open' && (
        <Button
          size="sm"
          variant="accent"
          loading={checkIn.isPending}
          onClick={() =>
            checkIn.mutate(booking.id, {
              onSuccess: () => toast.success('You’re checked in', 'Seats are confirmed. Have a good flight!'),
              onError: (e) => toast.error('Check-in failed', getErrorMessage(e)),
            })
          }
        >
          Check in now
        </Button>
      )}
      {st.state === 'done' && <Badge tone="ok">Done</Badge>}
    </div>
  )
}

/** Flights: move the trip to another date (same flights; change fee plus any higher fare). */
function RescheduleDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const [date, setDate] = useState<string | null>(null)
  const quote = useRescheduleQuote(booking.id, date)
  const reschedule = useReschedule()
  const q = quote.data
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      tone="flights"
      title="Change travel date"
      description={`${booking.item.title} · now ${formatDate(dateOf(booking.item.start), 'medium')}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep date
          </Button>
          <Button
            variant="accent"
            disabled={!q?.allowed}
            loading={reschedule.isPending}
            onClick={() =>
              reschedule.mutate(
                { id: booking.id, date: date! },
                {
                  onSuccess: (b) => {
                    toast.success('Date changed', `${b.item.title} now flies on ${formatDate(dateOf(b.item.start), 'medium')}.`)
                    notifyOrRefresh({ kind: 'booking', title: `Date changed · ${b.item.title}`, body: `New date ${formatDate(dateOf(b.item.start), 'medium')}.${q?.toPay ? ` Paid ${formatMoney(q.toPay)}.` : ''}`, href: withQuery(ROUTES.bookings, { tab: 'upcoming' }) })
                    onClose()
                  },
                  onError: (e) => toast.error('Couldn’t change the date', getErrorMessage(e)),
                },
              )
            }
          >
            {q?.allowed && q.toPay ? `Pay ${formatMoney(q.toPay)} & change` : 'Change date'}
          </Button>
        </>
      }
    >
      <div className={s.reschedule}>
        <Field label="New date" htmlFor="reschedule.date">
          <Input id="reschedule.date" type="date" value={date ?? ''} min={addDays(todayISO(), 1)} max={addDays(todayISO(), 330)} onChange={(e) => setDate(e.target.value || null)} />
        </Field>
        {!date ? (
          <p className={s.muted}>Same flights and times on the new date. Saver fares pay a change fee; Flexi and Super fares change free. You pay the fare difference if the new date costs more.</p>
        ) : quote.isLoading ? (
          <p className={s.muted}>Checking fares…</p>
        ) : quote.isError ? (
          <p className={s.muted}>{getErrorMessage(quote.error)}</p>
        ) : q && !q.allowed ? (
          <p className={s.muted}>{q.reason}</p>
        ) : q ? (
          <dl className={s.refund}>
            <div>
              <dt>New departure</dt>
              <dd>
                {formatDate(dateOf(q.start), 'medium')} · {timeOf(q.start)}
              </dd>
            </div>
            <div>
              <dt>Change fee</dt>
              <dd>{q.fee ? formatMoney(q.fee) : 'Free'}</dd>
            </div>
            <div>
              <dt>Fare difference</dt>
              <dd>{q.fareDifference > 0 ? formatMoney(q.fareDifference) : q.fareDifference < 0 ? `${formatMoney(-q.fareDifference)} lower (not refunded)` : 'Same fare'}</dd>
            </div>
            <div className={s.refundTotal}>
              <dt>To pay now</dt>
              <dd>{formatMoney(q.toPay)}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </Modal>
  )
}

/** Cabs: the driver and car (mock, stable per booking) and the ride OTP. */
function DriverCard({ booking }: { booking: Booking }) {
  const d = driverFor(booking)
  return (
    <div className={s.driver}>
      <span className={s.driverAvatar} aria-hidden>
        {d.name
          .split(' ')
          .map((w) => w[0])
          .join('')}
      </span>
      <div className={s.driverMain}>
        <strong>{d.name}</strong>
        <span>
          <Star aria-hidden /> {d.rating} · {d.trips.toLocaleString('en-IN')} trips
        </span>
        <span>
          <CarFront aria-hidden /> {d.colour} {d.car} · <b className="mono">{d.plate}</b>
        </span>
      </div>
      <div className={s.driverSide}>
        <span className={s.otp}>
          Ride OTP <b className="mono">{d.otp}</b>
        </span>
        <a className={s.actionLink} href="tel:18001233526" title="Calls are connected through a masked number">
          <Phone /> Call driver
        </a>
      </div>
      <p className={s.driverNote}>Share the OTP only once you’re in the car. Driver details can change until 60 minutes before pickup.</p>
    </div>
  )
}

/**
 * Buses and cabs: live position along the route. Phase 1 has no GPS feed, so the position follows the clock
 * between departure and arrival; "Play a demo" runs the whole trip in 20 seconds.
 */
function TrackDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const now = useNow(15_000)
  const [demoStart, setDemoStart] = useState<number | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (demoStart === null) return
    const id = window.setInterval(() => setTick(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [demoStart])
  const live = tripProgress(booking, new Date(now))
  const demo = demoStart !== null ? Math.min(1, (tick - demoStart) / 20_000) : null
  const progress = demo ?? live.progress
  const totalMin = booking.item.segments.reduce((m, x) => m + x.durationMin, 0)
  const first = booking.item.segments[0]
  const last = booking.item.segments[booking.item.segments.length - 1]
  const isBus = booking.service === 'buses'
  const status =
    demo !== null
      ? demo >= 1
        ? 'Arrived (demo)'
        : `Demo · ${formatDuration(Math.round(totalMin * (1 - demo)))} to go`
      : live.finished
        ? 'Arrived'
        : live.started
          ? `On the way · ${formatDuration(live.minutesLeft)} to go`
          : `Not started · ${isBus ? 'tracking goes live 30 minutes before departure' : 'your driver shares their location 30 minutes before pickup'}`
  return (
    <Modal open onClose={onClose} size="md" tone={booking.service} title={isBus ? 'Track your bus' : 'Track your ride'} description={`${booking.item.title} · ${booking.reference.value}`}>
      <div className={s.track}>
        <p className={s.trackStatus}>
          <Clock4 aria-hidden /> {status}
        </p>
        <div className={s.trackLine} style={{ ['--p' as string]: progress }}>
          <span className={s.trackFill} />
          <span className={s.trackDot} aria-hidden>
            {isBus ? <Bus /> : <CarFront />}
          </span>
        </div>
        <div className={s.trackEnds}>
          <span>
            <MapPin aria-hidden /> <b>{first.from.name}</b>
            <em>{timeOf(first.from.at)}</em>
          </span>
          <span className={s.trackEndRight}>
            <b>{last.to.name}</b>
            <em>{timeOf(last.to.at)}</em>
          </span>
        </div>
        {first.notes.length > 0 && <p className={s.muted}>{first.notes.join(' · ')}</p>}
        <div className={s.actionRow}>
          <Button size="sm" variant="secondary" iconLeft={demo !== null && demo < 1 ? <Square /> : <Play />} onClick={() => {
            const t = Date.now()
            setTick(t)
            setDemoStart(demo !== null && demo < 1 ? null : t)
          }}>
            {demo !== null && demo < 1 ? 'Stop demo' : 'Play a demo'}
          </Button>
        </div>
        <p className={s.muted}>Prototype: the position follows the timetable, not GPS.</p>
      </div>
    </Modal>
  )
}
