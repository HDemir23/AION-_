import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes, forwardRef, memo } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = memo(forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', children, isLoading = false, disabled, ...props }, ref) => {
    const base = 'font-mono font-medium rounded border transition-all duration-200 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2';

    const variants: Record<string, string> = {
      default: 'bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-primary)] hover:border-[var(--accent-green)] hover:text-[var(--accent-green)] hover:shadow-[var(--glow-sm)]',
      primary: 'bg-[var(--accent-green-bg)] border-[var(--accent-green)] text-[var(--accent-green)] hover:bg-[rgba(0,255,65,0.15)] hover:shadow-[var(--glow-md)]',
      secondary: 'bg-transparent border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)]',
      danger: 'bg-[var(--accent-red-bg)] border-[var(--accent-red)] text-[var(--accent-red)] hover:bg-[rgba(255,51,51,0.2)]',
      ghost: 'bg-transparent border-transparent text-[var(--text-secondary)] hover:text-[var(--accent-green)] hover:bg-[var(--bg-tertiary)]',
    };

    const sizes: Record<string, string> = {
      xs: 'px-2 py-1 text-xs',
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-sm',
      lg: 'px-6 py-3 text-sm',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading ? (
          <>
            <span className="animate-spin h-3 w-3 border border-current border-t-transparent rounded-full" />
            <span>Processing...</span>
          </>
        ) : children}
      </button>
    );
  }
));

Button.displayName = 'Button';
