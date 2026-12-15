import { useMemo, useState } from 'react'
import { Plane } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format'
import { createRng } from '@/lib/random'
import type { Traveller } from '@/services/bookings/types'
import { useCheckoutStore } from '@/store/checkout.store'
import s from './Checkout.module.css'

/**
 * Flights: the seat map (a single-aisle cabin, nose on the left). Seat prices follow how Indian airlines
 * sell seats: middle seats are free, window and aisle are paid, the front rows and the exit rows cost more.
 * Which seats are taken is mock data, stable per flight. Seats on later flights are given free at check-in.
 */
const ROWS = 30
/** Top to bottom with the nose on the left: the right-hand side (F) is at the top. */
const LETTERS = ['F', 'E', 'D', '', 'C', 'B', 'A'] as const
const EXIT_ROWS = [12, 13]

type Tier = 'free' | 'std' | 'front' | 'legroom'
const TIER: Record<Tier, { price: number; label: string }> = {
  free: { price: 0, label: 'Free (middle)' },
  std: { price: 249, label: 'Window / aisle' },
  front: { price: 599, label: 'Front rows' },
  legroom: { price: 849, label: 'Extra legroom' },
}

function tierOf(row: number, letter: string): Tier {
  if (EXIT_ROWS.includes(row)) return 'legroom'
  if (row <= 3) return 'front'
  return letter === 'B' || letter === 'E' ? 'free' : 'std'
}

export function SeatPicker() {
  const draft = useCheckoutStore((st) => st.draft!)
  const setSeat = useCheckoutStore((st) => st.setSeat)
  const seg = draft.item.segments[0]
  const seated = draft.travellers.filter((t) => t.type !== 'infant')
  const [activeId, setActiveId] = useState(seated[0]?.id)
  const active = seated.find((t) => t.id === activeId) ?? seated[0]

  const flightKey = `${seg?.reference}|${seg?.from.at}`
  const taken = useMemo(() => {
    const rng = createRng(`seatmap|${flightKey}`)
    const set = new Set<string>()
    for (let r = 1; r <= ROWS; r++)
      for (const l of LETTERS) if (l && rng.chance(r <= 3 || EXIT_ROWS.includes(r) ? 0.55 : 0.42)) set.add(`${r}${l}`)
    return set
  }, [flightKey])

  if (!seg || !seated.length) return null
  const ownerOf = (label: string) => seated.find((t) => t.seat === label)
  const name = (t: Traveller, i: number) => t.firstName.trim() || `Traveller ${i + 1}`

  const pick = (label: string, tier: Tier) => {
    if (!active) return
    if (active.seat === label) return setSeat(active.id, undefined, 0)
    setSeat(active.id, label, TIER[tier].price)
    // move on to the next traveller still without a seat
    const next = seated.find((t) => t.id !== active.id && !t.seat)
    if (next) setActiveId(next.id)
  }

  return (
    <section className={s.block}>
      <h2 className={s.blockTitle}>Pick your seats</h2>
      <p className={s.blockSub}>
        {seg.carrier} {seg.reference} · {seg.from.code} → {seg.to.code}. Middle seats are free; skip this and we’ll assign seats at check-in
        {draft.item.segments.length > 1 ? '. Seats on your other flights are given free at check-in.' : '.'}
      </p>
      <div className={s.seatWho} role="tablist" aria-label="Choose a seat for">
        {seated.map((t, i) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === active?.id} className={cn(s.seatWhoBtn, t.id === active?.id && s.seatWhoOn)} onClick={() => setActiveId(t.id)}>
            <span>{name(t, i)}</span>
            <b>{t.seat ? `${t.seat}${t.seatFee ? ` · ${formatMoney(t.seatFee)}` : ' · Free'}` : 'No seat yet'}</b>
          </button>
        ))}
      </div>
      <div className={s.seatMap}>
        <div className={s.cabin} role="grid" aria-label="Seat map, front of the plane on the left">
          <span className={s.nose} aria-hidden>
            <Plane />
          </span>
          {Array.from({ length: ROWS }, (_, i) => i + 1).map((row) => (
            <div key={row} className={cn(s.seatCol, EXIT_ROWS.includes(row) && s.exitCol)} role="row">
              {LETTERS.map((l) => {
                if (!l) return <span key="aisle" className={s.rowNum}>{row}</span>
                const label = `${row}${l}`
                const tier = tierOf(row, l)
                const owner = ownerOf(label)
                const isTaken = taken.has(label) && !owner
                const ownerIndex = owner ? seated.indexOf(owner) : -1
                return (
                  <button
                    key={l}
                    type="button"
                    role="gridcell"
                    className={cn(s.seat, s[`seat_${tier}`], owner && s.seatMine, isTaken && s.seatTaken)}
                    disabled={isTaken || (!!owner && owner.id !== active?.id)}
                    onClick={() => pick(label, tier)}
                    aria-label={`Seat ${label}, ${isTaken ? 'taken' : owner ? `chosen for ${name(owner, ownerIndex)}` : TIER[tier].price ? formatMoney(TIER[tier].price) : 'free'}`}
                    aria-pressed={!!owner}
                    title={isTaken ? `${label} · taken` : `${label} · ${TIER[tier].label}${TIER[tier].price ? ` · ${formatMoney(TIER[tier].price)}` : ''}`}
                  >
                    {owner ? ownerIndex + 1 : ''}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <ul className={s.seatLegend}>
        {(Object.keys(TIER) as Tier[]).map((t) => (
          <li key={t}>
            <i className={cn(s.seat, s[`seat_${t}`])} aria-hidden /> {TIER[t].label} {TIER[t].price ? formatMoney(TIER[t].price) : ''}
          </li>
        ))}
        <li>
          <i className={cn(s.seat, s.seatTaken)} aria-hidden /> Taken
        </li>
        <li>
          <i className={cn(s.seat, s.seatMine)} aria-hidden /> Yours
        </li>
      </ul>
    </section>
  )
}
