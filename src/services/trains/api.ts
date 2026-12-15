import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { appConfig } from '@/config/app.config'
import { ApiError } from '@/lib/api/errors'
import { http } from '@/lib/api/http'
import { mockResponse } from '@/lib/api/mock'
import { addDays, addMinutes, nowLocalDateTime, todayISO } from '@/lib/dates'
import { createRng, hashString } from '@/lib/random'
import { STATIONS } from '@/services/locations/data'
import { generateTrains, mockClassCalendar, mockCoachPosition, mockSearchTrains, mockTrainDateSummary } from './mock'
import { trainSearchDates, trainSearchToQuery } from './query'
import type { Quota, TrainClass, TrainSearchParams, TrainSearchResult } from './types'

export interface PnrStatus {
  pnr: string
  train: string
  from: string
  to: string
  date: string
  chart: 'Prepared' | 'Not prepared'
  passengers: { label: string; booking: string; current: string }[]
}

export interface LiveTrainStatus {
  number: string
  name: string
  lastStation: string
  updatedAt: string
  delayMin: number
  nextStation: string
  eta: string
}

function mockPnr(pnr: string): PnrStatus {
  if (!/^\d{10}$/.test(pnr)) throw new ApiError('A PNR has exactly 10 digits.', 422, 'INVALID_PNR')
  const rng = createRng(`pnr|${pnr}`)
  const [a, b] = rng.sample(STATIONS, 2)
  const date = addDays(todayISO(), rng.int(1, 20))
  const train = generateTrains(a.code, b.code, date)[0] ?? generateTrains('NDLS', 'JP', date)[0]
  const n = rng.int(1, 4)
  const charted = rng.chance(0.3)
  return {
    pnr,
    train: train ? `${train.number} ${train.name}` : '12957 Swarna Jayanti Rajdhani',
    from: a.name,
    to: b.name,
    date,
    chart: charted ? 'Prepared' : 'Not prepared',
    passengers: Array.from({ length: n }, (_, i) => {
      const wl = rng.chance(0.4)
      const coach = `${rng.pick(['B', 'A', 'S'])}${rng.int(1, 9)}`
      return {
        label: `Passenger ${i + 1}`,
        booking: wl ? `WL ${rng.int(4, 60)}` : `CNF/${coach}/${rng.int(1, 72)}`,
        current: wl ? (charted || rng.chance(0.5) ? `CNF/${coach}/${rng.int(1, 72)}` : `WL ${rng.int(1, 20)}`) : `CNF/${coach}/${rng.int(1, 72)}`,
      }
    }),
  }
}

export interface FoodItem {
  id: string
  name: string
  veg: boolean
  price: number
}
export interface FoodStop {
  code: string
  name: string
  /** When the train reaches it (local datetime). */
  arrive: string
  vendors: Array<{ id: string; name: string; rating: number; minOrder: number; items: FoodItem[] }>
}
export interface FoodOptions {
  pnr: string
  train: string
  coachBerth: string
  stops: FoodStop[]
}
export interface FoodOrder {
  orderId: string
  station: string
  vendor: string
  deliverAt: string
  total: number
}

const VENDORS = ['Annapurna Rasoi', 'Tiffin Express', 'Biryani Junction', 'Spice Route Kitchen', 'Sattvik Thali House', 'Chai & Chaat Co.']
const MENU: Array<Omit<FoodItem, 'id' | 'price'> & { price: [number, number] }> = [
  { name: 'Veg thali', veg: true, price: [180, 240] },
  { name: 'Paneer butter masala with 4 rotis', veg: true, price: [210, 260] },
  { name: 'Jain thali (no onion, garlic)', veg: true, price: [190, 230] },
  { name: 'Masala dosa', veg: true, price: [110, 150] },
  { name: 'Chicken biryani', veg: false, price: [240, 310] },
  { name: 'Egg curry with rice', veg: false, price: [170, 220] },
  { name: 'Curd rice', veg: true, price: [90, 120] },
  { name: 'Gulab jamun (2 pcs)', veg: true, price: [60, 80] },
]

