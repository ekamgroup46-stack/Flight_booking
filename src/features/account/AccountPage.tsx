import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, BellRing, CheckCheck, Copy, Gift, KeyRound, Lock, LogIn, Mail, MessageCircle, Plus, Share2, Smartphone, Sparkles, Trash2, UserRound, Wallet, X } from 'lucide-react'
import { SectionHead } from '@/components/layout/Section'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Badge, Tabs } from '@/components/ui/Display'
import { EmptyState } from '@/components/ui/Feedback'
import { Field, Input, Segmented, Switch } from '@/components/ui/Field'
import { appConfig } from '@/config/app.config'
import { ROUTES, withQuery } from '@/config/routes'
import { useDocumentTitle, useNow } from '@/hooks'
import { getErrorMessage } from '@/lib/api/errors'
import { cn } from '@/lib/cn'
import { toLocalDateTime } from '@/lib/dates'
import { copyToClipboard } from '@/lib/files'
import { formatDateTime, formatMoney } from '@/lib/format'
import { cleanPhone } from '@/lib/phone'
import { hashString } from '@/lib/random'
import { isEmail, isIndianMobile } from '@/lib/validation'
import { accountApi } from '@/services/account/api'
import { authApi, type User } from '@/services/auth/api'
import type { Traveller } from '@/services/bookings/types'
import { isDemo, refreshAccount } from '@/store/account'
import { useAlertsStore } from '@/store/alerts.store'
import { useAuthStore } from '@/store/auth.store'
import { isLockLive, itemFromLock, useFareLocksStore } from '@/store/fareLocks.store'
import { useNotificationsStore } from '@/store/notifications.store'
import { toast } from '@/store/toast.store'
import { useTravellersStore } from '@/store/travellers.store'
import { pointsWorth, useWalletStore } from '@/store/wallet.store'
import { NoticeList } from '@/components/layout/NoticeList'
import { NotifyCard } from '@/components/layout/NotifyCard'
import { GoogleButton, googleLoginEnabled } from '../auth/GoogleButton'
import { useStartCheckout } from '../checkout/useStartCheckout'
import s from './Account.module.css'

type Tab = 'wallet' | 'travellers' | 'fare-locks' | 'refer' | 'notifications' | 'login'
const TABS: Tab[] = ['wallet', 'travellers', 'fare-locks', 'refer', 'notifications', 'login']
const { rewards } = appConfig

/** The account hub: one tab per section, the tab in the URL (/account/wallet …) so menus can deep-link. */
export default function AccountPage() {
  const { tab: raw } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((st) => st.user)
  // demo mode has no real passwords to set
  const member = isDemo ? null : user
  const tab: Tab = TABS.includes(raw as Tab) && (raw !== 'login' || member) ? (raw as Tab) : 'wallet'
  // things change elsewhere too: another device, a refund
  useEffect(() => void refreshAccount(), [])
  const unread = useNotificationsStore((st) => st.items.filter((n) => !n.read).length)
  const locks = useFareLocksStore((st) => st.locks.filter((l) => isLockLive(l)).length)
  useDocumentTitle('Your account')
  return (
    <div className="container" style={{ paddingTop: 48 }}>
      <SectionHead eyebrow={user ? `Signed in as ${user.name}` : 'On this device'} title="Your account" lede="Wallet and rewards, saved travellers, fare locks, referrals and notifications." />
      <Tabs<Tab>
        label="Account sections"
        value={tab}
        onChange={(t) => navigate(`${ROUTES.account}/${t}`, { replace: true })}
        items={[
          { id: 'wallet', label: 'Wallet & rewards' },
          { id: 'travellers', label: 'Saved travellers' },
          { id: 'fare-locks', label: 'Fare locks', meta: locks || undefined },
          { id: 'refer', label: 'Refer & earn' },
          { id: 'notifications', label: 'Notifications', meta: unread || undefined },
          ...(member ? [{ id: 'login' as const, label: 'Login & security' }] : []),
        ]}
      />
      <div className={s.body}>
        {tab === 'wallet' && <WalletTab />}
        {tab === 'travellers' && <TravellersTab />}
        {tab === 'fare-locks' && <FareLocksTab />}
        {tab === 'refer' && <ReferTab />}
        {tab === 'notifications' && <NotificationsTab />}
        {tab === 'login' && member && <LoginTab user={member} />}
      </div>
    </div>
  )
}

