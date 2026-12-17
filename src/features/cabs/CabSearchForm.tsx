import { useState, type FormEvent } from 'react'
import { CalendarDays, Clock3, MapPinned, PlaneLanding, Repeat, Timer } from 'lucide-react'
import { addDays, todayISO } from '@/lib/dates'
import { Segmented } from '@/components/ui/Field'
import { DateField } from '@/components/search/DateField'
import { LocationField } from '@/components/search/LocationField'
import { Cell, FormError, OptionRow, Pane, PairCell, SearchSlab, SearchSubmit, SelectSegment } from '@/components/search/SearchUI'
import { initialSearch, useSearchNavigate } from '@/components/search/useSearchNavigate'
import { cabSearchToQuery, defaultCabSearch, parseCabSearch, validateCabSearch } from '@/services/cabs/query'
import { PACKAGE_LABEL, type CabSearchParams, type CabTrip, type RentalPackage } from '@/services/cabs/types'

const TIMES = Array.from({ length: 96 }, (_, i) => {
  const h = String(Math.floor(i / 4)).padStart(2, '0')
  const m = String((i % 4) * 15).padStart(2, '0')
  return { value: `${h}:${m}`, label: `${h}:${m}` }
})
const PACKAGES = (Object.keys(PACKAGE_LABEL) as RentalPackage[]).map((value) => ({ value, label: PACKAGE_LABEL[value] }))
const TRIPS: Array<{ value: CabTrip; label: string }> = [
  { value: 'airport', label: 'Airport' },
  { value: 'rental', label: 'Hourly' },
  { value: 'oneway', label: 'One way' },
  { value: 'round', label: 'Round trip' },
]

export function CabSearchForm({ initial, compact, tone = 'dark' }: { initial?: CabSearchParams; compact?: boolean; tone?: 'dark' | 'light' }) {
  const [p, setP] = useState<CabSearchParams>(() => initialSearch('cabs', parseCabSearch, () => defaultCabSearch('airport'), [], initial))
  const [error, setError] = useState<string | null>(null)
  const go = useSearchNavigate('cabs')
  const update = (patch: Partial<CabSearchParams>) => {
    setError(null)
    setP((prev) => ({ ...prev, ...patch }))
  }
  const switchTrip = (trip: CabTrip) => {
    setError(null)
    // Keep the date/time the user already chose, reset places to sensible defaults for the trip type.
    setP((prev) => ({ ...defaultCabSearch(trip), date: prev.date, time: prev.time }))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = validateCabSearch(p)
    if (err) return setError(err)
    go(cabSearchToQuery(p))
  }

  // the results bar: a round trip has one field more, so its last two lines are split differently
  const roundBar = compact && p.trip === 'round'
  const dateCell = (span: number) => (
    <Cell span={span} spanMd={roundBar ? 3 : 4} spanSm={compact && p.trip === 'rental' ? 5 : 6}>
      <DateField label="Pickup date" icon={compact ? <CalendarDays /> : undefined} value={p.date} max={addDays(todayISO(), 90)} onChange={(date) => update({ date, ret: p.ret && p.ret < date ? date : p.ret })} quickPicks />
    </Cell>
  )
  const timeCell = (span: number) => (
    <Pane name="d">
      <SelectSegment span={span} spanMd={roundBar ? 3 : 4} spanSm={!compact ? 6 : p.trip === 'round' || p.trip === 'rental' ? 5 : 8} label="Pickup time" icon={compact ? <Clock3 /> : undefined} value={p.time} options={TIMES} onChange={(time) => update({ time })} sub="24-hour clock" />
    </Pane>
  )

  return (
    <form onSubmit={submit} noValidate data-service="cabs">
      {/* compact (the results bar): the trip type is a field in the one-line bar instead of a row above it */}
      {!compact && (
        <OptionRow>
          <Segmented
            label="Trip type"
            tone={tone}
            size="sm"
            value={p.trip}
            onChange={switchTrip}
            options={[
              { value: 'airport', label: 'Airport', icon: <PlaneLanding /> },
              { value: 'rental', label: 'Hourly', icon: <Timer /> },
              { value: 'oneway', label: 'One way', icon: <MapPinned /> },
              { value: 'round', label: 'Round trip', icon: <Repeat /> },
            ]}
          />
        </OptionRow>
      )}
      <SearchSlab compact={compact}>
        {compact && <SelectSegment chevron span={2} spanMd={3} spanSm={6} label="Trip" value={p.trip} options={TRIPS} onChange={switchTrip} />}
        {p.trip === 'rental' ? (
          <>
            <Pane name="a">
              <Cell span={4} spanMd={compact ? 5 : 12} spanSm={12}>
                <LocationField kind="cabPlace" label="Pickup" value={p.from} onChange={(from) => update({ from })} placeholder="Area or landmark" />
              </Cell>
            </Pane>
            <Pane name="b">
              <SelectSegment span={2} spanMd={4} spanSm={compact ? 6 : 12} label="Package" value={p.pkg ?? '4-40'} options={PACKAGES} onChange={(pkg) => update({ pkg })} sub="Extra km & hours billed" />
            </Pane>
            <Pane name="c">{dateCell(2)}</Pane>
            {timeCell(2)}
            <Pane name="go">
              <SearchSubmit span={2} spanMd={compact ? 4 : 12} spanSm={compact ? 2 : 12} label={compact ? 'Search' : 'See cabs'} compact={compact} />
            </Pane>
          </>
        ) : (
          <>
            <PairCell span={p.trip === 'round' ? 4 : 5} spanMd={compact ? 9 : 12} spanSm={12} onSwap={() => update({ from: p.to ?? p.from, to: p.from })}>
              <Pane name="a">
                <LocationField kind="cabPlace" label="Pickup" value={p.from} onChange={(from) => update({ from })} placeholder={p.trip === 'airport' ? 'Airport or area' : 'Area or city'} />
              </Pane>
              <Pane name="b">
                <LocationField kind="cabPlace" label="Drop" value={p.to ?? ''} onChange={(to) => update({ to })} placeholder={p.trip === 'airport' ? 'Airport or area' : 'Destination city'} />
              </Pane>
            </PairCell>
            <Pane name="c">
              {dateCell(2)}
              {p.trip === 'round' && (
                <Cell span={2} spanMd={roundBar ? 3 : 4} spanSm={roundBar ? 5 : 6}>
                  <DateField label="Return" icon={compact ? <CalendarDays /> : undefined} value={p.ret} min={p.date} max={addDays(todayISO(), 90)} onChange={(ret) => update({ ret })} align="end" />
                </Cell>
              )}
            </Pane>
            {timeCell(2)}
            <Pane name="go">
              <SearchSubmit span={p.trip === 'round' ? 2 : 3} spanMd={roundBar ? 3 : compact ? 4 : p.trip === 'round' ? 6 : 12} spanSm={!compact ? (p.trip === 'round' ? 6 : 12) : roundBar ? 2 : 4} label={compact ? 'Search' : 'See cabs'} compact={compact} />
            </Pane>
          </>
        )}
      </SearchSlab>
      <FormError message={error} />
    </form>
  )
}
