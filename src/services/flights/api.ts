import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { appConfig } from '@/config/app.config'
import { http } from '@/lib/api/http'
import { mockResponse } from '@/lib/api/mock'
import { addDays } from '@/lib/dates'
import { nearbyAirports } from '@/services/locations/api'
import { mockFareCalendar, mockSearchFlights, mockTakenSeats } from './mock'
import { flightSearchToQuery } from './query'
import type { CabinClass, FareDay, FlightSearchParams, FlightSearchResult } from './types'

/**
 * Flights API. Swap to a live provider by setting VITE_USE_MOCKS=false and
 * implementing these endpoints on the backend — the UI is unaffected.
 */
export const flightsApi = {
  search(params: FlightSearchParams, signal?: AbortSignal): Promise<FlightSearchResult> {
    if (appConfig.api.useMocks) return mockResponse(() => mockSearchFlights(params), { signal })
    return http.get('/flights/search', flightSearchToQuery(params), { signal })
  },

  fareCalendar(from: string, to: string, dates: string[], cabin: CabinClass, signal?: AbortSignal): Promise<FareDay[]> {
    if (appConfig.api.useMocks)
      return mockResponse(() => mockFareCalendar(from, to, dates, cabin), { latency: [150, 380], failureRate: 0, signal })
    return http.get('/flights/fare-calendar', { from, to, dates: dates.join(','), cabin }, { signal })
  },

  /** Seats that can't be picked on one departure (flight number and local departure time). */
  async takenSeats(flight: string, at: string, signal?: AbortSignal): Promise<string[]> {
    if (appConfig.api.useMocks) return mockTakenSeats(flight, at)
    return http.get('/flights/seats', { flight, at }, { signal })
  },
}

export const flightKeys = {
  search: (p: FlightSearchParams) => ['flights', 'search', p] as const,
  calendar: (from: string, to: string, start: string, days: number, cabin: CabinClass) =>
    ['flights', 'calendar', from, to, start, days, cabin] as const,
  seats: (flight: string, at: string) => ['flights', 'seats', flight, at] as const,
}

export function useFlightSearch(params: FlightSearchParams | null) {
  return useQuery({
    queryKey: flightKeys.search(params!),
    queryFn: ({ signal }) => flightsApi.search(params!, signal),
    enabled: !!params,
  })
}

/** Lowest fare per day for a window of `days` starting at `start`. */
export function useFareCalendar(from: string, to: string, start: string, days: number, cabin: CabinClass = 'economy', enabled = true) {
  return useQuery({
    queryKey: flightKeys.calendar(from, to, start, days, cabin),
    queryFn: ({ signal }) =>
      flightsApi.fareCalendar(from, to, Array.from({ length: days }, (_, i) => addDays(start, i)), cabin, signal),
    enabled: enabled && !!from && !!to && from !== to,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useTakenSeats(flight: string, at: string) {
  return useQuery({
    queryKey: flightKeys.seats(flight, at),
    queryFn: ({ signal }) => flightsApi.takenSeats(flight, at, signal),
    enabled: !!flight && !!at,
    staleTime: 30_000,
    initialData: appConfig.api.useMocks ? () => mockTakenSeats(flight, at) : undefined,
  })
}

/** The routes a nearby-airports search adds: up to two airports near each end. */
export function nearbyRoutes(p: FlightSearchParams): Array<{ from: string; to: string; km: number; near: 'from' | 'to' }> {
  const fromAlts = nearbyAirports(p.from).filter((a) => a.code !== p.to).slice(0, 2)
  const toAlts = nearbyAirports(p.to).filter((a) => a.code !== p.from).slice(0, 2)
  return [...fromAlts.map((a) => ({ from: a.code, to: p.to, km: a.km, near: 'from' as const })), ...toAlts.map((a) => ({ from: p.from, to: a.code, km: a.km, near: 'to' as const }))]
}

/** One-way searches on the nearby routes, as one query (nothing runs unless `enabled`). */
export function useNearbyFlightSearches(p: FlightSearchParams, enabled: boolean) {
  return useQuery({
    queryKey: ['flights', 'nearby', p] as const,
    queryFn: ({ signal }) =>
      Promise.all(
        nearbyRoutes(p).map(async (r) => {
          const q: FlightSearchParams = { ...p, trip: 'oneway', ret: undefined, legs: undefined, from: r.from, to: r.to, nearby: undefined, flex: undefined }
          const res = await flightsApi.search(q, signal)
          return { ...r, flights: res.outbound }
        }),
      ),
    enabled,
    staleTime: 5 * 60_000,
  })
}