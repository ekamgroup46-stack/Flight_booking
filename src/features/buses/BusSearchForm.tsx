import { useState, type FormEvent } from 'react'
import { Armchair, BadgePercent, BusFront, CalendarCheck, CalendarDays, Route, Ticket, UserRound } from 'lucide-react'
import { appConfig } from '@/config/app.config'
import { ROUTES } from '@/config/routes'
import { addDays, todayISO } from '@/lib/dates'
import { DateField } from '@/components/search/DateField'
import { LocationField } from '@/components/search/LocationField'
import { Cell, FormError, OptionRow, Pane, PairCell, SearchSlab, SearchSubmit, SelectSegment, SubNav, SwitchPill, SwitchStack, type SubNavItem } from '@/components/search/SearchUI'
import { initialSearch, useSearchNavigate } from '@/components/search/useSearchNavigate'
import { busSearchToQuery, defaultBusSearch, parseBusSearch, validateBusSearch } from '@/services/buses/query'
import { BUS_KIND_LABEL, type BusKind, type BusSearchParams } from '@/services/buses/types'

const SEATS = Array.from({ length: appConfig.booking.maxBusSeats }, (_, i) => ({ value: String(i + 1), label: `${i + 1} Seat${i ? 's' : ''}` }))
const KINDS: Array<{ value: BusKind | 'all'; label: string; short?: string }> = [
  { value: 'all', label: 'All Types' },
  ...(Object.keys(BUS_KIND_LABEL) as BusKind[]).map((value) => ({ value, label: BUS_KIND_LABEL[value], short: BUS_KIND_LABEL[value].split(' / ')[0] })),
]

/** Bus pages, above the hero search: this page's sections, offers and the traveller's trips. */
const BUS_LINKS: SubNavItem[] = [
  { label: 'Book Bus Tickets', to: ROUTES.buses, icon: <Ticket aria-hidden />, current: true },
  { label: 'Popular Routes', hash: 'routes', icon: <Route aria-hidden /> },
  { label: 'Offers', to: ROUTES.offers, icon: <BadgePercent aria-hidden /> },
  { label: 'My Bookings', to: ROUTES.bookings, icon: <CalendarCheck aria-hidden /> },
  { label: 'Bus Operators', hash: 'operators', icon: <BusFront aria-hidden /> },
]

export function BusSearchForm({ initial, compact }: { initial?: BusSearchParams; compact?: boolean; tone?: 'dark' | 'light' }) {
  const [p, setP] = useState<BusSearchParams>(() => initialSearch('buses', parseBusSearch, defaultBusSearch, ['from', 'to'], initial))
  const [error, setError] = useState<string | null>(null)
  const go = useSearchNavigate('buses')
  const update = (patch: Partial<BusSearchParams>) => {
    setError(null)
    setP((prev) => ({ ...prev, ...patch }))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = validateBusSearch(p)
    if (err) return setError(err)
    go(busSearchToQuery(p))
  }
  // a seater can't be a sleeper: choosing one clears the other
  const setKind = (v: BusKind | 'all') => update({ type: v === 'all' ? undefined : v, sleeper: v === 'seater' ? undefined : p.sleeper })
  const setSleeper = (on: boolean) => update({ sleeper: on || undefined, type: on && p.type === 'seater' ? undefined : p.type })

  const switches = (
    <SwitchStack>
      <SwitchPill label="AC Buses Only" checked={!!p.ac} onChange={(ac) => update({ ac: ac || undefined })} />
      <SwitchPill label="Sleeper Only" checked={!!p.sleeper} onChange={setSleeper} />
    </SwitchStack>
  )

  return (
    <form onSubmit={submit} noValidate data-service="buses">
      {!compact && (
        <>
          <SubNav label="Bus services" title="Buses" icon={<BusFront aria-hidden />} items={BUS_LINKS} />
          <OptionRow>{switches}</OptionRow>
        </>
      )}
      <SearchSlab compact={compact}>
        <PairCell span={4} spanMd={compact ? 6 : 12} spanSm={12} onSwap={() => update({ from: p.to, to: p.from })}>
          <Pane name="from">
            <LocationField kind="busCity" label="From" codeInline={!compact} value={p.from} onChange={(from) => update({ from })} />
          </Pane>
          <Pane name="to">
            <LocationField kind="busCity" label="To" codeInline={!compact} value={p.to} onChange={(to) => update({ to })} />
          </Pane>
        </PairCell>
        <Pane name="date">
          <Cell span={2} spanMd={compact ? 3 : 6} spanSm={compact ? 6 : 4}>
            <DateField label={compact ? 'Date' : 'Journey Date'} icon={compact ? <CalendarDays /> : undefined} hideSub={!compact} value={p.date} max={addDays(todayISO(), 90)} onChange={(date) => update({ date })} quickPicks />
          </Cell>
        </Pane>
        <Pane name="seats">
          <SelectSegment span={2} spanMd={compact ? 3 : 6} spanSm={compact ? 6 : 4} label="Seats" icon={compact ? <UserRound /> : undefined} chevron value={String(p.seats ?? 1)} options={SEATS} onChange={(v) => update({ seats: Number(v) > 1 ? Number(v) : undefined })} />
        </Pane>
        <Pane name="kind">
          <SelectSegment span={2} spanMd={6} spanSm={compact ? 8 : 4} label={compact ? 'Bus type' : 'Bus Type'} icon={compact ? <Armchair /> : undefined} chevron value={p.type ?? 'all'} options={KINDS} onChange={setKind} />
        </Pane>
        {/* inside the hero bar the switches sit beside the button (in the plain card they are in the row above) */}
        {!compact && (
          <Pane name="toggles" jetOnly>
            {switches}
          </Pane>
        )}
        <Pane name="go">
          <SearchSubmit span={2} spanMd={6} spanSm={compact ? 4 : 12} label={compact ? 'Search' : 'Search Buses'} compact={compact} />
        </Pane>
      </SearchSlab>
      <FormError message={error} />
    </form>
  )
}
