import { cn } from '@/lib/utils';
import { memo } from 'react';

export const Skeleton = memo(function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'bg-[var(--bg-tertiary)] rounded animate-pulse',
        className
      )}
    />
  );
});

export const CardSkeleton = memo(function CardSkeleton() {
  return (
    <div className="bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded p-5 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-2/3" />
      <div className="flex gap-2 pt-2">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-20" />
      </div>
    </div>
  );
});
