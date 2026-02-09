import React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'outline'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  // Lead statuses
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'converted'
  | 'lost'
  // Execution statuses
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  // Worker statuses
  | 'active'
  | 'inactive';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  pulse?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  // Base variants
  default: 'bg-zk-accent/10 text-zk-accent border-zk-accent/20',
  secondary: 'bg-zk-card text-zk-muted border-zk-border',
  outline: 'bg-transparent text-zk-muted border-zk-border',

  // Semantic variants
  success: 'bg-zk-success/10 text-zk-success border-zk-success/20',
  warning: 'bg-zk-warning/10 text-zk-warning border-zk-warning/20',
  error: 'bg-zk-error/10 text-zk-error border-zk-error/20',
  info: 'bg-zk-accent/10 text-zk-accent-light border-zk-accent/20',

  // Lead statuses
  new: 'bg-zk-accent/10 text-zk-accent-light border-zk-accent/20',
  contacted: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  qualified: 'bg-zk-warning/10 text-zk-warning border-zk-warning/20',
  converted: 'bg-zk-success/10 text-zk-success border-zk-success/20',
  lost: 'bg-zk-error/10 text-zk-error border-zk-error/20',

  // Execution statuses
  pending: 'bg-zk-muted/10 text-zk-muted border-zk-muted/20',
  running: 'bg-zk-accent/10 text-zk-accent border-zk-accent/20',
  completed: 'bg-zk-success/10 text-zk-success border-zk-success/20',
  failed: 'bg-zk-error/10 text-zk-error border-zk-error/20',
  cancelled: 'bg-zk-warning/10 text-zk-warning border-zk-warning/20',

  // Worker statuses
  active: 'bg-zk-success/10 text-zk-success border-zk-success/20',
  inactive: 'bg-zk-muted/10 text-zk-muted border-zk-muted/20',
};

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', pulse = false, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
          'transition-colors duration-200',
          variantStyles[variant],
          className
        )}
        {...props}
      >
        {pulse && (
          <span className="relative flex h-2 w-2">
            <span
              className={cn(
                'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
                variant === 'running' && 'bg-zk-accent',
                variant === 'active' && 'bg-zk-success',
                variant === 'pending' && 'bg-zk-muted',
                !['running', 'active', 'pending'].includes(variant) && 'bg-current'
              )}
            />
            <span
              className={cn(
                'relative inline-flex h-2 w-2 rounded-full',
                variant === 'running' && 'bg-zk-accent',
                variant === 'active' && 'bg-zk-success',
                variant === 'pending' && 'bg-zk-muted',
                !['running', 'active', 'pending'].includes(variant) && 'bg-current'
              )}
            />
          </span>
        )}
        {props.children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';

export { Badge };
export type { BadgeProps, BadgeVariant };
