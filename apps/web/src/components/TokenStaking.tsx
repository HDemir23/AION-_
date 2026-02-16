"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAlertStore } from "@/lib/store/alerts";
import { useWalletStore } from "@/lib/store/wallet";
import {
  Lock,
  Unlock,
  Percent,
  Zap,
  Award,
  Flame,
  Shield,
  Vote,
  Wallet,
  RefreshCw,
} from "lucide-react";

const TOKEN_ADDRESS = process.env.NEXT_PUBLIC_TOKEN_ADDRESS || "";
const STAKING_ADDRESS = process.env.NEXT_PUBLIC_STAKING_ADDRESS || "";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// Function selectors (keccak256 first 4 bytes)
const SEL = {
  balanceOf: "0x70a08231", // balanceOf(address)
  approve: "0x095ea7b3", // approve(address,uint256)
  allowance: "0xdd62ed3e", // allowance(address,address)
  stake: "0xa694fc3a", // stake(uint256)
  unstake: "0x2e17de78", // unstake(uint256)
  getStakeInfo: "0x12065fe0", // getStakeInfo(address) — custom, see below
  totalStaked: "0x817b1cd2", // totalStaked()
  totalBurned: "0xd89135cd", // totalBurned()
};

// getStakeInfo(address) selector
const GET_STAKE_INFO_SEL = "0xc3453153"; // bytes4(keccak256("getStakeInfo(address)"))

function padAddress(addr: string): string {
  return addr.slice(2).toLowerCase().padStart(64, "0");
}

function padUint256(value: bigint): string {
  return value.toString(16).padStart(64, "0");
}

const MAX_UINT256 = BigInt(
  "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
);

interface DiscountTier {
  label: string;
  stakeRequired: number;
  discountPercent: number;
  reputationMultiplier: string;
}

const DISCOUNT_TIERS: DiscountTier[] = [
  {
    label: "Bronze",
    stakeRequired: 1000,
    discountPercent: 25,
    reputationMultiplier: "1.25x",
  },
  {
    label: "Silver",
    stakeRequired: 10000,
    discountPercent: 50,
    reputationMultiplier: "1.5x",
  },
  {
    label: "Gold",
    stakeRequired: 100000,
    discountPercent: 75,
    reputationMultiplier: "2x",
  },
];

