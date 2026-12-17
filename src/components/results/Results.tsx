import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/cn'
import { SelectSegment } from '../search/SearchUI'
import { Button } from '../ui/Button'
import { Skeleton } from '../ui/Feedback'
import { Modal } from '../ui/Overlay'
import s from './Results.module.css'

/** The header's sticky `top` on wide screens (Results.module.css): its top padding slides off, the card stays. */
const STICKY_TOP = -10

/** Whether a sticky element has reached its pinned position (the page has scrolled it up to `top`). */
function useStuck(ref: RefObject<HTMLElement | null>, top: number): boolean {
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      const el = ref.current
      if (el) setStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= top + 0.5)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [ref, top])
  return stuck
}

/**
 * The search form, open at every size so a search can be changed right there: a one-line bar on wide screens, a few
 * short lines of fields on narrower ones. The eyebrow, title and meta say the same in words, for screen readers.
 * `sort` (a SortField) joins the bar's line, just before the Search button, on wide screens only:
 * there it replaces the page's SortBar, which narrower screens keep.
 * `dates` (a DateStrip) is the card's second line, with `count` beside it on wide screens.
 * `note` (one or more SearchNotes, e.g. nearby airports) sits at the foot of the same card, not as a card of its own.
 */
export function ResultsHeader({
  eyebrow,
  title,
  meta,
  form,
  sort,
  dates,
  count,
  note,
}: {
  eyebrow: ReactNode
  title: ReactNode
  meta: ReactNode
  form: ReactNode
  sort?: ReactNode
  dates?: ReactNode
  count?: number
  note?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const stuck = useStuck(ref, STICKY_TOP)
  // the pinned header's bottom edge, so the filters panel can pin just under it (Results.module.css)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const ro = new ResizeObserver(() => root.style.setProperty('--results-pin', `${el.offsetHeight + STICKY_TOP}px`))
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--results-pin')
    }
  }, [])
  return (
    // data-results: the page sheet turns navy for results (Backdrop.module.css).
    // Wide screens pin the header to the top as the page scrolls; data-stuck gives it a solid backdrop then.
    <div ref={ref} className={s.header} data-results="" data-stuck={stuck || undefined}>
      <div className={s.glow} aria-hidden />
      <div className="container">
        <div className={s.headRow}>
          <p>{eyebrow}</p>
          <h1>{title}</h1>
          <p>{meta}</p>
        </div>
        <div className={s.searchCard}>
          <div className={s.bar} data-surface="light">
            {form}
            {sort && <div className={s.sortSlot}>{sort}</div>}
          </div>
          {dates && (
            <div className={s.dates}>
              {dates}
              {count !== undefined && (
                <span className={s.count}>
                  {count} result{count === 1 ? '' : 's'}
                </span>
              )}
            </div>
          )}
          {note && <div className={s.cardNotes}>{note}</div>}
        </div>
      </div>
    </div>
  )
}

/** A line at the foot of the search card (ResultsHeader's `note`): an icon, the text and an optional action. */
export function SearchNote({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.cardNote}>
      {icon}
      <span className={s.cardNoteText}>{children}</span>
      {action}
    </div>
  )
}

