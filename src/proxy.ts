import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { locales, defaultLocale } from '@/config/i18n';

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always',
  localeCookie: {
    name: 'NEXT_LOCALE',
    maxAge: 31536000,
    sameSite: 'lax',
    secure: true,
    path: '/',
  },
});

const isDev = process.env.NODE_ENV !== 'production';

function buildCsp(nonce: string): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    'https://challenges.cloudflare.com',
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(' ');

  // Restrict WebSocket transports to the known API host in production; allow
  // any ws/wss origin only in development for local backends.
  const connectSrc = [
    "'self'",
    'https://challenges.cloudflare.com',
    'wss://api.hyperscanai.xyz',
    ...(isDev ? ['ws:', 'wss:'] : []),
  ].join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://api.fontshare.com",
    "font-src 'self' data: https://api.fontshare.com",
    "img-src 'self' data: blob:",
    `connect-src ${connectSrc}`,
    'frame-src https://challenges.cloudflare.com https://verify.walletconnect.com https://verify.walletconnect.org',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export default function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');

  // Propagate the nonce to server components via *request* headers. next-intl
  // forwards `request.headers` into `NextResponse.next({ request: { headers } })`,
  // so the value is available through `headers()` in `app/layout.tsx`.
  request.headers.set('x-nonce', nonce);

  const response = intlMiddleware(request);

  response.headers.set('Content-Security-Policy', buildCsp(nonce));
  response.headers.delete('X-Powered-By');

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
