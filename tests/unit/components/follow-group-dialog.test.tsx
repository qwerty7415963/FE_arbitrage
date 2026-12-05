import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { FollowGroupDialog } from '@/components/shared/traders/follow-group-dialog';
import { createTraderGroup, listTraderGroups } from '@/services/traders';
import enMessages from '@/messages/en.json';

vi.mock('@/services/traders', () => ({
  listTraderGroups: vi.fn(),
  createTraderGroup: vi.fn(),
}));

function wrapper(children: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="en" messages={enMessages}>
      {children}
    </NextIntlClientProvider>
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
    vi.mocked(listTraderGroups).mockResolvedValue(groups);
    vi.mocked(createTraderGroup).mockResolvedValue({
      id: 'g3',
      user_id: 'u1',
      name: 'Main',
      description: null,
      member_count: 0,
      notify_enabled: false,
    });
  });

  it('preselects the first group and confirms with its id', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(wrapper(<FollowGroupDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />));

    const radios = await screen.findAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(radios[0]).toBeChecked();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g1'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('preselects a group the wallet is already in', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      wrapper(
        <FollowGroupDialog open onOpenChange={vi.fn()} inGroupIds={['g2']} onConfirm={onConfirm} />,
      ),
    );

    const radios = await screen.findAllByRole('radio');
    expect(radios[1]).toBeChecked();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Confirm/i }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g2'));
  });

  it('creates a new group inline (default label Main) and selects it', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(wrapper(<FollowGroupDialog open onOpenChange={vi.fn()} onConfirm={onConfirm} />));

    await screen.findAllByRole('radio');
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('Main');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Create new group/i }));

    await waitFor(() => expect(createTraderGroup).toHaveBeenCalledWith({ name: 'Main' }));

    await user.click(screen.getByRole('button', { name: /Confirm/i }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('g3'));
  });
});
