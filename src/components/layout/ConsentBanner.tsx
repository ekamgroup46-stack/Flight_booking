import { useState } from 'react'
import { Link } from 'react-router'
import { Cookie, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Field'
import { ROUTES } from '@/config/routes'
import { useConsentStore } from '@/store/consent.store'
import s from './ConsentBanner.module.css'

/**
 * Cookie banner (Consent Mode v2, lib/gtag.ts). Shown until the visitor chooses, and again from "Cookie settings"
 * in the footer. Accept and Reject carry the same weight, nothing optional is pre-ticked, and it never blocks
 * the page.
 */
export function ConsentBanner() {
  const decided = useConsentStore((st) => st.choice !== null)
  const settingsOpen = useConsentStore((st) => st.settingsOpen)
  if (decided && !settingsOpen) return null
  return <Banner key={settingsOpen ? 'settings' : 'first'} />
}

function Banner() {
  const choice = useConsentStore((st) => st.choice)
  const settingsOpen = useConsentStore((st) => st.settingsOpen)
  const decide = useConsentStore((st) => st.decide)
  const closeSettings = useConsentStore((st) => st.closeSettings)
  const [custom, setCustom] = useState(settingsOpen)
  const [analytics, setAnalytics] = useState(choice?.analytics ?? false)
  const [ads, setAds] = useState(choice?.ads ?? false)

  return (
    <section className={s.banner} role="dialog" aria-modal="false" aria-labelledby="consent-title" aria-describedby="consent-text" data-print="hide">
      <div className={s.head}>
        <span className={s.icon} aria-hidden>
          <Cookie />
        </span>
        <h2 id="consent-title">Cookies on Ekam</h2>
        {settingsOpen && (
          <IconButton label="Close cookie settings" size="sm" onClick={closeSettings} className={s.close}>
            <X />
          </IconButton>
        )}
      </div>
      <p id="consent-text" className={s.text}>
        We use essential cookies and browser storage to sign you in, hold your checkout and remember your settings. With your OK we’d also use <b>analytics</b> cookies to
        see how the site is used, and <b>advertising</b> cookies (Google Ads) to measure our ads and show you relevant Ekam ads on other sites.{' '}
        <Link to={`${ROUTES.privacy}#cookies`}>Privacy & cookies</Link>
      </p>
      {custom && (
        <div className={s.options}>
          <Switch label={<span className={s.opt}><b>Essential</b> Always on: sign-in, checkout, your settings</span>} checked disabled readOnly />
          <Switch label={<span className={s.opt}><b>Analytics</b> How pages are used, to improve them</span>} checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          <Switch label={<span className={s.opt}><b>Advertising</b> Google Ads measurement and remarketing</span>} checked={ads} onChange={(e) => setAds(e.target.checked)} />
        </div>
      )}
      <div className={s.actions}>
        <Button size="sm" variant="primary" onClick={() => decide({ analytics: false, ads: false })}>
          Reject non-essential
        </Button>
        <Button size="sm" variant="primary" onClick={() => decide({ analytics: true, ads: true })}>
          Accept all
        </Button>
        {custom ? (
          <Button size="sm" variant="secondary" onClick={() => decide({ analytics, ads })}>
            Save my choices
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setCustom(true)}>
            Choose
          </Button>
        )}
      </div>
    </section>
  )
}
