import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeftRight, ArrowRight, ChevronDown, Search } from 'lucide-react'
import { SERVICES, type ServiceId } from '@/config/services'
import { cn } from '@/lib/cn'
import { smoothScroll } from '@/lib/smoothScroll'
import s from './Search.module.css'

/** The white slab that holds a row of search segments. */
export function SearchSlab({ children, className, compact }: { children: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn(s.slab, compact && s.compact, className)} data-part="slab">
      {children}
    </div>
  )
}

/**
 * Names the area of a vehicle (a window, a door panel, a roof sign) that its children sit in
 * when the form is drawn inside the hero vehicle art (components/layout/VehicleArt). Everywhere
 * else it is transparent to layout, so forms look exactly as before.
 * `jetOnly` / `phoneOnly`: a field only the hero bar, or only a phone's search card, has room for (pass both for both).
 */
export function Pane({ name, children, jetOnly, phoneOnly }: { name: string; children: ReactNode; jetOnly?: boolean; phoneOnly?: boolean }) {
  return (
    <div className={cn(s.pane, jetOnly && s.paneJetOnly, phoneOnly && (jetOnly ? s.paneOnPhones : s.panePhoneOnly))} data-pane={name}>
      {children}
    </div>
  )
}

type SpanProps = { span?: number; spanMd?: number; spanSm?: number }

/** three fields to a line on phones */
const isSmall = (spanSm?: number) => (spanSm ?? 12) <= 4

export function spanStyle({ span = 2, spanMd, spanSm }: SpanProps): CSSProperties {
  return { ['--span' as string]: span, ['--span-md' as string]: spanMd ?? Math.min(6, span * 2), ['--span-sm' as string]: spanSm ?? 12 }
}

/** Static label/value/sub triad — used inside segment buttons. An icon (results bar) sits to their left. */
export function SegmentBody({ label, value, sub, placeholder, icon }: { label: string; value?: ReactNode; sub?: ReactNode; placeholder?: string; icon?: ReactNode }) {
  return (
    <>
      {icon && (
        <span className={s.segIcon} aria-hidden>
          {icon}
        </span>
      )}
      <span className={s.segLabel}>{label}</span>
      <span className={cn(s.segValue, !value && s.segPlaceholder)}>{value || placeholder}</span>
      {sub !== undefined && <span className={s.segSub}>{sub || ' '}</span>}
    </>
  )
}

export function SegmentButton({
  label,
  value,
  sub,
  placeholder,
  active,
  invalid,
  icon,
  className,
  ...rest
}: Omit<ComponentProps<'button'>, 'value'> & { label: string; value?: ReactNode; sub?: ReactNode; placeholder?: string; active?: boolean; invalid?: boolean; icon?: ReactNode }) {
  return (
    <button type="button" className={cn(s.segment, !!icon && s.withIcon, active && s.segActive, invalid && s.segInvalid, className)} aria-expanded={active} {...rest}>
      <SegmentBody label={label} value={value} sub={sub} placeholder={placeholder} icon={icon} />
    </button>
  )
}

/** Grid cell wrapper — gives each field its column span. */
export function Cell({ children, className, ...span }: SpanProps & { children: ReactNode; className?: string }) {
  return (
    <div className={cn(s.cell, isSmall(span.spanSm) && s.cellSmall, className)} style={spanStyle(span)}>
      {children}
    </div>
  )
}

