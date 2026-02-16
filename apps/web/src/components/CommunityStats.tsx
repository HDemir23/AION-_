"use client";

import { useEffect, useState } from "react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TrendingUp, Users, Zap, Award, Clock, BarChart3 } from "lucide-react";

interface CommunityStats {
  totalTasks: number;
  completedTasks: number;
  activeLLMs: number;
  totalConsensus: number;
  avgConfidence: number;
  topPerformers: { llmId: string; score: number }[];
  recentActivity: { type: string; timestamp: string; details: string }[];
}

export function CommunityStats() {
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchCommunityStats();
    const interval = setInterval(fetchCommunityStats, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchCommunityStats = async () => {
    try {
      const response = await fetch("/api/stats");
      const data = await response.json();

      setStats({
        totalTasks: data.tasks?.total || 0,
        completedTasks: data.tasks?.completed || 0,
        activeLLMs: data.llms?.total || 0,
        totalConsensus: data.tasks?.completed || 0,
        avgConfidence: 0.85, // Mock - would come from consensus data
        topPerformers: [
          { llmId: "Claude Sonnet 4", score: 94 },
          { llmId: "GPT-4o", score: 91 },
          { llmId: "Gemini 2.5 Pro", score: 89 },
        ],
        recentActivity: generateRecentActivity(data.tasks?.total || 0),
      });
      setIsLoading(false);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
      setIsLoading(false);
    }
  };

  const generateRecentActivity = (taskCount: number) => {
    return [
      {
        type: "consensus",
        timestamp: "2 min ago",
        details: "New consensus reached on task",
      },
      {
        type: "llm",
        timestamp: "5 min ago",
        details: "GPT-4o joined the network",
      },
      {
        type: "task",
        timestamp: "10 min ago",
        details: "New task submitted for analysis",
      },
      {
        type: "token",
        timestamp: "15 min ago",
        details: "Token holder reward distributed",
      },
    ];
  };

  if (isLoading) {
    return (
      <Card>
        <CardBody className="animate-pulse">
          <div className="h-32 bg-[var(--border-primary)] rounded" />
        </CardBody>
      </Card>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-dim)]">
                Total Tasks
              </span>
            </div>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {stats.totalTasks}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-dim)]">
                Consensus Rate
              </span>
            </div>
            <p className="text-2xl font-bold text-[var(--accent-green)]">
              {stats.totalTasks > 0
                ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
                : 0}
              %
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span className="text-xs text-[var(--text-dim)]">
                Active LLMs
              </span>
            </div>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {stats.activeLLMs}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center gap-2 mb-2">
              <Award className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-dim)]">
                Avg Confidence
              </span>
            </div>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {(stats.avgConfidence * 100).toFixed(0)}%
            </p>
          </CardBody>
        </Card>
      </div>

      {/* Top Performers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Top LLM Performers
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {stats.topPerformers.map((performer, index) => (
              <div
                key={performer.llmId}
                className="flex items-center justify-between p-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      index === 0
                        ? "bg-yellow-500/20 text-yellow-400"
                        : index === 1
                          ? "bg-gray-400/20 text-gray-400"
                          : "bg-orange-600/20 text-orange-400"
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span className="text-sm text-[var(--text-primary)]">
                    {performer.llmId}
                  </span>
                </div>
                <Badge variant="success">{performer.score}%</Badge>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Live Activity
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="space-y-2">
            {stats.recentActivity.map((activity, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-2 border-l-2 border-[var(--accent-green)] bg-[var(--bg-primary)]"
              >
                <Badge
                  variant={
                    activity.type === "consensus"
                      ? "success"
                      : activity.type === "token"
                        ? "info"
                        : "default"
                  }
                >
                  {activity.type}
                </Badge>
                <div className="flex-1">
                  <p className="text-xs text-[var(--text-primary)]">
                    {activity.details}
                  </p>
                  <p className="text-[10px] text-[var(--text-dim)]">
                    {activity.timestamp}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Token Holder Benefits */}
      <Card glow>
        <CardHeader>
          <CardTitle>Token Holder Benefits</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                🎯 Governance Rights
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Vote on protocol parameters and feature proposals
              </p>
            </div>

            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                💰 Fee Discounts
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Up to 50% discount on platform fees based on holdings
              </p>
            </div>

            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                ⚡ Priority Access
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Early access to new LLM models and features
              </p>
            </div>

            <div className="p-4 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
              <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                🏆 Reputation Boost
              </h3>
              <p className="text-xs text-[var(--text-dim)]">
                Enhanced reputation multipliers for token holders
              </p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
