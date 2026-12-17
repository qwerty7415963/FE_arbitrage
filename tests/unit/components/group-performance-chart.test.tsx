import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { GroupPerformanceChart } from '@/app/[locale]/(protected)/groups/[groupId]/_components/group-performance-chart';
import { getGroupPerformance } from '@/services/traders';
import enMessages from '@/messages/en.json';

vi.mock('@/services/traders', () => ({ getGroupPerformance: vi.fn() }));

function wrapper(children: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="en" messages={enMessages}>
      {children}
    </NextIntlClientProvider>
  );
}

const baseResponse = {
  period: '30D',
  granularity: 'daily' as const,
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-31T00:00:00Z',
  partial: false,
  missing_wallets: 0,
  insufficient_data: false,
  metric_availability: { account_value: true, cumulative_realized_pnl: true, roi: true },
  points: [
    { t: '2026-01-01T00:00:00Z', account_value: 1000, cumulative_realized_pnl: 0, roi_index: 100 },
    {
      t: '2026-01-31T00:00:00Z',
      account_value: 1500,
      cumulative_realized_pnl: 500,
      roi_index: 150,
    },
  ],
};

describe('GroupPerformanceChart', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getGroupPerformance).mockResolvedValue(baseResponse as never);
  });

  it('renders labeled Y and X axes for the selected range', async () => {
    render(wrapper(<GroupPerformanceChart groupId="g1" period="30D" />));

    expect(await screen.findByText('$540.00')).toBeInTheDocument();
    expect(screen.getByText('Jan 01')).toBeInTheDocument();
    expect(screen.getByText('Jan 31')).toBeInTheDocument();
    expect(getGroupPerformance).toHaveBeenCalledWith('g1', '30D');
  });

  it('shows ROI as percent return since the first index point', async () => {
    const user = userEvent.setup();
    render(wrapper(<GroupPerformanceChart groupId="g1" period="30D" />));
    await screen.findByText('$540.00');

    await user.click(screen.getByRole('button', { name: 'ROI' }));

    expect(screen.getByText('Return since start')).toBeInTheDocument();
    expect(screen.getAllByText('+50.00%').length).toBeGreaterThan(0);
  });

  it('falls back to ROI for 1D when PnL is unavailable', async () => {
    vi.mocked(getGroupPerformance).mockResolvedValue({
      ...baseResponse,
      period: '1D',
      granularity: 'intraday',
      metric_availability: { account_value: true, cumulative_realized_pnl: false, roi: true },
      points: [
        {
          t: '2026-01-01T09:00:00Z',
          account_value: 1000,
          cumulative_realized_pnl: null,
          roi_index: 100,
        },
        {
          t: '2026-01-01T10:00:00Z',
          account_value: 1010,
          cumulative_realized_pnl: null,
          roi_index: 101,
        },
      ],
    } as never);

    render(wrapper(<GroupPerformanceChart groupId="g1" period="1D" />));

    const pnl = await screen.findByRole('button', { name: 'Cumulative PnL' });
    await waitFor(() => expect(pnl).toBeDisabled());
    expect(screen.getByText('09:00')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();
  });

  it('shows the insufficient-data state', async () => {
    vi.mocked(getGroupPerformance).mockResolvedValue({
      ...baseResponse,
      insufficient_data: true,
      points: [],
    } as never);

    render(wrapper(<GroupPerformanceChart groupId="g1" period="30D" />));

    expect(await screen.findByText('Insufficient historical data')).toBeInTheDocument();
  });

  it('renders standalone chrome by default and drops it when embedded', async () => {
    const standalone = render(wrapper(<GroupPerformanceChart groupId="g1" period="30D" />));
    await screen.findByText('$540.00');
    const standaloneSection = standalone.container.querySelector('section');
    expect(standaloneSection?.className).toContain('bg-surface');
    expect(standaloneSection?.className).toContain('rounded-xl');
    standalone.unmount();

    const embedded = render(wrapper(<GroupPerformanceChart groupId="g1" period="30D" embedded />));
    await screen.findByText('$540.00');
    const embeddedSection = embedded.container.querySelector('section');
    expect(embeddedSection?.className).toContain('flex');
    expect(embeddedSection?.className).toContain('flex-col');
    expect(embeddedSection?.className).toContain('gap-4');
    expect(embeddedSection?.className).not.toContain('bg-surface');
    expect(embeddedSection?.className).not.toContain('rounded-xl');
    expect(embeddedSection?.className).not.toContain('border');
    expect(embeddedSection?.className).not.toContain('p-3');
  });

  it('refetches when refreshKey changes', async () => {
    const view = render(
      wrapper(<GroupPerformanceChart groupId="g1" period="30D" refreshKey={0} />),
    );
    await screen.findByText('$540.00');
    expect(getGroupPerformance).toHaveBeenCalledTimes(1);

    view.rerender(wrapper(<GroupPerformanceChart groupId="g1" period="30D" refreshKey={1} />));
    await waitFor(() => expect(getGroupPerformance).toHaveBeenCalledTimes(2));
  });
});
