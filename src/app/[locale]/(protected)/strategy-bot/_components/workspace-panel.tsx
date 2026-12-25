'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { useWorkspaceLayoutStore } from '@/lib/stores/workspace-layout';
import type { PanelType } from '@/lib/workspace-layout/layout';

interface WorkspacePanelProps {
  type: PanelType;
  title: string;
  desktop: boolean;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function WorkspacePanel({
  type,
  title,
  desktop,
  children,
  className,
  bodyClassName,
}: WorkspacePanelProps) {
  const t = useTranslations('strategyBot');
  const movePanel = useWorkspaceLayoutStore((s) => s.movePanel);
  const resizePanel = useWorkspaceLayoutStore((s) => s.resizePanel);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!desktop) return;
    let dx = 0;
    let dy = 0;
    let dw = 0;
    let dh = 0;
    let isMove = false;
    let isResize = false;
    if (e.key === 'ArrowRight') {
      if (e.shiftKey) {
        dw = 1;
        isResize = true;
      } else {
        dx = 1;
        isMove = true;
      }
    } else if (e.key === 'ArrowLeft') {
      if (e.shiftKey) {
        dw = -1;
        isResize = true;
      } else {
        dx = -1;
        isMove = true;
      }
    } else if (e.key === 'ArrowDown') {
      if (e.shiftKey) {
        dh = 1;
        isResize = true;
      } else {
        dy = 1;
        isMove = true;
      }
    } else if (e.key === 'ArrowUp') {
      if (e.shiftKey) {
        dh = -1;
        isResize = true;
      } else {
        dy = -1;
        isMove = true;
      }
    }
    if (!isMove && !isResize) return;
    e.preventDefault();
    if (isMove) movePanel(type, dx, dy);
    else resizePanel(type, dw, dh);
  };

  return (
    <section
      role={desktop ? 'group' : 'region'}
      aria-label={desktop ? t('workspacePanelHeaderLabel', { title }) : title}
      tabIndex={desktop ? 0 : undefined}
      onKeyDown={desktop ? handleKeyDown : undefined}
      className={cn(
        'bg-surface border-border-subtle flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl border',
        desktop &&
          'workspace-panel-drag focus-visible:ring-focus-ring cursor-grab touch-none select-none focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing',
        className,
      )}
    >
      <div className={cn('min-h-0 flex-1 overflow-hidden', bodyClassName)}>{children}</div>
    </section>
  );
}
