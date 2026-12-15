import type { CSSProperties, ReactNode } from 'react'
import { SERVICES, type ServiceId } from '@/config/services'
import { Roundel } from '../brand/Brand'
import s from './ServiceHero.module.css'
import { VehicleArt, type VehicleKind } from './VehicleArt'

/** A cut-out vehicle photo (transparent background) that the search panel sits on. */
export interface HeroVehicle {
  src: string
  /** `top`: seen from above, panel on the fuselage. `side`: side profile, panel across the body. */
  view: 'top' | 'side'
  /** Image height / width. */
  ratio: number
  /** Vehicle width relative to the panel width. */
  scale?: number
  /** Where the panel's centre line falls on the vehicle, as a fraction of its height. */
  anchor?: number
  /** Photo credit, shown small in the corner (required by CC BY photos). */
  credit?: { text: string; href: string }
}

/**
 * Full-bleed hero for a service landing page with a glass search panel.
 * With `vehicle`, the hero fills the first screen and the panel is laid on top of a
 * real photo of the vehicle: an airliner from above, or a bus / car / ship side-on.
 * With `stage`, drawn artwork wraps the panel (the flights airliner, panel as its cabin)
 * and the hero likewise fits the first screen.
 */
export function ServiceHero({
  service,
  children,
  aside,
  vehicle,
  stage,
  art,
}: {
  service: ServiceId
  children: ReactNode
  aside?: ReactNode
  vehicle?: HeroVehicle
  stage?: ReactNode
  /** A drawn bus / train / car whose windows and doors hold the search form (see VehicleArt). */
  art?: VehicleKind
}) {
  const meta = SERVICES[service]
  const vars = vehicle
    ? ({ '--v-ratio': vehicle.ratio, '--v-scale': vehicle.scale ?? 1.1, '--v-anchor': vehicle.anchor ?? 0.5 } as CSSProperties)
    : undefined
  const variant = vehicle ? `${s.staged} ${vehicle.view === 'top' ? s.topView : s.sideView}` : stage ? `${s.staged} ${s.drawn}` : art ? `${s.staged} ${s.artHero}${art === 'jet' || art === 'train' || art === 'bus' ? ` ${s.jetHero}` : ''}` : ''
  return (
    <section className={`${s.hero} ${variant}`} data-service={service} data-art={art} style={vars}>
      <div className={s.media} aria-hidden>
        <span className={s.scrim} />
      </div>
      <div className={`container ${s.inner}`}>
        <div className={s.copy}>
          <p className={s.crumb}>
            <Roundel service={service} size={26} />
            <span>{meta.label}</span>
            <span className={s.rule} />
            <span className={s.blurb}>{meta.blurb}</span>
          </p>
          <h1 className={s.title}>
            {meta.heroTitle[0]} <br />
            <span className="serif-i">{meta.heroTitle[1]}</span>
          </h1>
          {aside && <div className={s.aside}>{aside}</div>}
        </div>
        <div className={s.dock}>
          {vehicle && <img className={s.vehicle} src={vehicle.src} alt="" aria-hidden fetchPriority="high" />}
          {stage}
          {art ? <VehicleArt kind={art}>{children}</VehicleArt> : <div className={s.panel}>{children}</div>}
        </div>
      </div>
      {vehicle?.credit && (
        <a className={s.credit} href={vehicle.credit.href} target="_blank" rel="noreferrer">
          {vehicle.credit.text}
        </a>
      )}
    </section>
  )
}

export function ServicePage({ service, children }: { service: ServiceId; children: ReactNode }) {
  return (
    <div data-service={service} className={s.page}>
      {children}
    </div>
  )
}