/** "Sort by" as a field of the one-line search bar (pass it to ResultsHeader's `sort`). It sorts at once. */
export function SortField<T extends string>({ options, value, onChange }: { options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return <SelectSegment span={3} label="Sort by" icon={<ArrowUpDown />} value={value} options={options} onChange={onChange} />
}

export interface DateStripDay {
  date: string
  top: string
  main: string
  sub?: ReactNode
  disabled?: boolean
  highlight?: boolean
}

/** Room the ‹ › buttons take at the ends of the strip. */
const STRIP_NAV = 40

/**
 * A sideways-scrolling row of days. ‹ › buttons (and a fade) appear at whichever end has more days.
 * `onSelect` also gets the day's distance from the strip's left edge; passed back as `x` (see useDateStrip), the
 * day stays exactly where it was clicked, even if the page is rebuilt or days are added before it.
 */
export function DateStrip({ days, value, x, onSelect, loading }: { days: DateStripDay[]; value: string; x?: number; onSelect: (date: string, x: number) => void; loading?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const first = days[0]?.date
  useLayoutEffect(() => {
    const el = ref.current
    const day = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!el || !day) return
    const left = day.offsetLeft - el.offsetLeft
    const place = () => {
      if (x !== undefined) el.scrollLeft = left - Math.max(STRIP_NAV, Math.min(x, el.clientWidth - day.offsetWidth - STRIP_NAV))
      else {
        // picked elsewhere (the Date field, a train's own calendar): only move if the day is out of sight or under an arrow
        const start = el.scrollLeft > 2 ? STRIP_NAV : 0
        const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2 ? STRIP_NAV : 0
        if (left < el.scrollLeft + start || left + day.offsetWidth > el.scrollLeft + el.clientWidth - end) el.scrollLeft = left - Math.min(2 * day.offsetWidth, (el.clientWidth - day.offsetWidth) / 2)
      }
      return el.scrollLeft
    }
    let placed = place()
    // the strip narrows once the result count shows beside it: place the day again, unless it was scrolled since
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.scrollLeft - placed) < 2) placed = place()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [first, value, x])
  const [more, setMore] = useState({ before: false, after: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setMore({ before: el.scrollLeft > 2, after: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    // the observer also reports once on start, which sets the first state
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', measure)
    }
  }, [])
  const page = (dir: 1 | -1) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const fade = more.before && more.after ? 'both' : more.before ? 'start' : more.after ? 'end' : undefined
  return (
    <div className={s.stripWrap} data-fade={fade}>
      {more.before && (
        <button type="button" className={cn(s.stripNav, s.stripPrev)} onClick={() => page(-1)} aria-label="Earlier dates">
          <ChevronLeft />
        </button>
      )}
      {more.after && (
        <button type="button" className={cn(s.stripNav, s.stripNext)} onClick={() => page(1)} aria-label="Later dates">
          <ChevronRight />
        </button>
      )}
      <div ref={ref} className={s.strip} role="tablist" aria-label="Nearby dates">
        {days.map((d) => (
          <button
            key={d.date}
            type="button"
            role="tab"
            aria-selected={d.date === value}
            disabled={d.disabled}
            className={cn(s.stripDay, d.date === value && s.stripOn)}
            onClick={(e) => {
              const el = ref.current!
              onSelect(d.date, e.currentTarget.offsetLeft - el.offsetLeft - el.scrollLeft)
            }}
          >
            {/* two slim lines: "THU 17 Dec", then the price or availability */}
            <span className={s.stripMain}>
              <span className={s.stripTop}>{d.top}</span> {d.main}
            </span>
            <span className={cn(s.stripSub, d.highlight && s.stripCheap)}>{loading ? <Skeleton w={40} h={9} /> : (d.sub ?? '—')}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export interface SortOption<T extends string> {
  id: T
  label: string
  meta?: ReactNode
}

export function SortBar<T extends string>({ options, value, onChange, count, onOpenFilters, activeFilters }: { options: SortOption<T>[]; value: T; onChange: (v: T) => void; count?: number; onOpenFilters?: () => void; activeFilters?: number }) {
  return (
    <div className={s.sortWrap}>
      <div className={s.sort} role="radiogroup" aria-label="Sort results">
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className={cn(s.sortItem, o.id === value && s.sortOn)} onClick={() => onChange(o.id)}>
            <span>{o.label}</span>
            {o.meta && <em>{o.meta}</em>}
          </button>
        ))}
      </div>
      <div className={s.sortSide}>
        {count !== undefined && <span className={s.count}>{count} result{count === 1 ? '' : 's'}</span>}
        {onOpenFilters && (
          <Button variant="secondary" size="sm" className={s.filterBtn} iconLeft={<SlidersHorizontal />} onClick={onOpenFilters}>
            Filters{activeFilters ? ` · ${activeFilters}` : ''}
          </Button>
        )}
      </div>
    </div>
  )
}

/** Desktop: sticky sidebar. Mobile: the same content inside a bottom sheet. */
export function ResultsLayout({
  filters,
  children,
  activeFilters,
  onReset,
  mobileOpen,
  onMobileClose,
  resultCount,
  promo,
}: {
  filters?: ReactNode
  children: ReactNode
  activeFilters?: number
  onReset?: () => void
  mobileOpen?: boolean
  onMobileClose?: () => void
  resultCount?: number
  /** Wide screens: a column in the left margin (ResultsPromo), pinned beside the filters. */
  promo?: ReactNode
}) {
  return (
    <div className={cn('container', s.layout, !filters && s.noFilters)}>
      {promo && (
        <div className={s.promoRail}>
          <div className={s.promoStick}>{promo}</div>
        </div>
      )}
      {filters && (
        <aside className={s.aside} aria-label="Filters">
          <div className={s.asideHead}>
            <strong>Filters</strong>
            {!!activeFilters && onReset && (
              <button type="button" onClick={onReset}>
                Reset ({activeFilters})
              </button>
            )}
          </div>
          {filters}
        </aside>
      )}
      <div className={s.main}>{children}</div>
      {filters && onMobileClose && (
        <Modal
          open={!!mobileOpen}
          onClose={onMobileClose}
          title="Filters"
          placement="bottom"
          footer={
            <>
              {onReset && (
                <Button variant="ghost" onClick={onReset}>
                  Reset
                </Button>
              )}
              <Button variant="primary" onClick={onMobileClose}>
                Show {resultCount ?? ''} results
              </Button>
            </>
          }
        >
          {filters}
        </Modal>
      )}
    </div>
  )
}

/** A filter section. With `search`, a small box in its header narrows a long list (e.g. airlines). */
export function FilterGroup({
  title,
  children,
  defaultOpen = true,
  search,
}: {
  title: string
  children: ReactNode
  defaultOpen?: boolean
  search?: { value: string; onChange: (q: string) => void; placeholder: string }
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={s.group}>
      <div className={s.groupTop}>
        <button type="button" className={s.groupHead} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {title}
          <ChevronDown className={cn(s.groupChev, open && s.groupChevOpen)} />
        </button>
        {search && open && (
          <label className={s.groupSearch}>
            <Search aria-hidden />
            <input type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder={search.placeholder} aria-label={`Search ${title.toLowerCase()}`} />
          </label>
        )}
      </div>
      {open && <div className={s.groupBody}>{children}</div>}
    </div>
  )
}

/** Shown in a searched filter group when nothing matches. */
export function FacetEmpty({ children }: { children: ReactNode }) {
  return <p className={s.facetEmpty}>{children}</p>
}

/** A small sub-heading inside a filter group ("Connect via", "Boarding points"). */
export function FacetLabel({ children }: { children: ReactNode }) {
  return <span className={s.facetHeading}>{children}</span>
}

export function FacetRow({ checked, onChange, label, meta, swatch }: { checked: boolean; onChange: () => void; label: ReactNode; meta?: ReactNode; swatch?: string }) {
  return (
    <label className={s.facet}>
      <input type="checkbox" checked={checked} onChange={onChange} className={s.facetInput} />
      <span className={s.facetBox} aria-hidden />
      {swatch && <i className={s.swatch} style={{ background: swatch }} />}
      <span className={s.facetLabel}>{label}</span>
      {meta && <span className={s.facetMeta}>{meta}</span>}
    </label>
  )
}

export function WindowGrid({ children }: { children: ReactNode }) {
  return <div className={s.windows}>{children}</div>
}

export function WindowTile({ active, onClick, icon, label, range }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; range: string }) {
  return (
    <button type="button" aria-pressed={active} className={cn(s.window, active && s.windowOn)} onClick={onClick}>
      {icon}
      <strong>{label}</strong>
      <span>{range}</span>
    </button>
  )
}

export function PriceSlider({ min, max, value, onChange, format }: { min: number; max: number; value: number | null; onChange: (v: number | null) => void; format: (n: number) => string }) {
  const current = value ?? max
  return (
    <div className={s.slider}>
      <div className={s.sliderVals}>
        <span>{format(min)}</span>
        <strong>Up to {format(current)}</strong>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={Math.max(1, Math.round((max - min) / 100))}
        value={current}
        onChange={(e) => {
          const v = Number(e.target.value)
          onChange(v >= max ? null : v)
        }}
        style={{ ['--fill' as string]: `${((current - min) / Math.max(1, max - min)) * 100}%` }}
        aria-label="Maximum price"
      />
    </div>
  )
}

export function ResultSkeletons({ count = 5, height = 128 }: { count?: number; height?: number }) {
  return (
    <div className={s.skeletons} aria-busy="true" aria-label="Loading results">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={s.skelCard} style={{ height, animationDelay: `${i * 80}ms` }}>
          <Skeleton w={44} h={44} r={12} />
          <div className={s.skelMid}>
            <Skeleton w="38%" h={16} />
            <Skeleton w="72%" h={10} />
            <Skeleton w="54%" h={10} />
          </div>
          <Skeleton w={96} h={36} r={10} />
        </div>
      ))}
    </div>
  )
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return <div className={cn(s.notice, tone === 'warn' && s.noticeWarn)}>{children}</div>
}
