import type { KeyboardEvent } from 'react'
import { BadgePercent, CalendarClock, ChevronRight, CreditCard, Info, Landmark, Lock, ShieldCheck, Smartphone, SplitSquareHorizontal, Wallet, type LucideIcon } from 'lucide-react'
import { PseudoQR } from '@/components/brand/Brand'
import { Checkbox, Field, Input, Select } from '@/components/ui/Field'
import { Link } from 'react-router'
import { appConfig } from '@/config/app.config'
import { ROUTES } from '@/config/routes'
import { cn } from '@/lib/cn'
import { addDays, todayISO } from '@/lib/dates'
import { formatDate, formatMoney } from '@/lib/format'
import { isDemo } from '@/store/account'
import { useAuthStore } from '@/store/auth.store'
import { useWalletStore } from '@/store/wallet.store'
import { isUpiId, luhn, type Errors } from '@/lib/validation'
import type { PaymentMethod } from '@/services/bookings/types'
import s from './Checkout.module.css'

export interface PaymentState {
  method: PaymentMethod
  upiId: string
  upiMode: 'id' | 'qr'
  card: { number: string; name: string; expiry: string; cvv: string }
  bank: string
  /** EMI: the credit card's bank and the months to split over. */
  emi: { bank: string; months: number }
  payLaterAgreed: boolean
  accepted: boolean
}

export const initialPayment: PaymentState = {
  method: 'upi',
  upiId: '',
  upiMode: 'id',
  card: { number: '', name: '', expiry: '', cvv: '' },
  bank: '',
  emi: { bank: '', months: 0 },
  payLaterAgreed: false,
  accepted: false,
}

const { emiMinAmount, payLater } = appConfig.booking
/** When a pay-later booking has to be settled. */
export const payLaterDue = () => addDays(todayISO(), payLater.days)

/** With the backend on Cashfree, everything but the wallet is paid in Cashfree's own window, which asks for the details. */
export const paysInGateway = (method: PaymentMethod) => !isDemo && appConfig.payments.gateway === 'cashfree' && method !== 'wallet'

/** Card EMI plans: the short ones are no-cost (the bank's interest is given back as a discount). */
export const EMI_PLANS = [
  { months: 3, rate: 0 },
  { months: 6, rate: 0 },
  { months: 9, rate: 14 },
  { months: 12, rate: 15 },
]

/** Monthly instalment for mount over months at ate% a year (reducing balance). */
export function emiFor(amount: number, months: number, rate: number) {
  if (!rate) return Math.ceil(amount / months)
  const r = rate / 1200
  return Math.ceil((amount * r * (1 + r) ** months) / ((1 + r) ** months - 1))
}

const EMI_BANKS = ['HDFC Bank', 'ICICI Bank', 'SBI Card', 'Axis Bank', 'Kotak Mahindra Bank', 'American Express', 'RBL Bank', 'IndusInd Bank']

/** The methods list on the left of the payment box. */
const METHODS: Array<{ id: PaymentMethod; label: string; sub: string; title: string; icon: LucideIcon }> = [
  { id: 'upi', label: 'UPI', sub: 'Google Pay, PhonePe, Paytm, BHIM', title: 'Pay with any UPI app', icon: Smartphone },
  { id: 'card', label: 'Credit / debit card', sub: 'Visa, Mastercard, RuPay, Amex', title: 'Card details', icon: CreditCard },
  { id: 'netbanking', label: 'Net banking', sub: 'All major Indian banks', title: 'Pay from your bank', icon: Landmark },
  { id: 'emi', label: 'EMI', sub: 'No-cost on 3 & 6 months', title: 'Split it into monthly payments', icon: SplitSquareHorizontal },
  { id: 'paylater', label: 'Pay later', sub: `Book now, pay in ${payLater.days} days`, title: 'Book now, pay later', icon: CalendarClock },
  { id: 'wallet', label: 'Ekam Wallet', sub: '', title: 'Pay from your Ekam Wallet', icon: Wallet },
]

/** What Cashfree's window offers for each method the traveller picks here. */
const GATEWAY_SHOWS: Record<PaymentMethod, string> = {
  upi: 'your UPI apps and a QR code',
  card: 'the card form',
  netbanking: 'the list of banks',
  emi: 'the EMI plans for your card or bank',
  paylater: 'the pay-later options',
  wallet: '',
}

const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Bank of Baroda', 'Punjab National Bank', 'Yes Bank']

