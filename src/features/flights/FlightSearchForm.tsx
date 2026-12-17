import { useState, type FormEvent } from 'react'
import { addDays, todayISO } from '@/lib/dates'
import { appConfig } from '@/config/app.config'
import { Armchair, BadgePercent, CalendarDays, CalendarRange, MapPin, Plane, Repeat2, UserRound, Waypoints, Zap } from 'lucide-react'
import { Segmented } from '@/components/ui/Field'
import { DateField } from '@/components/search/DateField'
import { LocationField } from '@/components/search/LocationField'
import { MultiCityField } from '@/components/search/MultiCityField'
import { Cell, FormError, OptionRow, Pane, PairCell, SearchSlab, SearchSubmit, SelectPill, SelectSegment, SwitchPill } from '@/components/search/SearchUI'
import { TravellersField } from '@/components/search/TravellersField'
import { initialSearch, useSearchNavigate } from '@/components/search/useSearchNavigate'
import { useFareCalendar } from '@/services/flights/api'
import { cascadeLegDates, defaultFlightSearch, flightSearchToQuery, nextLeg, parseFlightSearch, validateFlightSearch } from '@/services/flights/query'
import { CABIN_LABEL, type CabinClass, type FlightSearchParams, type SpecialFare, type TripType } from '@/services/flights/types'

const CABINS = (Object.keys(CABIN_LABEL) as CabinClass[]).map((value) => ({ value, label: CABIN_LABEL[value] }))
const FARES: Array<{ value: SpecialFare; label: string }> = [
  { value: 'regular', label: 'Regular' },
  { value: 'student', label: 'Student' },
  { value: 'senior', label: 'Senior Citizen' },
  { value: 'armed', label: 'Armed Forces' },
]
const TRIPS: Array<{ value: TripType; label: string }> = [
  { value: 'oneway', label: 'One Way' },
  { value: 'round', label: 'Round Trip' },
  { value: 'multi', label: 'Multi City' },
]
const MAX_FLIGHTS = appConfig.search.maxMultiCityFlights

function usePriceHints(from: string, to: string, month: string, enabled: boolean, cabin: CabinClass) {
  const start = month < todayISO() ? todayISO() : month
  const { data } = useFareCalendar(from, to, start, 62, cabin, enabled)
  return data ? Object.fromEntries(data.map((d) => [d.date, d.price])) : undefined
}

