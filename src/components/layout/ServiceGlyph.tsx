import type { ServiceId } from '@/config/services'
import { cn } from '@/lib/cn'
import s from './ServiceGlyph.module.css'

/**
 * Illustrated service icons for the header menu: white bodies with an ink outline and grey shading, in a
 * three-quarter view (an airliner climbing, a train, a coach, a taxi, a parcel, an offer tag). Colours come
 * from --ink / --paper / --shade / --deep (ServiceGlyph.module.css), so a selected menu item can turn its
 * icon blue by re-pointing them. Classes: p paper fill, s shade fill, d deep fill, k outline, o line only.
 */
export function ServiceGlyph({ id, className }: { id: ServiceId | 'offers'; className?: string }) {
  const svg = { className: cn(s.glyph, className), viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const

  switch (id) {
    case 'flights':
      return (
        <svg {...svg}>
          <g transform="rotate(-20 12 12)">
            <path className={cn(s.s, s.k)} d="M11.2 10.6 9.4 7.2h1.8l2.8 3.4z" />
            <path className={cn(s.p, s.k)} d="M4.4 10.6 2.8 5.6h2l3.4 5z" />
            <path className={cn(s.p, s.k)} d="M4.2 10.6h14.4c2 0 3.4.9 3.4 1.9s-1.3 1.9-3.4 1.9H6.6c-1.4 0-2.3-.8-2.6-2z" />
            <path className={s.win} d="M8 12.1h9" />
            <path className={s.d} d="M19.6 11.5H21l.5.7h-1.9z" />
            <path className={cn(s.p, s.k)} d="M10.4 13.6 7.6 19.2h2.2l4.8-5.3z" />
            <rect className={cn(s.s, s.k)} x="9.9" y="15.1" width="3.4" height="1.5" rx=".75" />
            <path className={cn(s.p, s.k)} d="M5.4 13.8 3.2 16.2h1.6l2.8-2z" />
          </g>
        </svg>
      )
    case 'trains':
      return (
        <svg {...svg}>
          <path className={s.o} d="M2.5 21.3h13l6.1-2.4M6 18.4l-1.2 2.9M12.6 18.4l1.2 2.9" />
          <path className={cn(s.s, s.k)} d="M12.8 4.3l7 2.6c.4.1.6.5.6.9V16c0 .4-.3.8-.7.9l-6.9 1.5z" />
          <path className={s.d} d="M14.6 8.6l4.2 1.2v2.4l-4.2-.6z" />
          <path className={cn(s.p, s.k)} d="M4.6 6.6C4.6 5 5.8 4 7.4 4H11c1.4 0 2.6 1 2.6 2.6v10c0 1-.8 1.8-1.8 1.8H6.4c-1 0-1.8-.8-1.8-1.8z" />
          <path className={s.d} d="M6 6.7c0-.6.5-1.1 1.1-1.1h4c.6 0 1.1.5 1.1 1.1v3.5H6z" />
          <path className={s.s} d="M5.2 12h7.8v1.1H5.2z" />
          <circle className={cn(s.p, s.k)} cx="7.2" cy="15.6" r=".95" />
          <circle className={cn(s.p, s.k)} cx="11" cy="15.6" r=".95" />
        </svg>
      )
    case 'buses':
      return (
        <svg {...svg}>
          <path className={cn(s.p, s.k)} d="M9.2 4.4l11.2 1.8c.5.1.9.6.9 1.1v8.3c0 .5-.4.9-.9 1L9.2 17.9z" />
          <path className={s.s} d="M9.8 14.5l11-1v2.1c0 .4-.3.6-.6.7l-10.4 1.2z" />
          <path className={s.d} d="M10.6 6.6L20 8v3l-9.4-.6z" />
          <path className={s.w} d="M13.8 7.1v3.5M17 7.6v3.2" />
          <path className={cn(s.p, s.k)} d="M3.2 6c0-.9.7-1.6 1.6-1.6h4.4v13.5H4.8c-.9 0-1.6-.7-1.6-1.6z" />
          <rect className={s.d} x="4.3" y="6.2" width="3.9" height="5.2" rx=".6" />
          <rect className={cn(s.s, s.k)} x="4.3" y="14.2" width="1.4" height="1" rx=".3" />
          <rect className={cn(s.s, s.k)} x="6.8" y="14.2" width="1.4" height="1" rx=".3" />
          <ellipse className={cn(s.d, s.k)} cx="13.2" cy="17.8" rx="1.5" ry="1.7" />
          <ellipse className={cn(s.d, s.k)} cx="18.8" cy="17.1" rx="1.4" ry="1.6" />
          <circle className={s.p} cx="13.2" cy="17.8" r=".5" />
          <circle className={s.p} cx="18.8" cy="17.1" r=".45" />
        </svg>
      )
    case 'cabs':
      return (
        <svg {...svg}>
          <path className={cn(s.p, s.k)} d="M12.6 5.2h3.6c.3 0 .5.2.5.5v1.4h-4.6V5.7c0-.3.2-.5.5-.5z" />
          <path className={s.o} d="M13.3 6.15h2.3" />
          <path className={cn(s.p, s.k)} d="M2.6 14.6c0-1.4.8-2.3 2.1-2.5l2.9-.5L10.2 8c.4-.6 1-.9 1.7-.9h5.5c.8 0 1.5.4 1.9 1.1l1.7 3.2c.3.5.4 1 .4 1.5v2.9c0 .6-.5 1.1-1.1 1.1H3.7c-.6 0-1.1-.5-1.1-1.1z" />
          <path className={s.s} d="M3.2 14.4h17.6v1h-17.6z" />
          <path className={s.d} d="M8.7 11.5l2.2-3c.2-.2.4-.3.7-.3h2v3.2zM14.6 8.2h2.6c.4 0 .7.2.9.5l1.5 2.7h-5z" />
          <path className={s.o} d="M14.1 11.6v2.8" />
          <path className={s.o} d="M3.3 13.1h1.2" />
          <circle className={cn(s.d, s.k)} cx="7.1" cy="16.9" r="2" />
          <circle className={cn(s.d, s.k)} cx="17.4" cy="16.9" r="2" />
          <circle className={s.p} cx="7.1" cy="16.9" r=".75" />
          <circle className={s.p} cx="17.4" cy="16.9" r=".75" />
        </svg>
      )
    case 'cargo':
      return (
        <svg {...svg}>
          <path className={cn(s.p, s.k)} d="M3.2 6.9 12 11v10.2l-8.8-4.1z" />
          <path className={cn(s.s, s.k)} d="M20.8 6.9 12 11v10.2l8.8-4.1z" />
          <path className={cn(s.p, s.k)} d="M12 2.8l8.8 4.1L12 11 3.2 6.9z" />
          <path className={s.s} d="M6.6 5.3l2-.9 8.8 4.1-2 .9z" />
          <path className={s.p} d="M15.4 9.4l2-.9v10.1l-2 .9z" />
          <path className={s.o} d="M5 12.4l4 1.9v2.3l-4-1.9zM6 13.9l2 .9" />
        </svg>
      )
    case 'offers':
      return (
        <svg {...svg}>
          <path className={cn(s.s, s.k)} d="M4.2 12.4V5.8c0-.9.7-1.6 1.6-1.6h6.6c.4 0 .8.2 1.1.5l8.3 8.3c.6.6.6 1.6 0 2.2l-6.6 6.6c-.6.6-1.6.6-2.2 0l-8.3-8.3c-.3-.3-.5-.7-.5-1.1z" />
          <path className={cn(s.p, s.k)} d="M3 11.2V4.6C3 3.7 3.7 3 4.6 3h6.6c.4 0 .8.2 1.1.5l8.3 8.3c.6.6.6 1.6 0 2.2L14 20.6c-.6.6-1.6.6-2.2 0l-8.3-8.3c-.3-.3-.5-.7-.5-1.1z" />
          <circle className={cn(s.d, s.k)} cx="7" cy="7" r="1.3" />
          <path className={s.o} d="M10.4 15.6l5.2-5.2" />
          <circle className={s.o} cx="10.9" cy="10.9" r="1.05" />
          <circle className={s.o} cx="15.1" cy="15.1" r="1.05" />
        </svg>
      )
  }
}
