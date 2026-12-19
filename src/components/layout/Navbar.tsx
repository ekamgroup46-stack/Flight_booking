import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation, useMatches, useNavigate } from 'react-router'
import { ArrowUpRight, Bell, BellRing, CalendarClock, CheckCheck, Gift, History, Languages, Lock, LogIn, LogOut, Menu, UserRound, Users, Wallet, X } from 'lucide-react'
import { ROUTES, withQuery } from '@/config/routes'
import { SERVICE_ORDER, SERVICES } from '@/config/services'
import { useDismiss, useLockBodyScroll, useMediaQuery, useScrolled } from '@/hooks'
import { cn } from '@/lib/cn'
import { addDays, dateOf, timeOf, todayISO } from '@/lib/dates'
import { formatDate, formatMoney, initials } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { bookingTab, useBookings } from '@/services/bookings/api'
import { checkinState } from '@/services/bookings/trip'
import { useAlertsStore } from '@/store/alerts.store'
import { useAuthStore } from '@/store/auth.store'
import { isLockLive, useFareLocksStore } from '@/store/fareLocks.store'
import { LOCALES, useLocaleStore } from '@/store/locale.store'
import { notify, useNotificationsStore } from '@/store/notifications.store'
import { toast } from '@/store/toast.store'
import { useWalletStore } from '@/store/wallet.store'
import { NoticeList } from './NoticeList'
import { Logo, LogoMark, LineBundle, Roundel } from '../brand/Brand'
import s from './Navbar.module.css'
import { ServiceGlyph } from './ServiceGlyph'
import { useBookingService } from './useBookingService'

export interface RouteHandle {
  /** Page starts with a dark full-bleed hero: nav renders transparent until scrolled. */
  navOverlay?: boolean
  /** Results pages: on wide screens, once the page scrolls, the nav bar steps into the side margins (the
   *  logo to the left; the profile and the services, as a vertical rail, to the right) and the search card
   *  pins to the top in its place (Results.module.css). The bar comes back at the top of the page. */
  navHidesOnScroll?: boolean
}

const UPCOMING = withQuery(ROUTES.bookings, { tab: 'upcoming' })
const PAST = withQuery(ROUTES.bookings, { tab: 'completed' })

