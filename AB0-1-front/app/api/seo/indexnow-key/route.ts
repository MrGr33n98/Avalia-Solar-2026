import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const enabled = process.env.INDEXNOW_ENABLED === 'true';
  const expectedKey = process.env.INDEXNOW_KEY?.trim();
  const requestedKey = request.nextUrl.searchParams.get('key')?.trim();

  if (!enabled || !expectedKey || !requestedKey || requestedKey !== expectedKey) {
    return new NextResponse('Not Found', { status: 404 });
  }

  return new NextResponse(expectedKey, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
