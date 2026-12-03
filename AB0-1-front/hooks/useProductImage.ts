'use client';

import { useMemo, useState } from 'react';

type MediaProduct = { id: number | string; image_url?: string | null; image_urls?: string[] | null };

/** Only actual SKU media. Never substitute another product or persist blob URLs. */
export function productImageCandidates(product: MediaProduct): string[] {
  const urls = [product.image_url, ...(Array.isArray(product.image_urls) ? product.image_urls : [])];
  return [...new Set(urls.filter((url): url is string => typeof url === 'string').map(url => url.trim()).filter(url => {
    if (/^\/(?![\/\\])/.test(url)) return true;
    try {
      const parsed = new URL(url);
      return !parsed.username && !parsed.password && (parsed.protocol === 'https:' ||
        (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)));
    } catch { return false; }
  }))];
}

/** Keep the optimizer restricted to its configured hosts. External HTTPS is fetched by the browser. */
export function needsDirectProductImage(src: string): boolean {
  if (!src || src.startsWith('/')) return false;
  const url = new URL(src);
  return !(url.protocol === 'https:' && !url.port && (
    ['www.avaliasolar.com.br', 'api.avaliasolar.com.br', 'nyc3.digitaloceanspaces.com'].includes(url.hostname) ||
    url.hostname.endsWith('.digitaloceanspaces.com')
  )) && !(url.protocol === 'http:' && url.port === '3001' && ['localhost', '127.0.0.1'].includes(url.hostname));
}

export function useProductImage(product: MediaProduct) {
  const candidates = useMemo(() => productImageCandidates(product), [product.id, product.image_url, product.image_urls]);
  const scope = JSON.stringify([product.id, candidates]);
  const [failed, setFailed] = useState<{ scope: string; urls: string[] }>({ scope: '', urls: [] });
  const src = candidates.find(url => failed.scope !== scope || !failed.urls.includes(url)) || '';
  return {
    src,
    direct: needsDirectProductImage(src),
    onError: () => {
      if (!src) return;
      setFailed(previous => ({ scope, urls: [...new Set([...(previous.scope === scope ? previous.urls : []), src])] }));
    },
  };
}
