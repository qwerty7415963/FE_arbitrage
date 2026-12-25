import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  WORKSPACE_LAYOUT_STORAGE_KEY,
  type PanelType,
  type WorkspacePanel,
  createDefaultPanels,
  normalizePanels,
  findFreeSlot,
  movePanelRect,
  resizePanelRect,
  PANEL_CATALOG,
} from '@/lib/workspace-layout/layout';

export interface WorkspaceLayoutState {
  panels: WorkspacePanel[];
  revision: number;
  addPanel: (type: PanelType) => void;
  removePanel: (type: PanelType) => void;
  applyLayout: (
    layout: ReadonlyArray<{ i: string; x: number; y: number; w: number; h: number }>,
  ) => void;
  movePanel: (type: PanelType, dx: number, dy: number) => void;
  resizePanel: (type: PanelType, dw: number, dh: number) => void;
  resetLayout: () => void;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const useWorkspaceLayoutStore = create<WorkspaceLayoutState>()(
  persist(
    (set, get) => ({
      panels: createDefaultPanels(),
      revision: 0,
      addPanel: (type) => {
        const panels = get().panels;
        if (panels.some((p) => p.i === type)) return;
        const slot = findFreeSlot(panels, type);
        const cat = PANEL_CATALOG[type];
        const next = [
          ...panels,
          { i: type, x: slot.x, y: slot.y, w: cat.defaultW, h: cat.defaultH },
        ];
        set({ panels: normalizePanels(next), revision: get().revision + 1 });
      },
      removePanel: (type) => {
        const panels = get().panels;
        if (!panels.some((p) => p.i === type)) return;
        if (panels.length <= 1) return;
        set({ panels: panels.filter((p) => p.i !== type), revision: get().revision + 1 });
      },
      applyLayout: (layout) => {
        const mapped = layout.map((item) => ({
          i: item.i,
          x: item.x,
          y: item.y,
          w: item.w,
          h: item.h,
        }));
        const normalized = normalizePanels(mapped);
        if (deepEqual(normalized, get().panels)) return;
        set({ panels: normalized });
      },
      movePanel: (type, dx, dy) => {
        const res = movePanelRect(get().panels, type, dx, dy);
        if (res) set({ panels: res, revision: get().revision + 1 });
      },
      resizePanel: (type, dw, dh) => {
        const res = resizePanelRect(get().panels, type, dw, dh);
        if (res) set({ panels: res, revision: get().revision + 1 });
      },
      resetLayout: () => set({ panels: createDefaultPanels(), revision: get().revision + 1 }),
    }),
    {
      name: WORKSPACE_LAYOUT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() =>
        typeof window !== 'undefined'
          ? localStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            },
      ),
      partialize: (state) => ({ panels: state.panels }),
      merge: (persisted, current) => ({
        ...current,
        panels: normalizePanels((persisted as { panels?: unknown } | null)?.panels),
        revision: current.revision + 1,
      }),
    },
  ),
);
