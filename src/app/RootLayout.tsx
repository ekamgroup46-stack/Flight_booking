import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation, useMatches, useNavigation } from 'react-router'
import { Backdrop, sheetClass } from '@/components/layout/Backdrop'
import { BottomNav } from '@/components/layout/BottomNav'
import { ConsentBanner } from '@/components/layout/ConsentBanner'
import { Footer } from '@/components/layout/Footer'
import { Navbar, type RouteHandle } from '@/components/layout/Navbar'
import { ScrollUI } from '@/components/layout/ScrollUI'
import { Toaster } from '@/components/ui/Feedback'
import { ROUTES } from '@/config/routes'
import { useRevealObserver } from '@/hooks'
import { cn } from '@/lib/cn'
import { trackPageView } from '@/lib/gtag'
import { initSmoothScroll } from '@/lib/smoothScroll'
import s from './RootLayout.module.css'
import { Seo } from './Seo'

export function RootLayout() {
  useRevealObserver()
  useEffect(() => initSmoothScroll(), [])
  const navigation = useNavigation()
  const { pathname, search } = useLocation()
  const overlay = useMatches().some((m) => (m.handle as RouteHandle | undefined)?.navOverlay)
  // a page view per route (no-op unless a Google tag is configured; Consent Mode governs what it may store)
  useEffect(() => trackPageView(), [pathname, search])

  return (
    <>
      <Seo />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {navigation.state === 'loading' && <div className={s.progress} role="progressbar" aria-label="Loading page" />}
      <Backdrop hero={overlay} />
      <Navbar />
      <main id="main" className={overlay ? s.overlay : s.offset}>
        {/* Hero pages place their own GlassSheet below the hero; every other page *is* a sheet. */}
        <div key={pathname} className={overlay ? s.page : cn(s.page, s.sheetPage, sheetClass)}>
          <Outlet />
        </div>
      </main>
      <Footer />
      {pathname !== ROUTES.checkout && <BottomNav />}
      <ScrollUI hideTopButton={pathname === ROUTES.checkout} />
      <Toaster />
      <ConsentBanner />
      {/* Keyed by URL: fresh page loads otherwise share the "default" key and inherit another page's scroll. */}
      <ScrollRestoration getKey={(location) => location.pathname + location.search} />
    </>
  )
}

/** Shown for a moment while the first page's code loads: just the dark page, no animation. */
export function AppLoading() {
  return <div className={s.boot} aria-busy="true" />
}
