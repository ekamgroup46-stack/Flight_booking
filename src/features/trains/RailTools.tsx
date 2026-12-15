import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Leaf, Minus, Plus, Search, Ticket, TrainFront, UtensilsCrossed } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Display'
import { Input } from '@/components/ui/Field'
import { getErrorMessage } from '@/lib/api/errors'
import { cn } from '@/lib/cn'
import { dateOf, timeOf } from '@/lib/dates'
import { formatDate, formatMoney } from '@/lib/format'
import { SAMPLE_PNR, trainsApi, type FoodStop } from '@/services/trains/api'
import { notifyOrRefresh } from '@/store/notifications.store'
import { toast } from '@/store/toast.store'
import l from '../shared/landing.module.css'
import s from './RailTools.module.css'

const COACH_KIND: Record<string, string> = { ENG: 'Engine', SLR: 'Luggage / guard', EOG: 'Power car', GEN: 'General', PC: 'Pantry' }
const coachTone = (c: string) => (c in COACH_KIND ? 'base' : c[0] === 'S' ? 'sl' : c[0] === 'C' || c[0] === 'E' ? 'cc' : 'ac')

/** Where will my coach stop? The coach order from the engine and the expected platform. */
export function CoachPositionTool() {
  const [sp] = useSearchParams()
  const [num, setNum] = useState(() => (sp.get('train') ?? '').replace(/\D/g, '').slice(0, 5))
  const [station, setStation] = useState('NDLS')
  const lookup = useMutation({ mutationFn: (v: { num: string; station: string }) => trainsApi.coachPosition(v.num, v.station) })
  return (
    <div className={l.panel} data-reveal id="coach">
      <h3>Coach position & platform</h3>
      <p>Know where your coach stops before the train pulls in. Enter the train number and your boarding station code.</p>
      <form
        className={s.row}
        onSubmit={(e) => {
          e.preventDefault()
          lookup.mutate({ num, station })
        }}
      >
        <Input inputMode="numeric" maxLength={5} placeholder="Train no." value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} icon={<TrainFront />} aria-label="Train number" invalid={lookup.isError} />
        <Input maxLength={5} placeholder="Station" value={station} onChange={(e) => setStation(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} aria-label="Station code" className={s.station} />
        <Button type="submit" variant="secondary" loading={lookup.isPending}>
          Show
        </Button>
      </form>
      {lookup.isError && <p className={s.error}>{getErrorMessage(lookup.error)}</p>}
      {lookup.data && (
        <div className={l.result}>
          <p style={{ fontWeight: 600 }}>
            Train {lookup.data.number} at {lookup.data.station} · expected on <Badge tone="accent">Platform {lookup.data.platform}</Badge>
          </p>
          <ol className={s.coaches} aria-label="Coaches from the engine">
            {lookup.data.coaches.map((c, i) => (
              <li key={`${c}-${i}`} className={cn(s.coach, s[`coach_${coachTone(c)}`])} title={COACH_KIND[c] ?? c}>
                <b>{c}</b>
                <span>{i + 1}</span>
              </li>
            ))}
          </ol>
          <p className={s.muted}>Engine first, as you face the train arriving. Platforms can change: check the station display. Prototype data.</p>
        </div>
      )}
    </div>
  )
}

