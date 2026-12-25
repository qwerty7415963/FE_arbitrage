import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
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

import { WorkspaceGrid } from '@/app/[locale]/(protected)/strategy-bot/_components/workspace-grid';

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

  it('renders the default panels as full-height draggable sections without a header bar', () => {
    renderGrid(<div data-testid="chart-content" />);
    for (const name of ['Chart', 'Variable config', 'Trading', 'Bot']) {
      expect(screen.getByRole('group', { name: new RegExp(name) })).toBeInTheDocument();
    }
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Close/ })).not.toBeInTheDocument();
    expect(screen.getByTestId('chart-content')).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getAllByText('Coming soon.').length).toBeGreaterThan(0);
  });

  it('toolbar lists only singleton panels that are not placed yet', () => {
    renderGrid();
    const trigger = screen.getByRole('button', { name: /Add panel/ });
    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'Paper Trade' })).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Reset layout/ })).toBeInTheDocument();
  });

  it('adds the remaining singleton panel and then disables Add panel', () => {
    renderGrid();
    act(() => {
      useWorkspaceLayoutStore.getState().addPanel('paperTrade');
    });
    expect(screen.getByRole('group', { name: /Paper Trade/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add panel/ })).toBeDisabled();
  });

  it('reset restores the default layout', () => {
    act(() => {
      useWorkspaceLayoutStore.getState().addPanel('paperTrade');
      useWorkspaceLayoutStore.getState().removePanel('chart');
    });
    renderGrid();
    expect(screen.queryByRole('group', { name: /Chart/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reset layout/ }));
    expect(screen.getByRole('group', { name: /Chart/ })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Paper Trade/ })).not.toBeInTheDocument();
  });

  it('keyboard arrows move and shift+arrows resize the focused panel', () => {
    renderGrid();
    const panel = screen.getByRole('group', { name: /Bot/ });
    panel.focus();
    fireEvent.keyDown(panel, { key: 'ArrowDown' });
    const bot = useWorkspaceLayoutStore.getState().panels.find((p) => p.i === 'bot')!;
    expect(bot.y).toBe(9);
    fireEvent.keyDown(screen.getByRole('group', { name: /Bot/ }), {
      key: 'ArrowDown',
      shiftKey: true,
    });
    const bot2 = useWorkspaceLayoutStore.getState().panels.find((p) => p.i === 'bot')!;
    expect(bot2.h).toBe(5);
  });

  it('mobile stacks panels as regions without drag groups', () => {
    const orig = window.matchMedia;
    (window as unknown as { matchMedia: unknown }).matchMedia = () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    useWorkspaceLayoutStore.setState({ panels: cdp() });
    act(() => {
      useWorkspaceLayoutStore.getState().addPanel('paperTrade');
    });
    renderGrid();
    expect(screen.queryAllByRole('group')).toHaveLength(0);
    expect(screen.getAllByRole('region').length).toBeGreaterThanOrEqual(5);
    window.matchMedia = orig;
  });
});
