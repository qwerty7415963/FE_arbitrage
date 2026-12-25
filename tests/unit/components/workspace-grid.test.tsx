import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';
import { useWorkspaceLayoutStore } from '@/lib/stores/workspace-layout';
import { createDefaultPanels as cdp } from '@/lib/workspace-layout/layout';

vi.mock('react-grid-layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div data-testid="rgl">{children}</div>,
  verticalCompactor: {},
}));

vi.mock('@/hooks/use-element-size', () => ({
  useElementSize: () => ({ ref: () => {}, width: 1200, height: 720 }),
}));

vi.mock('next/dynamic', () => ({ default: () => () => null }));

import { WorkspaceGrid } from '@/app/[locale]/(protected)/strategy-bot/workspace/_components/workspace-grid';

function renderGrid(chartContent: React.ReactNode = <div data-testid="chart-content" />) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <WorkspaceGrid chartContent={chartContent} />
    </NextIntlClientProvider>,
  );
}

describe('WorkspaceGrid', () => {
  beforeEach(() => {
    useWorkspaceLayoutStore.setState({ panels: cdp() });
    localStorage.clear();
  });

  it('default render', () => {
    renderGrid(<div data-testid="chart-content" />);
    expect(screen.getByRole('heading', { name: 'Chart', level: 2 })).toBeInTheDocument();
    // accessible name via h2 maybe getByText
    expect(screen.getByText('Variable config')).toBeInTheDocument();
    expect(screen.getByText('Trading')).toBeInTheDocument();
    expect(screen.getAllByText('Bot').length).toBeGreaterThan(0);
    expect(screen.getByTestId('chart-content')).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getAllByText('Coming soon.').length).toBeGreaterThan(0);
  });

  it('toolbar', async () => {
    renderGrid();
    expect(screen.getByRole('button', { name: /Add panel/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reset layout/ })).toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: /Add panel/ });
    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'Paper Trade' })).toBeInTheDocument();
    // only one addable
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });

  it('add paper trade', () => {
    renderGrid();
    useWorkspaceLayoutStore.getState().addPanel('paperTrade');
    renderGrid();
  });

  it('close', () => {
    renderGrid();
    const btn = screen.getByRole('button', { name: 'Close Bot' });
    fireEvent.click(btn);
    expect(screen.queryByRole('heading', { name: 'Bot' })).not.toBeInTheDocument();
  });

  it('reset', () => {
    useWorkspaceLayoutStore.getState().addPanel('paperTrade');
    useWorkspaceLayoutStore.getState().removePanel('chart');
    renderGrid();
    fireEvent.click(screen.getByRole('button', { name: /Reset layout/ }));
    expect(screen.getByText('Chart')).toBeInTheDocument();
  });

  it('keyboard', () => {
    renderGrid();
    const header = screen.getByRole('group', { name: /Bot/ });
    header.focus();
    fireEvent.keyDown(header, { key: 'ArrowDown' });
    const bot = useWorkspaceLayoutStore.getState().panels.find((p) => p.i === 'bot')!;
    expect(bot.y).toBe(9);
    fireEvent.keyDown(header, { key: 'ArrowDown', shiftKey: true });
    const bot2 = useWorkspaceLayoutStore.getState().panels.find((p) => p.i === 'bot')!;
    expect(bot2.h).toBe(5);
  });

  it('mobile', () => {
    // stub matchMedia
    const orig = window.matchMedia;
    (window as unknown as { matchMedia: unknown }).matchMedia = () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    useWorkspaceLayoutStore.setState({ panels: cdp() });
    useWorkspaceLayoutStore.getState().addPanel('paperTrade');
    renderGrid();
    // no role group
    expect(screen.queryAllByRole('group')).toHaveLength(0);
    // close still works
    window.matchMedia = orig;
  });
});
