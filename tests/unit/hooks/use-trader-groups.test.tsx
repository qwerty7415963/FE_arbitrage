import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import {
  TRADER_GROUPS_KEY,
  useAddGroupMembers,
  useCreateTraderGroup,
  useDeleteTraderGroup,
  useTraderGroups,
  useUpdateTraderGroup,
} from '@/hooks/use-trader-groups';
import {
  addGroupMembers,
  createTraderGroup,
  deleteTraderGroup,
  listTraderGroups,
  updateTraderGroup,
} from '@/services/traders';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';
import type { TraderGroup } from '@/types/trader';
import enMessages from '@/messages/en.json';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));

vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/services/traders', () => ({
  listTraderGroups: vi.fn(),
  createTraderGroup: vi.fn(),
  updateTraderGroup: vi.fn(),
  deleteTraderGroup: vi.fn(),
  addGroupMembers: vi.fn(),
}));

function group(over: Partial<TraderGroup> = {}): TraderGroup {
  return {
    id: 'g1',
    user_id: 'u1',
    name: 'Main',
    description: null,
    member_count: 0,
    notify_enabled: false,
    ...over,
  };
}

function setup() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <NextIntlClientProvider locale="en" messages={enMessages}>
          {children}
        </NextIntlClientProvider>
      </QueryClientProvider>
    );
  }
  return { qc, wrapper };
}

describe('use-trader-groups', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    useAuthStore.setState({ isAuthenticated: true });
  });

  it('shares a single fetch across consumers', async () => {
    vi.mocked(listTraderGroups).mockResolvedValue([group()]);
    const { wrapper } = setup();
    const a = renderHook(() => useTraderGroups(), { wrapper });
    const b = renderHook(() => useTraderGroups(), { wrapper });

    await waitFor(() => expect(a.result.current.data).toHaveLength(1));
    await waitFor(() => expect(b.result.current.data).toHaveLength(1));
    expect(listTraderGroups).toHaveBeenCalledTimes(1);
  });

  it('does not fetch while disabled', async () => {
    const { wrapper } = setup();
    renderHook(() => useTraderGroups({ enabled: false }), { wrapper });
    await Promise.resolve();
    expect(listTraderGroups).not.toHaveBeenCalled();
  });

  it('create updates the cache only after success', async () => {
    vi.mocked(createTraderGroup).mockResolvedValue(group({ id: 'g2', name: 'Whales' }));
    const { qc, wrapper } = setup();
    qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, [group()]);
    const { result } = renderHook(() => useCreateTraderGroup(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ name: 'Whales' });
    });

    expect(qc.getQueryData<TraderGroup[]>(TRADER_GROUPS_KEY)?.map((g) => g.id)).toEqual([
      'g2',
      'g1',
    ]);
  });

  it('create failure leaves the cache untouched and toasts', async () => {
    vi.mocked(createTraderGroup).mockRejectedValue(new ApiError(409, 'GROUP-002', 'duplicate'));
    const { qc, wrapper } = setup();
    qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, [group()]);
    const { result } = renderHook(() => useCreateTraderGroup(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ name: 'Main' })).rejects.toBeInstanceOf(ApiError);
    });

    expect(qc.getQueryData<TraderGroup[]>(TRADER_GROUPS_KEY)?.map((g) => g.id)).toEqual(['g1']);
    expect(toast.showError).toHaveBeenCalledWith('Group already exists');
  });

  it('update patches the cache only after success', async () => {
    vi.mocked(updateTraderGroup).mockResolvedValue(group({ name: 'Renamed' }));
    const { qc, wrapper } = setup();
    qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, [group()]);
    const { result } = renderHook(() => useUpdateTraderGroup(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: 'g1', patch: { name: 'Renamed' } });
    });

    expect(qc.getQueryData<TraderGroup[]>(TRADER_GROUPS_KEY)?.[0]?.name).toBe('Renamed');
  });

  it('update failure leaves the cache untouched and toasts', async () => {
    vi.mocked(updateTraderGroup).mockRejectedValue(new ApiError(500, 'INTERNAL', 'boom'));
    const { qc, wrapper } = setup();
    qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, [group()]);
    const { result } = renderHook(() => useUpdateTraderGroup(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ id: 'g1', patch: { name: 'X' } }),
      ).rejects.toThrow();
    });

    expect(qc.getQueryData<TraderGroup[]>(TRADER_GROUPS_KEY)?.[0]?.name).toBe('Main');
    expect(toast.showError).toHaveBeenCalled();
  });

  it('delete removes the item only after success', async () => {
    vi.mocked(deleteTraderGroup).mockResolvedValue(undefined);
    const { qc, wrapper } = setup();
    qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, [group({ id: 'g1' }), group({ id: 'g2' })]);
    const { result } = renderHook(() => useDeleteTraderGroup(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('g1');
    });

    expect(qc.getQueryData<TraderGroup[]>(TRADER_GROUPS_KEY)?.map((g) => g.id)).toEqual(['g2']);
  });

  it('add members invalidates the cached list', async () => {
    vi.mocked(listTraderGroups).mockResolvedValue([group()]);
    vi.mocked(addGroupMembers).mockResolvedValue({ added: 1 });
    const { wrapper } = setup();
    const list = renderHook(() => useTraderGroups(), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(1));
    expect(listTraderGroups).toHaveBeenCalledTimes(1);

    const { result } = renderHook(() => useAddGroupMembers(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        groupId: 'g1',
        members: [{ venue: 'hyperliquid', wallet_address: '0xaaa' }],
      });
    });

    await waitFor(() => expect(listTraderGroups).toHaveBeenCalledTimes(2));
  });
});
