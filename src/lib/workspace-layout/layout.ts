export const WORKSPACE_LAYOUT_STORAGE_KEY = 'hyperscan.workspace.layout';
export const GRID_COLS = 12;
export const GRID_ROWS = 12;
export const GRID_GAP = 12;
export const MIN_ROW_HEIGHT = 32;

export type PanelType = 'chart' | 'variableConfig' | 'trading' | 'paperTrade' | 'bot';
export const PANEL_TYPES: readonly PanelType[] = [
  'chart',
  'variableConfig',
  'trading',
  'paperTrade',
  'bot',
];

export interface PanelCatalogEntry {
  type: PanelType;
  titleKey: string;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
}

export const PANEL_CATALOG: Record<PanelType, PanelCatalogEntry> = {
  chart: {
    type: 'chart',
    titleKey: 'workspacePanelChart',
    defaultW: 8,
    defaultH: 8,
    minW: 5,
    minH: 5,
  },
  variableConfig: {
    type: 'variableConfig',
    titleKey: 'workspaceConfigTitle',
    defaultW: 4,
    defaultH: 8,
    minW: 3,
    minH: 4,
  },
  trading: {
    type: 'trading',
    titleKey: 'workspacePanelTrading',
    defaultW: 8,
    defaultH: 4,
    minW: 4,
    minH: 3,
  },
  paperTrade: {
    type: 'paperTrade',
    titleKey: 'workspacePanelPaperTrade',
    defaultW: 4,
    defaultH: 4,
    minW: 3,
    minH: 3,
  },
  bot: { type: 'bot', titleKey: 'workspacePanelBot', defaultW: 4, defaultH: 4, minW: 3, minH: 3 },
};

export interface WorkspacePanel {
  i: PanelType;
  x: number;
  y: number;
  w: number;
  h: number;
}

function defaultPanels(): WorkspacePanel[] {
  return [
    { i: 'chart', x: 0, y: 0, w: 8, h: 8 },
    { i: 'variableConfig', x: 8, y: 0, w: 4, h: 8 },
    { i: 'trading', x: 0, y: 8, w: 8, h: 4 },
    { i: 'bot', x: 8, y: 8, w: 4, h: 4 },
  ];
}

export const DEFAULT_PANELS: readonly WorkspacePanel[] = defaultPanels();

export function createDefaultPanels(): WorkspacePanel[] {
  return defaultPanels().map((p) => ({ ...p }));
}

function overlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function normalizePanels(input: unknown): WorkspacePanel[] {
  if (!Array.isArray(input)) return createDefaultPanels();
  const accepted: WorkspacePanel[] = [];
  const seen = new Set<PanelType>();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const i = r.i;
    if (typeof i !== 'string' || !PANEL_TYPES.includes(i as PanelType)) continue;
    const type = i as PanelType;
    if (seen.has(type)) continue;
    const cat = PANEL_CATALOG[type];
    const xRaw = r.x;
    const yRaw = r.y;
    const wRaw = r.w;
    const hRaw = r.h;
    if (
      !Number.isFinite(xRaw) ||
      !Number.isFinite(yRaw) ||
      !Number.isFinite(wRaw) ||
      !Number.isFinite(hRaw)
    )
      continue;
    let x = Math.floor(xRaw as number);
    let y = Math.floor(yRaw as number);
    let w = Math.floor(wRaw as number);
    let h = Math.floor(hRaw as number);
    w = Math.min(Math.max(w, cat.minW), 12);
    h = Math.min(Math.max(h, cat.minH), 24);
    x = Math.min(Math.max(x, 0), 12 - w);
    y = Math.min(Math.max(y, 0), 96);
    while (true) {
      const overlapping = accepted.filter((a) => overlap(x, y, w, h, a.x, a.y, a.w, a.h));
      if (overlapping.length === 0) break;
      y = Math.max(...overlapping.map((a) => a.y + a.h));
    }
    accepted.push({ i: type, x, y, w, h });
    seen.add(type);
  }
  if (accepted.length === 0) return createDefaultPanels();
  return accepted;
}

export function findFreeSlot(
  panels: readonly WorkspacePanel[],
  type: PanelType,
): { x: number; y: number } {
  const cat = PANEL_CATALOG[type];
  const defW = cat.defaultW;
  const defH = cat.defaultH;
  const maxBottom = panels.reduce((m, p) => Math.max(m, p.y + p.h), 0);
  for (let y = 0; y <= maxBottom; y += 1) {
    for (let x = 0; x <= GRID_COLS - defW; x += 1) {
      if (!panels.some((p) => overlap(x, y, defW, defH, p.x, p.y, p.w, p.h))) {
        return { x, y };
      }
    }
  }
  return { x: 0, y: maxBottom };
}

export function movePanelRect(
  panels: readonly WorkspacePanel[],
  type: PanelType,
  dx: number,
  dy: number,
): WorkspacePanel[] | null {
  if (!PANEL_TYPES.includes(type)) return null;
  const idx = panels.findIndex((p) => p.i === type);
  if (idx < 0) return null;
  if (dx === 0 && dy === 0) return null;
  const p = panels[idx];
  const newX = p.x + dx;
  const newY = p.y + dy;
  if (newX < 0 || newX + p.w > GRID_COLS || newY < 0) return null;
  const others = panels.filter((_, i) => i !== idx);
  if (others.some((o) => overlap(newX, newY, p.w, p.h, o.x, o.y, o.w, o.h))) return null;
  return panels.map((item, i) => (i === idx ? { ...item, x: newX, y: newY } : item));
}

export function resizePanelRect(
  panels: readonly WorkspacePanel[],
  type: PanelType,
  dw: number,
  dh: number,
): WorkspacePanel[] | null {
  if (!PANEL_TYPES.includes(type)) return null;
  const idx = panels.findIndex((p) => p.i === type);
  if (idx < 0) return null;
  if (dw === 0 && dh === 0) return null;
  const p = panels[idx];
  const cat = PANEL_CATALOG[type];
  const newW = Math.min(Math.max(p.w + dw, cat.minW), GRID_COLS - p.x);
  const newH = Math.min(Math.max(p.h + dh, cat.minH), 24);
  if (newW === p.w && newH === p.h) return null;
  const others = panels.filter((_, i) => i !== idx);
  if (others.some((o) => overlap(p.x, p.y, newW, newH, o.x, o.y, o.w, o.h))) return null;
  return panels.map((item, i) => (i === idx ? { ...item, w: newW, h: newH } : item));
}