export function FlightSearchForm({ initial, compact, tone = 'dark' }: { initial?: FlightSearchParams; compact?: boolean; tone?: 'dark' | 'light' }) {
  const [p, setP] = useState<FlightSearchParams>(() => initialSearch('flights', parseFlightSearch, defaultFlightSearch, ['from', 'to', 'adults', 'cabin'], initial))
  const [error, setError] = useState<string | null>(null)
  const [departOpen, setDepartOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [departMonth, setDepartMonth] = useState(p.depart.slice(0, 8) + '01')
  const [returnMonth, setReturnMonth] = useState((p.ret ?? p.depart).slice(0, 8) + '01')
  const go = useSearchNavigate('flights')
  const maxDate = addDays(todayISO(), appConfig.search.maxAdvanceDays)
  const multi = p.trip === 'multi'

  const update = (patch: Partial<FlightSearchParams>) => {
    setError(null)
    setP((prev) => {
      const next = { ...prev, ...patch }
      if (next.trip === 'round' && next.ret && next.ret < next.depart) next.ret = addDays(next.depart, 2)
      return next.trip === 'multi' ? cascadeLegDates(next) : next
    })
  }

  // Switching trip type keeps any multi-city legs, so flipping back and forth loses nothing.
  const setTrip = (trip: TripType) => {
    if (trip === 'round') update({ trip, ret: p.ret ?? addDays(p.depart, 3) })
    else if (trip === 'multi') update({ trip, ret: undefined, legs: p.legs?.length ? p.legs : [nextLeg({ ...p, trip: 'oneway' })] })
    else update({ trip, ret: undefined })
  }

  const departHints = usePriceHints(p.from, p.to, departMonth, departOpen, p.cabin)
  const returnHints = usePriceHints(p.to, p.from, returnMonth, returnOpen, p.cabin)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = validateFlightSearch(p)
    if (err) return setError(err)
    go(flightSearchToQuery(p))
  }

  return (
    <form onSubmit={submit} noValidate data-service="flights">
      {/* compact (the results bar): the trip type is a field in the one-line bar instead of a row above it */}
      {!compact && (
        <OptionRow>
          <Segmented<TripType>
            label="Trip type"
            tone={tone}
            size="sm"
            value={p.trip}
            onChange={setTrip}
            options={[
              { value: 'oneway', label: 'One Way', icon: <Plane aria-hidden /> },
              { value: 'round', label: 'Round Trip', icon: <Repeat2 aria-hidden /> },
              { value: 'multi', label: 'Multi City', icon: <Waypoints aria-hidden /> },
            ]}
          />
          <SelectPill label="Fare type" value={p.fare} options={FARES} suffix=" fare" icon={<BadgePercent aria-hidden />} onChange={(fare) => update({ fare })} />
          <SwitchPill label="Non-stop only" checked={!!p.nonstop} icon={<Zap aria-hidden />} onChange={(nonstop) => update({ nonstop: nonstop || undefined })} />
          {p.trip === 'oneway' && <SwitchPill label="Nearby airports" checked={!!p.nearby} icon={<MapPin aria-hidden />} onChange={(nearby) => update({ nearby: nearby || undefined })} />}
          {p.trip !== 'multi' && <SwitchPill label="Flexible ±3 days" checked={!!p.flex} icon={<CalendarRange aria-hidden />} onChange={(flex) => update({ flex: flex || undefined })} />}
        </OptionRow>
      )}
      <SearchSlab compact={compact}>
        {/* the results bar has no trip row: Return switches one way ⇄ round trip, and a multi-city search
            gets a Trip field so it can switch back */}
        {compact && multi && <SelectSegment chevron span={2} spanMd={3} spanSm={6} label="Trip" value={p.trip} options={TRIPS} onChange={setTrip} />}
        <PairCell span={4} spanMd={compact ? (multi ? 9 : 6) : 12} spanSm={12} onSwap={() => update({ from: p.to, to: p.from })}>
          <Pane name="from">
            <LocationField kind="airport" label="From" codeInline={!compact} value={p.from} onChange={(from) => update({ from })} />
          </Pane>
          <Pane name="to">
            <LocationField kind="airport" label="To" codeInline={!compact} value={p.to} onChange={(to) => update({ to })} />
          </Pane>
        </PairCell>
        <Pane name="depart">
          <Cell span={2} spanMd={compact ? 3 : 6} spanSm={6}>
            <DateField
              label={compact ? 'Depart' : 'Departure'}
              icon={compact ? <CalendarDays /> : undefined}
              hideSub={!compact}
              value={p.depart}
              max={maxDate}
              onChange={(depart) => update({ depart })}
              prices={departHints}
              onMonthChange={setDepartMonth}
              onOpenChange={setDepartOpen}
              rangeStart={p.trip === 'round' ? p.depart : undefined}
              rangeEnd={p.trip === 'round' ? p.ret : undefined}
              footer="Lowest one-way fare per adult · green = cheapest days"
            />
          </Cell>
        </Pane>
        <Pane name={multi ? 'multi' : 'ret'}>
          <Cell span={2} spanMd={compact ? 3 : 6} spanSm={6}>
            {multi ? (
              <MultiCityField
                first={{ from: p.from, to: p.to, depart: p.depart }}
                legs={p.legs ?? []}
                onChange={(legs) => update({ legs })}
                onAdd={() => update({ legs: [...(p.legs ?? []), nextLeg(p)] })}
                max={MAX_FLIGHTS}
                maxDate={maxDate}
                invalid={!!error && /^Flight [2-9]/.test(error)}
              />
            ) : (
              <DateField
                label="Return"
                icon={compact ? <CalendarDays /> : undefined}
                hideSub={!compact}
                value={p.trip === 'round' ? p.ret : undefined}
                placeholder={compact ? 'Add return' : 'Add return date'}
                min={p.depart}
                max={maxDate}
                onChange={(ret) => update({ ret, trip: 'round' })}
                onClear={() => update({ trip: 'oneway', ret: undefined })}
                prices={returnHints}
                onMonthChange={setReturnMonth}
                onOpenChange={setReturnOpen}
                rangeStart={p.depart}
                rangeEnd={p.ret}
                align="end"
                footer="Return fares per adult"
              />
            )}
          </Cell>
        </Pane>
        <Pane name="pax">
          <Cell span={2} spanMd={compact ? (multi ? 3 : 4) : 6} spanSm={compact && !multi ? 4 : 6}>
            {/* the results bar has its own Class field, so its travellers popover leaves the cabin out */}
            <TravellersField
              value={{ adults: p.adults, children: p.children, infants: p.infants }}
              onChange={(v) => update(v)}
              cabin={compact ? undefined : p.cabin}
              cabins={compact ? undefined : CABINS}
              onCabinChange={(cabin) => update({ cabin })}
              plain
              icon={compact ? <UserRound /> : undefined}
            />
          </Cell>
        </Pane>
        <Pane name="cabin" jetOnly={!compact} phoneOnly={!compact}>
          <SelectSegment chevron span={2} spanMd={compact ? (multi ? 3 : 4) : undefined} spanSm={compact && multi ? 8 : 6} label="Class" icon={compact ? <Armchair /> : undefined} value={p.cabin} options={CABINS} onChange={(cabin) => update({ cabin })} />
        </Pane>
        <Pane name="go">
          <SearchSubmit span={2} spanMd={compact ? (multi ? 12 : 4) : 6} spanSm={compact ? (multi ? 4 : 2) : 12} label={compact ? 'Search' : 'Search Flights'} compact={compact} />
        </Pane>
      </SearchSlab>
      <FormError message={error} />
    </form>
  )
}