export function validatePayment(p: PaymentState, total: number, walletBalance: number): Errors {
  const e: Errors = {}
  if (paysInGateway(p.method)) {
    if (!p.accepted) e.accepted = 'Please accept the booking policy'
    return e
  }
  if (p.method === 'upi' && p.upiMode === 'id' && !isUpiId(p.upiId)) e.upi = 'Enter a UPI ID like name@bank'
  if (p.method === 'emi') {
    if (total < emiMinAmount) e.emi = `EMI starts at ${formatMoney(emiMinAmount)}`
    else if (!p.emi.bank) e.emiBank = 'Choose the bank of your credit card'
    else if (!p.emi.months) e.emi = 'Choose how many months'
  }
  if (p.method === 'paylater') {
    if (total > payLater.limit) e.paylater = `Pay later works up to ${formatMoney(payLater.limit)}`
    else if (!p.payLaterAgreed) e.paylater = 'Please agree to pay by the due date'
  }
  if (p.method === 'card' || (p.method === 'emi' && !e.emi && !e.emiBank)) {
    if (!luhn(p.card.number)) e.number = 'Check the card number'
    if (!p.card.name.trim()) e.name = 'Name as on card'
    const m = /^(\d{2})\/(\d{2})$/.exec(p.card.expiry)
    const valid = m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && new Date(2000 + Number(m[2]), Number(m[1])) > new Date()
    if (!valid) e.expiry = 'MM/YY in the future'
    if (!/^\d{3,4}$/.test(p.card.cvv)) e.cvv = '3 or 4 digits'
  }
  if (p.method === 'netbanking' && !p.bank) e.bank = 'Choose your bank'
  if (p.method === 'wallet' && total > walletBalance) e.wallet = 'Not enough balance'
  if (!p.accepted) e.accepted = 'Please accept the booking policy'
  return e
}

export function paymentLabel(p: PaymentState): string {
  switch (p.method) {
    case 'upi':
      return p.upiMode === 'qr' ? 'UPI · QR' : `UPI · ${p.upiId}`
    case 'card':
      return `Card · •••• ${p.card.number.replace(/\D/g, '').slice(-4)}`
    case 'netbanking':
      return `Net banking · ${p.bank}`
    case 'wallet':
      return 'Ekam Wallet'
    case 'emi':
      return `EMI · ${p.emi.bank} · ${p.emi.months} months · •••• ${p.card.number.replace(/\D/g, '').slice(-4)}`
    case 'paylater':
      return `Pay later · due ${formatDate(payLaterDue(), 'medium')}`
  }
}

const formatCard = (v: string) =>
  v
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ')