/** Food delivered to your seat at a station ahead (e-catering). Mock: stations and vendors are stable per PNR. */
function mockFoodOptions(pnr: string): FoodOptions {
  if (!/^\d{10}$/.test(pnr)) throw new ApiError('A PNR has exactly 10 digits.', 422, 'INVALID_PNR')
  const p = mockPnr(pnr)
  // the same train mockPnr picked: deliveries go to its real halts, on the journey date
  const r0 = createRng(`pnr|${pnr}`)
  const [a, b] = r0.sample(STATIONS, 2)
  const date = addDays(todayISO(), r0.int(1, 20))
  const train = generateTrains(a.code, b.code, date)[0] ?? generateTrains('NDLS', 'JP', date)[0]
  const halts = (train?.stops.slice(1, -1) ?? []).filter((s) => s.arrive)
  const step = Math.max(1, Math.floor(halts.length / 3))
  const picked = halts.filter((_, i) => i % step === 0).slice(0, 3)
  const rng = createRng(`food|${pnr}`)
  let at = addMinutes(nowLocalDateTime(), rng.int(70, 140))
  const stations = picked.length
    ? picked.map((s) => ({ code: s.code, name: s.name, at: `${addDays(date, s.day - 1)}T${s.arrive}` }))
    : rng.sample(STATIONS, 3).map((st, i) => ({ code: st.code, name: st.name, at: i ? (at = addMinutes(at, rng.int(90, 200))) : at }))
  return {
    pnr,
    train: p.train,
    coachBerth: p.passengers[0]?.current.replace(/^CNF\//, '').replace('/', ' · ') ?? 'B2 · 34',
    stops: stations.map((st) => {
      return {
        code: st.code,
        name: st.name,
        arrive: st.at,
        vendors: rng.sample(VENDORS, 2).map((v, j) => ({
          id: `${st.code}-${j}`,
          name: v,
          rating: Math.round(rng.float(3.9, 4.7) * 10) / 10,
          minOrder: rng.pick([99, 149, 199]),
          items: rng.sample(MENU, 5).map((m, k) => ({ id: `${st.code}-${j}-${k}`, name: m.name, veg: m.veg, price: rng.int(m.price[0] / 10, m.price[1] / 10) * 10 })),
        })),
      }
    }),
  }
}

function mockLiveStatus(number: string): LiveTrainStatus {
  if (!/^\d{5}$/.test(number)) throw new ApiError('Enter a 5-digit train number.', 422, 'INVALID_TRAIN')
  const rng = createRng(`live|${number}|${todayISO()}`)
  const [a, b] = rng.sample(STATIONS, 2)
  const delay = rng.chance(0.4) ? 0 : rng.int(4, 95)
  return {
    number,
    name: `${rng.pick(['Sahyadri', 'Kaveri', 'Malabar', 'Godavari', 'Avadh'])} Express`,
    lastStation: a.name,
    updatedAt: addMinutes(nowLocalDateTime(), -rng.int(2, 14)),
    delayMin: delay,
    nextStation: b.name,
    eta: addMinutes(nowLocalDateTime(), rng.int(20, 140) + delay),
  }
}

export const trainsApi = {
  search(p: TrainSearchParams, signal?: AbortSignal): Promise<TrainSearchResult> {
    if (appConfig.api.useMocks) return mockResponse(() => mockSearchTrains(p.from, p.to, p.date, p.quota, trainSearchDates(p)), { signal })
    return http.get('/trains/search', trainSearchToQuery(p), { signal })
  },
  dateSummary(from: string, to: string, dates: string[], signal?: AbortSignal) {
    if (appConfig.api.useMocks) return mockResponse(() => mockTrainDateSummary(from, to, dates), { latency: [150, 350], failureRate: 0, signal })
    return http.get<ReturnType<typeof mockTrainDateSummary>>('/trains/date-summary', { from, to, dates: dates.join(',') }, { signal })
  },
  pnrStatus(pnr: string): Promise<PnrStatus> {
    if (appConfig.api.useMocks) return mockResponse(() => mockPnr(pnr.trim()))
    return http.get(`/trains/pnr/${encodeURIComponent(pnr)}`)
  },
  liveStatus(number: string): Promise<LiveTrainStatus> {
    if (appConfig.api.useMocks) return mockResponse(() => mockLiveStatus(number.trim()))
    return http.get(`/trains/${encodeURIComponent(number)}/live`)
  },
  /** One class of one train over the coming days. */
  classCalendar(p: { from: string; to: string; number: string; cls: TrainClass; quota: Quota; dates: string[] }, signal?: AbortSignal) {
    if (appConfig.api.useMocks) return mockResponse(() => mockClassCalendar(p.from, p.to, p.number, p.cls, p.quota, p.dates), { latency: [200, 400], failureRate: 0, signal })
    return http.get<ReturnType<typeof mockClassCalendar>>(`/trains/${encodeURIComponent(p.number)}/calendar`, { from: p.from, to: p.to, cls: p.cls, quota: p.quota, dates: p.dates.join(',') }, { signal })
  },
  coachPosition(number: string, station: string) {
    if (!/^\d{5}$/.test(number.trim())) return Promise.reject(new ApiError('Enter a 5-digit train number.', 422, 'INVALID_TRAIN'))
    if (appConfig.api.useMocks) return mockResponse(() => mockCoachPosition(number.trim(), station.trim() || 'NDLS'), { failureRate: 0 })
    return http.get<ReturnType<typeof mockCoachPosition>>(`/trains/${encodeURIComponent(number)}/coaches`, { station })
  },
  foodOptions(pnr: string): Promise<FoodOptions> {
    if (appConfig.api.useMocks) return mockResponse(() => mockFoodOptions(pnr.trim()), { failureRate: 0 })
    return http.get(`/trains/food/${encodeURIComponent(pnr)}`)
  },
  orderFood(order: { pnr: string; station: string; vendor: string; deliverAt: string; items: Array<{ id: string; qty: number }>; total: number }): Promise<FoodOrder> {
    if (appConfig.api.useMocks) return mockResponse(() => ({ orderId: `FD${String(hashString(JSON.stringify(order)) % 1e8).padStart(8, '0')}`, station: order.station, vendor: order.vendor, deliverAt: order.deliverAt, total: order.total }), { latency: [800, 1300], failureRate: 0 })
    return http.post('/trains/food/orders', order)
  },
}

export function useClassCalendar(p: { from: string; to: string; number: string; cls: TrainClass; quota: Quota; start: string; days: number } | null) {
  return useQuery({
    queryKey: ['trains', 'calendar', p],
    queryFn: ({ signal }) => trainsApi.classCalendar({ ...p!, dates: Array.from({ length: p!.days }, (_, i) => addDays(p!.start, i)) }, signal),
    enabled: !!p,
    staleTime: 10 * 60_000,
  })
}

export function useTrainSearch(params: TrainSearchParams | null) {
  return useQuery({
    queryKey: ['trains', 'search', params],
    queryFn: ({ signal }) => trainsApi.search(params!, signal),
    enabled: !!params,
    // another date of the same search: the trains stay on screen (dimmed) until the new ones arrive
    placeholderData: keepPreviousData,
  })
}

export function useTrainDateSummary(from: string, to: string, start: string, days: number) {
  return useQuery({
    queryKey: ['trains', 'dates', from, to, start, days],
    queryFn: ({ signal }) => trainsApi.dateSummary(from, to, Array.from({ length: days }, (_, i) => addDays(start, i)), signal),
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

/** Stable sample PNR for demos. */
export const SAMPLE_PNR = String(4_210_000_000 + (hashString('ekam') % 99_999_999))
