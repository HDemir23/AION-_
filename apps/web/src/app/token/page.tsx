"use client";

import { useEffect, useState } from "react";
import { useTokenStore } from "@/lib/store/token";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  Activity,
  BarChart3,
  Flame,
  CheckCircle2,
  Zap,
  Terminal,
  ExternalLink,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const TOKEN_ADDRESS = process.env.NEXT_PUBLIC_TOKEN_ADDRESS || "";

interface PlatformTokenStats {
  totalTasksCompleted: number;
  totalTokensBurned: number;
  totalConsensusReached: number;
  avgConfidence: number;
  tokensPerTask: number;
  tokenAddress: string | null;
}

export default function TokenPage() {
  const {
    token,
    priceHistory,
    swapHistory,
    isLoading,
    error,
    fetchTokenData,
    fetchPriceHistory,
    fetchSwapHistory,
  } = useTokenStore();
  const [platformStats, setPlatformStats] = useState<PlatformTokenStats | null>(
    null,
  );
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (TOKEN_ADDRESS) {
      fetchTokenData(TOKEN_ADDRESS);
      fetchPriceHistory(TOKEN_ADDRESS);
      fetchSwapHistory(TOKEN_ADDRESS);
    }

    fetch(`${API_URL}/api/stats`)
      .then((r) => r.json())
      .then((data) => {
        if (data.token) setPlatformStats(data.token);
      })
      .catch(() => {});
  }, [fetchTokenData, fetchPriceHistory, fetchSwapHistory]);

  if (!mounted) return null;

  const safeNum = (v: any, fallback = 0) => {
    const n = typeof v === "string" ? parseFloat(v) : Number(v);
    return isNaN(n) || !isFinite(n) ? fallback : n;
  };

  const priceChange =
    priceHistory.length >= 2 && safeNum(priceHistory[0].open) > 0
      ? (
          ((safeNum(priceHistory[priceHistory.length - 1].close) -
            safeNum(priceHistory[0].open)) /
            safeNum(priceHistory[0].open)) *
          100
        ).toFixed(2)
      : "0.00";

  const isPositive = parseFloat(priceChange) >= 0;

  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              AION Token
            </h1>
          </div>
          {TOKEN_ADDRESS && (
            <a
              href={`https://nad.fun/tokens/${TOKEN_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-[var(--accent-green)] hover:underline"
            >
              nad.fun <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      <div className="p-4 sm:p-8">
        {/* Platform Stats */}
        <Card className="mb-6 border-[var(--accent-green)]/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[var(--accent-green)]" />
              Platform Stats
              <Badge variant="info">Agent+Token</Badge>
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <CheckCircle2 className="h-3 w-3 text-[var(--accent-green)]" />
                  <span className="text-[10px] text-[var(--text-dim)] uppercase">
                    Tasks Completed
                  </span>
                </div>
                <p className="text-lg font-bold text-[var(--text-primary)]">
                  {platformStats?.totalTasksCompleted ?? 0}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <Flame className="h-3 w-3 text-orange-400" />
                  <span className="text-[10px] text-[var(--text-dim)] uppercase">
                    AION Burned
                  </span>
                </div>
                <p className="text-lg font-bold text-orange-400">
                  {platformStats?.totalTokensBurned ?? 0}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <Activity className="h-3 w-3 text-[var(--text-dim)]" />
                  <span className="text-[10px] text-[var(--text-dim)] uppercase">
                    Consensus Rate
                  </span>
                </div>
                <p className="text-lg font-bold text-[var(--text-primary)]">
                  {platformStats?.totalConsensusReached
                    ? `${(platformStats.avgConfidence * 100).toFixed(0)}%`
                    : "N/A"}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <DollarSign className="h-3 w-3 text-[var(--text-dim)]" />
                  <span className="text-[10px] text-[var(--text-dim)] uppercase">
                    Usage Fee
                  </span>
                </div>
                <p className="text-lg font-bold text-[var(--text-primary)]">
                  5 MON
                </p>
              </div>
            </div>
            {TOKEN_ADDRESS && (
              <p className="text-[10px] text-[var(--text-dim)] mt-3 font-mono">
                Token: {TOKEN_ADDRESS}
              </p>
            )}
          </CardBody>
        </Card>

        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-48 bg-[var(--border-primary)] rounded" />
            <div className="h-64 bg-[var(--border-primary)] rounded" />
          </div>
        ) : !token || !TOKEN_ADDRESS ? (
          <Card>
            <CardBody className="text-center py-12">
              <img
                src="/aion-icon.png"
                alt="AION"
                className="h-16 w-16 mx-auto mb-4 opacity-50"
              />
              <p className="text-sm text-[var(--text-primary)] font-semibold">
                AION Token
              </p>
              <p className="text-xs text-[var(--text-dim)] mt-2">
                {TOKEN_ADDRESS
                  ? "Loading token data from nad.fun..."
                  : "Token address not configured"}
              </p>
              {TOKEN_ADDRESS && error && (
                <p className="text-xs text-[var(--accent-red)] mt-2">{error}</p>
              )}
            </CardBody>
          </Card>
        ) : (
          <>
            {/* Token Header */}
            <div className="mb-6">
              <div className="flex items-center gap-4 mb-4">
                {token.imageUri && (
                  <img
                    src={token.imageUri}
                    alt={token.name}
                    className="w-14 h-14 rounded-full"
                  />
                )}
                <div>
                  <h2 className="text-xl font-bold text-[var(--text-primary)]">
                    {token.name}
                  </h2>
                  <p className="text-xs text-[var(--text-dim)]">
                    ${token.symbol}
                  </p>
                </div>
                <Badge variant={token.isGraduated ? "success" : "warning"}>
                  {token.isGraduated ? "Graduated" : "Bonding Curve"}
                </Badge>
              </div>

              {!token.isGraduated && token.progress > 0 && (
                <div className="w-full bg-[var(--border-primary)] rounded-full h-2 mb-2 overflow-hidden">
                  <div
                    className="bg-[var(--accent-green)] h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(token.progress, 100)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              <Card>
                <CardBody>
                  <div className="flex items-center gap-1.5 mb-1">
                    <DollarSign className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                    <span className="text-[10px] text-[var(--text-dim)] uppercase">
                      Price
                    </span>
                  </div>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    ${safeNum(token.price).toFixed(8)}
                  </p>
                </CardBody>
              </Card>

              <Card>
                <CardBody>
                  <div className="flex items-center gap-1.5 mb-1">
                    {isPositive ? (
                      <TrendingUp className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                    )}
                    <span className="text-[10px] text-[var(--text-dim)] uppercase">
                      24h Change
                    </span>
                  </div>
                  <p
                    className={`text-lg font-bold ${isPositive ? "text-[var(--accent-green)]" : "text-[var(--accent-red)]"}`}
                  >
                    {isPositive ? "+" : ""}
                    {priceChange}%
                  </p>
                </CardBody>
              </Card>

              <Card>
                <CardBody>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Activity className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                    <span className="text-[10px] text-[var(--text-dim)] uppercase">
                      Market Cap
                    </span>
                  </div>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    ${safeNum(token.marketCap).toLocaleString()}
                  </p>
                </CardBody>
              </Card>

              <Card>
                <CardBody>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Users className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                    <span className="text-[10px] text-[var(--text-dim)] uppercase">
                      Holders
                    </span>
                  </div>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    {(token.holderCount ?? 0).toLocaleString()}
                  </p>
                </CardBody>
              </Card>
            </div>

            {/* Chart */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-3.5 w-3.5" /> Price Chart
                </CardTitle>
              </CardHeader>
              <CardBody>
                {priceHistory.length > 0 ? (
                  <div className="h-48 flex items-end gap-0.5">
                    {priceHistory.slice(-50).map((point, i) => {
                      const maxHigh = Math.max(
                        ...priceHistory.slice(-50).map((p) => safeNum(p.high)),
                      );
                      const height =
                        maxHigh > 0
                          ? (safeNum(point.close) / maxHigh) * 100
                          : 0;
                      const isUp = safeNum(point.close) >= safeNum(point.open);
                      return (
                        <div
                          key={i}
                          className={`flex-1 ${isUp ? "bg-[var(--accent-green)]" : "bg-[var(--accent-red)]"} rounded-t transition-all hover:opacity-80`}
                          style={{ height: `${Math.max(safeNum(height), 1)}%` }}
                          title={`$${safeNum(point.close).toFixed(8)}`}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-48 flex flex-col items-center justify-center gap-3">
                    <BarChart3 className="h-8 w-8 text-[var(--text-dim)] opacity-40" />
                    <p className="text-xs text-[var(--text-dim)]">No price history available yet</p>
                    {TOKEN_ADDRESS && (
                      <a
                        href={`https://nad.fun/token/${TOKEN_ADDRESS}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[var(--accent-green)] hover:underline flex items-center gap-1"
                      >
                        View on nad.fun <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Recent Trades */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5" /> Recent Trades
                </CardTitle>
              </CardHeader>
              <CardBody>
                {swapHistory.length > 0 ? (
                  <div className="space-y-2">
                    {swapHistory.slice(0, 10).map((swap, index) => (
                      <div
                        key={swap.id || swap.transactionHash || index}
                        className="flex items-center justify-between p-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded"
                      >
                        <div className="flex items-center gap-3">
                          <Badge
                            variant={swap.type === "BUY" ? "success" : "danger"}
                          >
                            {swap.type}
                          </Badge>
                          <div>
                            <p className="text-xs text-[var(--text-primary)]">
                              {safeNum(swap.tokenAmount).toFixed(2)}{" "}
                              {token.symbol}
                            </p>
                            <p className="text-[10px] text-[var(--text-dim)]">
                              {(swap.account || "").slice(0, 6)}...
                              {(swap.account || "").slice(-4)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-[var(--text-primary)]">
                            ${safeNum(swap.amount).toFixed(4)}
                          </p>
                          <p className="text-[10px] text-[var(--text-dim)]">
                            {new Date(
                              swap.timestamp * 1000,
                            ).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 flex flex-col items-center justify-center gap-3">
                    <Activity className="h-8 w-8 text-[var(--text-dim)] opacity-40" />
                    <p className="text-xs text-[var(--text-dim)]">No recent trades</p>
                    {TOKEN_ADDRESS && (
                      <a
                        href={`https://nad.fun/token/${TOKEN_ADDRESS}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[var(--accent-green)] hover:underline flex items-center gap-1"
                      >
                        View on nad.fun <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
