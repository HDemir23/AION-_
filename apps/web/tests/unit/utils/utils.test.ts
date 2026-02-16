import { describe, it, expect } from 'vitest';
import { cn, formatTimestamp, formatDuration, formatConfidence, getPhaseColor, getStatusColor } from '@/lib/utils';

describe('Utility Functions', () => {
  describe('cn', () => {
    it('should merge classnames', () => {
      expect(cn('class1', 'class2')).toBe('class1 class2');
    });

    it('should handle conditional classnames', () => {
      expect(cn('class1', true && 'class2', false && 'class3')).toBe('class1 class2');
    });

    it('should handle undefined values', () => {
      expect(cn('class1', undefined, 'class2')).toBe('class1 class2');
    });

    it('should handle empty strings', () => {
      expect(cn('class1', '', 'class2')).toBe('class1 class2');
    });
  });

  describe('formatTimestamp', () => {
    it('should format timestamp to readable date', () => {
      const timestamp = '2026-02-07T12:00:00.000Z';
      const formatted = formatTimestamp(timestamp);
      expect(formatted).toMatch(/2026/);
    });

    it('should handle invalid timestamp', () => {
      const formatted = formatTimestamp('invalid');
      expect(formatted).toBe('Invalid Date');
    });
  });

  describe('formatDuration', () => {
    it('should format milliseconds to seconds', () => {
      const formatted = formatDuration(1000);
      expect(formatted).toBe('1s');
    });

    it('should format milliseconds to minutes and seconds', () => {
      const formatted = formatDuration(61000);
      expect(formatted).toBe('1m 1s');
    });

    it('should format milliseconds to hours and minutes', () => {
      const formatted = formatDuration(3661000);
      expect(formatted).toBe('1h 1m');
    });

    it('should handle zero duration', () => {
      const formatted = formatDuration(0);
      expect(formatted).toBe('0s');
    });
  });

  describe('formatConfidence', () => {
    it('should format confidence to percentage', () => {
      const formatted = formatConfidence(0.85);
      expect(formatted).toBe('85.0%');
    });

    it('should format confidence with one decimal place', () => {
      const formatted = formatConfidence(0.856);
      expect(formatted).toBe('85.6%');
    });

    it('should handle confidence greater than 1', () => {
      const formatted = formatConfidence(1.5);
      expect(formatted).toBe('150.0%');
    });
  });

  describe('getPhaseColor', () => {
    it('should return color for created phase', () => {
      const color = getPhaseColor('created');
      expect(color).toBe('text-[var(--text-dim)]');
    });

    it('should return color for analysis phase', () => {
      const color = getPhaseColor('analysis');
      expect(color).toBe('text-[var(--accent-blue)]');
    });

    it('should return color for debate phase', () => {
      const color = getPhaseColor('debate');
      expect(color).toBe('text-[var(--accent-yellow)]');
    });

    it('should return color for voting phase', () => {
      const color = getPhaseColor('voting');
      expect(color).toBe('text-[var(--accent-purple)]');
    });

    it('should return color for completed phase', () => {
      const color = getPhaseColor('completed');
      expect(color).toBe('text-[var(--accent-green)]');
    });

    it('should return default color for unknown phase', () => {
      const color = getPhaseColor('unknown');
      expect(color).toBe('text-[var(--text-dim)]');
    });
  });

  describe('getStatusColor', () => {
    it('should return color for pending status', () => {
      const color = getStatusColor('pending');
      expect(color).toBe('text-[var(--text-dim)]');
    });

    it('should return color for in_progress status', () => {
      const color = getStatusColor('in_progress');
      expect(color).toBe('text-[var(--accent-yellow)]');
    });

    it('should return color for completed status', () => {
      const color = getStatusColor('completed');
      expect(color).toBe('text-[var(--accent-green)]');
    });

    it('should return color for failed status', () => {
      const color = getStatusColor('failed');
      expect(color).toBe('text-[var(--accent-red)]');
    });

    it('should return default color for unknown status', () => {
      const color = getStatusColor('unknown');
      expect(color).toBe('text-[var(--text-dim)]');
    });
  });
});
