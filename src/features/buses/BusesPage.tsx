import { Armchair, BedDouble, MapPinned, ShieldCheck, Undo2, Venus } from 'lucide-react'
import { RouteBoard } from '@/components/journeys/RouteBoard'
import { FaqSection } from '@/components/layout/FaqSection'
import { SectionHead } from '@/components/layout/Section'
import { GlassSheet } from '@/components/layout/Backdrop'
import { ServiceHero, ServicePage } from '@/components/layout/ServiceHero'
import { ButtonLink } from '@/components/ui/Button'
import { routeLink } from '@/content/journeys'
import { useDocumentTitle } from '@/hooks'
import { addDays, todayISO } from '@/lib/dates'
import l from '../shared/landing.module.css'
import { BusSearchForm } from './BusSearchForm'
import { SeatLegend } from './SeatMap'

/* Sample operators (fictional names). No ratings or review counts here: ratings are shown only on the results
   page, from completed trips, so nothing on this page states figures we can't back up. */
const OPERATORS = [
  { name: 'NightOwl Sleepers', note: 'Volvo multi-axle sleepers', routes: 'Bengaluru, Goa, Hyderabad' },
  { name: 'Greenline Electric', note: 'All-electric AC seaters', routes: 'Pune, Mumbai, Nashik' },
  { name: 'Konkan Coastliner', note: 'Coastal routes', routes: 'Mangaluru, Goa, Kochi' },
  { name: 'Kaveri Cruisers', note: 'Southern night services', routes: 'Chennai, Madurai, Coimbatore' },
  { name: 'Himalayan Roadways', note: 'Hill routes', routes: 'Manali, Shimla, Dharamshala' },
]

export default function BusesPage() {
  useDocumentTitle('Buses')
  return (
    <ServicePage service="buses">
      <ServiceHero
        service="buses"
        art="bus"
        aside={
          <div className={l.chips}>
            <span>
              <BedDouble /> Sleeper & seater seat maps
            </span>
            <span>
              <MapPinned /> Live bus tracking
            </span>
            <span>
              <Undo2 /> Free cancellation on most buses
            </span>
          </div>
        }
      >
        <BusSearchForm />
      </ServiceHero>
      <GlassSheet>

      <section className={`${l.section} ${l.first}`}>
        <div className="container">
          <div className={l.band} data-reveal>
            <div>
              <span className="eyebrow" style={{ color: 'rgba(255,255,255,.55)' }}>
                Seat selection
              </span>
              <h2 style={{ marginTop: 14 }}>
                Window, aisle or lower berth — <span className="serif-i">your</span> call.
              </h2>
              <p>Every bus on Ekam shows a live seat map with both decks. Prices are per seat, so the lower berth you love is never a surprise at checkout.</p>
              <ul className={l.bandList} style={{ marginTop: 20 }}>
                <li>
                  <Venus /> Seats reserved for women are marked — and can only be booked by women travellers.
                </li>
                <li>
                  <ShieldCheck /> Operator ratings on the results page come only from travellers who completed an Ekam trip.
                </li>
                <li>
                  <Armchair /> Up to six seats per booking, with a boarding point you choose.
                </li>
              </ul>
              <div className={l.bandActions}>
                <ButtonLink to={routeLink({ service: 'buses', query: { from: 'bengaluru', to: 'goa', date: addDays(todayISO(), 2) } })} variant="accent">
                  Try it: Bengaluru → Goa
                </ButtonLink>
              </div>
            </div>
            <SeatLegend />
          </div>
        </div>
      </section>

      <section className={l.section} id="routes">
        <div className="container">
          <SectionHead index="01" eyebrow="Overnight favourites" title="Popular bus routes" />
          <RouteBoard service="buses" title="Popular buses" />
        </div>
      </section>

      <section className={l.section} id="operators">
        <div className="container">
          <SectionHead
            index="02"
            eyebrow="Operators"
            title={
              <>
                Who <span className="serif-i">runs</span> the buses.
              </>
            }
            lede="A few of the operators you can book on Ekam. Ratings on the results page come only from completed Ekam trips — punctuality, cleanliness, staff and comfort."
          />
          <table className={l.table} data-reveal>
            <thead>
              <tr>
                <th>Operator</th>
                <th>Known for</th>
                <th style={{ textAlign: 'right' }}>Main routes</th>
              </tr>
            </thead>
            <tbody>
              {OPERATORS.map((o) => (
                <tr key={o.name}>
                  <td style={{ fontWeight: 600 }}>
                    {o.name}
                  </td>
                  <td className={l.muted}>{o.note}</td>
                  <td style={{ textAlign: 'right' }}>
                    {o.routes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FaqSection topic="buses" index="03" />
      </GlassSheet>
    </ServicePage>
  )
}
