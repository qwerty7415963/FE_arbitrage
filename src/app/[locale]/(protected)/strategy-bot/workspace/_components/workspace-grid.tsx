'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PlusIcon, RotateCcwIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import GridLayout, { verticalCompactor } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import { useElementSize } from '@/hooks/use-element-size';
import { useWorkspaceLayoutStore } from '@/lib/stores/workspace-layout';
import {
  PANEL_TYPES,
  PANEL_CATALOG,
  type PanelType,
  GRID_COLS,
  GRID_ROWS,
  GRID_GAP,
  MIN_ROW_HEIGHT,
} from '@/lib/workspace-layout/layout';
import { WorkspacePanel } from './workspace-panel';
import { WorkspaceTradingPanel } from './workspace-trading-panel';

interface WorkspaceGridProps {
  chartContent: React.ReactNode;
}

const MOBILE_BODY_CLASS: Record<PanelType, string> = {
  chart: 'h-[420px]',
  variableConfig: 'h-32',
  trading: 'h-[320px]',
  paperTrade: 'h-40',
  bot: 'h-40',
};

export function WorkspaceGrid({ chartContent }: WorkspaceGridProps) {
  const t = useTranslations('strategyBot');
  const panels = useWorkspaceLayoutStore((s) => s.panels);
  const addPanel = useWorkspaceLayoutStore((s) => s.addPanel);
  const removePanel = useWorkspaceLayoutStore((s) => s.removePanel);
  const applyLayout = useWorkspaceLayoutStore((s) => s.applyLayout);
  const resetLayout = useWorkspaceLayoutStore((s) => s.resetLayout);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia
      ? window.matchMedia('(min-width: 1024px)').matches
      : true,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mql.matches);
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  const canvasRef = useRef<HTMLDivElement>(null);
  const size = useElementSize<HTMLDivElement>(canvasRef);

  const addable = PANEL_TYPES.filter((type) => !panels.some((p) => p.i === type));

  const renderContent = (type: PanelType) => {
    if (type === 'chart') return chartContent;
    if (type === 'variableConfig') return null;
    if (type === 'trading') return <WorkspaceTradingPanel />;
    return (
      <div className="text-text-muted flex h-full items-center justify-center px-3 text-sm">
        {t('workspacePanelComingSoon')}
      </div>
    );
  };

  const titleFor = (type: PanelType) => t(PANEL_CATALOG[type].titleKey);

  if (!isDesktop) {
    const ordered = [...panels].sort((a, b) => a.y - b.y || a.x - b.x);
    return (
      <section aria-label={t('workspaceGridLabel')} className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-end gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="outline" size="sm" disabled={addable.length === 0} />}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              {t('workspaceAddPanel')}
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {addable.map((type) => (
                <DropdownMenuItem key={type} onClick={() => addPanel(type)}>
                  {titleFor(type)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="sm" onClick={resetLayout}>
            <RotateCcwIcon className="size-4" aria-hidden="true" />
            {t('workspaceResetLayout')}
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {ordered.map((p) => (
            <div key={p.i}>
              <WorkspacePanel
                type={p.i}
                title={titleFor(p.i)}
                desktop={false}
                canClose={panels.length > 1}
                onClose={() => removePanel(p.i)}
                bodyClassName={MOBILE_BODY_CLASS[p.i]}
              >
                {renderContent(p.i)}
              </WorkspacePanel>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const rowHeight =
    size.height > 0
      ? Math.max(MIN_ROW_HEIGHT, Math.floor((size.height - (GRID_ROWS - 1) * GRID_GAP) / GRID_ROWS))
      : MIN_ROW_HEIGHT;

  return (
    <section aria-label={t('workspaceGridLabel')} className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-end gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="sm" disabled={addable.length === 0} />}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            {t('workspaceAddPanel')}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {addable.map((type) => (
              <DropdownMenuItem key={type} onClick={() => addPanel(type)}>
                {titleFor(type)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="sm" onClick={resetLayout}>
          <RotateCcwIcon className="size-4" aria-hidden="true" />
          {t('workspaceResetLayout')}
        </Button>
      </div>
      <div ref={canvasRef} className="workspace-grid relative min-h-0 flex-1 overflow-y-auto">
        {size.width > 0 ? (
          <GridLayout
            width={size.width}
            layout={panels.map((p) => ({ i: p.i, x: p.x, y: p.y, w: p.w, h: p.h }))}
            gridConfig={{
              cols: GRID_COLS,
              rowHeight,
              margin: [GRID_GAP, GRID_GAP],
              containerPadding: [0, 0],
            }}
            dragConfig={{
              enabled: true,
              handle: '.workspace-panel-drag',
              cancel: '.workspace-panel-no-drag',
            }}
            resizeConfig={{ enabled: true, handles: ['s', 'w', 'e', 'n', 'sw', 'nw', 'se', 'ne'] }}
            compactor={verticalCompactor}
            onLayoutChange={(layout) => {
              applyLayout(
                layout.map((item) => ({ i: item.i, x: item.x, y: item.y, w: item.w, h: item.h })),
              );
            }}
          >
            {panels.map((p) => (
              <div key={p.i} className="min-h-0 min-w-0">
                <WorkspacePanel
                  type={p.i}
                  title={titleFor(p.i)}
                  desktop={true}
                  canClose={panels.length > 1}
                  onClose={() => removePanel(p.i)}
                >
                  {renderContent(p.i)}
                </WorkspacePanel>
              </div>
            ))}
          </GridLayout>
        ) : null}
      </div>
    </section>
  );
}