function WalletTab() {
  const { balance, points, entries, topUp, redeemPoints } = useWalletStore()
  const user = useAuthStore((st) => st.user)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState<'top-up' | 'redeem' | null>(null)
  const addMoney = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(amount)
    if (!(n >= 100 && n <= 10_000)) return toast.error('Add between ₹100 and ₹10,000')
    setBusy('top-up')
    const added = await topUp(n)
    setBusy(null)
    if (!added) return
    setAmount('')
    toast.success(`${formatMoney(n)} added`, 'Prototype: no money moved.')
  }
  const redeem = async () => {
    setBusy('redeem')
    const cash = await redeemPoints()
    setBusy(null)
    if (cash) toast.success(`${formatMoney(cash)} added to Ekam Cash`, 'Your points are now money in your wallet.')
  }
  return (
    <>
      <div className={s.cards}>
        <section className={cn(s.card, s.cardHero)}>
          <span className={s.cardLabel}>
            <Wallet aria-hidden /> Ekam Cash
          </span>
          <strong className={s.big}>{formatMoney(balance)}</strong>
          <span className={s.cardSub}>Spend it on any booking: pick Ekam Wallet at payment. Refunds of wallet payments land back here instantly.</span>
          {isDemo || user ? (
            <form className={s.topUp} onSubmit={addMoney}>
              <Input inputMode="numeric" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 5))} aria-label="Amount to add" suffix="₹" />
              <Button type="submit" variant="accent" iconLeft={<Plus />} loading={busy === 'top-up'}>
                Add money
              </Button>
            </form>
          ) : (
            <ButtonLink to={withQuery(ROUTES.login, { next: ROUTES.wallet })} variant="accent" iconLeft={<LogIn />}>
              Log in to use your wallet
            </ButtonLink>
          )}
        </section>
        <section className={s.card}>
          <span className={s.cardLabel}>
            <Sparkles aria-hidden /> Reward points
          </span>
          <strong className={s.big}>{points.toLocaleString('en-IN')}</strong>
          <span className={s.cardSub}>
            Worth {formatMoney(pointsWorth(points))}. Earn {rewards.pointsPer100} points for every ₹100 you pay; redeem from {rewards.minRedeemPoints} points.
          </span>
          <Button
            variant="secondary"
            disabled={points < rewards.minRedeemPoints}
            loading={busy === 'redeem'}
            onClick={redeem}
          >
            Redeem to Ekam Cash
          </Button>
        </section>
        <section className={s.card}>
          <span className={s.cardLabel}>
            <Gift aria-hidden /> How you earn
          </span>
          <ul className={s.earn}>
            <li>
              <b>{rewards.cashbackPct}% cashback</b> on every booking, up to {formatMoney(rewards.cashbackCap)}
            </li>
            <li>
              <b>{rewards.pointsPer100} points</b> per ₹100 paid
            </li>
            <li>
              <b>{formatMoney(rewards.referralBonus)}</b> for each friend who travels · <Link to={ROUTES.refer}>Refer & earn</Link>
            </li>
          </ul>
        </section>
      </div>
      <h2 className={s.h2}>Wallet history</h2>
      {entries.length ? (
        <ul className={s.ledger}>
          {entries.map((e) => (
            <li key={e.id}>
              <span>
                <strong>{e.label}</strong>
                <em>{formatDateTime(toLocalDateTime(new Date(e.at)))}</em>
              </span>
              <b className={e.amount >= 0 ? s.credit : s.debit}>{e.amount >= 0 ? `+${formatMoney(e.amount)}` : `−${formatMoney(-e.amount)}`}</b>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact title="No wallet activity yet" />
      )}
      {isDemo && <p className={s.note}>Prototype: the wallet lives in this browser. A real wallet is a regulated ledger held by Ekam.</p>}
    </>
  )
}

function TravellersTab() {
  const { list, saveMany, remove } = useTravellersStore()
  const [form, setForm] = useState({ firstName: '', lastName: '', age: '', gender: '' as Traveller['gender'] })
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.firstName.trim() || !form.lastName.trim() || form.age === '' || !form.gender) return toast.error('Add the name, age and gender')
    if (!(await saveMany([form]))) return
    toast.success(`${form.firstName} saved`, 'They’ll show as a one-tap fill at checkout.')
    setForm({ firstName: '', lastName: '', age: '', gender: '' })
  }
  return (
    <>
      <p className={s.lede}>People you book for. At checkout, tap a name to fill their details. Ticking “save travellers” at checkout adds new people here.</p>
      {list.length ? (
        <ul className={s.people}>
          {list.map((t) => (
            <li key={t.id}>
              <span className={s.avatar} aria-hidden>
                <UserRound />
              </span>
              <span className={s.personMain}>
                <strong>
                  {t.firstName} {t.lastName}
                </strong>
                <em>
                  {t.age} yrs · {t.gender ? t.gender[0].toUpperCase() + t.gender.slice(1) : '—'}
                </em>
              </span>
              <button type="button" className={s.iconBtn} onClick={() => remove(t.id)} aria-label={`Remove ${t.firstName} ${t.lastName}`}>
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact title="No saved travellers" body="Add someone below, or tick “save travellers” on your next booking." />
      )}
      <form className={s.addForm} onSubmit={add} data-fields="white">
        <h2 className={s.h2}>Add a traveller</h2>
        <div className={s.formGrid}>
          <Field label="First name" htmlFor="tr.first">
            <Input id="tr.first" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label="Last name" htmlFor="tr.last">
            <Input id="tr.last" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
          <Field label="Age" htmlFor="tr.age">
            <Input id="tr.age" inputMode="numeric" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
          </Field>
        </div>
        <Field label="Gender">
          <Segmented
            label="Gender"
            value={form.gender}
            onChange={(gender) => setForm({ ...form, gender })}
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </Field>
        <div>
          <Button type="submit" variant="accent" iconLeft={<Plus />}>
            Save traveller
          </Button>
        </div>
      </form>
    </>
  )
}

function FareLocksTab() {
  const { locks, remove } = useFareLocksStore()
  const now = useNow(30_000)
  const startCheckout = useStartCheckout()
  if (!locks.length)
    return (
      <EmptyState
        title="No fare locks"
        body={`Found a flight but not ready to pay? Open its fares and choose “Lock this fare” to hold the price for ${appConfig.booking.fareLock.hours} hours for ${formatMoney(appConfig.booking.fareLock.fee)}. The fee comes off when you book.`}
        action={<ButtonLink to={ROUTES.flights}>Search flights</ButtonLink>}
      />
    )
  return (
    <ul className={s.locks}>
      {locks.map((l) => {
        const live = isLockLive(l, now)
        const left = Math.max(0, l.expiresAt - now)
        const h = Math.floor(left / 3_600_000)
        const m = Math.floor((left % 3_600_000) / 60_000)
        return (
          <li key={l.id} className={cn(s.lock, !live && s.lockOff)}>
            <Lock aria-hidden className={s.lockIcon} />
            <span className={s.personMain}>
              <strong>{l.label}</strong>
              <em>
                {l.fareName} · locked at {formatMoney(l.price)} · fee {formatMoney(l.fee)}
              </em>
            </span>
            <span className={s.lockSide}>
              {l.status === 'used' ? <Badge tone="ok">Booked</Badge> : live ? <Badge tone="accent">{`${h}h ${m}m left`}</Badge> : <Badge tone="neutral">Expired</Badge>}
              {live && (
                <Button size="sm" variant="accent" onClick={() => startCheckout(itemFromLock(l))}>
                  Book at {formatMoney(l.price - l.fee)}
                </Button>
              )}
              {!live && (
                <button type="button" className={s.iconBtn} onClick={() => remove(l.id)} aria-label={`Remove fare lock ${l.label}`}>
                  <Trash2 />
                </button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function ReferTab() {
  const user = useAuthStore((st) => st.user)
  const who = user?.name ?? 'traveller'
  const code = `${who.replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase() || 'EKAM'}${(hashString(user?.email ?? user?.phone ?? 'device') % 900) + 100}`
  const link = `https://ekam.travel/invite/${code}`
  const message = `Book flights, trains, buses and cabs on Ekam with zero convenience fee. Use my code ${code} and we both get ${formatMoney(rewards.referralBonus)} Ekam Cash after your first trip: ${link}`
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Travel with Ekam', text: message, url: link })
      } catch {
        /* the person closed the share sheet */
      }
    } else if (await copyToClipboard(message)) toast.success('Invite copied', 'Paste it into any chat.')
  }
  return (
    <div className={s.refer}>
      <section className={cn(s.card, s.cardHero)}>
        <span className={s.cardLabel}>
          <Gift aria-hidden /> Refer & earn
        </span>
        <strong className={s.referTitle}>
          Give {formatMoney(rewards.referralBonus)}, get {formatMoney(rewards.referralBonus)}
        </strong>
        <span className={s.cardSub}>Your friend gets {formatMoney(rewards.referralBonus)} Ekam Cash on sign-up; you get {formatMoney(rewards.referralBonus)} after their first completed trip.</span>
        <div className={s.code}>
          <span className="mono">{code}</span>
          <Button
            size="sm"
            variant="secondary"
            iconLeft={<Copy />}
            onClick={async () => {
              if (await copyToClipboard(code)) toast.success('Code copied', code)
            }}
          >
            Copy
          </Button>
        </div>
        <div className={s.shareRow}>
          <Button variant="accent" iconLeft={<Share2 />} onClick={share}>
            Share invite
          </Button>
          <a className={s.shareLink} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </div>
      </section>
      <ol className={s.steps}>
        <li>
          <b>1</b> Share your code or link
        </li>
        <li>
          <b>2</b> Your friend signs up and gets {formatMoney(rewards.referralBonus)}
        </li>
        <li>
          <b>3</b> They complete a trip, and {formatMoney(rewards.referralBonus)} lands in your wallet
        </li>
      </ol>
      <p className={s.note}>Friends who joined: 0 · earned ₹0. Prototype: sign-ups through invite links need the live backend.</p>
    </div>
  )
}

function NotificationsTab() {
  const { items, markRead, markAllRead, remove, clear } = useNotificationsStore()
  const alerts = useAlertsStore((st) => st.alerts)
  const removeAlert = useAlertsStore((st) => st.remove)
  return (
    <>
      <NotifyCard className={s.notify} />
      <OfferEmails />
      <div className={s.listHead}>
        <h2 className={s.h2}>
          <Bell aria-hidden /> Notifications
        </h2>
        {items.length > 0 && (
          <span className={s.listTools}>
            <Button size="sm" variant="ghost" iconLeft={<CheckCheck />} onClick={markAllRead}>
              Mark all read
            </Button>
            <Button size="sm" variant="ghost" iconLeft={<Trash2 />} onClick={clear}>
              Clear
            </Button>
          </span>
        )}
      </div>
      {items.length ? <NoticeList items={items} onOpen={markRead} onRemove={remove} /> : <EmptyState compact title="You’re all caught up" body="Bookings, fare locks, price alerts and check-in reminders show up here." />}
      <h2 className={s.h2}>
        <BellRing aria-hidden /> Price alerts
      </h2>
      {alerts.length ? (
        <ul className={s.people}>
          {alerts.map((a) => (
            <li key={a.id}>
              <Link to={a.url} className={s.personMain}>
                <strong>{a.label}</strong>
                <em>{a.price !== null ? `From ${formatMoney(a.price)} when set` : 'Watching this route'}</em>
              </Link>
              <button type="button" className={s.iconBtn} onClick={() => removeAlert(a.id)} aria-label={`Remove price alert ${a.label}`}>
                <X />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact title="No price alerts" body="On any results page, use “Alert me when fares drop” in the left column." />
      )}
      <p className={s.note}>{isDemo ? 'Prototype: notices are kept on this device. SMS, email and push delivery need the live backend.' : 'Prototype: notices show up here only. SMS, email and push delivery aren’t connected yet.'}</p>
    </>
  )
}

/** Members only: the backend emails them a personal code when they leave without booking. */
function OfferEmails() {
  const user = useAuthStore((st) => st.user)
  const qc = useQueryClient()
  const key = ['account', 'offer-emails', user?.id]
  const q = useQuery({ queryKey: key, queryFn: accountApi.offerEmails, enabled: !!user })
  const save = useMutation({
    mutationFn: accountApi.setOfferEmails,
    onSuccess: (v) => {
      qc.setQueryData(key, v)
      toast.success(v.offers ? 'Offer emails on' : 'Offer emails off', v.offers ? 'We’ll email you a code when a trip you looked at is still waiting.' : 'We won’t send you offer emails.')
    },
    onError: (e) => toast.error('Couldn’t save that', getErrorMessage(e)),
  })
  if (!user || !q.data) return null
  return (
    <div className={s.emails}>
      <Switch label="Offer emails" checked={save.isPending ? !!save.variables : q.data.offers} disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} />
      <p className={s.note}>A personal discount code by email when you search or start paying and don’t book. At most one a week.</p>
    </div>
  )
}

/** Email login needs a password, and signing up by mobile never asks for one. */
function LoginTab({ user }: { user: User }) {
  const [email, setEmail] = useState(user.email)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () => authApi.setPassword(password, email.trim()),
    onSuccess: (updated) => {
      useAuthStore.setState({ user: updated })
      setPassword('')
      toast.success('Password saved', `You can now log in with ${updated.email}.`)
    },
    onError: (e) => setError(getErrorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isEmail(email)) return setError('Enter a valid email address.')
    if (password.length < 8) return setError('Use at least 8 characters.')
    save.mutate()
  }
  return (
    <>
      <p className={s.lede}>
        {user.phone ? `You can always log in with a code sent to +91 ${user.phone}. Set a password to log in with your email as well.` : 'Add your mobile number to log in with a code as well. Set a password to log in with your email.'}
      </p>
      <PhoneForm user={user} />
      {googleLoginEnabled() && <GoogleConnect />}
      <form className={s.addForm} onSubmit={submit} data-fields="white" noValidate>
        <h2 className={s.h2}>
          <KeyRound aria-hidden /> Set a password
        </h2>
        <div className={s.formGrid}>
          <Field label="Email" htmlFor="login.email">
            <Input id="login.email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} icon={<Mail />} />
          </Field>
          <Field label="New password" htmlFor="login.password" hint="At least 8 characters">
            <Input id="login.password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} icon={<Lock />} />
          </Field>
        </div>
        {error && (
          <p className={s.formError} role="alert">
            {error}
          </p>
        )}
        <div>
          <Button type="submit" variant="accent" loading={save.isPending}>
            Save password
          </Button>
        </div>
      </form>
    </>
  )
}

/** Adds or changes the mobile number: a code goes to the new number, and the account keeps it once it matches. */
function PhoneForm({ user }: { user: User }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const send = useMutation({ mutationFn: () => authApi.requestOtp(phone), onSuccess: () => setSent(true), onError: (e) => setError(getErrorMessage(e)) })
  const save = useMutation({
    mutationFn: () => authApi.setPhone(phone, code),
    onSuccess: (updated) => {
      useAuthStore.setState({ user: updated })
      setPhone('')
      setCode('')
      setSent(false)
      toast.success('Mobile number saved', `You can now log in with a code sent to +91 ${updated.phone}.`)
    },
    onError: (e) => setError(getErrorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isIndianMobile(phone)) return setError('Enter a valid 10-digit mobile number.')
    if (!sent) return send.mutate()
    if (code.length !== 6) return setError('Enter the 6-digit code.')
    save.mutate()
  }
  return (
    <form className={s.addForm} onSubmit={submit} data-fields="white" noValidate>
      <h2 className={s.h2}>
        <Smartphone aria-hidden /> {user.phone ? `Mobile number · +91 ${user.phone}` : 'Add a mobile number'}
      </h2>
      <div className={s.formGrid}>
        <Field label={user.phone ? 'New mobile number' : 'Mobile number'} htmlFor="login.phone" hint="We’ll text you a 6-digit code">
          <Input id="login.phone" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} disabled={sent} onChange={(e) => setPhone(cleanPhone(e.target.value, 'IN'))} />
        </Field>
        {sent && (
          <Field label="Code" htmlFor="login.code" hint={send.data?.demoCode ? `Demo mode: use ${send.data.demoCode}` : `Sent to +91 ${phone.replace(/\D/g, '').slice(-10)}`}>
            <Input id="login.code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </Field>
        )}
      </div>
      {error && (
        <p className={s.formError} role="alert">
          {error}
        </p>
      )}
      <div className={s.formActions}>
        <Button type="submit" variant="accent" loading={send.isPending || save.isPending}>
          {sent ? 'Verify & save' : 'Send code'}
        </Button>
        {sent && (
          <Button type="button" variant="ghost" onClick={() => { setSent(false); setCode(''); setError(null) }}>
            Change number
          </Button>
        )}
      </div>
    </form>
  )
}

/** "Connect Google": afterwards "Continue with Google" on the login page opens this account. */
function GoogleConnect() {
  const [error, setError] = useState<string | null>(null)
  const connect = useMutation({
    mutationFn: (credential: string) => authApi.connectGoogle(credential),
    onSuccess: (updated) => {
      useAuthStore.setState({ user: updated })
      toast.success('Google connected', 'Next time, log in with “Continue with Google”.')
    },
    onError: (e) => setError(getErrorMessage(e)),
  })
  return (
    <section className={s.addForm} data-fields="white">
      <h2 className={s.h2}>
        <LogIn aria-hidden /> Log in with Google
      </h2>
      <p className={s.note}>Connect your Google account to log in with one tap. Already connected? Doing it again changes nothing.</p>
      <div className={s.googleBox}>
        <GoogleButton
          signup={false}
          disabled={connect.isPending}
          onCredential={(credential) => {
            setError(null)
            connect.mutate(credential)
          }}
          onError={setError}
        />
      </div>
      {error && (
        <p className={s.formError} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
