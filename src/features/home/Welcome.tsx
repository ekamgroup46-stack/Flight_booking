import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { Roundel, SplitFlap } from '@/components/brand/Brand'
import { appConfig } from '@/config/app.config'
import { ROUTES } from '@/config/routes'
import { DEPARTURES } from '@/content/journeys'
import { useMediaQuery, useNow } from '@/hooks'
import { cn } from '@/lib/cn'
import s from './Home.module.css'

function DepartureBoard() {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [offset, setOffset] = useState(0)
  const now = useNow(1000)
  useEffect(() => {
    if (reduced) return
    const t = setInterval(() => setOffset((o) => (o + 1) % DEPARTURES.length), 3600)
    return () => clearInterval(t)
  }, [reduced])
  const rows = Array.from({ length: 5 }, (_, i) => DEPARTURES[(offset + i) % DEPARTURES.length])
  const clock = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: appConfig.timeZone }).format(now)

  return (
    <aside className={s.board} aria-label="Live departures across Ekam (illustrative)" data-reveal>
      <div className={s.boardHead}>
        <span className={s.boardTitle}>
          <i className={s.liveDot} aria-hidden /> Departures
        </span>
        <span className={s.clock}>{clock} IST</span>
      </div>
      <ul className={s.boardRows}>
        {rows.map((d, i) => (
          <li key={i} className={s.boardRow}>
            <span className={s.boardTime}>{d.time}</span>
            <Roundel service={d.service} size={22} />
            <SplitFlap text={d.route} length={14} className={s.boardRoute} />
            <span className={cn(s.boardStatus, s[`st_${d.tone}`])}>{d.status}</span>
          </li>
        ))}
      </ul>
      <p className={s.boardFoot}>Five modes. One timetable. Yours.</p>
    </aside>
  )
}

/** Who we are, beside the departures board. The search itself is the hero above. */
export function Welcome() {
  return (
    <section className={cn('container', s.welcome)}>
      <div data-reveal>
        <p className={s.kicker}>
          <span lang="sa">{appConfig.brand.devanagari}</span>
          <span className={s.kickerRule} />
          one platform, every journey
        </p>
        <h2 className={s.headline}>
          Every way to go,
          <br />
          <span className="serif-i">one</span> place to book it.
        </h2>
        <p className={s.sub}>Flights, trains, buses, cabs and cargo — compared side by side, priced with nothing hidden, booked in under a minute.</p>
        <div className={s.welcomeLinks}>
          <Link to={ROUTES.bookings}>
            Manage booking <ArrowUpRight />
          </Link>
          {/* cargo is hidden for now
          <Link to={ROUTES.cargoTrack}>
            Track shipment <ArrowUpRight />
          </Link> */}
        </div>
      </div>
      <DepartureBoard />
    </section>
  )
}
