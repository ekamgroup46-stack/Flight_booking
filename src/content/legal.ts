/* Template policy content for the design phase. Review with legal counsel before launch. */
import { appConfig } from '@/config/app.config'

const { brand } = appConfig

export interface LegalDoc {
  slug: 'booking' | 'terms' | 'privacy'
  title: string
  eyebrow: string
  updated: string
  intro: string
  sections: Array<{ id: string; heading: string; body: string[] }>
}

export const LEGAL_DOCS: Record<LegalDoc['slug'], LegalDoc> = {
  booking: {
    slug: 'booking',
    title: 'Booking & cancellation policy',
    eyebrow: 'Policies',
    updated: '2026-11-01',
    intro: 'How bookings, changes, cancellations and refunds work on Ekam for every mode of travel and every shipment. Where a carrier’s own rules are stricter, they apply and we show them before you pay.',
    sections: [
      { id: 'confirmation', heading: 'When a booking is confirmed', body: ['A booking is confirmed once payment succeeds and the carrier issues a reference — a PNR for flights and trains, a ticket number for buses, a trip ID for cabs or a tracking ID for shipments.', 'Fares are held for 15 minutes during checkout. If the hold ends, we re-check the fare before you pay; you’ll never be charged a different amount without seeing it first.'] },
      { id: 'fees', heading: 'Fees we charge', body: ['Ekam charges no convenience fee and no payment-method surcharge. Every price shown includes applicable taxes.', 'Optional add-ons — insurance, seats, meals, free-cancellation cover — are never pre-selected and are itemised in your receipt.'] },
      { id: 'flights', heading: 'Flights', body: ['Changes and cancellations follow the fare family you chose (Saver, Flexi or Super Flexi). Fees are shown on the fare card and again at checkout.', 'No-show refunds are limited to statutory taxes and airport fees, which we return on request.'] },
      { id: 'trains', heading: 'Trains', body: ['Cancellation charges follow railway rules and depend on class and time to departure. Waitlisted tickets that remain unconfirmed after charting are cancelled and refunded in full automatically.', 'Tatkal tickets with confirmed status are non-refundable except where the railway cancels the train.'] },
      { id: 'buses', heading: 'Buses', body: ['Each operator sets its own cancellation window, shown on the bus card. Free-cancellation cover, where added, refunds the full seat fare up to two hours before departure.', 'If an operator cancels or changes the bus type, you receive a full refund.'] },
      { id: 'cabs', heading: 'Cabs', body: ['Local and airport rides can be cancelled free up to one hour before pickup; outstation trips up to six hours before.', 'Waiting beyond the included free time, extra kilometres and extra hours are billed at the rates shown when you booked.'] },
      { id: 'cargo', heading: 'Cargo & shipments', body: ['Shipments can be cancelled free until a pickup partner is assigned. After pickup, a return-to-origin charge may apply.', 'Claims for loss or damage must be raised within 7 days of delivery with photographs and the invoice. Shipment protection covers declared value up to ₹50,000.'] },
      { id: 'refunds', heading: 'Refund timelines', body: ['UPI and wallet refunds are usually instant. Card and net-banking refunds take 3–7 working days, depending on your bank.', 'You can follow every refund from My Bookings.'] },
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms & conditions',
    eyebrow: 'Legal',
    updated: '2026-12-15',
    intro: 'These terms govern your use of Ekam’s website, apps and booking services. By booking with us you agree to them, along with the carrier’s conditions of carriage for your journey.',
    sections: [
      { id: 'role', heading: 'Our role', body: ['Ekam acts as a booking agent for airlines, railways, bus operators, cab partners and logistics carriers. The contract of carriage is between you and the carrier.', 'We are responsible for the accuracy of the information we display and for processing your booking, payment and refund correctly.'] },
      { id: 'independence', heading: 'Who we are, and who we aren’t', body: [`${brand.legalName} is an independent online travel agent with its registered office at ${brand.address}.`, 'Airline, railway, bus and cab operator names and logos are trademarks of their owners and are shown only to identify their services. Ekam is not owned by, affiliated with or endorsed by any airline, Indian Railways or IRCTC. Train tickets are issued under Indian Railways’ rules.'] },
      { id: 'account', heading: 'Your account', body: ['Keep your login details safe. You’re responsible for bookings made from your account unless you tell us promptly about unauthorised access.', 'Traveller names must match government-issued ID. Name corrections are subject to carrier rules.'] },
      { id: 'pricing', heading: 'Prices and payment', body: ['Prices are shown in Indian rupees and include applicable taxes. Currency conversion for international cards is handled by your bank.', 'If a carrier changes a price before ticketing, we will ask you before charging anything extra.'] },
      { id: 'offers', heading: 'Offers, coupons and rewards', body: ['Each offer’s conditions (minimum booking value, validity, eligible services and maximum discount) are shown on the offer and again at checkout, before you pay. One coupon applies per booking.', 'Ekam Cash and reward points have no cash value, can’t be transferred and can be used only on Ekam bookings, under the terms shown on the Wallet page.'] },
      { id: 'conduct', heading: 'Acceptable use', body: ['Don’t misuse the platform — no automated scraping, reselling without a partner agreement, or fraudulent bookings.', 'We may cancel bookings that breach these terms and will refund any amount due.'] },
      { id: 'liability', heading: 'Liability', body: ['Our liability is limited to the amount you paid us for the affected booking, except where the law does not allow such a limit.', 'We are not liable for delays or cancellations caused by carriers, weather or events beyond reasonable control, but we will always help you rebook or claim a refund.'] },
      { id: 'disputes', heading: 'Governing law', body: ['These terms are governed by the laws of India. Courts in Bengaluru have jurisdiction, without affecting your rights as a consumer.'] },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy policy',
    eyebrow: 'Legal',
    updated: '2026-12-15',
    intro: 'We collect only what we need to book your travel and keep you safe on the way — and we never sell your personal data.',
    sections: [
      { id: 'collect', heading: 'What we collect', body: ['Traveller details you enter (names, age, gender, ID where required), contact details, booking history and payment confirmations.', 'Device and usage information that helps us keep the service secure and fast, and, only if you allow them, analytics and advertising cookies (see Cookies below). We do not store full card numbers or CVVs.'] },
      { id: 'use', heading: 'How we use it', body: ['To make and manage bookings with carriers, send tickets and updates, process refunds and provide support.', 'To improve search results and prevent fraud. Marketing messages are opt-in, and you can unsubscribe at any time.'] },
      { id: 'share', heading: 'Who we share it with', body: ['Only the carriers and payment partners needed to fulfil your booking, and authorities where the law requires it.', 'Partners are bound by contracts that restrict their use of your data to that purpose.'] },
      { id: 'cookies', heading: 'Cookies & similar technologies', body: ['Essential: your browser’s storage keeps you signed in, holds your checkout while you pay and remembers settings such as language and your cookie choice. The site needs these, so they are always on.', 'Analytics, only if you allow them: measure which pages are used and where people get stuck, so we can improve them.', 'Advertising, only if you allow them: Google Ads cookies tell us which of our ads led to a booking, and let us show Ekam ads to people who visited this site before (remarketing).', 'Nothing optional is set until you choose in the cookie banner, and you can change your choice at any time from “Cookie settings” at the foot of every page. We use Google Consent Mode, so Google’s tags follow your choice.'] },
      { id: 'advertising', heading: 'Advertising and Google', body: ['We advertise on Google and its partner sites. Third-party vendors, including Google, use cookies to serve ads based on your past visits to this website or other websites.', 'Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and/or other sites on the internet. You can opt out of personalised advertising in Google’s My Ad Center (https://myadcenter.google.com) and of many other vendors’ cookies at https://www.aboutads.info/choices.', 'How Google uses information from sites that use its services: https://policies.google.com/technologies/partner-sites. We don’t share your name, contact details or travel details with Google or other advertisers.'] },
      { id: 'children', heading: 'Children', body: ['Bookings must be made by someone aged 18 or over. We process a child’s details only as a traveller on a booking made by their parent or guardian, and never use them for analytics or advertising.'] },
      { id: 'rights', heading: 'Your rights', body: ['You can access, correct or delete your personal data, and withdraw consent, from your account or by writing to us.', 'We respond to requests within 30 days, in line with the Digital Personal Data Protection Act, 2023.'] },
      { id: 'retention', heading: 'Retention & security', body: ['We keep booking records for as long as tax and travel regulations require, then delete or anonymise them.', 'Data is encrypted in transit and at rest, and access is restricted to staff who need it.'] },
      { id: 'grievance', heading: 'Grievance Officer & contact', body: [`For questions, requests or complaints about your personal data or a booking, write to our Grievance Officer, ${brand.grievanceOfficer.name}, at ${brand.grievanceOfficer.email}, or to ${brand.legalName}, ${brand.address}. Customer support: ${brand.support.phone}, ${brand.support.email}.`, 'We acknowledge every complaint within 24 hours and resolve it within 15 days.'] },
    ],
  },
}
