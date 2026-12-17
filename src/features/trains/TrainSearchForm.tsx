import { useState, type FormEvent } from 'react'
import { Armchair, CalendarDays, FileSearch, RadioTower, Ticket, TrainFront, UserRound } from 'lucide-react'
import { addDays, todayISO } from '@/lib/dates'
import { ROUTES } from '@/config/routes'
import { DateField } from '@/components/search/DateField'
import { LocationField } from '@/components/search/LocationField'
import { Cell, FormError, OptionRow, Pane, PairCell, SearchSlab, SearchSubmit, SelectSegment, SubNav, SwitchPill, SwitchStack, type SubNavItem } from '@/components/search/SearchUI'
import { initialSearch, useSearchNavigate } from '@/components/search/useSearchNavigate'
import { defaultTrainSearch, parseTrainSearch, trainSearchToQuery, validateTrainSearch } from '@/services/trains/query'
import { CLASS_INFO, QUOTA_LABEL, type Quota, type TrainClass, type TrainSearchParams } from '@/services/trains/types'

const CLASS_OPTIONS: Array<{ value: TrainClass | 'ALL'; label: string; short?: string }> = [
  { value: 'ALL', label: 'All classes' },
  ...(Object.keys(CLASS_INFO) as TrainClass[]).map((c) => ({ value: c, label: `${c} · ${CLASS_INFO[c].label}`, short: CLASS_INFO[c].label })),
]
const PAX = Array.from({ length: 6 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} passenger${i ? 's' : ''}` }))
const QUOTAS = Object.keys(QUOTA_LABEL) as Quota[]
const QUOTA_OPTIONS = QUOTAS.map((q) => ({ value: q, label: QUOTA_LABEL[q], short: q === 'SS' ? 'Senior' : undefined }))

/** Rail pages, above the hero search: the sections of this page and its tools. */
const RAIL_LINKS: SubNavItem[] = [
  { label: 'Book Train Tickets', to: ROUTES.trains, icon: <Ticket aria-hidden />, current: true },
  { label: 'PNR Status', hash: 'pnr', icon: <FileSearch aria-hidden /> },
  { label: 'Live Status', hash: 'live', icon: <RadioTower aria-hidden /> },
  { label: 'Popular Trains', hash: 'routes', icon: <CalendarDays aria-hidden /> },
  { label: 'Class Guide', hash: 'classes', icon: <Armchair aria-hidden /> },
]

export function TrainSearchForm({ initial, compact }: { initial?: TrainSearchParams; compact?: boolean; tone?: 'dark' | 'light' }) {
  const [p, setP] = useState<TrainSearchParams>(() => initialSearch('trains', parseTrainSearch, defaultTrainSearch, ['from', 'to'], initial))
  const [error, setError] = useState<string | null>(null)
  const go = useSearchNavigate('trains')
  const update = (patch: Partial<TrainSearchParams>) => {
    setError(null)
    setP((prev) => ({ ...prev, ...patch }))
  }
  // Tatkal opens the day before the journey, so picking it moves the date to tomorrow
  const setQuota = (quota: Quota) => update({ quota, date: quota === 'TQ' ? addDays(todayISO(), 1) : p.date })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = validateTrainSearch(p)
    if (err) return setError(err)
    go(trainSearchToQuery(p))
  }

  const switches = (
    <SwitchStack>
      <SwitchPill label="Available Berths Only" checked={!!p.avail} onChange={(avail) => update({ avail: avail || undefined })} />
      <SwitchPill label="Flexible Date" checked={!!p.flex} onChange={(flex) => update({ flex: flex || undefined })} />
    </SwitchStack>
  )

  return (
    <form onSubmit={submit} noValidate data-service="trains">
      {!compact && <SubNav label="Train services" title="Trains" icon={<TrainFront aria-hidden />} items={RAIL_LINKS} />}
      {/* compact (the results bar): the quota is a field in the one-line bar instead of a row of chips above it */}
      {!compact && <OptionRow>{switches}</OptionRow>}
      <SearchSlab compact={compact}>
        <PairCell span={4} spanMd={compact ? 6 : 12} spanSm={12} onSwap={() => update({ from: p.to, to: p.from })}>
          <Pane name="from">
            <LocationField kind="station" label="From" codeInline={!compact} value={p.from} onChange={(from) => update({ from })} />
          </Pane>
          <Pane name="to">
            <LocationField kind="station" label="To" codeInline={!compact} value={p.to} onChange={(to) => update({ to })} />
          </Pane>
        </PairCell>
        <Pane name="date">
          <Cell span={2} spanMd={compact ? 3 : 6} spanSm={6}>
            <DateField label={compact ? 'Date' : 'Journey Date'} icon={compact ? <CalendarDays /> : undefined} hideSub={!compact} value={p.date} max={addDays(todayISO(), 60)} onChange={(date) => update({ date })} quickPicks footer="Reservations open 60 days ahead · Tatkal opens a day before" />
          </Cell>
        </Pane>
        {/* passengers: a field of the results bar and of a phone's search card (the hero form doesn't show it) */}
        <Pane name="pax" phoneOnly={!compact}>
          <SelectSegment span={2} spanMd={3} spanSm={6} label="Passengers" icon={compact ? <UserRound /> : undefined} chevron value={String(p.pax)} options={PAX} onChange={(v) => update({ pax: Number(v) })} />
        </Pane>
        <Pane name="class">
          <SelectSegment span={2} spanMd={compact ? 4 : 6} spanSm={compact ? 5 : 6} label={compact ? 'Class' : 'Travel Class'} icon={compact ? <Armchair /> : undefined} chevron value={p.cls} options={CLASS_OPTIONS} onChange={(cls) => update({ cls })} />
        </Pane>
        <Pane name="quota">
          <SelectSegment span={2} spanMd={compact ? 4 : 6} spanSm={compact ? 5 : 6} label="Quota" icon={compact ? <Ticket /> : undefined} chevron value={p.quota} options={QUOTA_OPTIONS} onChange={setQuota} />
        </Pane>
        {/* inside the hero bar the switches sit beside the button (in the plain card they are in the row above) */}
        {!compact && (
          <Pane name="toggles" jetOnly>
            {switches}
          </Pane>
        )}
        <Pane name="go">
          <SearchSubmit span={2} spanMd={compact ? 4 : 6} spanSm={compact ? 2 : 12} label={compact ? 'Search' : 'Search Trains'} compact={compact} />
        </Pane>
      </SearchSlab>
      <FormError message={error} />
    </form>
  )
}
