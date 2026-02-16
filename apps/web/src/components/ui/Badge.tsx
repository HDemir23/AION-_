import { cn } from '@/lib/utils';
import { HTMLAttributes, forwardRef, memo } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'active';
}

export const Badge = memo(forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', children, ...props }, ref) => {
    const variants: Record<string, string> = {
      default: 'border-[var(--border-primary)] text-[var(--text-dim)] bg-[var(--bg-tertiary)]',
      success: 'border-[var(--accent-green)] text-[var(--accent-green)] bg-[var(--accent-green-bg)]',
      warning: 'border-[var(--accent-yellow)] text-[var(--accent-yellow)] bg-[var(--accent-yellow-bg)]',
      danger: 'border-[var(--accent-red)] text-[var(--accent-red)] bg-[var(--accent-red-bg)]',
      info: 'border-[var(--accent-blue)] text-[var(--accent-blue)] bg-[var(--accent-blue-bg)]',
      active: 'border-[var(--accent-green)] text-[var(--accent-green)] bg-[var(--accent-green-bg)] animate-glow-pulse',
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono font-medium',
          variants[variant],
          className
        )}
        {...props}
      >
        {children}
      </span>
    );
  }
));

Badge.displayName = 'Badge';
