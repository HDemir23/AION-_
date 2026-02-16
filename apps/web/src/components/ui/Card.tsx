import { cn } from '@/lib/utils';
import { HTMLAttributes, forwardRef, memo } from 'react';

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  glow?: boolean;
};

export const Card = memo(forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, glow = false, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'bg-[var(--bg-secondary)] rounded border border-[var(--border-primary)] transition-all duration-200',
        glow && 'glow-border',
        !glow && 'hover:border-[var(--accent-green-dim)] hover:shadow-[var(--glow-sm)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
));
Card.displayName = 'Card';

export const CardHeader = memo(forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('px-5 py-4 border-b border-[var(--border-primary)]', className)} {...props}>
      {children}
    </div>
  )
));
CardHeader.displayName = 'CardHeader';

export const CardTitle = memo(forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className, children, ...props }, ref) => (
    <h3 ref={ref} className={cn('text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider', className)} {...props}>
      {children}
    </h3>
  )
));
CardTitle.displayName = 'CardTitle';

export const CardBody = memo(forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('px-5 py-4', className)} {...props}>
      {children}
    </div>
  )
));
CardBody.displayName = 'CardBody';

export const CardFooter = memo(forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('px-5 py-3 border-t border-[var(--border-primary)] bg-[var(--bg-tertiary)]', className)} {...props}>
      {children}
    </div>
  )
));
CardFooter.displayName = 'CardFooter';
