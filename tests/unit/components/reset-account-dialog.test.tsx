import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ResetAccountDialog } from '@/app/[locale]/(protected)/copy-trade/_components/reset-account-dialog';
import { sampleAccountSummary } from '../../fixtures/copy-trade/sample';
import enMessages from '@/messages/en.json';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ResetAccountDialog account={sampleAccountSummary} onOpenChange={() => {}} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('ResetAccountDialog', () => {
  it('interpolates the account name into the confirmation', () => {
    renderDialog();
    expect(
      screen.getByText(
        'Reset “Macro mirror” to its starting balance? Open positions are deleted and fills are reset.',
      ),
    ).toBeInTheDocument();
  });
});
