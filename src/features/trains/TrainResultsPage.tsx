import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { appConfig } from '@/config/app.config'
import { ArrowLeftRight, Info } from 'lucide-react'
import { Roundel } from '@/components/brand/Brand'
import { DateStrip, FacetRow, FilterGroup, InvalidSearchGuard, Notice, ResultSkeletons, ResultsHeader, ResultsLayout, ResultsPromo, SortBar, SortField, WindowGrid, WindowTile } from '@/components/results'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Overlay'
import { useDocumentTitle } from '@/hooks'
import { cn } from '@/lib/cn'
import { smoothScroll } from '@/lib/smoothScroll'
import { addDays, dateOf, todayISO } from '@/lib/dates'
import { formatDate, pluralize } from '@/lib/format'
import { TIME_WINDOWS, toggle } from '@/services/shared/timeWindows'
import { useTrainDateSummary, useTrainSearch } from '@/services/trains/api'
import { trainToCheckoutItem } from '@/services/trains/checkout'
import { applyTrainFilters, countActiveTrainFilters, EMPTY_TRAIN_FILTERS, sortTrains, visibleTrainClasses, type TrainFilters, type TrainSort } from '@/services/trains/filters'
import { parseTrainSearch, trainSearchToQuery } from '@/services/trains/query'
import { CLASS_INFO, QUOTA_LABEL, TRAIN_TYPE_LABEL, type Train, type TrainClass, type TrainSearchParams, type TrainType } from '@/services/trains/types'
import { useStartCheckout } from '../checkout/useStartCheckout'
import { ClassTools, type TrainAlternative } from './ClassTools'
import { TrainCard } from './TrainCard'
import s from './TrainCard.module.css'
import { TrainSearchForm } from './TrainSearchForm'

const STRIP_DAYS = appConfig.search.dateStripDays

/** "Sort by" in the search bar (wide screens). */
const SORT_FIELD: Array<{ value: TrainSort; label: string }> = [
  { value: 'departure', label: 'Departure: Earliest' },
  { value: 'duration', label: 'Duration: Quickest' },
  { value: 'arrival', label: 'Arrival: Earliest' },
  { value: 'availability', label: 'Availability: Best' },
]

export default function TrainResultsPage() {
  const [sp] = useSearchParams()
  const params = useMemo(() => parseTrainSearch(sp), [sp])
  // a new search starts fresh, but another date of the same search keeps the chosen class, filters and sort
  const searchKey = useMemo(() => JSON.stringify({ ...params, date: undefined }), [params])
  return (
    <div data-service="trains">
      <InvalidSearchGuard service="trains" valid={!!params} form={<TrainSearchForm tone="light" />}>
        {params && <TrainResults key={searchKey} params={params} />}
      </InvalidSearchGuard>
    </div>
  )
}

