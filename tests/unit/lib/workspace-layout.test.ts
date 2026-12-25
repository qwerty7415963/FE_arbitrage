import { describe, it, expect } from 'vitest';
import {
  WORKSPACE_LAYOUT_STORAGE_KEY,
  GRID_COLS,
  GRID_ROWS,
  GRID_GAP,
  MIN_ROW_HEIGHT,
  PANEL_TYPES,
  PANEL_CATALOG,
  DEFAULT_PANELS,
  createDefaultPanels,
  normalizePanels,
  findFreeSlot,
  movePanelRect,
  resizePanelRect,
} from '@/lib/workspace-layout/layout';

describe('workspace layout constants', () => {
  it('constants', () => {
    expect(WORKSPACE_LAYOUT_STORAGE_KEY).toBe('hyperscan.workspace.layout');
    expect(GRID_COLS).toBe(12);
    expect(GRID_ROWS).toBe(12);
    expect(GRID_GAP).toBe(12);
    expect(MIN_ROW_HEIGHT).toBe(32);
  });
  it('panel types order', () => {
    expect(PANEL_TYPES).toEqual(['chart', 'variableConfig', 'trading', 'paperTrade', 'bot']);
  });
  it('catalog sizes', () => {
    expect(PANEL_CATALOG.chart).toMatchObject({ defaultW: 8, defaultH: 8, minW: 5, minH: 5 });
    expect(PANEL_CATALOG.variableConfig).toMatchObject({
      defaultW: 4,
      defaultH: 8,
      minW: 3,
      minH: 4,
    });
    expect(PANEL_CATALOG.trading).toMatchObject({ defaultW: 8, defaultH: 4, minW: 4, minH: 3 });
    expect(PANEL_CATALOG.paperTrade).toMatchObject({ defaultW: 4, defaultH: 4, minW: 3, minH: 3 });
    expect(PANEL_CATALOG.bot).toMatchObject({ defaultW: 4, defaultH: 4, minW: 3, minH: 3 });
  });
  it('default panels', () => {
    expect(DEFAULT_PANELS).toHaveLength(4);
    expect(DEFAULT_PANELS[0]).toEqual({ i: 'chart', x: 0, y: 0, w: 8, h: 8 });
  });
  it('createDefaultPanels fresh copy', () => {
    const a = createDefaultPanels();
    const b = createDefaultPanels();
    expect(a).not.toBe(b);
    a[0].x = 99;
    expect(b[0].x).toBe(0);
  });
});

describe('normalizePanels', () => {
  it('defaults on bad input', () => {
    expect(normalizePanels(undefined)).toEqual(createDefaultPanels());
    expect(normalizePanels(null)).toEqual(createDefaultPanels());
    expect(normalizePanels('x')).toEqual(createDefaultPanels());
    expect(normalizePanels({})).toEqual(createDefaultPanels());
    expect(normalizePanels([])).toEqual(createDefaultPanels());
  });
  it('drops unknown and dedupes', () => {
    const res = normalizePanels([
      { i: 'chart', x: 0, y: 0, w: 8, h: 8 },
      { i: 'foo', x: 0, y: 0, w: 1, h: 1 },
      { i: 'chart', x: 1, y: 1, w: 1, h: 1 },
    ]);
    expect(res).toHaveLength(1);
    expect(res[0].i).toBe('chart');
  });
  it('clamps', () => {
    const res = normalizePanels([{ i: 'chart', x: -5, y: -1, w: 1, h: 1 }]);
    expect(res[0].w).toBeGreaterThanOrEqual(5);
    expect(res[0].x).toBe(0);
    expect(res[0].y).toBe(0);
  });
  it('pushes overlapping down', () => {
    const res = normalizePanels([
      { i: 'chart', x: 0, y: 0, w: 8, h: 8 },
      { i: 'trading', x: 0, y: 0, w: 8, h: 4 },
    ]);
    const trading = res.find((p) => p.i === 'trading')!;
    expect(trading.y).toBe(8);
  });
});

describe('findFreeSlot', () => {
  it('empty', () => {
    expect(findFreeSlot([], 'chart')).toEqual({ x: 0, y: 0 });
  });
  it('paperTrade on default', () => {
    const slot = findFreeSlot(createDefaultPanels(), 'paperTrade');
    expect(slot.x + PANEL_CATALOG.paperTrade.defaultW).toBeLessThanOrEqual(12);
    const panels = createDefaultPanels();
    const overlaps = panels.some(
      (p) => slot.x < p.x + p.w && slot.x + 4 > p.x && slot.y < p.y + p.h && slot.y + 4 > p.y,
    );
    expect(overlaps).toBe(false);
  });
  it('packed grid', () => {
    const panels = [{ i: 'chart' as const, x: 0, y: 0, w: 12, h: 12 }];
    // not exactly 12x12 but simulate maxBottom
    const slot = findFreeSlot(panels as unknown as never, 'chart');
    expect(slot).toEqual({ x: 0, y: 12 });
  });
});

describe('movePanelRect', () => {
  it('valid move', () => {
    const panels = createDefaultPanels();
    const res = movePanelRect(panels, 'bot', 0, 1);
    expect(res).not.toBeNull();
    const bot = res!.find((p) => p.i === 'bot')!;
    expect(bot.y).toBe(9);
    expect(panels.find((p) => p.i === 'chart')!.y).toBe(0);
  });
  it('clamps x', () => {
    const panels = createDefaultPanels();
    // move chart left when x=0 -> null
    expect(movePanelRect(panels, 'chart', -1, 0)).toBeNull();
  });
  it('overlap null', () => {
    const panels = createDefaultPanels();
    // move chart right into variableConfig
    expect(movePanelRect(panels, 'chart', 8, 0)).toBeNull();
  });
  it('unknown null', () => {
    expect(movePanelRect(createDefaultPanels(), 'foo' as unknown as never, 1, 0)).toBeNull();
  });
});

describe('resizePanelRect', () => {
  it('grows', () => {
    const panels = createDefaultPanels();
    const res = resizePanelRect(panels, 'bot', 0, 1);
    const bot = res!.find((p) => p.i === 'bot')!;
    expect(bot.h).toBe(5);
  });
  it('clamps min', () => {
    const panels = createDefaultPanels();
    const res = resizePanelRect(panels, 'chart', -10, -10);
    const chart = res!.find((p) => p.i === 'chart')!;
    expect(chart.w).toBe(5);
    expect(chart.h).toBe(5);
  });
  it('clamps w at 12-x', () => {
    const panels = [{ i: 'bot' as const, x: 8, y: 8, w: 4, h: 4 }];
    const res = resizePanelRect(panels as unknown as never, 'bot', 10, 0);
    // clamps to available width 4, identical => null
    expect(res).toBeNull();
  });
  it('overlap null', () => {
    const panels = createDefaultPanels();
    // grow chart into variableConfig
    const res = resizePanelRect(panels, 'chart', 5, 0);
    expect(res).toBeNull();
  });
  it('identical null', () => {
    const panels = createDefaultPanels();
    expect(resizePanelRect(panels, 'chart', 0, 0)).toBeNull();
  });
});
