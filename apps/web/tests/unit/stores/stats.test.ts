import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useStatsStore } from '@/lib/store/stats';

describe('Stats Store', () => {
  beforeEach(() => {
    // Reset store before each test
    useStatsStore.setState({
      stats: null,
      isLoading: false,
      error: null,
    });
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useStatsStore());
    
    expect(result.current.stats).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should set stats', () => {
    const { result } = renderHook(() => useStatsStore());
    const stats = {
      tasks: {
        total: 10,
        completed: 5,
        inProgress: 3,
        pending: 2,
      },
      llms: {
        total: 4,
        providers: ['OpenAI', 'Anthropic'],
      },
      uptime: 3600,
      timestamp: new Date().toISOString(),
    };

    act(() => {
      result.current.setStats(stats);
    });

    expect(result.current.stats).toEqual(stats);
  });

  it('should set loading state', () => {
    const { result } = renderHook(() => useStatsStore());

    act(() => {
      result.current.setLoading(true);
    });

    expect(result.current.isLoading).toBe(true);

    act(() => {
      result.current.setLoading(false);
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should set error', () => {
    const { result } = renderHook(() => useStatsStore());
    const error = 'Failed to fetch stats';

    act(() => {
      result.current.setError(error);
    });

    expect(result.current.error).toBe(error);
  });

  it('should fetch stats successfully', async () => {
    const { result } = renderHook(() => useStatsStore());
    const mockStats = {
      tasks: {
        total: 10,
        completed: 5,
        inProgress: 3,
        pending: 2,
      },
      llms: {
        total: 4,
        providers: ['OpenAI', 'Anthropic'],
      },
      uptime: 3600,
      timestamp: new Date().toISOString(),
    };

    // Mock fetch
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockStats,
    }) as any;

    await act(async () => {
      await result.current.fetchStats();
    });

    expect(result.current.stats).toEqual(mockStats);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should handle fetch error', async () => {
    const { result } = renderHook(() => useStatsStore());

    // Mock fetch error
    global.fetch = vi.fn().mockRejectedValueOnce(
      new Error('Network error')
    ) as any;

    await act(async () => {
      await result.current.fetchStats();
    });

    expect(result.current.stats).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe('Failed to fetch stats');
  });

  it('should set loading to true during fetch', async () => {
    const { result } = renderHook(() => useStatsStore());
    let resolveFetch: (value: unknown) => void;

    // Mock fetch that we control
    global.fetch = vi.fn().mockImplementation(
      () => new Promise((resolve) => { resolveFetch = resolve; })
    ) as any;

    // Start the fetch (don't await it)
    let fetchPromise: Promise<void>;
    act(() => {
      fetchPromise = result.current.fetchStats();
    });

    // Loading should be true while fetching
    expect(result.current.isLoading).toBe(true);

    // Resolve the fetch
    await act(async () => {
      resolveFetch!({ ok: true, json: async () => ({}) });
      await fetchPromise!;
    });

    // Loading should be false after fetch
    expect(result.current.isLoading).toBe(false);
  });
});