function RouteDrawer({ train, onClose }: { train: Train | null; onClose: () => void }) {
  return (
    <Modal open={!!train} onClose={onClose} placement="right" tone="trains" title={train ? `${train.number} · ${train.name}` : ''} description={train ? `${train.stops.length} stations · ${train.distanceKm} km` : undefined}>
      {train && (
        <ol className={s.stops}>
          {train.stops.map((st, i) => (
            <li key={st.code + i} className={cn(s.stop, (i === 0 || i === train.stops.length - 1) && s.terminal)}>
              <span className={s.stopDot} aria-hidden />
              <div className={s.stopName}>
                <strong>{st.name}</strong>
                <span>
                  {st.code} · Day {st.day} · {st.distanceKm} km{st.haltMin ? ` · ${st.haltMin} min halt` : ''}
                </span>
              </div>
              <div className={s.stopTimes}>
                {st.arrive ?? 'Starts'}
                <span>{st.depart ? `dep ${st.depart}` : 'Ends'}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}

function TrainResults({ params }: { params: TrainSearchParams }) {
  const [, setSp] = useSearchParams()
  const { data, isLoading, isError, error, refetch, isPlaceholderData: updating } = useTrainSearch(params)
  const [filters, setFilters] = useState<TrainFilters>(() => ({ ...EMPTY_TRAIN_FILTERS, classes: params.cls !== 'ALL' ? [params.cls] : [], availableOnly: !!params.avail }))
  const [sort, setSort] = useState<TrainSort>('departure')
  // the chosen class, by train number: a train's id changes with the date, and another date (a day picked in the
  // class's availability row, or on the strip) keeps the same train and class open. Only a flexible search lists a
  // train on more than one day, so only there does the day pick the card. calStart: where that row started.
  const [selection, setSelection] = useState<{ number: string; day: string; cls: TrainClass; calStart?: string } | null>(null)
  const isSelected = (t: Train) => selection?.number === t.number && (!params.flex || selection.day === dateOf(t.departAt))
  // a day picked in a card's row: that card keeps its place on screen while the list changes around it
  const pin = useRef<{ number: string; day: string; top: number } | null>(null)
  useLayoutEffect(() => {
    const p = pin.current
    if (!p) return
    const keep = () => {
      const top = document.querySelector(`[data-train="${p.number}"]`)?.getBoundingClientRect().top
      if (top !== undefined && Math.abs(top - p.top) > 1) smoothScroll.to(window.scrollY + top - p.top, { immediate: true })
    }
    keep()
    if (params.date === p.day && !updating) {
      pin.current = null
      // once more after the router's own scroll handling for the new address
      requestAnimationFrame(keep)
    }
  })
  const [routeOf, setRouteOf] = useState<Train | null>(null)
  const [mobileFilters, setMobileFilters] = useState(false)
  const startCheckout = useStartCheckout()

  const stripStart = addDays(params.date, -2) < todayISO() ? todayISO() : addDays(params.date, -2)
  const dates = useTrainDateSummary(params.from, params.to, stripStart, STRIP_DAYS)
  const trains = useMemo(() => data?.trains ?? [], [data])
  const sorted = useMemo(() => sortTrains(applyTrainFilters(trains, filters), sort), [trains, filters, sort])
  const presentClasses = useMemo(() => [...new Set(trains.flatMap((t) => t.classes.map((c) => c.cls)))], [trains])
  const presentTypes = useMemo(() => [...new Set(trains.map((t) => t.type))], [trains])
  const set = (patch: Partial<TrainFilters>) => setFilters((f) => ({ ...f, ...patch }))
  const active = countActiveTrainFilters(filters)
  // a waitlisted pick points at confirmed seats: another class on the same train first, then the same class elsewhere
  const alternativesFor = (train: Train, cls: TrainClass): TrainAlternative[] => {
    const chosen = train.classes.find((c) => c.cls === cls)
    if (!chosen || chosen.status === 'AVL') return []
    const sameTrain = train.classes.filter((c) => c.cls !== cls && c.status === 'AVL').map((c) => ({ train, cls: c }))
    const elsewhere = trains
      .filter((t) => t.id !== train.id)
      .map((t) => ({ train: t, cls: t.classes.find((c) => c.cls === cls && c.status === 'AVL') }))
      .filter((a): a is TrainAlternative => !!a.cls)
      .sort((a, b) => Math.abs(new Date(a.train.departAt).getTime() - new Date(train.departAt).getTime()) - Math.abs(new Date(b.train.departAt).getTime() - new Date(train.departAt).getTime()))
    return [...sameTrain.slice(0, 1), ...elsewhere].slice(0, 3)
  }
  const pickAlternative = (a: TrainAlternative) => {
    setSelection({ number: a.train.number, day: dateOf(a.train.departAt), cls: a.cls.cls })
    if (filters.classes.length && !filters.classes.includes(a.cls.cls)) set({ classes: [...filters.classes, a.cls.cls] })
    requestAnimationFrame(() => document.getElementById(`train-${a.train.id}`)?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }
  const fares = trains.flatMap((t) => t.classes.map((c) => c.fare))
  const lowestFare = fares.length ? Math.min(...fares) : null
  useDocumentTitle(data ? `${data.from.name} to ${data.to.name} trains` : 'Trains')

  const filterPanel = (
    <>
      <FilterGroup title="Availability">
        <FacetRow checked={filters.availableOnly} onChange={() => set({ availableOnly: !filters.availableOnly })} label="Confirmed or RAC only" />
      </FilterGroup>
      <FilterGroup title="Class">
        {presentClasses.map((c) => (
          <FacetRow key={c} checked={filters.classes.includes(c)} onChange={() => set({ classes: toggle(filters.classes, c) })} label={`${c} · ${CLASS_INFO[c].label}`} />
        ))}
      </FilterGroup>
      <FilterGroup title="Departure time">
        <WindowGrid>
          {TIME_WINDOWS.map((w) => (
            <WindowTile key={w.id} active={filters.departWindows.includes(w.id)} onClick={() => set({ departWindows: toggle(filters.departWindows, w.id) })} icon={<w.icon />} label={w.label} range={w.range} />
          ))}
        </WindowGrid>
      </FilterGroup>
      <FilterGroup title="Train type">
        {presentTypes.map((t: TrainType) => (
          <FacetRow key={t} checked={filters.types.includes(t)} onChange={() => set({ types: toggle(filters.types, t) })} label={TRAIN_TYPE_LABEL[t]} meta={trains.filter((x) => x.type === t).length} />
        ))}
      </FilterGroup>
    </>
  )

  return (
    <>
      <ResultsHeader
        eyebrow={
          <>
            <Roundel service="trains" size={20} /> Trains · {QUOTA_LABEL[params.quota]} quota
          </>
        }
        title={
          data ? (
            <>
              {data.from.name} <ArrowLeftRight size={22} style={{ opacity: 0.35 }} /> {data.to.name}
            </>
          ) : (
            `${params.from} → ${params.to}`
          )
        }
        meta={`${formatDate(params.date, 'long')}${params.flex ? ' ± 1 day' : ''} · ${pluralize(params.pax, 'passenger')}${params.cls !== 'ALL' ? ` · ${params.cls}` : ''}`}
        // keyed by date: the results stay put on another date, but the bar's Date field must follow it
        form={<TrainSearchForm key={params.date} initial={params} compact tone="light" />}
        sort={<SortField value={sort} onChange={setSort} options={SORT_FIELD} />}
        count={isLoading ? undefined : sorted.length}
        dates={
          <DateStrip
            value={params.date}
            onSelect={(date) => {
              setSelection((sel) => sel && { ...sel, day: date })
              setSp(trainSearchToQuery({ ...params, date }))
            }}
            loading={dates.isLoading}
            days={Array.from({ length: STRIP_DAYS }, (_, i) => {
              const date = addDays(stripStart, i)
              const d = dates.data?.find((x) => x.date === date)
              return {
                date,
                top: formatDate(date, 'weekday'),
                main: formatDate(date, 'short'),
                sub: d ? (d.trains ? `${d.available} of ${d.trains} AVL` : 'No trains') : undefined,
                highlight: !!d && d.trains > 0 && d.available === d.trains,
                disabled: date > addDays(todayISO(), 60),
              }
            })}
          />
        }
      />
      <ResultsLayout filters={filterPanel} activeFilters={active} onReset={() => setFilters(EMPTY_TRAIN_FILTERS)} mobileOpen={mobileFilters} onMobileClose={() => setMobileFilters(false)} resultCount={sorted.length}
        promo={<ResultsPromo service="trains" alert={data ? { id: `trains:${params.from}-${params.to}:${params.date}`, label: `Trains ${data.from.name} → ${data.to.name} · ${formatDate(params.date, 'short')}`, price: lowestFare } : undefined} />}
      >
        {/* narrow screens only: wide ones sort from the search card */}
        <SortBar
          value={sort}
          onChange={setSort}
          count={isLoading ? undefined : sorted.length}
          onOpenFilters={() => setMobileFilters(true)}
          activeFilters={active}
          options={[
            { id: 'departure', label: 'Departure', meta: 'Earliest first' },
            { id: 'duration', label: 'Duration', meta: 'Quickest first' },
            { id: 'arrival', label: 'Arrival', meta: 'Earliest first' },
            { id: 'availability', label: 'Availability', meta: 'Best chance' },
          ]}
        />
        {isLoading ? (
          <ResultSkeletons height={200} />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : !trains.length ? (
          <EmptyState title="No trains run on this date" body="Some trains don’t run daily. Pick another date from the strip above to see what runs then." />
        ) : !sorted.length ? (
          <EmptyState
            title="No trains match these filters"
            body={`${trains.length} trains are hidden by your filters.`}
            action={
              <Button variant="secondary" onClick={() => setFilters(EMPTY_TRAIN_FILTERS)}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            {params.flex && (
              <Notice>
                <Info /> Flexible dates: trains a day either side of {formatDate(params.date, 'medium')} are included. Check the date on each train.
              </Notice>
            )}
            {sorted.map((t) => (
              <TrainCard
                // by number, so another date updates the cards in place (a flexible search can list a train twice)
                key={params.flex ? t.id : t.number}
                train={t}
                updating={updating}
                pax={params.pax}
                classes={visibleTrainClasses(t, filters)}
                selectedClass={isSelected(t) ? selection?.cls : undefined}
                onSelectClass={(c) => setSelection({ number: t.number, day: dateOf(t.departAt), cls: c.cls })}
                onShowRoute={() => setRouteOf(t)}
                onBook={(c) => startCheckout(trainToCheckoutItem(params, t, c))}
                extra={
                  selection && isSelected(t) ? (
                    <ClassTools
                      params={params}
                      train={t}
                      cls={selection.cls}
                      day={params.flex ? dateOf(t.departAt) : params.date}
                      start={selection.calStart}
                      alternatives={alternativesFor(t, selection.cls)}
                      onPickDate={(date, calStart) => {
                        const top = document.querySelector(`[data-train="${t.number}"]`)?.getBoundingClientRect().top
                        pin.current = top === undefined ? null : { number: t.number, day: date, top }
                        setSelection({ ...selection, day: date, calStart })
                        // the same page, another date: stay where you are rather than jump to the top
                        setSp(trainSearchToQuery({ ...params, date }), { preventScrollReset: true })
                      }}
                      onPickAlternative={pickAlternative}
                    />
                  ) : undefined
                }
              />
            ))}
            <Notice>
              <Info /> Availability refreshes every few minutes. Waitlisted tickets that don’t confirm at charting are cancelled and refunded automatically.
            </Notice>
          </>
        )}
      </ResultsLayout>
      <RouteDrawer train={routeOf} onClose={() => setRouteOf(null)} />
    </>
  )
}
