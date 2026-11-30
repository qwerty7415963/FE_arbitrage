import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface ErrorStateProps extends React.ComponentProps<'div'> {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, onRetry, className, ...props }: ErrorStateProps) {
  return (
    <div
      className={cn(
        'bg-destructive/10 text-destructive flex flex-col items-start gap-2 rounded-md p-4',
        className,
      )}
      {...props}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      {message ? <p className="text-sm">{message}</p> : null}
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export default ErrorState;
