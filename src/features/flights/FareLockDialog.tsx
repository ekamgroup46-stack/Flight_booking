import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Clock4, Lock, ShieldCheck, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Overlay'
import { appConfig } from '@/config/app.config'
import { ROUTES } from '@/config/routes'
import { formatMoney } from '@/lib/format'
import { computePricing } from '@/services/bookings/pricing'
import type { CheckoutItem } from '@/services/bookings/types'
import { isDemo } from '@/store/account'
import { useFareLocksStore } from '@/store/fareLocks.store'
import { notify } from '@/store/notifications.store'
import { toast } from '@/store/toast.store'
import { useWalletStore } from '@/store/wallet.store'
import s from './FlightCard.module.css'

const { fee, hours } = appConfig.booking.fareLock

/**
 * Fare lock: pay a small fee to hold this fare for a day; the fee comes off the price when you book from the
 * lock (Account → Fare locks, or the bell). The fee is taken from Ekam Wallet if that covers it. With a backend
 * the lock, its price and the fee are handled there; in demo mode it all stays on this device.
 */
export function FareLockDialog({ item, label, fareName, onClose }: { item: CheckoutItem | null; label: string; fareName: string; onClose: () => void }) {
  const add = useFareLocksStore((st) => st.add)
  const balance = useWalletStore((st) => st.balance)
  const record = useWalletStore((st) => st.record)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const price = item ? computePricing(item, []).total : 0
  const fromWallet = balance >= fee

  const lock = async () => {
    if (!item) return
    setBusy(true)
    // in demo mode a short pause stands in for the payment round-trip
    if (isDemo) await new Promise((done) => setTimeout(done, 700))
    const l = await add({ label, fareName, price, fee, expiresAt: Date.now() + hours * 3_600_000, item })
    setBusy(false)
    if (!l) return
    if (isDemo) {
      if (fromWallet) record('payment', `Fare lock · ${label}`, -fee)
      notify({ kind: 'lock', title: `Fare locked at ${formatMoney(price)}`, body: `${label} · ${fareName}. Book within ${hours} hours; the ${formatMoney(fee)} fee comes off the price.`, href: ROUTES.fareLocks, key: `lock:${l.id}` })
    }
    toast.success(`Fare locked for ${hours} hours`, `${formatMoney(l.price)} is held for you. Find it under Account → Fare locks.`)
    onClose()
    navigate(ROUTES.fareLocks)
  }

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      size="sm"
      title={`Lock this fare for ${hours} hours`}
      description={`${label} · ${fareName}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button variant="accent" iconLeft={<Lock />} loading={busy} onClick={lock}>
            Pay {formatMoney(fee)} & lock
          </Button>
        </>
      }
    >
      <ul className={s.lockFacts}>
        <li>
          <Lock aria-hidden />
          <span>
            <strong>{formatMoney(price)} held for everyone travelling</strong> even if the fare goes up.
          </span>
        </li>
        <li>
          <Clock4 aria-hidden />
          <span>
            Book within <strong>{hours} hours</strong>. Your {formatMoney(fee)} comes off the price when you do.
          </span>
        </li>
        <li>
          <ShieldCheck aria-hidden />
          <span>If the fare drops, you pay the lower fare. If you don’t book, the fee isn’t refunded.</span>
        </li>
        <li>
          <Wallet aria-hidden />
          <span>{fromWallet ? `Paid from Ekam Wallet (${formatMoney(balance)} available).` : 'Prototype: no money moves.'}</span>
        </li>
      </ul>
    </Modal>
  )
}
