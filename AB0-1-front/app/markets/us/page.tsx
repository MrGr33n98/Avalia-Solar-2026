import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CountrySelector from '@/components/market/CountrySelector';
import { fetchApiPublic } from '@/lib/api-public';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'United States Solar Directory | Avalia Solar',
  description: 'Discover published solar businesses with a documented presence in the United States.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  manifest: null,
  keywords: ['solar energy', 'United States', 'solar companies'],
  openGraph: { type: 'website', locale: 'en_US', title: 'United States Solar Directory | Avalia Solar',
    description: 'Discover published solar businesses in the United States.' },
  twitter: { card: 'summary', title: 'United States Solar Directory | Avalia Solar',
    description: 'Discover published solar businesses in the United States.' },
};

type Configuration = { data: { code: string }; states: { code: string; name: string }[] };
type Directory = {
  data: { id: number; company_id: number | null; name: string; market: string; state: string; city: string }[];
  meta: { market: string; has_more: boolean };
};

export default async function USMarketPage({ searchParams }: { searchParams: { state?: string; city?: string } }) {
  if (process.env.US_MARKET_PREVIEW_ENABLED !== 'true') notFound();

  const config = await fetchApiPublic<Configuration, null>('markets/US', { revalidate: 0, fallback: null });
  const state = typeof searchParams.state === 'string' ? searchParams.state : '';
  const city = typeof searchParams.city === 'string' ? searchParams.city.trim() : '';
  const valid = config?.data?.code === 'US' && Array.isArray(config?.states);
  const validState = !state || (valid && config.states.some((item) => item.code === state));
  const filtersValid = validState && (!city || (Boolean(state) && city.length <= 120));
  const directory = valid && filtersValid
    ? await fetchApiPublic<Directory, null>('markets/US/companies', {
        revalidate: 0, fallback: null, params: { state: state || undefined, city: city || undefined }
      })
    : null;
  const ready = directory?.meta?.market === 'US' && Array.isArray(directory?.data) &&
    directory.data.every((item) => item.market === 'US');

  return (
    <main lang="en-US" className="mx-auto w-full max-w-[1330px] px-4 py-5">
      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">United States · Preview</p>
        <h1 className="mt-1 text-xl font-bold text-slate-950">Discover solar businesses in the US</h1>
        <p className="mt-1 text-sm text-slate-600">This directory is being curated. Advertising and paid services are not available yet.</p>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 text-base font-semibold text-slate-950">Featured companies</h2>
        <CountrySelector market="US" />
      </div>
      {valid && (
        <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">
            State
            <select name="state" defaultValue={validState ? state : ''} className="mt-1 block h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm">
              <option value="">All states</option>
              {config.states.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">
            City (optional)
            <input name="city" maxLength={120} defaultValue={city} placeholder="City" className="mt-1 block h-10 w-full rounded-lg border border-slate-200 px-2 text-sm"/>
          </label>
          <button type="submit" className="h-10 rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white">Apply</button>
        </form>
      )}
      {!filtersValid ? <p role="alert" className="text-sm text-slate-600">Select a valid US state before filtering by city.</p> :
       !ready ? <p role="alert" className="text-sm text-slate-600">The US directory is temporarily unavailable. Please try again later.</p> :
       directory.data.length === 0 ? <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-600">No published companies in this selection yet.</p> :
       <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
         {directory.data.map((item) => (
           <article key={item.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
             <h3 className="break-words text-sm font-semibold text-blue-800">{item.name}</h3>
             <p className="mt-1 text-xs text-slate-600">{item.city}, {item.state.replace('US-', '')}</p>
           </article>
         ))}
       </div>}
      {ready && directory.meta.has_more && <p className="mt-3 text-xs text-slate-600">Showing the first 50 companies. Refine by state or city.</p>}
    </main>
  );
}
