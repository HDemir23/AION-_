import { cn } from '@/lib/utils';
import { HTMLAttributes, memo } from 'react';

interface TerminalBlockProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  prefix?: string;
}

export const TerminalBlock = memo(function TerminalBlock({
  title,
  prefix = '>',
  children,
  className,
  ...props
}: TerminalBlockProps) {
  return (
    <div
      className={cn(
        'bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded overflow-hidden',
        className
      )}
      {...props}
    >
      {title && (
        <div className="px-4 py-2 border-b border-[var(--border-primary)] flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-red)]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-yellow)]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-green)]" />
          </div>
          <span className="text-xs text-[var(--text-dim)] ml-2">{title}</span>
        </div>
      )}
      <div className="p-4 text-sm leading-relaxed">
        {typeof children === 'string' ? (
          <div className="flex gap-2">
            <span className="text-[var(--accent-green)] select-none">{prefix}</span>
            <span className="text-[var(--text-primary)]">{children}</span>
            <span className="animate-blink text-[var(--accent-green)]">_</span>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
});
