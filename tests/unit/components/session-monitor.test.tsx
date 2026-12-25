import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { SessionMonitor } from '@/components/shared/strategy-bot/session-monitor';
import enMessages from '@/messages/en.json';
import {
  SB_SESSION_ID,
  sampleSessionRunning,
  sampleSessionStarting,
  sampleSessionStopped,
} from '../../fixtures/strategy-bot/sample';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function renderMonitor(props: Partial<React.ComponentProps<typeof SessionMonitor>> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SessionMonitor session={sampleSessionRunning} {...props} />
    </NextIntlClientProvider>,
  );
}

describe('SessionMonitor', () => {
  it('renders status, checkpoint and account snapshot', () => {
    renderMonitor({ showMonitorLink: true });
    expect(screen.getByText('Running')).toBeInTheDocument();
    expect(screen.getByText('Paper')).toBeInTheDocument();
    expect(screen.getByText(SB_SESSION_ID)).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('0.1')).toBeInTheDocument();
    expect(screen.getByText('$68,120.50')).toBeInTheDocument();
    expect(screen.getByText('+$12.5')).toBeInTheDocument();
    expect(screen.getByText('$10.13K')).toBeInTheDocument();
    expect(screen.getByText('$10.11K')).toBeInTheDocument();
    expect(screen.getByText('$68,250.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open session monitor' })).toHaveAttribute(
      'href',
      `/strategy-bot/sessions/${SB_SESSION_ID}`,
    );
  });

  it('calls onStop for a running session', () => {
    const onStop = vi.fn();
    renderMonitor({ onStop });
    fireEvent.click(screen.getByRole('button', { name: 'Stop session' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('hides the stop button once stopped', () => {
    const onStop = vi.fn();
    renderMonitor({ session: sampleSessionStopped, onStop });
    expect(screen.getByText('Stopped')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stop session' })).not.toBeInTheDocument();
  });

  it('shows partial-state hints when checkpoint and account are missing', () => {
    renderMonitor({ session: sampleSessionStarting });
    expect(screen.getByText('Starting')).toBeInTheDocument();
    expect(screen.getByText('No checkpoint persisted yet.')).toBeInTheDocument();
    expect(screen.getByText('No account snapshot yet.')).toBeInTheDocument();
  });

  it('shows the updating indicator', () => {
    renderMonitor({ updating: true });
    expect(screen.getByText('Updating...')).toBeInTheDocument();
  });
});