/** A segment backed by a native <select> (keyboard & mobile friendly). */
export function SelectSegment<T extends string>({
  label,
  value,
  sub,
  options,
  onChange,
  chevron,
  icon,
  ...span
}: SpanProps & {
  label: string
  value: T
  sub?: ReactNode
  /** `short`: what the field shows once chosen (the list keeps the full label). */
  options: Array<{ value: T; label: string; short?: string }>
  onChange: (v: T) => void
  chevron?: boolean
  icon?: ReactNode
}) {
  const current = options.find((o) => o.value === value)
  const shown = current?.short ?? current?.label
  return (
    <div className={s.cell} style={spanStyle(span)}>
      <label className={cn(s.segment, s.selectSeg, !!icon && s.withIcon)}>
        <SegmentBody
          icon={icon}
          label={label}
          value={
            chevron ? (
              <>
                {shown}
                <ChevronDown aria-hidden />
              </>
            ) : (
              shown
            )
          }
          sub={sub}
        />
        <select className={s.nativeSelect} value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

/** A segment with an inline text/number input. */
export function InputSegment({ label, sub, suffix, span, spanMd, spanSm, className, ...rest }: SpanProps & ComponentProps<'input'> & { label: string; sub?: ReactNode; suffix?: ReactNode }) {
  return (
    <div className={cn(s.cell, isSmall(spanSm) && s.cellSmall, className)} style={spanStyle({ span, spanMd, spanSm })}>
      <label className={cn(s.segment, s.inputSeg)}>
        <span className={s.segLabel}>{label}</span>
        <span className={s.inputRow}>
          <input className={s.segInput} {...rest} />
          {suffix && <span className={s.inputSuffix}>{suffix}</span>}
        </span>
        {sub !== undefined && <span className={s.segSub}>{sub || ' '}</span>}
      </label>
    </div>
  )
}

export function SwapButton({ onClick, label = 'Swap origin and destination' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className={s.swap} data-part="swap" onClick={onClick} aria-label={label} title={label}>
      <ArrowLeftRight />
    </button>
  )
}

/** Two location cells sharing one swap button. */
export function PairCell({ children, onSwap, ...span }: SpanProps & { children: ReactNode; onSwap: () => void }) {
  return (
    <div className={cn(s.cell, s.pair)} style={spanStyle(span)} data-part="pair">
      {children}
      <SwapButton onClick={onSwap} />
    </div>
  )
}

export function SearchSubmit({ label = 'Search', loading, compact, ...span }: SpanProps & { label?: string; loading?: boolean; compact?: boolean }) {
  return (
    <div className={cn(s.cell, s.submitCell)} style={spanStyle(span)}>
      <button type="submit" className={cn(s.submit, compact && s.submitCompact)} disabled={loading}>
        <Search className={s.submitIcon} />
        <span>{label}</span>
        <ArrowRight className={s.submitArrow} />
      </button>
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className={s.formError} role="alert" data-part="error">
      {message}
    </p>
  )
}

/** A compact pill backed by a native <select> — for option rows (fare type and the like). */
export function SelectPill<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  suffix = '',
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (v: T) => void
  icon?: ReactNode
  /** Appended to the shown value, e.g. " fare". */
  suffix?: string
}) {
  const current = options.find((o) => o.value === value)
  return (
    <label className={s.pill} data-part="pill" data-on={value !== options[0]?.value || undefined}>
      {icon}
      <span>
        {current?.label}
        {suffix}
      </span>
      <ChevronDown className={s.pillChevron} aria-hidden />
      <select className={s.nativeSelect} value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** An on/off pill with a sliding knob — for option rows. */
export function SwitchPill({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (checked: boolean) => void; icon?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={s.pill} data-part="switch" onClick={() => onChange(!checked)}>
      {icon}
      <span>{label}</span>
      <span className={s.knob} data-knob aria-hidden />
    </button>
  )
}

/** On/off switches kept together (two SwitchPills): a row in the form, a stacked pair inside a hero bar. */
export function SwitchStack({ children }: { children: ReactNode }) {
  return (
    <div className={s.switches} data-part="switches">
      {children}
    </div>
  )
}

export interface SubNavItem {
  label: string
  icon: ReactNode
  /** A route (`to`) or a section on this page (`hash`, scrolled to smoothly). */
  to?: string
  hash?: string
  current?: boolean
}

/**
 * A service's own pages, above its search form ("Book Train Tickets · PNR Status · …"). On a hero vehicle it
 * rides on the body above the search bar; elsewhere it is a scrolling row of small links.
 */
export function SubNav({ label, title, icon, items }: { label: string; title: string; icon: ReactNode; items: SubNavItem[] }) {
  return (
    <nav className={s.subnav} data-part="subnav" aria-label={label}>
      <span className={s.subnavTitle} aria-hidden>
        {icon}
        {title}
      </span>
      {items.map((it) =>
        it.hash ? (
          <a
            key={it.label}
            href={`#${it.hash}`}
            className={s.subnavItem}
            onClick={(e) => {
              e.preventDefault()
              smoothScroll.to(`#${it.hash}`, { offset: -96, immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches })
            }}
          >
            {it.icon}
            {it.label}
          </a>
        ) : (
          <Link key={it.label} to={it.to ?? '#'} className={s.subnavItem} aria-current={it.current ? 'page' : undefined}>
            {it.icon}
            {it.label}
          </Link>
        ),
      )}
    </nav>
  )
}

export function OptionRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn(s.optionRow, className)} data-part="options">
      {children}
    </div>
  )
}

/**
 * Bus / Train / Cab switcher chips. Only shown when the form is drawn on a hero vehicle
 * (VehicleArt), where they ride on the body above the fields; hidden everywhere else.
 */
export function ServiceTabs({ active, services = ['buses', 'trains' /* , 'cabs' */] }: { active: ServiceId; services?: ServiceId[] }) {
  return (
    <nav className={s.vehicleTabs} data-part="tabs" aria-label="Switch service">
      {services.map((id) => {
        const m = SERVICES[id]
        const Icon = m.icon
        return (
          <Link key={id} to={m.path} className={cn(s.vehicleTab, id === active && s.vehicleTabOn)} aria-current={id === active ? 'page' : undefined}>
            <Icon /> {m.label}
          </Link>
        )
      })}
    </nav>
  )
}
