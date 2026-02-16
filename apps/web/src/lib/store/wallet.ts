import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiClient } from "@/lib/api/client";

interface EthereumProvider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on(event: string, handler: (...args: unknown[]) => void): void;
  removeListener(event: string, handler: (...args: unknown[]) => void): void;
}

interface WindowWithEthereum extends Window {
  ethereum?: EthereumProvider;
}

function getEthereum(): EthereumProvider | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as WindowWithEthereum).ethereum;
}

interface WalletState {
  address: string | null;
  balance: string;
  balanceSource: "deposit" | "native" | "unknown";
  isConnected: boolean;
  isLoading: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  fetchBalance: () => Promise<void>;
  checkConnection: () => Promise<void>;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set, get) => ({
      address: null,
      balance: "0.0",
      balanceSource: "unknown",
      isConnected: false,
      isLoading: false,

      connect: async () => {
        const eth = getEthereum();
        if (!eth) {
          alert("Please install MetaMask to use this feature");
          return;
        }
        set({ isLoading: true });
        try {
          const accounts = (await eth.request({
            method: "eth_requestAccounts",
          })) as string[];
          if (accounts.length > 0) {
            set({ address: accounts[0], isConnected: true });
            await get().fetchBalance();
          }
        } catch {
          // Wallet connection rejected or failed
        } finally {
          set({ isLoading: false });
        }
      },

      disconnect: () => {
        set({
          address: null,
          balance: "0.0",
          balanceSource: "unknown",
          isConnected: false,
        });
      },

      fetchBalance: async () => {
        const { address } = get();
        if (!address) return;

        // Fetch deposit balance from backend (PaymentManager contract or fallback)
        let depositBalance = "0.0000";
        try {
          const res = await apiClient.getWalletBalance(address);
          const balanceWei = BigInt(res.balance || "0");
          const balanceMon = Number(balanceWei) / 1e18;
          depositBalance = balanceMon.toFixed(4);
        } catch {
          // Backend unavailable
        }

        // Also fetch native MON balance from wallet if available
        let nativeBalance = "0.0000";
        const eth = getEthereum();
        if (eth) {
          try {
            const balanceHex = (await eth.request({
              method: "eth_getBalance",
              params: [address, "latest"],
            })) as string;
            if (balanceHex) {
              const balanceWei = BigInt(balanceHex);
              nativeBalance = (Number(balanceWei) / 1e18).toFixed(4);
            }
          } catch {
            // RPC call failed
          }
        }

        const deposit = parseFloat(depositBalance);
        if (deposit > 0) {
          set({ balance: depositBalance, balanceSource: "deposit" });
        } else {
          set({ balance: nativeBalance, balanceSource: "native" });
        }
      },

      checkConnection: async () => {
        const eth = getEthereum();
        if (!eth) return;
        try {
          const accounts = (await eth.request({
            method: "eth_accounts",
          })) as string[];
          if (accounts.length > 0) {
            set({ address: accounts[0], isConnected: true });
            await get().fetchBalance();
          } else {
            set({ isConnected: false });
          }
        } catch {
          set({ isConnected: false });
        }
      },
    }),
    {
      name: "wallet-storage",
      partialize: (state) => ({ address: state.address }),
      onRehydrateStorage: () => (state) => {
        // After rehydrate, check if wallet is still actually connected
        if (state?.address) {
          state.checkConnection();
        }
      },
    },
  ),
);
