import { useState } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import type { TripLeg } from '@/services/flights/types'
import { Button } from '../ui/Button'
import { Popover } from '../ui/Overlay'
import { DateField } from './DateField'
import { LocationField } from './LocationField'
import { SegmentButton } from './SearchUI'
import s from './Search.module.css'

/**
 * The flights after the first one of a multi-city trip. The first flight is edited in the main
 * From / To / Departure fields; this field summarises the rest and opens a list to edit, add and
 * remove them. Each flight's date can't be earlier than the one before it.
 */
export function MultiCityField({
  first,
  legs,
  onChange,
  onAdd,
  max,
  maxDate,
  invalid,
}: {
  first: TripLeg
  legs: TripLeg[]
  onChange: (legs: TripLeg[]) => void
  onAdd: () => void
  /** Most flights in the trip, the first one included. */
  max: number
  maxDate?: string
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const setLeg = (index: number, patch: Partial<TripLeg>) => onChange(legs.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const summary = legs.length === 1 ? `${legs[0].from || '—'} → ${legs[0].to || 'Where?'}` : `${legs.length} more flights`

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      label="Multi-city flights"
      panelClassName={s.multiPanel}
      trigger={
        <SegmentButton
          label="Next flights"
          value={
            <>
              {summary}
              <ChevronDown aria-hidden />
            </>
          }
          active={open}
          invalid={invalid}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <div className={s.multiHead}>
        <strong>Multi-city trip</strong>
        <span>
          Flight 1: {first.from} → {first.to} · up to {max} flights
        </span>
      </div>
      <ol className={s.multiList}>
        {legs.map((leg, i) => (
          // legs have no ids: the position is the leg's identity (rows are only removed while closed fields are idle)
          <li key={i} className={s.multiRow}>
            <span className={s.multiNo} aria-label={`Flight ${i + 2}`}>
              {i + 2}
            </span>
            <LocationField kind="airport" label="From" codeInline value={leg.from} onChange={(from) => setLeg(i, { from })} />
            <LocationField kind="airport" label="To" codeInline value={leg.to} onChange={(to) => setLeg(i, { to })} />
            <DateField label="Date" hideSub value={leg.depart} min={i === 0 ? first.depart : legs[i - 1].depart} max={maxDate} onChange={(depart) => setLeg(i, { depart })} align="end" />
            {legs.length > 1 ? (
              <button type="button" className={s.multiRemove} onClick={() => onChange(legs.filter((_, j) => j !== i))} aria-label={`Remove flight ${i + 2}`} title="Remove this flight">
                <X />
              </button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
      <div className={s.multiFoot}>
        <button type="button" className={s.multiAdd} onClick={onAdd} disabled={legs.length + 1 >= max}>
          <Plus aria-hidden /> Add another flight
        </button>
        <Button size="sm" variant="primary" onClick={() => setOpen(false)}>
          Done
        </Button>
      </div>
    </Popover>
  )
}
