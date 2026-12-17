import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams, type NavigateOptions } from 'react-router'
import { ArrowLeftRight, CalendarRange, Info, MapPin } from 'lucide-react'
import { CarrierMark, Roundel } from '@/components/brand/Brand'
import { DateStrip, FacetEmpty, FacetLabel, FacetRow, FilterGroup, InvalidSearchGuard, Notice, PriceSlider, ResultSkeletons, ResultsHeader, ResultsLayout, ResultsPromo, SearchNote, SortBar, SortField, useDateStrip, WindowGrid, WindowTile } from '@/components/results'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Field'
import { EmptyState, ErrorState } from '@/components/ui/Feedback'
import { useDocumentTitle } from '@/hooks'
import { smoothScroll } from '@/lib/smoothScroll'
import { dateOf, diffInDays, timeOf } from '@/lib/dates'
import { formatDate, formatDuration, formatMoney, formatMoneyCompact, pluralize } from '@/lib/format'
import { nearbyRoutes, useFareCalendar, useFlightSearch, useNearbyFlightSearches } from '@/services/flights/api'
import type { CheckoutItem } from '@/services/bookings/types'
import { flightToCheckoutItem } from '@/services/flights/checkout'
import { airlineFacets, applyFlightFilters, countActiveFlightFilters, EMPTY_FLIGHT_FILTERS, flightSortSummary, layoverFacets, longestLayover, sortFlights, type FlightFilters, type FlightSort } from '@/services/flights/filters'
import { flightSearchToQuery, legSearch, parseFlightSearch, tripFlights, withLegDate } from '@/services/flights/query'
import { CABIN_LABEL, type FareOption, type Flight, type FlightSearchParams } from '@/services/flights/types'
import { findAirport } from '@/services/locations/api'
import { TIME_WINDOWS, toggle } from '@/services/shared/timeWindows'
import { useStartCheckout } from '../checkout/useStartCheckout'
import { FareLockDialog } from './FareLockDialog'
import { FlightCard, type CheaperAlt } from './FlightCard'
import { FlightSearchForm } from './FlightSearchForm'

export default function FlightResultsPage() {
  const [sp] = useSearchParams()
  const params = useMemo(() => parseFlightSearch(sp), [sp])
  return (
    <div data-service="flights">
      <InvalidSearchGuard service="flights" valid={!!params} form={<FlightSearchForm tone="light" />}>
        {params?.trip === 'multi' ? <MultiCityResults params={params} /> : params && <FlightResults key={resultsKey(params)} params={params} />}
      </InvalidSearchGuard>
    </div>
  )
}

/** A cheaper flight with other stops is only worth pointing at if it saves at least this much. */
const MIN_ALT_SAVING = 150
/** "Layovers up to …" choices, in minutes. */
const LAYOVER_LIMITS = [120, 240, 480]

/** "Sort by" in the search bar (wide screens). */
const SORT_FIELD: Array<{ value: FlightSort; label: string }> = [
  { value: 'best', label: 'Best overall' },
  { value: 'cheapest', label: 'Price: Low to High' },
  { value: 'fastest', label: 'Duration: Shortest' },
  { value: 'earliest', label: 'Departure: Earliest' },
]

/** The return date is excluded from the key so changing it keeps the chosen departure. */
const resultsKey = (p: FlightSearchParams) => [p.trip, p.from, p.to, p.depart, p.cabin, p.fare, p.adults, p.children, p.infants, p.nonstop].join('|')

