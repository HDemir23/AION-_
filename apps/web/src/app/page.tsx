"use client";

import { useState, useEffect, useMemo, memo } from "react";
import Link from "next/link";
import { List, Brain, Activity, Zap, ArrowRight, Terminal } from "lucide-react";
import { useStatsStore } from "@/lib/store/stats";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TerminalBlock } from "@/components/ui/TerminalBlock";
import { CardSkeleton } from "@/components/ui/Skeleton";

const StatCard = memo(function StatCard({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <Card>
      <CardBody>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
              {title}
            </p>
            <p className={`text-2xl font-bold mt-1 ${accent}`}>{value}</p>
          </div>
          <div
            className={`p-2.5 rounded border border-[var(--border-primary)] bg-[var(--bg-primary)] ${accent}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardBody>
    </Card>
  );
});

const QuickAction = memo(function QuickAction({
  href,
  step,
  title,
  desc,
}: {
  href: string;
  step: string;
  title: string;
  desc: string;
}) {
  return (
    <Link href={href}>
      <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded hover:border-[var(--accent-green)] transition-all group cursor-pointer hover:shadow-[var(--glow-sm)]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[var(--accent-green)] text-xs font-bold">
            {step}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[var(--text-dim)] group-hover:text-[var(--accent-green)] transition-colors" />
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-green)] transition-colors">
          {title}
        </p>
        <p className="text-xs text-[var(--text-dim)] mt-1">{desc}</p>
      </div>
    </Link>
  );
});

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  const { stats, isLoading, fetchStats } = useStatsStore();
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    fetchStats();
    // Fetch health status
    fetch(
      `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/health`,
    )
      .then((res) => res.json())
      .then((data) => setHealth(data))
      .catch(() => setHealth({ status: "error" }));
  }, [fetchStats]);

  const uptimeDisplay = useMemo(() => {
    if (!stats?.uptime) return "N/A";
    return `${(stats.uptime / 3600).toFixed(1)}h`;
  }, [stats?.uptime]);

  const providersDisplay = useMemo(() => {
    if (!stats?.llms.providers.length) return [];
    return stats.llms.providers;
  }, [stats]);

  if (!mounted) return null;

  return (
    <div>
      {/* Header */}
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Dashboard
            </h1>
          </div>
          <Badge variant="success">Monad Mainnet</Badge>
        </div>
      </header>

      <div className="p-4 sm:p-8 space-y-6">
        {/* Terminal Welcome */}
        <TerminalBlock title="system.log">
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">AION v1.0.0</span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">Status:</span>{" "}
              <span className="text-[var(--accent-green)]">OPERATIONAL</span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">Uptime:</span>{" "}
              <span className="text-[var(--text-primary)]">
                {uptimeDisplay}
              </span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">Network:</span>{" "}
              <span className="text-[var(--accent-blue)]">MONAD</span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">Twitter:</span>{" "}
              <a
                href="https://x.com/aion_ai_dev"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-blue)] hover:underline"
              >
                @aion_ai_dev
              </a>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">Token:</span>{" "}
              <a
                href="https://nad.fun/tokens/0xae28ac33804B6bb3b0B86Cebac420ab0E1DE7777"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-blue)] hover:underline"
              >
                nad.fun/tokens/0xae28...
              </a>
            </p>
            <p className="flex items-center gap-1">
              <span className="text-[var(--accent-green)]">&gt;</span>
              <span className="text-[var(--text-dim)]">
                Ready for consensus operations
              </span>
              <span className="animate-blink text-[var(--accent-green)]">
                _
              </span>
            </p>
          </div>
        </TerminalBlock>

        {/* Quick Actions */}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
            Quick Actions
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <QuickAction
              href="/llm"
              step="01"
              title="Connect LLMs"
              desc="Set up your AI providers"
            />
            <QuickAction
              href="/tasks/create"
              step="02"
              title="Create Task"
              desc="Submit content for consensus"
            />
            <QuickAction
              href="/tasks"
              step="03"
              title="Monitor"
              desc="Watch consensus in real-time"
            />
          </div>
        </div>

        {/* Stats */}
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Tasks"
              value={stats?.tasks.total || 0}
              icon={List}
              accent="text-[var(--accent-green)]"
            />
            <StatCard
              title="Completed"
              value={stats?.tasks.completed || 0}
              icon={Zap}
              accent="text-[var(--accent-blue)]"
            />
            <StatCard
              title="In Progress"
              value={stats?.tasks.inProgress || 0}
              icon={Activity}
              accent="text-[var(--accent-yellow)]"
            />
            <StatCard
              title="Active LLMs"
              value={stats?.llms.total || 0}
              icon={Brain}
              accent="text-[var(--accent-purple)]"
            />
          </div>
        )}

        {/* Info Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardBody>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
                System Status
              </p>
              <div className="space-y-2.5">
                {[
                  {
                    label: "Status",
                    value: health?.status === "healthy" ? "Healthy" : "Error",
                    color:
                      health?.status === "healthy"
                        ? "text-[var(--accent-green)]"
                        : "text-[var(--accent-red)]",
                  },
                  {
                    label: "Uptime",
                    value: uptimeDisplay,
                    color: "text-[var(--text-primary)]",
                  },
                  {
                    label: "Updated",
                    value: stats?.timestamp
                      ? new Date(stats.timestamp).toLocaleTimeString()
                      : "N/A",
                    color: "text-[var(--text-primary)]",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between"
                  >
                    <span className="text-xs text-[var(--text-dim)]">
                      {item.label}
                    </span>
                    <span className={`text-xs font-medium ${item.color}`}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
                LLM Providers
              </p>
              <div className="space-y-2.5">
                {providersDisplay.length > 0 ? (
                  providersDisplay.map((p) => (
                    <div key={p} className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-primary)]">
                        {p}
                      </span>
                      <Badge variant="success">ONLINE</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--text-dim)]">
                    No providers connected
                  </p>
                )}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