export function TokenStaking() {
  const { success, error: showError } = useAlertStore();
  const { address, isConnected, connect } = useWalletStore();
  const [stakeAmount, setStakeAmount] = useState("");
  const [unstakeAmount, setUnstakeAmount] = useState("");
  const [isStaking, setIsStaking] = useState(false);
  const [isUnstaking, setIsUnstaking] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const [aionBalance, setAionBalance] = useState("0");
  const [stakedAmount, setStakedAmount] = useState("0");
  const [discount, setDiscount] = useState(0);
  const [reputationBoost, setReputationBoost] = useState(100);
  const [votingPower, setVotingPower] = useState("0");
  const [totalStakedNetwork, setTotalStakedNetwork] = useState("0");
  const [totalBurnedNetwork, setTotalBurnedNetwork] = useState("0");
  const [isLoading, setIsLoading] = useState(true);
  const [needsApproval, setNeedsApproval] = useState(false);

  const getEth = () =>
    typeof window !== "undefined" ? (window as any).ethereum : null;

  // Read AION balance + staking info from chain
  const fetchData = useCallback(async () => {
    if (!address || !TOKEN_ADDRESS || !STAKING_ADDRESS) {
      setIsLoading(false);
      return;
    }
    const eth = getEth();
    if (!eth) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      // 1. AION balance
      const balResult = await eth.request({
        method: "eth_call",
        params: [
          { to: TOKEN_ADDRESS, data: SEL.balanceOf + padAddress(address) },
          "latest",
        ],
      });
      if (balResult && balResult !== "0x") {
        setAionBalance((Number(BigInt(balResult)) / 1e18).toFixed(2));
      }

      // 2. Staking info (amount, startTime, reputationBoost, discount, votingPower)
      const stakeResult = await eth.request({
        method: "eth_call",
        params: [
          {
            to: STAKING_ADDRESS,
            data: GET_STAKE_INFO_SEL + padAddress(address),
          },
          "latest",
        ],
      });
      if (stakeResult && stakeResult.length >= 322) {
        // Decode 5 uint256 values (each 64 hex chars = 32 bytes)
        const hex = stakeResult.slice(2);
        const amount = BigInt("0x" + hex.slice(0, 64));
        const repBoost = BigInt("0x" + hex.slice(128, 192));
        const disc = BigInt("0x" + hex.slice(192, 256));
        const vp = BigInt("0x" + hex.slice(256, 320));

        setStakedAmount((Number(amount) / 1e18).toFixed(2));
        setReputationBoost(Number(repBoost));
        setDiscount(Number(disc));
        setVotingPower((Number(vp) / 1e18).toFixed(2));
      }

      // 3. Total staked
      const tsResult = await eth.request({
        method: "eth_call",
        params: [{ to: STAKING_ADDRESS, data: SEL.totalStaked }, "latest"],
      });
      if (tsResult && tsResult !== "0x") {
        setTotalStakedNetwork((Number(BigInt(tsResult)) / 1e18).toFixed(0));
      }

      // 4. Total burned
      const tbResult = await eth.request({
        method: "eth_call",
        params: [{ to: STAKING_ADDRESS, data: SEL.totalBurned }, "latest"],
      });
      if (tbResult && tbResult !== "0x") {
        setTotalBurnedNetwork((Number(BigInt(tbResult)) / 1e18).toFixed(0));
      }

      // 5. Check allowance
      const allowResult = await eth.request({
        method: "eth_call",
        params: [
          {
            to: TOKEN_ADDRESS,
            data:
              SEL.allowance + padAddress(address) + padAddress(STAKING_ADDRESS),
          },
          "latest",
        ],
      });
      if (allowResult) {
        const allowance = BigInt(allowResult);
        setNeedsApproval(allowance < BigInt("1000000000000000000000000")); // < 1M AION
      }
    } catch {
      // Chain calls failed
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Approve AION spending
  const handleApprove = async () => {
    const eth = getEth();
    if (!eth || !address) return;

    setIsApproving(true);
    try {
      const data =
        SEL.approve + padAddress(STAKING_ADDRESS) + padUint256(MAX_UINT256);
      const txHash = await eth.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: address,
            to: TOKEN_ADDRESS,
            data,
          },
        ],
      });
      success("Approval Sent", "Waiting for confirmation...");

      // Wait for receipt
      let receipt = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        receipt = await eth.request({
          method: "eth_getTransactionReceipt",
          params: [txHash],
        });
        if (receipt) break;
      }

      if (receipt?.status === "0x1") {
        success("Approved", "AION spending approved for staking contract");
        setNeedsApproval(false);
      } else {
        showError("Approval Failed", "Transaction failed");
      }
    } catch (err: any) {
      showError("Approval Failed", err?.message || "User rejected");
    } finally {
      setIsApproving(false);
    }
  };

  // Stake AION
  const handleStake = async () => {
    const eth = getEth();
    if (!eth || !address) return;

    const amt = parseFloat(stakeAmount);
    if (!amt || amt <= 0) {
      showError("Invalid Amount", "Please enter a valid stake amount");
      return;
    }
    if (amt < 100) {
      showError("Minimum 100 AION", "Minimum stake is 100 AION");
      return;
    }

    setIsStaking(true);
    try {
      const amountWei = BigInt(Math.floor(amt * 1e18));
      const data = SEL.stake + padUint256(amountWei);

      const txHash = await eth.request({
        method: "eth_sendTransaction",
        params: [{ from: address, to: STAKING_ADDRESS, data }],
      });
      success("Stake Submitted", "Waiting for confirmation...");

      let receipt = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        receipt = await eth.request({
          method: "eth_getTransactionReceipt",
          params: [txHash],
        });
        if (receipt) break;
      }

      if (receipt?.status === "0x1") {
        success("Staked!", `${stakeAmount} AION staked successfully`);
        setStakeAmount("");
        fetchData();
      } else {
        showError("Stake Failed", "Transaction reverted");
      }
    } catch (err: any) {
      showError("Stake Failed", err?.message || "User rejected");
    } finally {
      setIsStaking(false);
    }
  };

  // Unstake AION
  const handleUnstake = async () => {
    const eth = getEth();
    if (!eth || !address) return;

    const amt = parseFloat(unstakeAmount);
    if (!amt || amt <= 0) {
      showError("Invalid Amount", "Please enter a valid unstake amount");
      return;
    }

    setIsUnstaking(true);
    try {
      const amountWei = BigInt(Math.floor(amt * 1e18));
      const data = SEL.unstake + padUint256(amountWei);

      const txHash = await eth.request({
        method: "eth_sendTransaction",
        params: [{ from: address, to: STAKING_ADDRESS, data }],
      });
      success("Unstake Submitted", "Waiting for confirmation...");

      let receipt = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        receipt = await eth.request({
          method: "eth_getTransactionReceipt",
          params: [txHash],
        });
        if (receipt) break;
      }

      if (receipt?.status === "0x1") {
        success("Unstaked!", `${unstakeAmount} AION unstaked successfully`);
        setUnstakeAmount("");
        fetchData();
      } else {
        showError("Unstake Failed", "Transaction reverted");
      }
    } catch (err: any) {
      showError("Unstake Failed", err?.message || "User rejected");
    } finally {
      setIsUnstaking(false);
    }
  };

  const currentTier = DISCOUNT_TIERS.filter(
    (t) => parseFloat(stakedAmount) >= t.stakeRequired,
  ).pop();

  // Not connected
  if (!isConnected || !address) {
    return (
      <Card>
        <CardBody className="text-center py-12">
          <Lock className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
          <p className="text-sm text-[var(--text-primary)] font-semibold mb-2">
            Connect Wallet to Stake
          </p>
          <p className="text-xs text-[var(--text-dim)] mb-4">
            Connect your wallet to view your AION balance and start staking.
          </p>
          <Button onClick={connect} className="inline-flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            Connect Wallet
          </Button>
        </CardBody>
      </Card>
    );
  }

  // No staking contract configured
  if (!STAKING_ADDRESS) {
    return (
      <Card>
        <CardBody className="text-center py-12">
          <Lock className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
          <p className="text-sm text-[var(--text-primary)] font-semibold mb-2">
            Staking Not Available
          </p>
          <p className="text-xs text-[var(--text-dim)]">
            Staking contract address not configured.
          </p>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Benefits Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Staking Benefits
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <Percent className="h-6 w-6 text-[var(--accent-green)] mb-2" />
              <h3 className="font-semibold text-[var(--text-primary)] mb-1">
                Fee Discounts
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Up to 75% discount on the 5 MON task fee
              </p>
            </div>

            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <Shield className="h-6 w-6 text-[var(--accent-blue)] mb-2" />
              <h3 className="font-semibold text-[var(--text-primary)] mb-1">
                Reputation Boost
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Up to 2x reputation multiplier in consensus voting
              </p>
            </div>

            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <Vote className="h-6 w-6 text-[var(--accent-yellow)] mb-2" />
              <h3 className="font-semibold text-[var(--text-primary)] mb-1">
                Governance
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Voting power in platform governance decisions
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Lock className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-dim)]">Your Stake</span>
            </div>
            <p className="text-xl font-bold text-[var(--text-primary)]">
              {isLoading
                ? "..."
                : `${parseFloat(stakedAmount).toLocaleString()} AION`}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Percent className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-dim)]">
                Fee Discount
              </span>
            </div>
            <p className="text-xl font-bold text-[var(--accent-green)]">
              {discount}%
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-[var(--accent-blue)]" />
              <span className="text-xs text-[var(--text-dim)]">Reputation</span>
            </div>
            <p className="text-xl font-bold text-[var(--text-primary)]">
              {reputationBoost}%
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Flame className="h-4 w-4 text-orange-400" />
              <span className="text-xs text-[var(--text-dim)]">
                Total Burned
              </span>
            </div>
            <p className="text-xl font-bold text-orange-400">
              {parseFloat(totalBurnedNetwork).toLocaleString()} AION
            </p>
          </CardBody>
        </Card>
      </div>

      {/* Approval Banner */}
      {needsApproval && (
        <Card className="border-[var(--accent-yellow)]/50">
          <CardBody>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Approve AION for Staking
                </p>
                <p className="text-xs text-[var(--text-dim)]">
                  You need to approve the staking contract to spend your AION
                  tokens first.
                </p>
              </div>
              <Button onClick={handleApprove} disabled={isApproving}>
                {isApproving ? "Approving..." : "Approve AION"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Staking Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stake Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4" />
              Stake AION
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            <div>
              <label className="block text-xs text-[var(--text-dim)] mb-2">
                Amount to Stake (Balance: {isLoading ? "..." : aionBalance}{" "}
                AION)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={stakeAmount}
                  onChange={(e) => setStakeAmount(e.target.value)}
                  placeholder="Min 100 AION"
                  className="flex-1 px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-green)]"
                />
                <Button
                  onClick={() => setStakeAmount(aionBalance)}
                  variant="secondary"
                  size="sm"
                >
                  MAX
                </Button>
              </div>
            </div>

            <div className="p-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[var(--text-dim)]">Task Fee</span>
                <span className="text-[var(--text-primary)]">5 MON/task</span>
              </div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[var(--text-dim)]">Your Discount</span>
                <span className="text-[var(--accent-green)]">{discount}%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-dim)]">
                  Total Staked (Network)
                </span>
                <span className="text-[var(--text-primary)]">
                  {parseFloat(totalStakedNetwork).toLocaleString()} AION
                </span>
              </div>
            </div>

            <Button
              onClick={handleStake}
              disabled={
                isStaking || needsApproval || parseFloat(aionBalance) === 0
              }
              className="w-full"
            >
              {isStaking
                ? "Staking..."
                : needsApproval
                  ? "Approve First"
                  : "Stake AION"}
            </Button>
          </CardBody>
        </Card>

        {/* Unstake Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4" />
              Unstake AION
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            <div>
              <label className="block text-xs text-[var(--text-dim)] mb-2">
                Amount to Unstake (Staked:{" "}
                {parseFloat(stakedAmount).toLocaleString()} AION)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={unstakeAmount}
                  onChange={(e) => setUnstakeAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="flex-1 px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-green)]"
                />
                <Button
                  onClick={() => setUnstakeAmount(stakedAmount)}
                  variant="secondary"
                  size="sm"
                >
                  MAX
                </Button>
              </div>
            </div>

            <div className="p-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[var(--text-dim)]">Current Tier</span>
                <span className="text-[var(--accent-green)]">
                  {currentTier ? currentTier.label : "None"}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-dim)]">Voting Power</span>
                <span className="text-[var(--text-primary)]">
                  {parseFloat(votingPower).toLocaleString()}
                </span>
              </div>
            </div>

            <Button
              onClick={handleUnstake}
              disabled={isUnstaking || parseFloat(stakedAmount) === 0}
              variant="secondary"
              className="w-full"
            >
              {isUnstaking ? "Unstaking..." : "Unstake AION"}
            </Button>
          </CardBody>
        </Card>
      </div>

      {/* Burn Mechanism */}
      <Card glow>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-400" />
            Burn Mechanism
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[var(--text-dim)] mb-1">
                AION is burned on every consensus task, reducing total supply
                over time.
              </p>
              <p className="text-2xl font-bold text-orange-400">
                {parseFloat(totalBurnedNetwork).toLocaleString()} AION burned
              </p>
              <p className="text-xs text-[var(--text-dim)] mt-1">
                10 AION burned per completed task
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={fetchData}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Discount Tiers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-4 w-4" />
            Fee Discount Tiers
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {DISCOUNT_TIERS.map((tier, index) => {
              const isActive = parseFloat(stakedAmount) >= tier.stakeRequired;

              return (
                <div
                  key={index}
                  className={`p-4 border rounded ${
                    isActive
                      ? "border-[var(--accent-green)] bg-[var(--accent-green-bg)]"
                      : "border-[var(--border-primary)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          isActive
                            ? "bg-[var(--accent-green)]"
                            : "bg-[var(--bg-tertiary)]"
                        }`}
                      >
                        <Percent
                          className={`h-5 w-5 ${isActive ? "text-black" : "text-[var(--text-dim)]"}`}
                        />
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {tier.label} — {tier.discountPercent}% Discount
                        </p>
                        <p className="text-xs text-[var(--text-dim)]">
                          Stake {tier.stakeRequired.toLocaleString()} AION
                          <span className="ml-2 text-[var(--text-secondary)]">
                            Reputation: {tier.reputationMultiplier}
                          </span>
                        </p>
                      </div>
                    </div>
                    {isActive && <Badge variant="success">Active</Badge>}
                  </div>
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