/** A multi-city trip: one tab per flight; each flight is searched and booked as a one-way. */
function MultiCityResults({ params }: { params: FlightSearchParams }) {
  const [, setSp] = useSearchParams()
  const [active, setActive] = useState(0)
  const flights = tripFlights(params)
  const index = Math.min(active, flights.length - 1)
  const leg = legSearch(params, index)
  return (
    <FlightResults
      key={`${index}|${resultsKey(leg)}`}
      params={leg}
      multi={{
        trip: params,
        index,
        count: flights.length,
        minDate: index > 0 ? flights[index - 1].depart : undefined,
        onSetDate: (date, options) => setSp(flightSearchToQuery(withLegDate(params, index, date)), options),
        tabs: (
          <Segmented
            label="Flights in this trip"
            value={String(index)}
            onChange={(v) => {
              setActive(Number(v))
              smoothScroll.to(0)
            }}
            options={flights.map((f, i) => ({ value: String(i), label: `${i + 1}. ${f.from} → ${f.to} · ${formatDate(f.depart, 'short').replace(' ', '\u00a0')}` }))}
          />
        ),
      }}
    />
  )
}

interface MultiLeg {
  /** The whole multi-city search (for the edit form). */
  trip: FlightSearchParams
  index: number
  count: number
  /** The previous flight's date: this one can't leave earlier. */
  minDate?: string
  onSetDate: (date: string, options: NavigateOptions) => void
  tabs: ReactNode
}

