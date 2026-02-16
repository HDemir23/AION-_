"use client";

import { Terminal } from "lucide-react";
import { TokenStaking } from "@/components/TokenStaking";

export default function StakePage() {
  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              AION Staking
            </h1>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8">
        <p className="text-xs text-[var(--text-dim)] mb-6">
          Stake AION tokens to unlock fee discounts, boost your reputation in consensus, and gain governance voting power.
          Task fee: 100 AION burned per task — stake to save up to 75%. No yield, no APY — pure utility staking.
        </p>
        <TokenStaking />
      </div>
    </div>
  );
}
