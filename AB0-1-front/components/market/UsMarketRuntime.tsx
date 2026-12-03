'use client';

import { useEffect, useState } from 'react';
import { parseUsOrigin } from '@/lib/markets/domain-registry';
import { eligibleUsAnalytics } from '@/lib/markets/us-analytics-policy';

const CONSENT = 'avalia_us_analytics_v1';
const SCRIPT_ID = 'avalia-us-analytics';

export default function UsMarketRuntime() {
  const [eligible, setEligible] = useState(false);
  const [consent, setConsent] = useState(false);
  const id = process.env.NEXT_PUBLIC_US_GA_MEASUREMENT_ID || '';
  useEffect(() => {
    const origin = parseUsOrigin(process.env.NEXT_PUBLIC_US_MARKET_ORIGIN);
    if (!origin || window.location.origin !== origin) return;

    if ('serviceWorker' in navigator) {
      if (process.env.NEXT_PUBLIC_US_PWA_ENABLED === 'true') {
        void navigator.serviceWorker.register('/us-market-sw.js', { scope: '/' }).catch(() => {});
      } else {
        void navigator.serviceWorker.getRegistrations().then(registrations => {
          for (const registration of registrations) {
            const worker = registration.active || registration.waiting || registration.installing;
            if (worker && new URL(worker.scriptURL).pathname === '/us-market-sw.js') void registration.unregister();
          }
        }).catch(() => {});
      }
    }
    if (!eligibleUsAnalytics({
      enabled: process.env.NEXT_PUBLIC_US_ANALYTICS_ENABLED === 'true',
      measurementId: id, brMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
      origin: window.location.origin, configuredOrigin: origin,
      gpc: (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
    })) return;
    setEligible(true);
    try { setConsent(localStorage.getItem(CONSENT) === 'granted'); } catch { /* default denied */ }
  }, [id]);

  useEffect(() => {
    if (!eligible || !consent || document.getElementById(SCRIPT_ID)) return;
    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer!.push(arguments); };
    w.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied' });
    w.gtag('js', new Date());
    w.gtag('config', id, { send_page_view: false, cookie_domain: 'none',
      page_location: window.location.origin + '/', page_referrer: '', cookie_flags: 'SameSite=Lax;Secure',
      allow_google_signals: false, allow_ad_personalization_signals: false });
    w.gtag('event', 'page_view', { send_to: id, market_code: 'US', locale: 'en-US',
      page_location: window.location.origin + '/', page_referrer: '', page_title: 'US Solar Directory' });
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }, [eligible, consent, id]);

  if (!eligible) return null;
  function change(allowed: boolean) {
    try { localStorage.setItem(CONSENT, allowed ? 'granted' : 'denied'); } catch { return; }
    if (!allowed && consent) {
      (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.('consent', 'update', { analytics_storage: 'denied' });
      document.cookie.split(';').forEach(raw => {
        const name = raw.split('=')[0].trim();
        if (/^_ga(?:_|$)/.test(name)) document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
      });
      window.location.reload();
      return;
    }
    setConsent(allowed);
  }
  return <aside aria-label="Analytics preferences" className="mx-auto max-w-[1330px] px-4 py-3 text-xs text-slate-600">
    <p>Optional usage analytics are off unless you allow them. Advertising tracking is disabled.</p>
    <button type="button" aria-pressed={consent} className="mr-3 underline" onClick={() => change(true)}>Allow analytics</button>
    <button type="button" className="underline" onClick={() => change(false)}>Decline / withdraw</button>
  </aside>;
}
