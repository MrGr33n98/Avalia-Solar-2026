import type { NextRequest } from 'next/server';

if (typeof globalThis.Response === 'undefined') {
  class TestResponse {
    body: unknown;
    status: number;
    statusText: string;
    headers: Headers;
    constructor(body: unknown, init?: { status?: number; statusText?: string; headers?: HeadersInit }) {
      this.body = body;
      this.status = init?.status ?? 200;
      this.statusText = init?.statusText ?? 'OK';
      this.headers = new Headers(init?.headers);
    }
  }
  (globalThis as unknown as { Response: unknown }).Response = TestResponse;
}

import { GET } from '@/app/api/v1/[...path]/route';

const PRODUCTION_HOSTS = ['api.avaliasolar.com.br', 'ab0-backend'];

function makeMockRequest(urlStr: string): NextRequest {
  const url = new URL(urlStr);
  return {
    method: 'GET',
    headers: new Headers(),
    nextUrl: url,
    signal: new AbortController().signal,
  } as unknown as NextRequest;
}

describe('API v1 proxy — isolamento de staging (sem fallback para produção)', () => {
  const originalFetch = global.fetch;
  const env = process.env as Record<string, string | undefined>;
  const saved = { ...process.env };

  beforeEach(() => {
    for (const key of ['API_URL_INTERNAL', 'NEXT_PUBLIC_BROWSER_API_BASE_URL']) delete env[key];
    env.NODE_ENV = 'production';
    env.DEPLOY_ENVIRONMENT = 'staging';
    env.API_PROXY_TARGET = 'http://backend:3001';
    env.NEXT_PUBLIC_API_BASE_URL = 'https://api.staging.avaliasolar.com.br';
    env.NEXT_PUBLIC_API_URL = 'https://api.staging.avaliasolar.com.br/api/v1';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete env[key];
    Object.assign(env, saved);
    jest.restoreAllMocks();
  });

  it('nunca encaminha para hosts de produção quando o backend de staging falha', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new TypeError('fetch failed'));
    global.fetch = fetchMock as unknown as typeof fetch;

    const response = await GET(makeMockRequest('https://staging.avaliasolar.com.br/api/v1/companies'), {
      params: { path: ['companies'] },
    } as never);

    const targets = fetchMock.mock.calls.map(([input]) => String(input));
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      for (const host of PRODUCTION_HOSTS) expect(target).not.toContain(`//${host}`);
    }
    expect(response.status).toBeGreaterThanOrEqual(500);
  });

  it('em produção mantém o backend interno de produção como candidato', async () => {
    delete env.DEPLOY_ENVIRONMENT;
    delete env.API_PROXY_TARGET;
    delete env.NEXT_PUBLIC_API_BASE_URL;
    delete env.NEXT_PUBLIC_API_URL;
    const fetchMock = jest.fn().mockRejectedValue(new TypeError('fetch failed'));
    global.fetch = fetchMock as unknown as typeof fetch;

    await GET(makeMockRequest('https://www.avaliasolar.com.br/api/v1/companies'), {
      params: { path: ['companies'] },
    } as never);

    const targets = fetchMock.mock.calls.map(([input]) => String(input));
    expect(targets.some((t) => t.includes('//ab0-backend:3001'))).toBe(true);
  });
});
