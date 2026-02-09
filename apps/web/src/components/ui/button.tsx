import React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const buttonVariants = {
  default: [
    'bg-zk-accent text-zk-darker font-semibold',
    'hover:bg-zk-accent-light',
    'shadow-[0_0_10px_rgba(6,182,212,0.3)]',
    'hover:shadow-[0_0_20px_rgba(6,182,212,0.4)]',
    'active:shadow-[0_0_5px_rgba(6,182,212,0.5)]',
    'border border-zk-accent/50',
  ].join(' '),
  secondary: [
    'bg-zk-card text-zk-muted font-medium',
    'hover:bg-zk-border hover:text-zk-text',
    'border border-zk-border',
  ].join(' '),
  destructive: [
    'bg-zk-error/10 text-zk-error font-semibold',
    'hover:bg-zk-error/20',
    'border border-zk-error/30',
    'shadow-[0_0_10px_rgba(239,68,68,0.1)]',
    'hover:shadow-[0_0_15px_rgba(239,68,68,0.2)]',
  ].join(' '),
  ghost: [
    'bg-transparent text-zk-muted',
    'hover:bg-zk-card hover:text-zk-text',
  ].join(' '),
  outline: [
    'bg-transparent text-zk-accent font-medium',
    'border border-zk-accent/40',
    'hover:bg-zk-accent/10',
    'hover:border-zk-accent/60',
    'shadow-[0_0_5px_rgba(6,182,212,0.1)]',
    'hover:shadow-[0_0_10px_rgba(6,182,212,0.2)]',
  ].join(' '),
};

const buttonSizes = {
  sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-12 px-6 text-base rounded-lg gap-2.5',
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'md',
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap',
          'transition-all duration-200 ease-out',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zk-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-zk-darker',
          'disabled:pointer-events-none disabled:opacity-40',
          buttonVariants[variant],
          buttonSizes[size],
          className
        )}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg
            className="h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants, buttonSizes };
export type { ButtonProps };