export function PaymentStep({ value, onChange, errors, total }: { value: PaymentState; onChange: (p: PaymentState) => void; errors: Errors; total: number }) {
  const walletBalance = useWalletStore((st) => st.balance)
  const user = useAuthStore((st) => st.user)
  // the real wallet belongs to an account, so a guest has none
  const hasWallet = isDemo || !!user
  const set = (patch: Partial<PaymentState>) => onChange({ ...value, ...patch })
  const setCard = (patch: Partial<PaymentState['card']>) => set({ card: { ...value.card, ...patch } })

  const method = METHODS.find((m) => m.id === value.method) ?? METHODS[0]
  const gateway = paysInGateway('upi')
  const external = paysInGateway(value.method)
  // the method list is a vertical tab list: arrows move between methods
  const onMethodKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = METHODS.findIndex((m) => m.id === value.method)
    let next = i
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % METHODS.length
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + METHODS.length) % METHODS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = METHODS.length - 1
    else return
    e.preventDefault()
    set({ method: METHODS[next].id })
    requestAnimationFrame(() => document.getElementById(`pay-tab-${METHODS[next].id}`)?.focus())
  }

  return (
    <div className={s.stepBody}>
      <section className={s.block}>
        <h2 className={s.blockTitle}>How would you like to pay?</h2>
        <p className={s.blockSub}>Pick a method. There is no surcharge on any of them.</p>
        <div className={s.payBox}>
          <div role="tablist" aria-label="Payment method" aria-orientation="vertical" className={s.methods} onKeyDown={onMethodKey}>
            {METHODS.map((m) => {
              const on = m.id === value.method
              return (
                <button
                  key={m.id}
                  id={`pay-tab-${m.id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="pay-panel"
                  tabIndex={on ? 0 : -1}
                  className={cn(s.method, on && s.methodOn)}
                  onClick={() => set({ method: m.id })}
                >
                  <span className={s.methodIcon}>
                    <m.icon />
                  </span>
                  <span className={s.methodText}>
                    <strong>{m.label}</strong>
                    <span>{gateway && (m.id === 'emi' || m.id === 'paylater') ? 'With Cashfree’s partners' : m.id !== 'wallet' ? m.sub : hasWallet ? `${formatMoney(walletBalance)} available` : 'Log in to use it'}</span>
                  </span>
                  <ChevronRight className={s.methodChev} aria-hidden />
                </button>
              )
            })}
          </div>
          <div role="tabpanel" id="pay-panel" aria-labelledby={`pay-tab-${value.method}`} className={s.payPanel}>
            <div className={s.panelHead}>
              <strong>{method.title}</strong>
              <span>
                To pay <b>{formatMoney(total)}</b>
              </span>
            </div>
            {external && (
              <div className={s.gatewayNote}>
                <Lock aria-hidden />
                <div>
                  <strong>You’ll pay in Cashfree’s secure window</strong>
                  <span>Tap Pay and a Cashfree window opens over this page, showing {GATEWAY_SHOWS[value.method]}. Your card, UPI and bank details go only to Cashfree.</span>
                </div>
              </div>
            )}
            {!external && value.method === 'upi' && (
              <div className={s.upi}>
                <div>
                  <Field label="UPI ID" htmlFor="pay.upi" error={errors.upi} hint="You’ll approve the request in your UPI app">
                    <Input id="pay.upi" value={value.upiId} placeholder="yourname@okbank" onChange={(e) => set({ upiId: e.target.value.trim(), upiMode: 'id' })} invalid={!!errors.upi} />
                  </Field>
                  <button type="button" className={s.linkBtn} onClick={() => set({ upiMode: value.upiMode === 'qr' ? 'id' : 'qr' })}>
                    {value.upiMode === 'qr' ? 'Use a UPI ID instead' : 'Scan a QR with any UPI app instead'}
                  </button>
                </div>
                {value.upiMode === 'qr' && (
                  <div className={s.qr}>
                    <PseudoQR value={`upi:ekam:${total}`} size={140} />
                    <span>Scan to pay {formatMoney(total)}</span>
                  </div>
                )}
              </div>
            )}
            {!external && value.method === 'emi' &&
              (total < emiMinAmount ? (
                <p className={s.payNote}>
                  <Info aria-hidden /> EMI is available on bookings of {formatMoney(emiMinAmount)} or more. Add {formatMoney(emiMinAmount - total)} more, or pick another method.
                </p>
              ) : (
                <>
                  <Field label="Credit card bank" htmlFor="pay.emiBank" error={errors.emiBank}>
                    <Select id="pay.emiBank" value={value.emi.bank} onChange={(e) => set({ emi: { ...value.emi, bank: e.target.value } })} invalid={!!errors.emiBank}>
                      <option value="">Select your card’s bank</option>
                      {EMI_BANKS.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </Select>
                  </Field>
                  <div className={s.emiPlans} role="radiogroup" aria-label="EMI plan">
                    {EMI_PLANS.map((p) => {
                      const monthly = emiFor(total, p.months, p.rate)
                      const on = value.emi.months === p.months
                      return (
                        <button key={p.months} type="button" role="radio" aria-checked={on} className={cn(s.emiPlan, on && s.emiPlanOn)} onClick={() => set({ emi: { ...value.emi, months: p.months } })}>
                          <strong>{p.months} months</strong>
                          <span>
                            {formatMoney(monthly)}
                            <em>/mo</em>
                          </span>
                          <i>{p.rate ? `${p.rate}% p.a. · ${formatMoney(monthly * p.months - total)} interest` : 'No-cost EMI'}</i>
                        </button>
                      )
                    })}
                  </div>
                  {errors.emi && <p className={s.couponError}>{errors.emi}</p>}
                  {value.emi.months > 0 && <p className={s.payNote}>Your bank converts {formatMoney(total)} into EMIs after payment. Enter the credit card to use.</p>}
                </>
              ))}
            {!external && value.method === 'paylater' && (
              <div className={s.payLater}>
                <div className={s.payLaterHead}>
                  <CalendarClock aria-hidden />
                  <div>
                    <strong>
                      Pay {formatMoney(total)} by {formatDate(payLaterDue(), 'medium')}
                    </strong>
                    <span>
                      No interest and no fee if you pay by the due date. Your limit is {formatMoney(payLater.limit)}; we’ll remind you by SMS and email 3 days before.
                    </span>
                  </div>
                </div>
                {total > payLater.limit ? (
                  <p className={s.couponError}>This booking is over your {formatMoney(payLater.limit)} pay-later limit. Pick another method.</p>
                ) : (
                  <Checkbox checked={value.payLaterAgreed} onChange={(e) => set({ payLaterAgreed: e.target.checked })} label={`I’ll pay ${formatMoney(total)} by ${formatDate(payLaterDue(), 'medium')}. A late fee of ₹250 applies after that.`} />
                )}
                {errors.paylater && total <= payLater.limit && <p className={s.couponError}>{errors.paylater}</p>}
              </div>
            )}
            {!external && (value.method === 'card' || (value.method === 'emi' && total >= emiMinAmount && value.emi.months > 0)) && (
              <div className={s.cardForm}>
                <Field label="Card number" htmlFor="pay.number" error={errors.number} hint="Demo: any valid test card works · one ending in 0002 is declined">
                  <Input id="pay.number" inputMode="numeric" autoComplete="cc-number" placeholder="4111 1111 1111 1111" value={value.card.number} onChange={(e) => setCard({ number: formatCard(e.target.value) })} icon={<CreditCard />} invalid={!!errors.number} />
                </Field>
                <Field label="Name on card" htmlFor="pay.name" error={errors.name}>
                  <Input id="pay.name" autoComplete="cc-name" value={value.card.name} onChange={(e) => setCard({ name: e.target.value })} invalid={!!errors.name} />
                </Field>
                <div className={s.grid2}>
                  <Field label="Expiry" htmlFor="pay.expiry" error={errors.expiry}>
                    <Input
                      id="pay.expiry"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      value={value.card.expiry}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '').slice(0, 4)
                        setCard({ expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d })
                      }}
                      invalid={!!errors.expiry}
                    />
                  </Field>
                  <Field label="CVV" htmlFor="pay.cvv" error={errors.cvv}>
                    <Input id="pay.cvv" inputMode="numeric" autoComplete="cc-csc" type="password" maxLength={4} value={value.card.cvv} onChange={(e) => setCard({ cvv: e.target.value.replace(/\D/g, '') })} invalid={!!errors.cvv} />
                  </Field>
                </div>
              </div>
            )}
            {!external && value.method === 'netbanking' && (
              <Field label="Your bank" htmlFor="pay.bank" error={errors.bank} hint="You’ll be redirected to your bank’s secure page">
                <Select id="pay.bank" value={value.bank} onChange={(e) => set({ bank: e.target.value })} invalid={!!errors.bank}>
                  <option value="">Select a bank</option>
                  {BANKS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </Select>
              </Field>
            )}
            {value.method === 'wallet' && (
              <div className={s.wallet}>
                <Wallet />
                <div>
                  <strong>{hasWallet ? `Ekam Wallet · ${formatMoney(walletBalance)} available` : 'Log in to pay with Ekam Wallet'}</strong>
                  <span>{!hasWallet ? 'New members start with ₹250. Or choose another method.' : total > walletBalance ? `Add ${formatMoney(total - walletBalance)} or choose another method.` : 'Pays instantly, refunds land back in seconds.'}</span>
                  {errors.wallet && <em>{errors.wallet}</em>}
                </div>
              </div>
            )}
          </div>
        </div>
        <ul className={s.trust}>
          <li>
            <Lock aria-hidden /> 256-bit encrypted
          </li>
          <li>
            <ShieldCheck aria-hidden /> PCI-DSS certified partner
          </li>
          <li>
            <BadgePercent aria-hidden /> No payment surcharge
          </li>
        </ul>
      </section>
      <div className={s.consent}>
        <Checkbox
          id="pay.accepted"
          aria-invalid={!!errors.accepted}
          checked={value.accepted}
          onChange={(e) => set({ accepted: e.target.checked })}
          label={
            <>
              I’ve read the <Link to={ROUTES.bookingPolicy}>booking & cancellation policy</Link> and accept the <Link to={ROUTES.terms}>terms</Link>.
            </>
          }
        />
        {errors.accepted && <p className={s.couponError}>{errors.accepted}</p>}
        <p className={s.demo}>
          <Info size={14} /> Prototype checkout — no real payment is taken and no money moves.
        </p>
      </div>
    </div>
  )
}
