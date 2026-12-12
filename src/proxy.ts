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
    // WalletConnect / Reown AppKit
    'https://api.web3modal.org',
    'https://relay.walletconnect.com',
    // Default public RPC endpoints used by wagmi's http() transports.
    'https://ethereum.reth.rs',
    'https://11155111.rpc.thirdweb.com',
    'https://polygon.drpc.org',
    'https://arb1.arbitrum.io',
    'https://56.rpc.thirdweb.com',
    // Broad WebSocket schemes are only needed for local/dev backends.
    ...(isDev ? ['ws:', 'wss:'] : []),
    adminApiOrigin(),
  ]
    .filter(Boolean)
    .join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://api.fontshare.com",
    "font-src 'self' data: https://api.fontshare.com https://fonts.reown.com",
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