function FlightResults({ params, multi }: { params: FlightSearchParams; multi?: MultiLeg }) {
  const [, setSp] = useSearchParams()
  const { data, isLoading, isError, error, refetch } = useFlightSearch(params)
  const [leg, setLeg] = useState<'out' | 'in'>('out')
  const [outbound, setOutbound] = useState<{ flight: Flight; fare: FareOption } | null>(null)
  const startFilters = params.nonstop ? { ...EMPTY_FLIGHT_FILTERS, stops: [0] } : EMPTY_FLIGHT_FILTERS
  const [filters, setFilters] = useState<FlightFilters>(startFilters)
  const [sort, setSort] = useState<FlightSort>('best')
  const [mobileFilters, setMobileFilters] = useState(false)
  const [locking, setLocking] = useState<{ item: CheckoutItem; fareName: string } | null>(null)
  const startCheckout = useStartCheckout()

  const from = findAirport(params.from)!
  const to = findAirport(params.to)!
  const isReturn = leg === 'in'
  const legFrom = isReturn ? to : from
  const legTo = isReturn ? from : to
  const legDate = isReturn ? params.ret! : params.depart
  const pax = params.adults + params.children + params.infants
  useDocumentTitle(`${legFrom.city} to ${legTo.city} flights`)

  // one way with nearby airports on: flights to and from airports within NEARBY_KM join the same list
  const nearbyOn = !!params.nearby && params.trip === 'oneway' && !multi
  const nearby = useNearbyFlightSearches(params, nearbyOn)
  const altRoutes = useMemo(() => (multi ? [] : nearbyRoutes(params)), [multi, params])
  const list = useMemo(() => {
    const own = (isReturn ? data?.inbound : data?.outbound) ?? []
    if (!nearbyOn || !nearby.data) return own
    return [...own, ...nearby.data.flatMap((r) => r.flights.map((f) => ({ ...f, id: `${r.from}-${r.to}:${f.id}` })))]
  }, [data, isReturn, nearbyOn, nearby.data])
  const filtered = useMemo(() => applyFlightFilters(list, filters), [list, filters])
  const sorted = useMemo(() => sortFlights(filtered, sort), [filtered, sort])
  const summary = useMemo(() => flightSortSummary(filtered), [filtered])
  const facets = useMemo(() => airlineFacets(list), [list])
  // the Airlines filter's search box: matches the name or code; a ticked airline always stays in view
  const [airlineQuery, setAirlineQuery] = useState('')
  const q = airlineQuery.trim().toLowerCase()
  const shownAirlines = q ? facets.filter((a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q) || filters.airlines.includes(a.code)) : facets
  const connecting = useMemo(() => list.filter((f) => f.stops > 0), [list])
  const layovers = useMemo(() => layoverFacets(list), [list])
  const prices = list.map((f) => f.price)
  const minPrice = prices.length ? Math.min(...prices) : 0
  const maxPrice = prices.length ? Math.max(...prices) : 0

  const strip = useDateStrip(`${multi?.index ?? ''}${legFrom.code}-${legTo.code}`, legDate, 3)
  const calendar = useFareCalendar(legFrom.code, legTo.code, strip.start, strip.dates.length, params.cabin)
  const cheapestDay = calendar.data?.reduce<number | null>((m, d) => (d.price && (m === null || d.price < m) ? d.price : m), null)
  // flexible dates: the cheapest day within 3 days either side
  const flexBest = params.flex
    ? calendar.data
        ?.filter((d) => d.price && Math.abs(diffInDays(d.date, legDate)) <= 3 && !(isReturn && d.date < params.depart))
        .reduce<{ date: string; price: number } | null>((m, d) => (!m || d.price! < m.price ? { date: d.date, price: d.price! } : m), null)
    : null
  const flexToday = calendar.data?.find((d) => d.date === legDate)?.price ?? null

  const setDate = (date: string, x?: number) => {
    const options = strip.goTo(date, x)
    if (multi) return multi.onSetDate(date, options)
    const next = isReturn ? { ...params, ret: date } : { ...params, depart: date, ret: params.ret && params.ret < date ? date : params.ret }
    setSp(flightSearchToQuery(next), options)
  }

  const itemFor = (flight: Flight, fare: FareOption) =>
    isReturn && outbound
      ? flightToCheckoutItem({ params, outbound: outbound.flight, outboundFare: outbound.fare, inbound: flight, inboundFare: fare })
      : // a nearby-airport flight books its own airports
        flightToCheckoutItem({ params: { ...params, from: flight.legs[0].from, to: flight.legs[flight.legs.length - 1].to }, outbound: flight, outboundFare: fare })
  // a round trip is locked once both flights are picked
  const canLock = !(params.trip === 'round' && !isReturn)

  const choose = (flight: Flight, fare: FareOption) => {
    if (params.trip === 'round' && !isReturn) {
      setOutbound({ flight, fare })
      setLeg('in')
      setFilters(startFilters)
      smoothScroll.to(0)
      return
    }
    startCheckout(itemFor(flight, fare))
  }

  const tagsFor = (f: Flight) => {
    const t: string[] = []
    if (summary.best?.id === f.id) t.push('Best overall')
    if (summary.cheapest?.id === f.id) t.push('Cheapest')
    if (summary.fastest?.id === f.id) t.push('Fastest')
    if (f.legs[0].from !== legFrom.code) t.push(`From ${findAirport(f.legs[0].from)?.city ?? f.legs[0].from} (${f.legs[0].from})`)
    if (f.legs[f.legs.length - 1].to !== legTo.code) t.push(`To ${findAirport(f.legs[f.legs.length - 1].to)?.city ?? ''} (${f.legs[f.legs.length - 1].to})`)
    return t
  }

  const activeCount = countActiveFlightFilters(filters)
  const set = (patch: Partial<FlightFilters>) => setFilters((f) => ({ ...f, ...patch }))
  const stopCount = (n: number) => list.filter((f) => Math.min(f.stops, 2) === n)

  // A dearer card points at the cheapest fare with a different number of stops ("1 stop from ₹5,159").
  // Picking it shows just those flights, cheapest first.
  const cheapestByStops = useMemo(() => {
    const m = new Map<number, number>()
    for (const f of list) {
      const k = Math.min(f.stops, 2)
      const p = m.get(k)
      if (p === undefined || f.price < p) m.set(k, f.price)
    }
    return m
  }, [list])
  const altFor = (f: Flight): CheaperAlt | undefined => {
    const own = Math.min(f.stops, 2)
    let pick: { stops: number; price: number } | undefined
    for (const [stops, price] of cheapestByStops) {
      if (stops !== own && f.price - price >= MIN_ALT_SAVING && (!pick || price < pick.price)) pick = { stops, price }
    }
    if (!pick) return undefined
    const { stops, price } = pick
    return {
      label: `${stops === 0 ? 'Non-stop' : stops === 1 ? '1 stop' : '2+ stops'} from ${formatMoney(price)}`,
      saving: f.price - price,
      onPick: () => {
        set({ stops: [stops] })
        setSort('cheapest')
        smoothScroll.to(0)
      },
    }
  }

  const filterPanel = (
    <>
      <FilterGroup title="Stops">
        {[0, 1, 2].map((n) => {
          const group = stopCount(n)
          if (!group.length) return null
          return (
            <FacetRow
              key={n}
              checked={filters.stops.includes(n)}
              onChange={() => set({ stops: toggle(filters.stops, n) })}
              label={n === 0 ? 'Non-stop' : n === 1 ? '1 stop' : '2+ stops'}
              meta={formatMoney(Math.min(...group.map((f) => f.price)))}
            />
          )
        })}
      </FilterGroup>
      {connecting.length > 0 && (
        <FilterGroup title="Layover" defaultOpen={filters.maxLayoverMin !== null || filters.layoverAirports.length > 0}>
          {LAYOVER_LIMITS.map((min) => {
            const fits = connecting.filter((f) => longestLayover(f) <= min)
            if (!fits.length || fits.length === connecting.length) return null
            return (
              <FacetRow
                key={min}
                checked={filters.maxLayoverMin === min}
                onChange={() => set({ maxLayoverMin: filters.maxLayoverMin === min ? null : min })}
                label={`Layovers up to ${min / 60}h`}
                meta={formatMoney(Math.min(...fits.map((f) => f.price)))}
              />
            )
          })}
          <FacetLabel>Connect via</FacetLabel>
          {layovers.map((l) => (
            <FacetRow
              key={l.code}
              checked={filters.layoverAirports.includes(l.code)}
              onChange={() => set({ layoverAirports: toggle(filters.layoverAirports, l.code) })}
              label={`${findAirport(l.code)?.city ?? l.code} (${l.code})`}
              meta={formatMoney(l.min)}
            />
          ))}
        </FilterGroup>
      )}
      <FilterGroup title={`Departure from ${legFrom.city}`}>
        <WindowGrid>
          {TIME_WINDOWS.map((w) => (
            <WindowTile key={w.id} active={filters.departWindows.includes(w.id)} onClick={() => set({ departWindows: toggle(filters.departWindows, w.id) })} icon={<w.icon />} label={w.label} range={w.range} />
          ))}
        </WindowGrid>
      </FilterGroup>
      <FilterGroup title={`Arrival in ${legTo.city}`} defaultOpen={filters.arriveWindows.length > 0}>
        <WindowGrid>
          {TIME_WINDOWS.map((w) => (
            <WindowTile key={w.id} active={filters.arriveWindows.includes(w.id)} onClick={() => set({ arriveWindows: toggle(filters.arriveWindows, w.id) })} icon={<w.icon />} label={w.label} range={w.range} />
          ))}
        </WindowGrid>
      </FilterGroup>
      <FilterGroup title="Airlines" search={{ value: airlineQuery, onChange: setAirlineQuery, placeholder: 'Search airline' }}>
        {shownAirlines.map((a) => (
          <FacetRow key={a.code} checked={filters.airlines.includes(a.code)} onChange={() => set({ airlines: toggle(filters.airlines, a.code) })} label={a.name} swatch={a.color} meta={formatMoney(a.min)} />
        ))}
        {!shownAirlines.length && <FacetEmpty>No airline matches “{airlineQuery.trim()}”</FacetEmpty>}
      </FilterGroup>
      {maxPrice > minPrice && (
        <FilterGroup title="Price per adult">
          <PriceSlider min={minPrice} max={maxPrice} value={filters.maxPrice} onChange={(maxP) => set({ maxPrice: maxP })} format={formatMoney} />
        </FilterGroup>
      )}
      <FilterGroup title="Flexibility">
        <FacetRow checked={filters.refundableOnly} onChange={() => set({ refundableOnly: !filters.refundableOnly })} label="Refundable fares only" />
      </FilterGroup>
    </>
  )

  // notes at the foot of the search card: the cheapest day within ±3 days, and airports near either end
  const flexNote = flexBest && (
    <SearchNote
      icon={<CalendarRange aria-hidden />}
      action={
        flexBest.date !== legDate && (
          <Button size="sm" variant="secondary" onClick={() => setDate(flexBest.date)}>
            Switch to {formatDate(flexBest.date, 'short')}
          </Button>
        )
      }
    >
      <strong>Flexible dates:</strong>{' '}
      {flexBest.date === legDate ? (
        <>{formatDate(legDate, 'medium')} is already the cheapest day within ±3 days.</>
      ) : (
        <>
          {formatDate(flexBest.date, 'medium')} is the cheapest within ±3 days at {formatMoney(flexBest.price)}
          {flexToday && flexToday > flexBest.price ? `, ${formatMoney(flexToday - flexBest.price)} less than your date` : ''}.
        </>
      )}
    </SearchNote>
  )
  const nearOf = (end: 'from' | 'to') =>
    altRoutes
      .filter((r) => r.near === end)
      .map((r) => {
        const code = end === 'from' ? r.from : r.to
        return `${findAirport(code)?.city} (${code}) ${r.km} km`
      })
      .join(', ')
  const nearbyNote = altRoutes.length > 0 && !isLoading && (
    <SearchNote
      icon={<MapPin aria-hidden />}
      action={
        params.trip === 'oneway' && !multi ? (
          <Button size="sm" variant="secondary" onClick={() => setSp(flightSearchToQuery({ ...params, nearby: nearbyOn ? undefined : true }), strip.goTo(legDate, strip.x))}>
            {nearbyOn ? `Only ${from.code}–${to.code}` : 'Include them'}
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setSp(flightSearchToQuery({ ...params, from: altRoutes[0].from, to: altRoutes[0].to }))}>
            Try {altRoutes[0].near === 'from' ? altRoutes[0].from : altRoutes[0].to}
          </Button>
        )
      }
    >
      <strong>{nearbyOn ? 'Nearby airports included:' : 'Nearby airports:'}</strong>{' '}
      {(['from', 'to'] as const)
        .map((end) => nearOf(end) && `near ${(end === 'from' ? from : to).city}: ${nearOf(end)}`)
        .filter(Boolean)
        .join(' · ')}
      {nearbyOn && nearby.isLoading ? ' · loading…' : ''}
    </SearchNote>
  )

  return (
    <>
      <ResultsHeader
        eyebrow={
          <>
            <Roundel service="flights" size={20} /> Flights · {multi ? `Multi-city · Flight ${multi.index + 1} of ${multi.count}` : params.trip === 'round' ? (isReturn ? 'Step 2 of 2 · Return' : 'Step 1 of 2 · Departure') : 'One way'}
          </>
        }
        title={
          <>
            {legFrom.city} <ArrowLeftRight size={22} style={{ opacity: 0.35 }} /> {legTo.city}
          </>
        }
        meta={`${formatDate(legDate, 'long')} · ${pluralize(pax, 'traveller')} · ${CABIN_LABEL[params.cabin]}${params.fare !== 'regular' ? ` · ${params.fare} fare` : ''}`}
        form={<FlightSearchForm initial={multi?.trip ?? params} compact tone="light" />}
        sort={<SortField value={sort} onChange={setSort} options={SORT_FIELD} />}
        count={isLoading ? undefined : sorted.length}
        note={
          (flexNote || nearbyNote) && (
            <>
              {flexNote}
              {nearbyNote}
            </>
          )
        }
        dates={
          <DateStrip
            value={legDate}
            x={strip.x}
            onSelect={setDate}
            loading={calendar.isLoading}
            days={strip.dates.map((date) => {
              const price = calendar.data?.find((d) => d.date === date)?.price
              return {
                date,
                top: formatDate(date, 'weekday'),
                main: formatDate(date, 'short'),
                sub: price ? formatMoneyCompact(price) : undefined,
                highlight: !!price && price === cheapestDay,
                disabled: (isReturn && date < params.depart) || (!!multi?.minDate && date < multi.minDate),
              }
            })}
          />
        }
      />

      <ResultsLayout
        filters={filterPanel}
        activeFilters={activeCount}
        onReset={() => setFilters(EMPTY_FLIGHT_FILTERS)}
        mobileOpen={mobileFilters}
        onMobileClose={() => setMobileFilters(false)}
        resultCount={sorted.length}
        promo={<ResultsPromo service="flights" alert={{ id: `flights:${legFrom.code}-${legTo.code}:${legDate}:${params.cabin}`, label: `${legFrom.city} → ${legTo.city} · ${formatDate(legDate, 'short')}`, price: list.length ? minPrice : null }} />}
      >
        {multi && (
          <>
            {multi.tabs}
            <Notice>
              <Info /> Multi-city flights are booked one at a time: book this flight, then come back for the next. Changing a date moves later flights if they would clash.
            </Notice>
          </>
        )}
        {isReturn && outbound && (
          <Notice>
            <CarrierMark code={outbound.flight.airline.code} color={outbound.flight.airline.color} size={30} />
            <span style={{ flex: 1 }}>
              <strong style={{ color: 'var(--text)' }}>Departure selected:</strong> {outbound.flight.airline.name} {outbound.flight.legs[0].flightNo} · {timeOf(outbound.flight.departAt)} → {timeOf(outbound.flight.arriveAt)} · {outbound.fare.name} {formatMoney(outbound.fare.price)}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLeg('out')
                setOutbound(null)
              }}
            >
              Change
            </Button>
          </Notice>
        )}

        {/* narrow screens only: wide ones sort from the search card */}
        <SortBar
          value={sort}
          onChange={setSort}
          count={isLoading ? undefined : sorted.length}
          onOpenFilters={() => setMobileFilters(true)}
          activeFilters={activeCount}
          options={(['best', 'cheapest', 'fastest', 'earliest'] as FlightSort[]).map((id) => {
            const f = summary[id]
            const meta = f ? (id === 'earliest' ? timeOf(f.departAt) : `${formatMoney(f.price)} · ${formatDuration(f.durationMin)}`) : undefined
            return { id, label: id === 'best' ? 'Best' : id[0].toUpperCase() + id.slice(1), meta }
          })}
        />

        {isLoading ? (
          <ResultSkeletons />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : !list.length ? (
          <EmptyState title="No flights on this route" body="We couldn’t find scheduled flights for this date. Try a nearby date or a different airport in the same city." />
        ) : !sorted.length ? (
          <EmptyState
            title="No flights match these filters"
            body={`${list.length} flights are hidden by your filters.`}
            action={
              <Button variant="secondary" onClick={() => setFilters(EMPTY_FLIGHT_FILTERS)}>
                Clear all filters
              </Button>
            }
          />
        ) : (
          <>
            {sorted.map((f) => (
              <FlightCard
                key={f.id}
                flight={f}
                tags={tagsFor(f)}
                alt={altFor(f)}
                pax={params.adults + params.children}
                onChoose={(fare) => choose(f, fare)}
                onLock={canLock ? (fare) => setLocking({ item: itemFor(f, fare), fareName: `${f.airline.name} · ${fare.name}` }) : undefined}
                actionLabel={params.trip === 'round' && !isReturn ? 'Select departure' : 'Book now'}
              />
            ))}
            <Notice>
              <Info /> Fares are per adult and include taxes. Children pay ~78% of the adult fare; infants on lap pay a flat fee.
            </Notice>
          </>
        )}
      </ResultsLayout>
      <FareLockDialog item={locking?.item ?? null} label={locking ? `${locking.item.title} · ${formatDate(dateOf(locking.item.start), 'short')}` : ''} fareName={locking?.fareName ?? ''} onClose={() => setLocking(null)} />
    </>
  )
}
