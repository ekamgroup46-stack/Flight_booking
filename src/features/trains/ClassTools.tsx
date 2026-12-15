import { useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { cn } from '@/lib/cn'
import { addDays, dateOf, timeOf, todayISO } from '@/lib/dates'
import { formatDate, formatMoney } from '@/lib/format'
import { useClassCalendar } from '@/services/trains/api'
import type { ClassAvailability, Train, TrainClass, TrainSearchParams } from '@/services/trains/types'
import s from './TrainCard.module.css'
import { statusText } from './TrainCard'

export interface TrainAlternative {
  train: Train
  cls: ClassAvailability
}

/** Days shown in the chosen class's availability calendar. */
const CAL_DAYS = 6

/**
 * Under a chosen class: availability on the next days (tap a day to search it) and, when the class is
 * waitlisted, confirmed seats elsewhere (another class on this train, or the same class on another train).
 */
export function ClassTools({
  params,
  train,
  cls,
  day = dateOf(train.departAt),
  start: keep,
  alternatives,
  onPickDate,
  onPickAlternative,
}: {
  params: TrainSearchParams
  train: Train
  cls: TrainClass
  /** The chosen day: lit as soon as it is picked, while its trains load. */
  day?: string
  /** Where the row started when a day was picked in it: it stays put while that day is in view. */
  start?: string
  alternatives: TrainAlternative[]
  onPickDate: (date: string, start: string) => void
  onPickAlternative: (alt: TrainAlternative) => void
}) {
  // a tapped day lights at once; it lets go as soon as the chosen date moves (to it, or anywhere else)
  const [picked, setPicked] = useState<{ date: string; from: string } | null>(null)
  if (picked && picked.from !== day) setPicked(null)
  const shown = picked?.date ?? day
  // the row starts a day before the chosen date (never before today), so the chosen day can move either way
  const start = keep && keep <= day && day < addDays(keep, CAL_DAYS) ? keep : addDays(day, -1) < todayISO() ? day : addDays(day, -1)
  const cal = useClassCalendar({ from: params.from, to: params.to, number: train.number, cls, quota: params.quota, start, days: CAL_DAYS })
  return (
    <div className={s.tools}>
      <div className={s.cal} aria-label={`${cls} availability on ${train.number} over the next days`}>
        {(cal.data ?? Array.from({ length: CAL_DAYS }, (_, i) => ({ date: addDays(start, i), runs: true, availability: null }))).map((d) => {
          const a = d.availability
          const current = d.date === shown
          return (
            <button
              key={d.date}
              type="button"
              className={cn(s.calDay, current && s.calOn, a && s[`cal_${a.status}`], cal.isLoading && s.calLoading)}
              disabled={current || !d.runs || !a || a.status === 'REGRET'}
              onClick={() => {
                setPicked({ date: d.date, from: day })
                onPickDate(d.date, start)
              }}
              aria-pressed={current}
              title={current ? 'Chosen date' : `Travel on ${formatDate(d.date, 'medium')}`}
            >
              <span>{formatDate(d.date, 'weekday')}</span>
              <b>{formatDate(d.date, 'short')}</b>
              <em>{cal.isLoading ? '…' : !d.runs ? 'No train' : a ? statusText({ ...a, cls, fare: a.fare }) : '—'}</em>
            </button>
          )
        })}
      </div>
      {alternatives.length > 0 && (
        <div className={s.alts}>
          <p className={s.altsHead}>
            <Sparkles aria-hidden /> Waitlisted. Confirmed seats elsewhere:
          </p>
          {alternatives.map((a) => (
            <button key={`${a.train.id}-${a.cls.cls}`} type="button" className={s.alt} onClick={() => onPickAlternative(a)}>
              <span>
                <b>{a.train.id === train.id ? `${a.cls.cls} on this train` : `${a.train.number} ${a.train.name}`}</b>
                <em>
                  {a.train.id === train.id ? '' : `${a.cls.cls} · ${timeOf(a.train.departAt)} → ${timeOf(a.train.arriveAt)} · `}
                  {statusText(a.cls)} · {formatMoney(a.cls.fare)}
                </em>
              </span>
              <ArrowRight aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
