'use client';

import type { ReactNode } from 'react';
import { cn } from 'cn';

export interface SectionPanelProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/** Quiet bordered surface used by every group-detail panel for visual consistency. */
export function SectionPanel({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: SectionPanelProps) {
  return (
    <section
      className={cn(
        'bg-surface border-border-subtle flex min-w-0 flex-col rounded-xl border',
        className,
      )}
    >
      {(title || actions) && (
        <div className="border-border-subtle flex min-h-11 items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
          {title ? <h2 className="text-sm font-semibold">{title}</h2> : <span />}
          {actions}
        </div>
      )}
      <div className={cn('min-w-0 p-3 sm:p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export default SectionPanel;