/** The only account control in the header: trips (upcoming / past) and log out. */
function ProfileMenu() {
  const user = useAuthStore((st) => st.user)
  const logout = useAuthStore((st) => st.logout)
  const alerts = useAlertsStore((st) => st.alerts)
  const removeAlert = useAlertsStore((st) => st.remove)
  const balance = useWalletStore((st) => st.balance)
  const liveLocks = useFareLocksStore((st) => st.locks.filter((l) => isLockLive(l)).length)
  const locale = useLocaleStore((st) => st.locale)
  const setLocale = useLocaleStore((st) => st.setLocale)
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  useDismiss([ref], () => setOpen(false), open)
  const close = () => setOpen(false)

  return (
    <div ref={ref} className={s.account}>
      <button
        type="button"
        className={cn(s.profileBtn, user && s.profileUser, open && s.profileOpen)}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={user ? `${t('Account')}: ${user.name}` : t('Account')}
      >
        {user ? <span className={s.avatar}>{initials(user.name)}</span> : <UserRound />}
      </button>
      {open && (
        <div className={s.menu} role="menu" aria-label="Account">
          <div className={s.menuHead}>
            <span className={s.menuAvatar}>{user ? initials(user.name) : <UserRound />}</span>
            <span>
              <strong>{user ? user.name : t('Welcome to Ekam')}</strong>
              <em>{user ? user.email || `+91 ${user.phone}` : t('Trips booked on this device')}</em>
            </span>
          </div>
          <Link role="menuitem" to={UPCOMING} className={s.menuItem} onClick={close}>
            <CalendarClock /> {t('Upcoming trips')}
          </Link>
          <Link role="menuitem" to={PAST} className={s.menuItem} onClick={close}>
            <History /> {t('Past trips')}
          </Link>
          <span className={s.menuRule} role="separator" />
          <Link role="menuitem" to={ROUTES.wallet} className={s.menuItem} onClick={close}>
            <Wallet /> {t('Wallet & rewards')}
            <em className={s.menuMeta}>{formatMoney(balance)}</em>
          </Link>
          <Link role="menuitem" to={ROUTES.savedTravellers} className={s.menuItem} onClick={close}>
            <Users /> {t('Saved travellers')}
          </Link>
          <Link role="menuitem" to={ROUTES.fareLocks} className={s.menuItem} onClick={close}>
            <Lock /> {t('Fare locks')}
            {liveLocks > 0 && <em className={s.menuMeta}>{liveLocks}</em>}
          </Link>
          <Link role="menuitem" to={ROUTES.refer} className={s.menuItem} onClick={close}>
            <Gift /> {t('Refer & earn')}
          </Link>
          {alerts.length > 0 && (
            <>
              <span className={s.menuRule} role="separator" />
              <p className={s.menuLabel}>
                <BellRing aria-hidden /> {t('Price alerts')}
              </p>
              {alerts.slice(0, 4).map((a) => (
                <div key={a.id} className={s.alertRow}>
                  <Link role="menuitem" to={a.url} className={s.alertLink} onClick={close}>
                    <span>{a.label}</span>
                    {a.price !== null && (
                      <em>
                        {t('Was from')} {formatMoney(a.price)}
                      </em>
                    )}
                  </Link>
                  <button type="button" className={s.alertRemove} onClick={() => removeAlert(a.id)} aria-label={`Remove price alert: ${a.label}`}>
                    <X />
                  </button>
                </div>
              ))}
            </>
          )}
          <span className={s.menuRule} role="separator" />
          <div className={s.langRow} role="group" aria-label={t('Language')}>
            <Languages aria-hidden />
            {LOCALES.map((l) => (
              <button key={l.id} type="button" lang={l.id} className={cn(s.langBtn, locale === l.id && s.langOn)} aria-pressed={locale === l.id} onClick={() => setLocale(l.id)}>
                {l.native}
              </button>
            ))}
          </div>
          <span className={s.menuRule} role="separator" />
          {user ? (
            <button
              role="menuitem"
              type="button"
              className={cn(s.menuItem, s.menuLogout)}
              onClick={() => {
                logout()
                close()
                toast.info('You’re logged out', 'See you on the next journey.')
                navigate(ROUTES.home)
              }}
            >
              <LogOut /> {t('Log out')}
            </button>
          ) : (
            <Link role="menuitem" to={ROUTES.login} className={s.menuItem} onClick={close}>
              <LogIn /> {t('Log in / Sign up')}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Notices that come from upcoming trips themselves (web check-in open, travelling tomorrow). Each is keyed,
 * so it is added once however often the bookings load.
 */
function useTripNotices() {
  const { data } = useBookings()
  useEffect(() => {
    const tomorrow = addDays(todayISO(), 1)
    for (const b of data ?? []) {
      if (bookingTab(b) !== 'upcoming') continue
      const href = withQuery(ROUTES.bookings, { tab: 'upcoming' })
      if (b.service === 'flights') {
        const st = checkinState(b)
        if (st.state === 'open') notify({ kind: 'checkin', title: `Web check-in is open · ${b.item.title}`, body: `Check in by ${timeOf(st.closesAt)} on ${formatDate(dateOf(st.closesAt), 'short')} and pick up your seats.`, href, key: `checkin-open:${b.id}` })
      }
      if (dateOf(b.item.start) === tomorrow) notify({ kind: 'booking', title: `Travelling tomorrow · ${b.item.title}`, body: `Departs ${timeOf(b.item.start)}. ${b.reference.label} ${b.reference.value}.`, href, key: `tomorrow:${b.id}` })
    }
  }, [data])
}

/** The bell: unread count and the latest notices; the full list is Account → Notifications. */
function NotificationBell() {
  useTripNotices()
  const items = useNotificationsStore((st) => st.items)
  const markRead = useNotificationsStore((st) => st.markRead)
  const markAllRead = useNotificationsStore((st) => st.markAllRead)
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss([ref], () => setOpen(false), open)
  const unread = items.filter((n) => !n.read).length
  return (
    <div ref={ref} className={s.account}>
      <button type="button" className={cn(s.profileBtn, open && s.profileOpen)} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label={`${t('Notifications')}${unread ? ` (${unread})` : ''}`}>
        <Bell />
        {unread > 0 && <span className={s.bellCount}>{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className={cn(s.menu, s.bellMenu)} role="dialog" aria-label={t('Notifications')}>
          <div className={s.bellHead}>
            <strong>{t('Notifications')}</strong>
            {unread > 0 && (
              <button type="button" className={s.bellTool} onClick={markAllRead}>
                <CheckCheck /> {t('Mark all read')}
              </button>
            )}
          </div>
          {items.length ? (
            <div className={s.bellList}>
              <NoticeList
                compact
                items={items.slice(0, 6)}
                onOpen={(id) => {
                  markRead(id)
                  setOpen(false)
                }}
              />
            </div>
          ) : (
            <p className={s.bellEmpty}>{t('You’re all caught up')}</p>
          )}
          <Link to={ROUTES.notifications} className={s.bellAll} onClick={() => setOpen(false)}>
            {t('See all')} <ArrowUpRight />
          </Link>
        </div>
      )}
    </div>
  )
}

export function Navbar() {
  const t = useT()
  const matches = useMatches()
  const overlay = matches.some((m) => (m.handle as RouteHandle | undefined)?.navOverlay)
  const hidesOnScroll = matches.some((m) => (m.handle as RouteHandle | undefined)?.navHidesOnScroll)
  const scrolled = useScrolled(24)
  const scrolledAway = useScrolled(40)
  const location = useLocation()
  // checkout and confirmation: the service being booked keeps its chip lit ("you are here")
  const bookingService = useBookingService()
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const menuOpen = menuFor === location.pathname
  useLockBodyScroll(menuOpen)

  const transparent = overlay && !scrolled && !menuOpen
  // Results pages on wide screens: the logo and the profile live in the side margins, fixed there however the
  // page scrolls (sides); once it scrolls, the bar's strip goes and the services join them as a rail (docked).
  // Narrower screens keep the ordinary bar.
  const wide = useMediaQuery('(min-width: 1101px)')
  const sides = hidesOnScroll && !menuOpen && wide
  const docked = sides && scrolledAway

  return (
    <header className={cn(s.nav, menuOpen ? s.menuMode : transparent ? s.transparent : s.solid, sides && s.sides, docked && s.docked)} data-print="hide">
      <div className={cn('container', s.inner)}>
        <Link to={ROUTES.home} className={s.brand} aria-label="Ekam home">
          {sides ? (
            <span className={s.dockBrand}>
              <LogoMark size={40} tone="paper" />
              <span>ekam</span>
            </span>
          ) : (
            <Logo tone="paper" size={30} />
          )}
        </Link>

        <nav className={s.services} aria-label="Services">
          {SERVICE_ORDER.map((id) => (
            <NavLink key={id} to={SERVICES[id].path} className={({ isActive }) => cn(s.link, (isActive || bookingService === id) && s.active)} style={{ ['--line' as string]: SERVICES[id].color }}>
              <ServiceGlyph id={id} className={s.icon} />
              {t(SERVICES[id].label)}
            </NavLink>
          ))}
          <span className={s.divider} />
          <NavLink to={ROUTES.offers} className={({ isActive }) => cn(s.link, isActive && s.active)}>
            <ServiceGlyph id="offers" className={s.icon} />
            {t('Offers')}
            <span className={s.new}>{t('New')}</span>
          </NavLink>
        </nav>

        <div className={s.right}>
          <NotificationBell />
          <ProfileMenu />
          <button type="button" className={s.burger} onClick={() => setMenuFor(menuOpen ? null : location.pathname)} aria-expanded={menuOpen} aria-label={menuOpen ? t('Close menu') : t('Open menu')}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {/* Portalled: the header's backdrop-filter would otherwise trap this fixed sheet inside it. */}
      {menuOpen &&
        createPortal(
          <div className={s.sheet}>
            <div className="container">
              <p className={s.sheetEyebrow}>{t('Choose your line')}</p>
              <ul className={s.lines}>
                {SERVICE_ORDER.map((id) => (
                  <li key={id}>
                    <Link to={SERVICES[id].path} className={s.lineRow} style={{ ['--line' as string]: SERVICES[id].color }}>
                      <Roundel service={id} size={40} />
                      <span>
                        <strong>{t(SERVICES[id].label)}</strong>
                        <em>{SERVICES[id].blurb}</em>
                      </span>
                      <ArrowUpRight />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className={s.sheetLinks}>
                <Link to={ROUTES.offers}>{t('Offers & deals')}</Link>
                {/* cargo is hidden for now: <Link to={ROUTES.cargoTrack}>{t('Track shipment')}</Link> */}
                <Link to={ROUTES.wallet}>{t('Wallet & rewards')}</Link>
                <Link to={ROUTES.notifications}>{t('Notifications')}</Link>
              </div>
              <LineBundle thickness={3} gap={4} className={s.sheetBundle} />
            </div>
          </div>,
          document.body,
        )}
    </header>
  )
}
