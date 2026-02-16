// Stats Store
import { create } from 'zustand';
import { apiClient } from '@/lib/api/client';

export interface SystemStats {
  tasks: {
    total: number;
    completed: number;
    inProgress: number;
    pending: number;
  };
  llms: {
    total: number;
    providers: string[];
  };
  uptime: number;
  timestamp: string;
}

interface StatsState {
  stats: SystemStats | null;
  isLoading: boolean;
  error: string | null;
  
  setStats: (stats: SystemStats) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  
  fetchStats: () => Promise<void>;
}

export const useStatsStore = create<StatsState>((set) => ({
  stats: null,
  isLoading: false,
  error: null,
  
  setStats: (stats) => set({ stats }),
  
  setLoading: (isLoading) => set({ isLoading }),
  
  setError: (error) => set({ error }),
  
  fetchStats: async () => {
    set({ isLoading: true, error: null });
    try {
      const stats = await apiClient.getStats();
      set({ stats, isLoading: false });
    } catch {
      set({ error: 'Failed to fetch stats', isLoading: false });
    }
  },
}));
