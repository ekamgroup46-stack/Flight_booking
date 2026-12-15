import { Fragment, useEffect, useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Minus, Plus, Search } from 'lucide-react'
import { DIAL_COUNTRIES, dialCountry, POPULAR_DIAL_COUNTRIES, searchDialCountries } from '@/config/countries'
import { useDismiss } from '@/hooks'
import { cn } from '@/lib/cn'
import { cleanPhone } from '@/lib/phone'
// SVG flags for every country (fi fi-xx); only the flags on screen are downloaded
import 'flag-icons/css/flag-icons.min.css'
import s from './Field.module.css'

export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
  optional,
  required,
}: {
  label?: ReactNode
  hint?: ReactNode
  error?: string
  children: ReactNode
  className?: string
  htmlFor?: string
  optional?: boolean
  /** The star after the label. A labelled field is mandatory unless it is `optional` (or passes required={false}). */
  required?: boolean
}) {
  const star = required ?? !optional
  return (
    <div className={cn(s.field, className)} data-invalid={error ? '' : undefined}>
      {label && (
        <label className={s.label} htmlFor={htmlFor}>
          <span>
            {label}
            {star && (
              <>
                <span className={s.req} aria-hidden>
                  *
                </span>
                <span className="sr-only"> (required)</span>
              </>
            )}
          </span>
          {optional && <span className={s.optional}>Optional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className={s.error} role="alert">
          {error}
        </p>
      ) : (
        hint && <p className={s.hint}>{hint}</p>
      )}
    </div>
  )
}

type InputProps = ComponentProps<'input'> & { icon?: ReactNode; suffix?: ReactNode; invalid?: boolean }

export function Input({ icon, suffix, invalid, className, ...rest }: InputProps) {
  return (
    <div className={cn(s.control, invalid && s.invalid, className)}>
      {icon && <span className={s.prefix}>{icon}</span>}
      <input className={s.input} aria-invalid={invalid || undefined} {...rest} />
      {suffix && <span className={s.suffix}>{suffix}</span>}
    </div>
  )
}

/** A country's flag: an SVG image from flag-icons, so it shows on every system (emoji flags don't on Windows). */
export function Flag({ iso, className }: { iso: string; className?: string }) {
  return <span className={cn('fi', `fi-${iso.toLowerCase()}`, s.flag, className)} aria-hidden />
}

/**
 * A mobile number: a country picker (flag and code; it opens a searchable list of every country, with flags
 * and names) and a number box that keeps digits only, up to that country's length.
 */
export function PhoneInput({
  country,
  onCountryChange,
  value,
  onValueChange,
  invalid,
  className,
  ...rest
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  country?: string
  onCountryChange: (iso: string) => void
  value: string
  onValueChange: (digits: string) => void
  invalid?: boolean
}) {
  const c = dialCountry(country)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  // where the list sits, in page coordinates: under the field, or above it when the window has no room below
  const [place, setPlace] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false })
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const options = useMemo(() => searchDialCountries(query), [query])
  const grouped = !query.trim()
  const close = (refocus = false) => {
    setOpen(false)
    setQuery('')
    if (refocus) triggerRef.current?.focus()
  }
  useDismiss([rootRef, panelRef], () => close(), open)
  // the list is laid over the page (a portal, so no card or sheet clips it); a resize would leave it adrift
  useEffect(() => {
    if (!open) return
    const onResize = () => {
      setOpen(false)
      setQuery('')
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [open])
  const optionId = (iso: string) => `${listId}-${iso}`
  // the search box takes the focus as the list opens; the active row stays in view as the arrows move it
  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])
  useEffect(() => {
    if (open && options[active]) document.getElementById(optionId(options[active].iso))?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active, options])
  const choose = (iso: string) => {
    onCountryChange(iso)
    close(true)
  }
  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), options.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (options[active]) choose(options[active].iso)
    } else if (e.key === 'Tab') {
      close()
    }
  }
  return (
    <div ref={rootRef} className={cn(s.control, invalid && s.invalid, className)}>
      <button
        ref={triggerRef}
        type="button"
        className={s.dial}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Country code: ${c.name} ${c.dial}`}
        onClick={() => {
          if (open) return close()
          const box = rootRef.current?.getBoundingClientRect()
          if (box) {
            const css = getComputedStyle(document.documentElement)
            const bottom = window.innerHeight - (parseFloat(css.getPropertyValue('--bottom-nav-h')) || 0)
            const up = bottom - box.bottom < 380 && box.top > bottom - box.bottom
            const width = Math.min(360, window.innerWidth - 32)
            setPlace({
              top: (up ? box.top - 6 : box.bottom + 6) + window.scrollY,
              left: Math.max(16, Math.min(box.left, window.innerWidth - width - 16)) + window.scrollX,
              up,
            })
          }
          setActive(Math.max(DIAL_COUNTRIES.findIndex((d) => d.iso === c.iso), 0))
          setOpen(true)
        }}
      >
        <Flag iso={c.iso} />
        <span>{c.dial}</span>
        <ChevronDown aria-hidden />
      </button>
      {open &&
        createPortal(
        <div
          ref={panelRef}
          className={cn(s.dialPanel, place.up && s.dialUp)}
          style={{ top: place.top, left: place.left }}
          role="dialog"
          aria-label="Choose a country"
        >
          <div className={s.dialSearch}>
            <Search aria-hidden />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={options[active] ? optionId(options[active].iso) : undefined}
              placeholder="Search country or code"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onSearchKey}
            />
          </div>
          <ul id={listId} role="listbox" aria-label="Countries" className={s.dialList}>
            {options.map((o, i) => (
              <Fragment key={o.iso}>
                {grouped && i === 0 && (
                  <li role="presentation" className={s.dialGroup}>
                    Popular
                  </li>
                )}
                {grouped && i === POPULAR_DIAL_COUNTRIES.length && (
                  <li role="presentation" className={s.dialGroup}>
                    All countries
                  </li>
                )}
                <li
                  id={optionId(o.iso)}
                  role="option"
                  aria-selected={o.iso === c.iso}
                  className={cn(s.dialOption, i === active && s.dialActive)}
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(o.iso)}
                >
                  <Flag iso={o.iso} />
                  <span className={s.dialName}>{o.name}</span>
                  <span className={s.dialCode}>{o.dial}</span>
                  {o.iso === c.iso && <Check className={s.dialTick} aria-hidden />}
                </li>
              </Fragment>
            ))}
            {!options.length && <li className={s.dialEmpty}>No country matches “{query.trim()}”</li>}
          </ul>
        </div>,
          document.body,
        )}
      <input
        className={s.input}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="Mobile number"
        aria-invalid={invalid || undefined}
        {...rest}
        value={value}
        onChange={(e) => onValueChange(cleanPhone(e.target.value, c.iso))}
      />
    </div>
  )
}

export function Select({ invalid, className, children, ...rest }: ComponentProps<'select'> & { invalid?: boolean }) {
  return (
    <div className={cn(s.control, s.selectWrap, invalid && s.invalid, className)}>
      <select className={s.input} aria-invalid={invalid || undefined} {...rest}>
        {children}
      </select>
    </div>
  )
}

export function Textarea({ invalid, className, ...rest }: ComponentProps<'textarea'> & { invalid?: boolean }) {
  return (
    <div className={cn(s.control, s.textareaWrap, invalid && s.invalid, className)}>
      <textarea className={s.input} aria-invalid={invalid || undefined} {...rest} />
    </div>
  )
}

export function Checkbox({ label, description, className, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label className={cn(s.check, className)}>
      <input type="checkbox" className={s.checkInput} {...rest} />
      <span className={s.box} aria-hidden>
        <Check strokeWidth={3} />
      </span>
      <span className={s.checkText}>
        <span>{label}</span>
        {description && <span className={s.checkDesc}>{description}</span>}
      </span>
    </label>
  )
}

export function Switch({ label, className, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode }) {
  return (
    <label className={cn(s.switch, className)}>
      <input type="checkbox" role="switch" className={s.checkInput} {...rest} />
      <span className={s.track} aria-hidden>
        <span className={s.thumb} />
      </span>
      <span>{label}</span>
    </label>
  )
}

export function Counter({
  label,
  description,
  value,
  min = 0,
  max = 9,
  onChange,
}: {
  label: string
  description?: string
  value: number
  min?: number
  max?: number
  onChange: (v: number) => void
}) {
  const id = useId()
  return (
    <div className={s.counter}>
      <div>
        <div id={id} className={s.counterLabel}>
          {label}
        </div>
        {description && <div className={s.counterDesc}>{description}</div>}
      </div>
      <div className={s.counterCtrl} role="group" aria-labelledby={id}>
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus />
        </button>
        <output aria-live="polite" className="tabular">
          {value}
        </output>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus />
        </button>
      </div>
    </div>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  tone = 'light',
  size = 'md',
  className,
}: {
  options: SegmentOption<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md'
  className?: string
}) {
  const found = options.findIndex((o) => o.value === value)
  const index = Math.max(0, found)
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(s.segmented, tone === 'dark' && s.segDark, size === 'sm' && s.segSm, found < 0 && s.segEmpty, className)}
      style={{ ['--count' as string]: options.length, ['--index' as string]: index }}
    >
      <span className={s.segThumb} aria-hidden />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={cn(s.segItem, o.value === value && s.segActive)}
          onClick={() => onChange(o.value)}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({
  selected,
  children,
  icon,
  className,
  ...rest
}: ComponentProps<'button'> & { selected?: boolean; icon?: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} className={cn(s.chip, selected && s.chipOn, className)} {...rest}>
      {icon}
      {children}
    </button>
  )
}
