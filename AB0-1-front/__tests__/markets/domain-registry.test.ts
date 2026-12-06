import { BR_ORIGIN, isUsMarketHost, marketDestination, parseUsOrigin, usHostDecision } from '@/lib/markets/domain-registry';

const origin = 'https://www.avaliasolar.com';

describe('market domain registry', () => {
  it('recognizes only exact configured hosts and reserved US hosts', () => {
    expect(isUsMarketHost('www.avaliasolar.com', origin)).toBe(true);
    expect(isUsMarketHost('AVALIASOLAR.COM:443', origin)).toBe(true);
    expect(isUsMarketHost('www.avaliasolar.com.br', origin)).toBe(false);
    expect(isUsMarketHost('www.avaliasolar.com.attacker.example', origin)).toBe(false);
    expect(isUsMarketHost('solar.example', 'https://solar.example')).toBe(true);
  });

  it('rejects untrusted redirect configurations', () => {
    for (const value of ['http://solar.example', 'https://user@solar.example', 'https://solar.example/a',
      'https://solar.example?x=1', 'https://crm.avaliasolar.com.br', 'https://solar.example:8443']) {
      expect(parseUsOrigin(value)).toBeNull();
    }
  });

  it('fails closed and denies legacy Brazilian routes on the US origin', () => {
    expect(usHostDecision('/', 'GET', 'www.avaliasolar.com', origin, false)).toBe('deny');
    expect(usHostDecision('/', 'GET', 'www.avaliasolar.com', undefined, true)).toBe('deny');
    expect(usHostDecision('/', 'GET', 'www.avaliasolar.com', origin, true)).toBe('directory');
    for (const path of ['/companies', '/dashboard', '/api/v1/companies', '/manifest.webmanifest', '/sw.js', '/sitemap.xml']) {
      expect(usHostDecision(path, 'GET', 'www.avaliasolar.com', origin, true)).toBe('deny');
    }
    expect(usHostDecision('/', 'POST', 'www.avaliasolar.com', origin, true)).toBe('deny');
    expect(usHostDecision('/', 'GET', 'www.avaliasolar.com.br', origin, true)).toBe('legacy');
  });

  it('supports cross-origin full navigation and the existing preview path', () => {
    expect(marketDestination('US', false, origin, true)).toBe(origin);
    expect(marketDestination('US', false, origin, false)).toBe('/markets/us');
    expect(marketDestination('BR', true, origin, true)).toBe(BR_ORIGIN);
    expect(marketDestination('BR', true, origin, true, 'https://br-staging.example')).toBe('https://br-staging.example');
    expect(marketDestination('BR', true, origin, true, origin)).toBe(BR_ORIGIN);
  });
});
