import { CalendarClock, Luggage, ShieldCheck } from 'lucide-react'
import { ServiceHero } from '@/components/layout/ServiceHero'
import l from '../shared/landing.module.css'
import { FlightSearchForm } from './FlightSearchForm'

/** The airliner hero with the flight search. Home and the Flights page both open with it, so there is one flight search design. */
export function FlightsHero() {
  return (
    <ServiceHero
      service="flights"
      art="jet"
      aside={
        <div className={l.chips}>
          <span>
            <ShieldCheck /> No convenience fee
          </span>
          <span>
            <Luggage /> Baggage shown upfront
          </span>
          <span>
            <CalendarClock /> Free date change on Flexi
          </span>
        </div>
      }
    >
      <FlightSearchForm />
    </ServiceHero>
  )
}
