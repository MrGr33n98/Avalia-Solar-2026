'use client';

import { isUsMarketHost, marketDestination } from '@/lib/markets/domain-registry';

export default function CountrySelector({ market, label = 'Country' }: { market: 'BR' | 'US'; label?: string }) {
  return (
    <select
      aria-label={label}
      data-testid="country-selector"
      value={market}
      onChange={(event) => {
        const next = event.target.value;
        if (next !== 'US' && next !== 'BR') return;
        const origin = process.env.NEXT_PUBLIC_US_MARKET_ORIGIN;
        const currentIsUs = isUsMarketHost(window.location.host, origin);
        window.location.assign(marketDestination(next, currentIsUs, origin,
          process.env.NEXT_PUBLIC_US_MARKET_DOMAIN_ENABLED === 'true', process.env.NEXT_PUBLIC_PUBLIC_ORIGIN));
      }}
      className="h-9 max-w-[94px] shrink-0 rounded-full border border-slate-200 bg-white px-1.5 text-xs font-medium text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-500 sm:max-w-none sm:px-3"
    >
      <option value="BR">🇧🇷 Brasil</option>
      <option value="US">🇺🇸 US</option>
    </select>
  );
}
