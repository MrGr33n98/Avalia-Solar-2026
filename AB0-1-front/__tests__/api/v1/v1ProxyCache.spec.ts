import type { NextRequest } from 'next/server';

if (typeof globalThis.Response === 'undefined') {
  class TestResponse {
    body: unknown;
    status: number;
    statusText: string;
    headers: Headers;
    constructor(
      body: unknown,
      init?: { status?: number; statusText?: string; headers?: HeadersInit }
    ) {
      this.body = body;
      this.status = init?.status ?? 200;
      this.statusText = init?.statusText ?? 'OK';
      this.headers = new Headers(init?.headers);
    }
  }
  (globalThis as unknown as { Response: unknown }).Response = TestResponse;
}

import { GET } from '@/app/api/v1/[...path]/route';

function makeMockRequest(urlStr: string, headersInit: Record<string, string> = {}): NextRequest {
  const url = new URL(urlStr);
  const headers = new Headers(headersInit);
  return {
    method: 'GET',
    headers,
    nextUrl: url,
    signal: new AbortController().signal,
  } as unknown as NextRequest;
}

describe('API v1 proxy public catalog caching', () => {
  const originalFetch = global.fetch;
  const originalApiInternal = process.env.API_URL_INTERNAL;

  beforeEach(() => {
    process.env.API_URL_INTERNAL = 'http://ab0-backend:3001/api/v1';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.API_URL_INTERNAL = originalApiInternal;
    jest.restoreAllMocks();
  });

  it('preserves public Cache-Control and ETag for anonymous companies card listing even with analytics cookies', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'max-age=300, public, stale-while-revalidate=86400',
          etag: 'W/"companies-v7-sc"',
        },
      })
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const request = makeMockRequest(
      'https://www.avaliasolar.com.br/api/v1/companies?serves_state=SC&per_page=9&fields=card',
      {
        cookie: '_ga=GA1.2.12345; user_state=SC',
        'if-none-match': 'W/"companies-v7-sc"',
      }
    );

    const response = await GET(request, { params: { path: ['companies'] } });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(
      'max-age=300, public, stale-while-revalidate=86400'
    );
    expect(response.headers.get('etag')).toBe('W/"companies-v7-sc"');

    // Upstream call must strip visitor cookies and forward conditional validator
    const forwardedHeaders = fetchMock.mock.calls[0][1].headers as Headers;
    expect(forwardedHeaders.get('cookie')).toBeNull();
    expect(forwardedHeaders.get('if-none-match')).toBe('W/"companies-v7-sc"');
  });

  it('forces no-store when auth cookie or mine=true is present', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'cache-control': 'max-age=300, public',
          etag: 'W/"abc"',
        },
      })
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const authReq = makeMockRequest(
      'https://www.avaliasolar.com.br/api/v1/companies?per_page=12&fields=card',
      { cookie: 'jwt_token=secret.jwt.token' }
    );
    const authRes = await GET(authReq, { params: { path: ['companies'] } });
    expect(authRes.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(authRes.headers.get('etag')).toBeNull();

    const mineReq = makeMockRequest(
      'https://www.avaliasolar.com.br/api/v1/companies?mine=true'
    );
    const mineRes = await GET(mineReq, { params: { path: ['companies'] } });
    expect(mineRes.headers.get('cache-control')).toBe('no-store, max-age=0');
  });

  it('forces no-store when upstream responds with private Cache-Control (e.g. recommendations)', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'cache-control': 'private, no-store, max-age=0',
        },
      })
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = makeMockRequest(
      'https://www.avaliasolar.com.br/api/v1/recommendations?state=SC&limit=8'
    );
    const res = await GET(req, { params: { path: ['recommendations'] } });
    expect(res.headers.get('cache-control')).toBe('no-store, max-age=0');
  });
});
