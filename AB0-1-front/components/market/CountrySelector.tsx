'use client';

import { useRouter } from 'next/navigation';

export default function CountrySelector({ market, label = 'Country' }: { market: 'BR' | 'US'; label?: string }) {
  const router = useRouter();
  return (
    <select
      aria-label={label}
      data-testid="country-selector"
      value={market}
      onChange={(event) => {
        if (event.target.value === 'US') router.push('/markets/us');
        if (event.target.value === 'BR') router.push('/');
      }}
      className="h-9 max-w-[94px] shrink-0 rounded-full border border-slate-200 bg-white px-1.5 text-xs font-medium text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-500 sm:max-w-none sm:px-3"
    >
      <option value="BR">🇧🇷 Brasil</option>
      <option value="US">🇺🇸 US</option>
    </select>
  );
}
