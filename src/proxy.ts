import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { locales, defaultLocale } from '@/config/i18n';
import {
  checkMaintenance,
  encodeMaintenanceMessage,
  isMaintenanceBypass,
  resolveMaintenanceLocale,
} from '@/lib/maintenance';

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
    "'wasm-unsafe-eval'",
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

function requestPathname(request: NextRequest): string {
  const nextUrl = request.nextUrl as { pathname?: string } | undefined;
  if (nextUrl?.pathname) return nextUrl.pathname;
  try {
    return new URL(request.url).pathname;
  } catch {
    return '/';
  }
}

function requestOrigin(request: NextRequest): string {
  const nextUrl = request.nextUrl as { origin?: string } | undefined;
  if (nextUrl?.origin) return nextUrl.origin;
  try {
    return new URL(request.url).origin;
  } catch {
    return '';
  }
}

function requestLocaleCookie(request: NextRequest): string | undefined {
  const cookies = request.cookies as
    { get?: (name: string) => { value: string } | undefined } | undefined;
  const fromCookies = cookies?.get?.('NEXT_LOCALE')?.value;
  if (fromCookies) return fromCookies;
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [rawName, ...rest] = part.split('=');
    if (rawName?.trim() === 'NEXT_LOCALE') {
      return decodeURIComponent(rest.join('=').trim());
    }
  }
  return undefined;
}

export default async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');

  // Propagate the nonce to server components via *request* headers. next-intl
  // forwards `request.headers` into `NextResponse.next({ request: { headers } })`,
  // so the value is available through `headers()` in `app/layout.tsx`.
  request.headers.set('x-nonce', nonce);

  const pathname = requestPathname(request);

  if (!isMaintenanceBypass(pathname)) {
    const decision = await checkMaintenance({
      origin: requestOrigin(request),
      env: {
        BACKEND_URL: process.env.BACKEND_URL,
        API_INTERNAL_URL: process.env.API_INTERNAL_URL,
        NODE_ENV: process.env.NODE_ENV,
      },
    });

    if (decision.enabled) {
      const locale = resolveMaintenanceLocale(pathname, requestLocaleCookie(request));
      const headers = new Headers(request.headers);
      headers.set('x-nonce', nonce);
      const encodedMessage = encodeMaintenanceMessage(decision.message);
      if (encodedMessage) {
        headers.set('x-maintenance-message', encodedMessage);
      } else {
        headers.delete('x-maintenance-message');
      }

      const response = NextResponse.rewrite(new URL(`/${locale}/maintenance`, request.url), {
        status: 503,
        request: { headers },
      });
      response.headers.set('Content-Security-Policy', buildCsp(nonce));
      response.headers.set('Retry-After', '300');
      response.headers.set('Cache-Control', 'no-store');
      response.headers.delete('X-Powered-By');
      return response;
    }
  }

  const response = intlMiddleware(request);

  response.headers.set('Content-Security-Policy', buildCsp(nonce));
  response.headers.delete('X-Powered-By');

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
