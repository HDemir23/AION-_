import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimestamp(timestamp: string): string {
  return new Date(timestamp).toLocaleString();
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

export function formatConfidence(confidence: number): string {
  return `${(confidence * 100).toFixed(1)}%`;
}

export function getPhaseTag(phase: string): string {
  const tags: Record<string, string> = {
    created: '[CREATED]',
    analysis: '[ANALYZING]',
    debate: '[DEBATING]',
    voting: '[VOTING]',
    completed: '[COMPLETED]',
  };
  return tags[phase] || '[UNKNOWN]';
}

export function getStatusTag(status: string): string {
  const tags: Record<string, string> = {
    pending: '[PENDING]',
    in_progress: '[ACTIVE]',
    completed: '[DONE]',
    failed: '[FAILED]',
  };
  return tags[status] || '[UNKNOWN]';
}

export function getPhaseColor(phase: string): string {
  const colors: Record<string, string> = {
    created: 'text-[var(--text-dim)]',
    analysis: 'text-[var(--accent-blue)]',
    debate: 'text-[var(--accent-yellow)]',
    voting: 'text-[var(--accent-purple)]',
    completed: 'text-[var(--accent-green)]',
  };
  return colors[phase] || 'text-[var(--text-dim)]';
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    pending: 'text-[var(--text-dim)]',
    in_progress: 'text-[var(--accent-yellow)]',
    completed: 'text-[var(--accent-green)]',
    failed: 'text-[var(--accent-red)]',
  };
  return colors[status] || 'text-[var(--text-dim)]';
}

export function asciiProgress(percent: number, width: number = 20): string {
  const filled = Math.round((percent / 100) * width);
  const empty = width - filled;
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${percent}%`;
}

export function truncateAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
