import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FollowGroupDialog } from '@/components/shared/traders/follow-group-dialog';
import { createTraderGroup, listTraderGroups } from '@/services/traders';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';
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

function wrapper(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

const groups = [
  {
    id: 'g1',
    user_id: 'u1',
    name: 'Main',
    description: null,
    member_count: 2,
    notify_enabled: false,
  },
  {
    id: 'g2',
    user_id: 'u1',
    name: 'Whales',
    description: null,
    member_count: 1,
    notify_enabled: false,
  },
];

describe('FollowGroupDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    useAuthStore.setState({ isAuthenticated: true });
    vi.mocked(listTraderGroups).mockResolvedValue(groups);
    vi.mocked(createTraderGroup).mockResolvedValue({
      id: 'g3',
      user_id: 'u1',
      name: 'Whales2',
      description: null,
      member_count: 0,
      notify_enabled: false,
    });
  });

  it('renders a button per group and does not follow until one is tapped', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(wrapper(<FollowGroupDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />));

    const main = await screen.findByRole('button', { name: /Main/ });
    expect(screen.getByRole('button', { name: /Whales/ })).toBeInTheDocument();
    // No default target: nothing is followed on open.
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);

    const user = userEvent.setup();
    await user.click(main);

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g1'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("does not auto-follow the wallet's current group", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      wrapper(
        <FollowGroupDialog open onOpenChange={vi.fn()} inGroupIds={['g2']} onConfirm={onConfirm} />,
      ),
    );

    await screen.findByRole('button', { name: /Whales/ });
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('creates a new group and follows into it', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(wrapper(<FollowGroupDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />));

    await screen.findByRole('button', { name: /Main/ });
    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox', { name: /New group name/i }), 'Whales2');
    await user.click(screen.getByRole('button', { name: /Create new group/i }));

    await waitFor(() => expect(createTraderGroup).toHaveBeenCalledWith({ name: 'Whales2' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g3'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('toasts a duplicate-name error and does not follow', async () => {
    vi.mocked(createTraderGroup).mockRejectedValueOnce(
      new ApiError(409, 'GROUP-002', 'duplicate group name'),
    );
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(wrapper(<FollowGroupDialog open onOpenChange={vi.fn()} onConfirm={onConfirm} />));

    await screen.findByRole('button', { name: /Main/ });
    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox', { name: /New group name/i }), 'Main');
    await user.click(screen.getByRole('button', { name: /Create new group/i }));

    await waitFor(() => expect(toast.showError).toHaveBeenCalledWith('Group already exists'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('keeps the dialog open when the follow call rejects', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new ApiError(500, 'INTERNAL', 'boom'));
    const onOpenChange = vi.fn();
    render(wrapper(<FollowGroupDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />));

    const main = await screen.findByRole('button', { name: /Main/ });
    const user = userEvent.setup();
    await user.click(main);

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g1'));
    // Rejection keeps the dialog open (closes only on success).
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: /Main/ })).toBeInTheDocument();
  });
});
