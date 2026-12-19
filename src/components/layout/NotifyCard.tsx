import { useEffect, useState } from 'react'
import { BellRing, Share } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import { allowNotifications, pushOffers, pushState, stopNotifications, updateNotifications, type PushState } from '@/lib/push'
import { toast } from '@/store/toast.store'
import s from './NotifyCard.module.css'

/**
 * "Get trip updates on this phone": asks for notifications from a tap, never on arrival. Offers stay off unless ticked.
 * Shows nothing where the browser can't do it, or when the build has no admin panel to send them.
 */
export function NotifyCard({ className }: { className?: string }) {
  const [state, setState] = useState<PushState | null>(null)
  const [offers, setOffers] = useState(pushOffers)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let gone = false
    pushState()
      .then((st) => !gone && setState(st))
      .catch(() => !gone && setState('unsupported'))
    return () => {
      gone = true
    }
  }, [])

  if (!state || state === 'unsupported') return null

  const turnOn = async () => {
    setBusy(true)
    try {
      const answer = await allowNotifications(offers)
      if (answer === 'on') {
        setState('on')
        toast.success('Notifications on', 'Trip updates will show on this device.')
      } else {
        setState(Notification.permission === 'denied' ? 'blocked' : 'off')
      }
    } catch {
      toast.error('That didn’t go through', 'Notifications couldn’t be turned on. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const turnOff = async () => {
    setBusy(true)
    try {
      await stopNotifications()
      setState('off')
      toast.success('Notifications off', 'This device won’t get trip updates any more.')
    } catch {
      toast.error('That didn’t go through', 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const changeOffers = (next: boolean) => {
    setOffers(next)
    if (state === 'on') updateNotifications(next).catch(() => toast.error('That didn’t go through', 'Please try again.'))
  }

  return (
    <section className={cn(s.card, className)} data-print="hide" aria-labelledby="notify-title">
      <span className={s.icon} aria-hidden>
        <BellRing />
      </span>
      <div className={s.body}>
        <h2 id="notify-title" className={s.title}>
          {state === 'on' ? 'Trip updates are on for this device' : 'Get trip updates on this phone'}
        </h2>
        {state === 'home-screen' ? (
          <p className={s.text}>
            On iPhone, add Ekam to your Home Screen first: tap <Share className={s.inline} aria-label="Share" /> Share, then <b>Add to Home Screen</b>. Open Ekam from there to turn notifications on.
          </p>
        ) : state === 'blocked' ? (
          <p className={s.text}>Notifications are blocked for this site. Allow them in your browser’s site settings, then come back here.</p>
        ) : (
          <>
            <p className={s.text}>Booking updates, check-in reminders and changes to your trip, as they happen.</p>
            <Checkbox label="Also send me offers" checked={offers} onChange={(e) => changeOffers(e.target.checked)} className={s.offers} />
          </>
        )}
      </div>
      {state === 'off' && (
        <Button variant="accent" loading={busy} onClick={turnOn} className={s.action}>
          Turn on
        </Button>
      )}
      {state === 'on' && (
        <Button variant="secondary" loading={busy} onClick={turnOff} className={s.action}>
          Turn off
        </Button>
      )}
    </section>
  )
}
