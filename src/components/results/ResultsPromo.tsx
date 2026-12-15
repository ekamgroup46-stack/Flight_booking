import { Link, useLocation } from 'react-router'
import { BadgeIndianRupee, Bell, BellRing, Copy, Headset, ShieldCheck, TicketPercent } from 'lucide-react'
import { ROUTES } from '@/config/routes'
import type { ServiceId } from '@/config/services'
import { cn } from '@/lib/cn'
import { copyToClipboard } from '@/lib/files'
import { formatMoney } from '@/lib/format'
import { offersFor } from '@/services/offers/api'
import { useAlertsStore } from '@/store/alerts.store'
import { toast } from '@/store/toast.store'
import s from './Results.module.css'

/** Services whose checkout sells a free-cancellation add-on. */
const FREE_CANCEL: ServiceId[] = ['flights', 'trains', 'buses']

/** The deal to show: the service's own featured code, else any of its own, else a site-wide (non-payment) one. */
function dealFor(service: ServiceId) {
  const list = offersFor(service).filter((o) => o.kind !== 'payment')
  const own = list.filter((o) => o.service === service)
  return own.find((o) => o.featured) ?? own[0] ?? list[0]
}

/**
 * The left margin of a results page (wide screens): a column of short, eye-catching notes beside the
 * filters, pinned with them as the page scrolls. The deal's code copies on a click; the price alert
 * remembers this search (profile menu lists it).
 */
export function ResultsPromo({ service, alert }: { service: ServiceId; alert?: { id: string; label: string; price: number | null } }) {
  const deal = dealFor(service)
  const location = useLocation()
  const alertOn = useAlertsStore((st) => !!alert && st.alerts.some((a) => a.id === alert.id))
  const toggleAlert = useAlertsStore((st) => st.toggle)

  const copy = async () => {
    if (!deal) return
    const ok = await copyToClipboard(deal.code)
    if (ok) toast.success(`${deal.code} copied`, `Paste it under Offers & coupons at checkout: ${deal.title}.`)
    else toast.info(`Use code ${deal.code}`, 'Enter it under Offers & coupons at checkout.')
  }

  const onAlert = () => {
    if (!alert) return
    const on = toggleAlert({ ...alert, service, url: location.pathname + location.search })
    if (on) toast.success('Price alert on', `We’ll let you know if fares for ${alert.label} drop${alert.price ? ` below ${formatMoney(alert.price)}` : ''}.`)
    else toast.info('Price alert off', alert.label)
  }

  return (
    <section className={s.promo} aria-label="Deals and help">
      {deal && (
        <div className={s.promoDeal}>
          <span className={s.promoKicker}>
            <TicketPercent aria-hidden /> Deal
          </span>
          <strong className={s.promoHeadline}>{deal.headline}</strong>
          <span className={s.promoText}>{deal.title}</span>
          <button type="button" className={s.promoCode} onClick={copy} aria-label={`Copy code ${deal.code}`}>
            <b className="mono">{deal.code}</b>
            <Copy aria-hidden />
          </button>
        </div>
      )}
      {alert && (
        <button type="button" className={cn(s.promoCard, alertOn && s.promoOn)} aria-pressed={alertOn} onClick={onAlert}>
          <span className={s.promoIcon}>{alertOn ? <BellRing /> : <Bell />}</span>
          <strong>{alertOn ? 'Price alert on' : 'Get a price alert'}</strong>
          <span>{alertOn ? 'Tap to turn it off' : 'Know when fares drop'}</span>
        </button>
      )}
      <div className={cn(s.promoCard, s.promoMinor)}>
        <span className={s.promoIcon}>
          <BadgeIndianRupee />
        </span>
        <strong>₹0 convenience fee</strong>
        <span>On every booking</span>
      </div>
      {FREE_CANCEL.includes(service) && (
        <div className={cn(s.promoCard, s.promoMinor)}>
          <span className={s.promoIcon}>
            <ShieldCheck />
          </span>
          <strong>Free cancellation</strong>
          <span>Add it at checkout</span>
        </div>
      )}
      <Link to={ROUTES.support} className={cn(s.promoCard, s.promoLeast)}>
        <span className={s.promoIcon}>
          <Headset />
        </span>
        <strong>24×7 support</strong>
        <span>Call, chat or WhatsApp</span>
      </Link>
    </section>
  )
}
