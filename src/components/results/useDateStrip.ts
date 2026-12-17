import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { appConfig } from '@/config/app.config'
import { addDays, diffInDays, todayISO } from '@/lib/dates'

const DAYS = appConfig.search.dateStripDays

/** Kept with the address (history state), so it survives a refresh and the back button. */
interface StripState {
  id: string
  start: string
  /** How far from the strip's left edge the picked day was. */
  x?: number
}

/** The strip last on screen: a date picked in the search bar (a new address, no history state) moves the highlight in it too. */
let shown: StripState | undefined

const notPast = (date: string) => (date < todayISO() ? todayISO() : date)

/**
 * The days a DateStrip shows. A new route starts the strip `lead` days before its date. Another day on the same
 * route leaves the strip where it is, so the highlight moves to that day; only close to either end does it load
 * other days around it. `id`: the route.
 */
export function useDateStrip(id: string, date: string, lead: number) {
  const { state } = useLocation() as { state: { strip?: StripState } | null }
  const last = state?.strip
  const kept = last && last.id === id && date >= last.start && date < addDays(last.start, DAYS) ? last : undefined
  /** Is `day` in a strip from `from`, with days to spare on both sides? */
  const hasRoom = (from: string, day: string) => {
    const at = diffInDays(day, from)
    return at >= (from === todayISO() ? 0 : lead) && at < DAYS - lead
  }
  const start = notPast(kept?.start ?? (shown?.id === id && hasRoom(shown.start, date) ? shown.start : addDays(date, -lead)))
  useEffect(() => {
    shown = { id, start }
  }, [id, start])

  /** Navigation options for going to another day. `x` comes from DateStrip's onSelect. */
  const goTo = (next: string, x?: number): { state?: { strip: StripState } } => {
    const at = diffInDays(next, start)
    if (at < 0 || at >= DAYS) return {}
    return { state: { strip: { id, start: hasRoom(start, next) ? start : notPast(addDays(next, -Math.floor(DAYS / 2))), x } } }
  }

  return { start, x: kept?.x, dates: Array.from({ length: DAYS }, (_, i) => addDays(start, i)), goTo }
}
