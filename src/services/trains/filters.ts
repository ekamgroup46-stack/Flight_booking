import { minutesOfDay } from '@/lib/dates'
import { inWindows, type TimeWindowId } from '@/services/shared/timeWindows'
import type { ClassAvailability, Train, TrainClass, TrainType } from './types'

export type TrainSort = 'departure' | 'duration' | 'arrival' | 'availability'

export interface TrainFilters {
  classes: TrainClass[]
  types: TrainType[]
  departWindows: TimeWindowId[]
  availableOnly: boolean
}

export const EMPTY_TRAIN_FILTERS: TrainFilters = { classes: [], types: [], departWindows: [], availableOnly: false }

export function countActiveTrainFilters(f: TrainFilters) {
  return f.classes.length + f.types.length + f.departWindows.length + (f.availableOnly ? 1 : 0)
}

/** The class tiles a train shows: the chosen classes and, with "Confirmed or RAC only", just the bookable ones. */
export function visibleTrainClasses(t: Train, f: TrainFilters): ClassAvailability[] {
  return t.classes.filter((c) => (!f.classes.length || f.classes.includes(c.cls)) && (!f.availableOnly || c.status === 'AVL' || c.status === 'RAC'))
}

export function applyTrainFilters(list: Train[], f: TrainFilters): Train[] {
  return list.filter((t) => {
    if (f.types.length && !f.types.includes(t.type)) return false
    if (!inWindows(minutesOfDay(t.departAt), f.departWindows)) return false
    return visibleTrainClasses(t, f).length > 0
  })
}

const availabilityScore = (t: Train) =>
  Math.max(...t.classes.map((c) => (c.status === 'AVL' ? 1000 + c.count : c.status === 'RAC' ? 500 - c.count : c.status === 'WL' ? 200 - c.count : 0)))

export function sortTrains(list: Train[], sort: TrainSort): Train[] {
  const out = [...list]
  switch (sort) {
    case 'duration':
      return out.sort((a, b) => a.durationMin - b.durationMin)
    case 'arrival':
      return out.sort((a, b) => a.arriveAt.localeCompare(b.arriveAt))
    case 'availability':
      return out.sort((a, b) => availabilityScore(b) - availabilityScore(a))
    default:
      return out.sort((a, b) => a.departAt.localeCompare(b.departAt))
  }
}
