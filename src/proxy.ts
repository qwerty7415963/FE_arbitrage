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

function adminApiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL;
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      /* ignore malformed value */
    }
  }
  return isDev ? 'http://localhost:8081' : '';
}

function buildCsp(nonce: string): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    'https://challenges.cloudflare.com',
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(' ');

  const connectSrc = [
    "'self'",
    'wss://api.hyperscanai.xyz',
    'https://challenges.cloudflare.com',
    'ws:',
    'wss:',
    adminApiOrigin(),
  ]
    .filter(Boolean)
    .join(' ');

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

  const response = intlMiddleware(request);

  response.headers.set('x-nonce', nonce);
  response.headers.set('Content-Security-Policy', buildCsp(nonce));
  response.headers.delete('X-Powered-By');

  // propagate nonce to server components via request headers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  response.headers.set('x-nonce', nonce);

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
