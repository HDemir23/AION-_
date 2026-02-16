import { create } from "zustand";

export interface TokenData {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  isGraduated: boolean;
  progress: number;
  price: string;
  marketCap: string;
  holderCount: number;
  volume24h: string;
  imageUri?: string | null;
  description?: string;
  twitter?: string | null;
  telegram?: string | null;
  website?: string | null;
  createdAt?: number;
  creator?: { accountId: string; nickname: string; bio: string; imageUri: string } | null;
}

export interface PricePoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SwapData {
  id: string;
  type: "BUY" | "SELL";
  amount: string;
  tokenAmount: string;
  price: string;
  timestamp: number;
  transactionHash: string;
  account: string;
}

interface TokenState {
  token: TokenData | null;
  priceHistory: PricePoint[];
  swapHistory: SwapData[];
  isLoading: boolean;
  error: string | null;

  setToken: (token: TokenData | null) => void;
  setPriceHistory: (history: PricePoint[]) => void;
  setSwapHistory: (swaps: SwapData[]) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;

  fetchTokenData: (tokenAddress: string) => Promise<void>;
  fetchPriceHistory: (
    tokenAddress: string,
    interval?: string,
  ) => Promise<void>;
  fetchSwapHistory: (tokenAddress: string, limit?: number) => Promise<void>;

  reset: () => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export const useTokenStore = create<TokenState>((set, get) => ({
  token: null,
  priceHistory: [],
  swapHistory: [],
  isLoading: false,
  error: null,

  setToken: (token) => set({ token }),
  setPriceHistory: (history) => set({ priceHistory: history }),
  setSwapHistory: (swaps) => set({ swapHistory: swaps }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  fetchTokenData: async (tokenAddress: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/api/token/${tokenAddress}`);
      if (!response.ok) throw new Error("Failed to fetch token data");
      const data = await response.json();
      set({ token: data, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchPriceHistory: async (
    tokenAddress: string,
    interval: string = "1h",
  ) => {
    try {
      const response = await fetch(
        `${API_URL}/api/token/${tokenAddress}/chart?interval=${interval}`,
      );
      if (!response.ok) throw new Error("Failed to fetch price history");
      const data = await response.json();

      const history: PricePoint[] = data.t.map(
        (timestamp: number, i: number) => ({
          timestamp,
          open: data.o[i],
          high: data.h[i],
          low: data.l[i],
          close: data.c[i],
          volume: data.v[i],
        }),
      );

      set({ priceHistory: history });
    } catch (error: any) {
      console.error("Failed to fetch price history:", error);
    }
  },

  fetchSwapHistory: async (tokenAddress: string, limit: number = 20) => {
    try {
      const response = await fetch(
        `${API_URL}/api/token/${tokenAddress}/swaps?limit=${limit}`,
      );
      if (!response.ok) throw new Error("Failed to fetch swap history");
      const data = await response.json();
      const swaps = (data.swaps || []).map((s: any, i: number) => ({
        id: s.id || s.transactionHash || `swap-${i}`,
        type: s.type || "BUY",
        amount: s.amount || "0",
        tokenAmount: s.tokenAmount || "0",
        price: s.price || "0",
        timestamp: s.timestamp || 0,
        transactionHash: s.transactionHash || "",
        account: s.account || "",
      }));
      set({ swapHistory: swaps });
    } catch (error: any) {
      console.error("Failed to fetch swap history:", error);
    }
  },

  reset: () =>
    set({
      token: null,
      priceHistory: [],
      swapHistory: [],
      isLoading: false,
      error: null,
    }),
}));
