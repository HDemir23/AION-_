"use client";

import { useState, useEffect, useCallback, memo } from "react";
import {
  Wallet,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  Plus,
} from "lucide-react";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { useWalletStore } from "@/lib/store/wallet";
import { truncateAddress } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

export default memo(function WalletConnection() {
  const [mounted, setMounted] = useState(false);
  const [depositAmount, setDepositAmount] = useState("10");
  const [showDeposit, setShowDeposit] = useState(false);
  const {
    address,
    balance,
    balanceSource,
    isConnected,
    connect,
    disconnect,
    fetchBalance,
  } = useWalletStore();

  const handleDeposit = useCallback(async () => {
    if (!address) return;
    try {
      const amount = parseFloat(depositAmount);
      if (isNaN(amount) || amount <= 0) {
        alert("Please enter a valid amount");
        return;
      }
      if (amount > 1000) {
        alert("Maximum deposit is 1000 MON");
        return;
      }

      // Create signature to prove wallet ownership
      const timestamp = Date.now();
      const message = `Deposit ${amount} MON at ${timestamp}`;

      // Request signature from wallet
      const provider = (window as any).ethereum;
      if (!provider) {
        alert("Please install MetaMask to sign messages");
        return;
      }

      const signature = await provider.request({
        method: "personal_sign",
        params: [message, address],
      });

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/wallet/deposit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address, amount, signature, timestamp }),
        },
      );

      const data = await response.json();
      if (response.ok && data.newBalance) {
        await fetchBalance();
        setShowDeposit(false);
        alert(`Deposited ${amount} MON successfully!`);
      } else {
        alert(data.error || "Deposit failed");
      }
    } catch (error: any) {
      alert(error.message || "Deposit failed. Please try again.");
    }
  }, [address, depositAmount, fetchBalance]);

  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect -- SSR hydration guard
  }, []);

  const copyAddress = useCallback(() => {
    if (address) navigator.clipboard.writeText(address);
  }, [address]);

  if (!mounted) return null;

  return (
    <div className="bg-[var(--bg-secondary)] rounded border border-[var(--border-primary)] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-[var(--accent-green)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">
            Wallet
          </h3>
        </div>
        {isConnected ? (
          <Badge variant="success">Connected</Badge>
        ) : (
          <Badge variant="warning">Disconnected</Badge>
        )}
      </div>

      {isConnected && address ? (
        <div className="space-y-3">
          <div>
            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
              Address
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1 px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
                <p className="text-xs text-[var(--text-primary)] font-mono">
                  {truncateAddress(address)}
                </p>
              </div>
              <Button variant="ghost" size="xs" onClick={copyAddress}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <a
                href={`https://monadscan.com/address/${address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-[var(--text-dim)] hover:text-[var(--accent-green)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                Deposit Balance
              </p>
              <button
                onClick={() => setShowDeposit(!showDeposit)}
                className="text-[10px] text-[var(--accent-green)] hover:underline flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                Add Funds
              </button>
            </div>
            <div className="px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <p className="text-[10px] text-[var(--text-dim)] uppercase">
                {balanceSource === "deposit"
                  ? "Deposit Balance"
                  : "Native Balance"}
              </p>
              <p className="text-lg font-bold text-[var(--accent-green)]">
                {balance} MON
              </p>
            </div>
            {showDeposit && (
              <div className="mt-2 p-3 bg-[var(--accent-green-bg)] border border-[var(--accent-green)] rounded">
                <p className="text-xs text-[var(--text-primary)] mb-2">
                  Deposit MON (Development Mode)
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="flex-1 px-2 py-1 text-xs bg-white border border-[var(--border-primary)] rounded text-black"
                    min="1"
                    step="1"
                  />
                  <Button variant="primary" size="xs" onClick={handleDeposit}>
                    Deposit
                  </Button>
                </div>
              </div>
            )}
          </div>
          <div className="px-3 py-2 bg-[var(--accent-green-bg)] border border-[var(--accent-green)] rounded flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--accent-green)]">Monad</span>
            </div>
            <Badge variant="success">Mainnet</Badge>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={disconnect}
            className="w-full"
          >
            Disconnect
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-dim)]">
            Connect your wallet to interact with Monad.
          </p>
          <div className="bg-[var(--accent-yellow-bg)] border border-[var(--accent-yellow)] rounded p-3 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-[var(--accent-yellow)] flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-[var(--accent-yellow)]">
              Please install MetaMask to connect.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={connect}
            className="w-full"
          >
            Connect Wallet
          </Button>
        </div>
      )}
    </div>
  );
});
