import { GlassSheet } from '@/components/layout/Backdrop'
import { useDocumentTitle } from '@/hooks'
import { FlightsHero } from '../flights/FlightsHero'
import { Destinations, Inspiration, OffersSection, TrustStrip, WhyUs } from './Sections'
import { Welcome } from './Welcome'

export default function HomePage() {
  useDocumentTitle('')
  return (
    <>
      <FlightsHero />
      <GlassSheet>
        <TrustStrip />
        <Welcome />
        <Destinations />
        <OffersSection />
        <WhyUs />
        <Inspiration />
      </GlassSheet>
    </>
  )
}
