'use client';

import { useTranslations } from 'next-intl';
import { XIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { useWorkspaceLayoutStore } from '@/lib/stores/workspace-layout';
import type { PanelType } from '@/lib/workspace-layout/layout';

interface WorkspacePanelProps {
  type: PanelType;
  title: string;
  desktop: boolean;
  canClose: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function WorkspacePanel({
  type,
  title,
  desktop,
  canClose,
  onClose,
  children,
  className,
  bodyClassName,
}: WorkspacePanelProps) {
  const t = useTranslations('strategyBot');
  const movePanel = useWorkspaceLayoutStore((s) => s.movePanel);
  const resizePanel = useWorkspaceLayoutStore((s) => s.resizePanel);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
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

  const titleId = `workspace-panel-title-${type}`;

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'bg-surface border-border-subtle flex min-h-0 flex-col overflow-hidden rounded-xl border',
        className,
      )}
    >
      <div
        ref={undefined}
        className={cn(
          'border-border-subtle flex h-9 shrink-0 items-center gap-2 border-b pr-1 pl-3',
          desktop &&
            'workspace-panel-drag focus-visible:ring-focus-ring cursor-grab touch-none select-none focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing',
        )}
        tabIndex={desktop ? 0 : undefined}
        role={desktop ? 'group' : undefined}
        aria-label={desktop ? t('workspacePanelHeaderLabel', { title }) : undefined}
        onKeyDown={desktop ? handleKeyDown : undefined}
      >
        <h2
          id={titleId}
          className="text-text-secondary min-w-0 flex-1 truncate text-xs font-semibold"
        >
          {title}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className={cn(
            'workspace-panel-no-drag text-text-muted hover:bg-interactive-hover hover:text-text-primary size-7',
          )}
          aria-label={t('workspaceClosePanel', { title })}
          disabled={!canClose}
          onClick={onClose}
        >
          <XIcon className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
      <div className={cn('min-h-0 flex-1 overflow-hidden', bodyClassName)}>{children}</div>
    </section>
  );
}