/** Food to your berth: pick a station ahead, a kitchen and dishes; it is delivered when the train halts. */
export function FoodOnTrainTool() {
  const [sp] = useSearchParams()
  const [pnr, setPnr] = useState(() => (sp.get('pnr') ?? '').replace(/\D/g, '').slice(0, 10))
  const options = useMutation({ mutationFn: (v: string) => trainsApi.foodOptions(v) })
  const [stopCode, setStopCode] = useState<string | null>(null)
  const [vendorId, setVendorId] = useState<string | null>(null)
  const [cart, setCart] = useState<Record<string, number>>({})
  const order = useMutation({ mutationFn: trainsApi.orderFood })

  const stop: FoodStop | undefined = options.data?.stops.find((x) => x.code === stopCode) ?? options.data?.stops[0]
  const vendor = stop?.vendors.find((v) => v.id === vendorId) ?? stop?.vendors[0]
  const total = vendor ? vendor.items.reduce((sum, i) => sum + (cart[i.id] ?? 0) * i.price, 0) : 0
  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  const bump = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(9, (c[id] ?? 0) + d)) }))

  const find = (e: FormEvent) => {
    e.preventDefault()
    setCart({})
    setStopCode(null)
    setVendorId(null)
    order.reset()
    options.mutate(pnr)
  }
  const place = () => {
    if (!stop || !vendor || !options.data) return
    order.mutate(
      { pnr: options.data.pnr, station: stop.name, vendor: vendor.name, deliverAt: stop.arrive, items: vendor.items.filter((i) => cart[i.id]).map((i) => ({ id: i.id, qty: cart[i.id] })), total },
      {
        onSuccess: (o) => {
          toast.success('Food ordered', `${o.vendor} delivers at ${o.station} on ${formatDate(dateOf(o.deliverAt), 'short')} around ${timeOf(o.deliverAt)}. Pay ${formatMoney(o.total)} on delivery.`)
          notifyOrRefresh({ kind: 'booking', title: `Food on the way · ${o.station}`, body: `${o.vendor} · order ${o.orderId} · arrives ${timeOf(o.deliverAt)} · ${formatMoney(o.total)} cash or UPI on delivery.`, key: `food:${o.orderId}` })
          setCart({})
        },
        onError: (e) => toast.error('Couldn’t place the order', getErrorMessage(e)),
      },
    )
  }

  return (
    <div className={l.panel} data-reveal id="food">
      <h3>Food on your train</h3>
      <p>Hot meals from kitchens at stations ahead, delivered to your berth when the train halts. Pay on delivery.</p>
      <form className={l.inline} onSubmit={find}>
        <Input inputMode="numeric" maxLength={10} placeholder="10-digit PNR" value={pnr} onChange={(e) => setPnr(e.target.value.replace(/\D/g, ''))} icon={<Ticket />} aria-label="PNR for food delivery" invalid={options.isError} />
        <Button type="submit" variant="accent" loading={options.isPending} iconLeft={<Search />}>
          Find food
        </Button>
      </form>
      <button type="button" className="eyebrow" style={{ marginTop: 10, textTransform: 'none', letterSpacing: 0 }} onClick={() => setPnr(SAMPLE_PNR)}>
        Try a sample PNR: {SAMPLE_PNR}
      </button>
      {options.isError && <p className={s.error}>{getErrorMessage(options.error)}</p>}
      {options.data && stop && vendor && (
        <div className={l.result}>
          <p style={{ fontWeight: 600 }}>{options.data.train}</p>
          <p className={s.muted}>Deliver to {options.data.coachBerth}</p>
          <div className={s.stops} role="radiogroup" aria-label="Deliver at">
            {options.data.stops.map((st) => (
              <button
                key={st.code}
                type="button"
                role="radio"
                aria-checked={st.code === stop.code}
                className={cn(s.stop, st.code === stop.code && s.stopOn)}
                onClick={() => {
                  setStopCode(st.code)
                  setVendorId(null)
                  setCart({})
                }}
              >
                <b>{st.name}</b>
                <span>
                  {formatDate(dateOf(st.arrive), 'short')} · {timeOf(st.arrive)}
                </span>
              </button>
            ))}
          </div>
          <div className={s.vendors}>
            {stop.vendors.map((v) => (
              <button
                key={v.id}
                type="button"
                className={cn(s.vendor, v.id === vendor.id && s.vendorOn)}
                onClick={() => {
                  setVendorId(v.id)
                  setCart({})
                }}
              >
                <UtensilsCrossed aria-hidden /> {v.name} <em>★ {v.rating}</em>
              </button>
            ))}
          </div>
          <ul className={s.menu}>
            {vendor.items.map((i) => (
              <li key={i.id}>
                <span className={cn(s.vegMark, !i.veg && s.nonVeg)} aria-label={i.veg ? 'Vegetarian' : 'Non-vegetarian'}>
                  {i.veg && <Leaf aria-hidden />}
                </span>
                <span className={s.dish}>
                  {i.name}
                  <em>{formatMoney(i.price)}</em>
                </span>
                <span className={s.qty}>
                  <button type="button" onClick={() => bump(i.id, -1)} disabled={!cart[i.id]} aria-label={`One less ${i.name}`}>
                    <Minus />
                  </button>
                  <b>{cart[i.id] ?? 0}</b>
                  <button type="button" onClick={() => bump(i.id, 1)} aria-label={`One more ${i.name}`}>
                    <Plus />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className={s.orderBar}>
            <span>
              {count ? `${count} item${count > 1 ? 's' : ''} · ${formatMoney(total)}` : 'Add dishes'}
              {total > 0 && total < vendor.minOrder && <em> · minimum order {formatMoney(vendor.minOrder)}</em>}
            </span>
            <Button variant="accent" disabled={!count || total < vendor.minOrder} loading={order.isPending} onClick={place}>
              Order for {formatDate(dateOf(stop.arrive), 'short')}, {timeOf(stop.arrive)}
            </Button>
          </div>
          <p className={s.muted}>Prototype: kitchens and menus are sample data; no order is sent.</p>
        </div>
      )}
    </div>
  )
}
