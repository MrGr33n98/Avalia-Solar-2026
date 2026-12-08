'use client';

import { Card, CardContent } from '@/components/ui/card';
import PageViewTracker from '@/components/PageViewTracker';

const commercialHighlights = [
  { label: 'Program', value: 'Founding Brand Partner' },
  { label: 'Annual Fee', value: 'USD $490.00 / year' },
  { label: 'Initial Term', value: '12 months (upfront)' },
  { label: 'Price Lock', value: '2 consecutive years' },
];

const partnerTermSections = [
  {
    title: '1. Scope & No ROI / Sales Guarantee',
    items: [
      'Avalia Solar provides brand visibility, a verified manufacturer profile, removal of competitor and Alternative Products blocks on the Partner brand page, official datasheet hosting, and platform access.',
      'Avalia Solar does not guarantee any minimum volume of leads, quote requests, closed contracts, revenue, or return on investment (ROI).',
      'Onboarding (plan activation, competitor block removal, and datasheet publishing) is completed within 24 business hours after payment confirmation and receipt of official brand assets.',
    ],
  },
  {
    title: '2. Non-Refundable Payment Policy',
    items: [
      'The annual fee of USD $490.00 is billed in advance in USD via Stripe and covers a 12-month term.',
      'All payments are strictly non-refundable once the verified manufacturer page is activated and competitor/alternative product blocks are removed.',
      'The USD $490.00/year rate is price-locked for 2 (two) consecutive years (Initial Term plus first 12-month renewal), provided the subscription remains active without chargeback or cancellation.',
    ],
  },
  {
    title: '3. Brand & Datasheet License',
    items: [
      'Partner grants Avalia Solar a non-exclusive, worldwide, royalty-free license during the term to display Partner trademarks, logos, company name, product imagery, and official technical datasheets on the Avalia Solar platform.',
      'Partner represents and warrants that it owns or holds all necessary rights and authorizations to provide such materials for public display.',
    ],
  },
  {
    title: '4. Data & Review Ownership',
    items: [
      'All platform architecture, directory structure, integrator and buyer reviews, ratings, and aggregated intent analytics remain the exclusive intellectual property of Avalia Solar.',
      'Founding Brand Partner status does not grant the right to demand deletion, suppression, or alteration of legitimate user reviews published on the platform.',
    ],
  },
  {
    title: '5. Governing Law & Jurisdiction',
    items: [
      'This Agreement is governed by and construed in accordance with the laws of the Federative Republic of Brazil, without regard to conflict-of-law principles.',
      'Any dispute arising out of or relating to this Agreement shall be submitted exclusively to the courts of Florianópolis, State of Santa Catarina, Brazil.',
    ],
  },
  {
    title: '6. Billing & Commercial Invoice',
    items: [
      'Upon card approval, Stripe automatically issues a Commercial Invoice / Receipt PDF in English to the billing email provided at checkout.',
      'Acceptance of these Terms via Stripe Checkout checkbox, together with payment confirmation, constitutes a binding B2B Insertion Order between Partner and Avalia Solar.',
    ],
  },
];

export default function FoundingPartnerTermsClient() {
  return (
    <div className="bg-slate-50">
      <PageViewTracker type="other" title="Founding Brand Partner Terms of Service - Avalia Solar" />

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
        <Card className="border-slate-200 bg-white/90 shadow-sm">
          <CardContent className="space-y-6 p-8">
            <div className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
                Founding Brand Partner · Last updated: December 8, 2026
              </p>
              <h1 className="text-4xl font-black tracking-tight text-slate-950">
                Founding Brand Partner Terms of Service
              </h1>
              <p className="text-lg leading-8 text-slate-600">
                These B2B commercial terms govern participation in the Avalia Solar Founding Brand
                Partner program, including verified manufacturer profile activation, competitor
                block removal, brand asset licensing, and annual billing.
              </p>
            </div>

            <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
              {commercialHighlights.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-950">{item.value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <section className="grid gap-6 md:grid-cols-2">
          {partnerTermSections.map((section) => (
            <Card key={section.title} className="border-slate-200 bg-white/90 shadow-sm">
              <CardContent className="space-y-4 p-6">
                <h2 className="text-2xl font-bold text-slate-950">{section.title}</h2>
                <ul className="space-y-3 text-sm leading-6 text-slate-600">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </section>

        <Card className="border-slate-200 bg-slate-950 text-white shadow-xl shadow-slate-900/10">
          <CardContent className="space-y-4 p-8">
            <h2 className="text-2xl font-bold">Legal & Onboarding Contact</h2>
            <p className="text-sm leading-7 text-slate-300">
              For contract inquiries, datasheet submissions, or legal notices regarding the
              Founding Brand Partner program, contact our team at{' '}
              <a
                href="mailto:felipe@avaliasolar.com.br"
                className="font-semibold text-sky-400 underline underline-offset-4 hover:text-sky-300"
              >
                felipe@avaliasolar.com.br
              </a>
              . Venue: Florianópolis, SC, Brazil.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

