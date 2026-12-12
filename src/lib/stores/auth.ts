import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { connect, disconnect, getAccount, signMessage } from 'wagmi/actions';
import { injected, walletConnect } from 'wagmi/connectors';
import { config } from '@/lib/wagmi';
import { config as appConfig } from '@/config';
import * as authService from '@/services/auth';
import { setAccessToken, clearTokens } from '@/lib/token';
import type { UserResponse } from '@/types/auth';

declare global {
  interface Window {
    ethereum?: Record<string, unknown>;
  }
}

function formatAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

const USER_REJECTION_RE =
  /user\s*(rejected|denied|cancelled?|closed)|reject(ed)?\s*the\s*request|connection request reset|request reset|modal (was )?closed/i;

function isUserRejection(error: unknown, seen?: WeakSet<object>): boolean {
  if (error === null || error === undefined) return false;
  if (typeof error === 'string') {
    return USER_REJECTION_RE.test(error);
  }
  if (typeof error !== 'object') return false;

  const obj = error as Record<string, unknown>;
  if (!seen) seen = new WeakSet<object>();
  if (seen.has(obj)) return false;
  seen.add(obj);

  if (obj.code === 4001) return true;

  const fields = ['name', 'message', 'shortMessage', 'details', 'reason'];
  const text = fields
    .map((field) => obj[field])
    .filter((value): value is string => typeof value === 'string')
    .join(' ');
  if (USER_REJECTION_RE.test(text)) return true;
  if (typeof obj.name === 'string' && /UserRejected|ModalClosed/i.test(obj.name)) return true;

  const errors = obj.errors;
  if (Array.isArray(errors)) {
    for (const entry of errors) {
      if (isUserRejection(entry, seen)) return true;
    }
  }

  if (obj.cause !== undefined && obj.cause !== null) {
    if (isUserRejection(obj.cause, seen)) return true;
  }

  return false;
}

function buildSiweMessage(params: {
  address: string;
  chainId: number;
  nonce: string;
  domain: string;
  uri: string;
  issuedAt: string;
}): string {
  const { address, chainId, nonce, domain, uri, issuedAt } = params;
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    '',
    'I want to sign in to Arbitrage.',
    '',
    `URI: ${uri}`,
    `Version: 1`,
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n');
}

interface AuthState {
  user: UserResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  address: string | null;
  chainId: number | null;
  isConnecting: boolean;
  error: string | null;
  authMethod: 'wallet' | null;
  connectModalOpen: boolean;

  connectWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  clearSession: () => Promise<void>;
  logout: () => Promise<void>;
  fetchUser: () => Promise<void>;
  initialize: () => Promise<void>;
  setConnectModalOpen: (open: boolean) => void;
  requireAuth: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
      address: null,
      chainId: null,
      isConnecting: false,
      error: null,
      authMethod: null,
      connectModalOpen: false,

      setConnectModalOpen: (open) => set({ connectModalOpen: open }),

      requireAuth: () => {
        if (get().isAuthenticated) return true;
        set({ connectModalOpen: true });
        return false;
      },

      connectWallet: async () => {
        try {
          set({ isConnecting: true, error: null });
          const hasExtension = typeof window !== 'undefined' && !!window.ethereum;

          if (!hasExtension && !appConfig.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID.trim()) {
            throw new Error('WalletConnect project ID is not configured');
          }

          const connector = hasExtension
            ? injected()
            : walletConnect({
                projectId: appConfig.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
              });

          const result = await connect(config, { connector });
          const address = result.accounts[0];
          const chainId = result.chainId;

          const nonceData = await authService.getNonce({
            address,
            chain_id: chainId,
          });

          const message = buildSiweMessage({
            address,
            chainId,
            nonce: nonceData.nonce,
            domain: window.location.hostname,
            uri: window.location.origin,
            issuedAt: new Date().toISOString(),
          });

          const signature = await signMessage(config, { message });
          const authData = await authService.verifyWallet({
            message,
            signature,
          });

          setAccessToken(authData.access_token);
          set({
            address,
            chainId,
            user: authData.user,
            isAuthenticated: true,
            authMethod: 'wallet',
            isConnecting: false,
          });
        } catch (error) {
          if (isUserRejection(error)) {
            // User closed/rejected the wallet prompt: not an app error.
            set({ isConnecting: false, error: null });
            return;
          }
          const CONNECT_WALLET_FAILED = 'Failed to connect wallet';
          const message = error instanceof Error ? error.message : CONNECT_WALLET_FAILED;
          set({ isConnecting: false, error: message });
          // Do not rethrow: callers use `void connectWallet()`; unhandled rejections
          // surface as runtime overlays. The error is stored in state instead.
        }
      },

      disconnectWallet: async () => {
        try {
          await disconnect(config);
        } catch {
          // Ignore disconnect errors
        }
        clearTokens();
        set({
          address: null,
          chainId: null,
          user: null,
          isAuthenticated: false,
          authMethod: null,
          error: null,
        });
      },

      clearSession: async () => {
        try {
          await disconnect(config);
        } catch {
          // Ignore disconnect errors
        }
        clearTokens();
        set({
          user: null,
          address: null,
          chainId: null,
          isAuthenticated: false,
          authMethod: null,
          error: null,
          isConnecting: false,
        });
      },

      logout: async () => {
        try {
          await authService.logout();
        } catch {
          // Ignore logout errors
        }
        await get().clearSession();
      },

      fetchUser: async () => {
        try {
          const user = await authService.getMe();
          set({ user, isAuthenticated: true });
        } catch {
          await get().clearSession();
        }
      },

      initialize: async () => {
        if (get().isInitialized || get().isLoading) return;
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.removeItem('access_token');
            window.localStorage.removeItem('refresh_token');
          } catch {
            // ignore
          }
        }

        set({ isLoading: true });
        try {
          const authData = await authService.refresh();
          setAccessToken(authData.access_token);
          const account = getAccount(config);
          set({
            user: authData.user,
            isAuthenticated: true,
            authMethod: get().authMethod ?? 'wallet',
            address: account?.address ?? get().address ?? null,
            chainId: account?.chainId ?? get().chainId ?? null,
            isInitialized: true,
            isLoading: false,
          });
        } catch {
          try {
            await disconnect(config);
          } catch {
            // ignore
          }
          clearTokens();
          set({
            user: null,
            address: null,
            chainId: null,
            isAuthenticated: false,
            authMethod: null,
            error: null,
            isConnecting: false,
            isInitialized: true,
            isLoading: false,
          });
        }
      },
    }),
    {
      name: 'auth',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined'
          ? localStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            },
      ),
      partialize: (state) => ({
        user: state.user,
        address: state.address,
        chainId: state.chainId,
        authMethod: state.authMethod,
      }),
    },
  ),
);

export { formatAddress };
