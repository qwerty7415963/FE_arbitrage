import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_API_BASE_URL: z.string().default(''),
  NEXT_PUBLIC_ADMIN_API_BASE_URL: z.string().default('http://localhost:8081'),
  NEXT_PUBLIC_WS_URL: z.string().default('ws://localhost:8080'),
  NEXT_PUBLIC_APP_NAME: z.string().default('Arbitrage'),
  NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: z.string().default('71fbf046b37f1cc4359d26fde7228527'),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().default(''),
});

function getEnv() {
  if (typeof window !== 'undefined') {
    // Client-side: only NEXT_PUBLIC_ vars
    return envSchema.parse({
      NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
      NEXT_PUBLIC_ADMIN_API_BASE_URL: process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL,
      NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
      NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
      NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    });
  }

  // Server-side: all vars
  return envSchema.parse(process.env);
}

export const config = getEnv();
