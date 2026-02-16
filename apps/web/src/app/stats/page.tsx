'use client';

import { useState, useEffect, useMemo, memo } from 'react';
import { Terminal, BarChart3, CheckCircle2, Clock, Activity } from 'lucide-react';
import { getStats } from '@/lib/api/client';
import type { SystemStats } from '@/lib/store/stats';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
} from 'recharts';

const CHART_COLORS = ['#00ff41', '#00aaff', '#aa55ff', '#ffaa00', '#ff4444'];

const StatCard = memo(function StatCard({ title, value, icon: Icon, accent }: {
  title: string; value: string | number; icon: React.ComponentType<{ className?: string }>; accent: string;
}) {
  return (
    <Card>
      <CardBody>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)]">{title}</p>
            <p className={`text-2xl font-bold mt-1 ${accent}`}>{value}</p>
          </div>
          <div className={`p-2 rounded border border-[var(--border-primary)] bg-[var(--bg-primary)] ${accent}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardBody>
    </Card>
  );
});

const PeriodButton = memo(function PeriodButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick}
      className={`px-3 py-1.5 rounded border text-xs font-mono transition-all ${
        active ? 'bg-[var(--accent-green-bg)] border-[var(--accent-green)] text-[var(--accent-green)]' : 'border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-secondary)]'
      }`}>{label}</button>
  );
});

const tooltipStyle = {
  contentStyle: { backgroundColor: '#111111', border: '1px solid #1e1e1e', borderRadius: '4px', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px', color: '#a0a0a0' },
};

export default function StatsPage() {
  const [mounted, setMounted] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('7d');

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await getStats();
      setStats(data);
    } catch (error) {
      // Stats fetch failed silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchStats();
  }, []);

  // Format chart data from real stats
  const taskData = useMemo(() => {
    if (!stats?.tasks?.dailyDistribution) return [];
    return stats.tasks.dailyDistribution;
  }, [stats]);

  const successData = useMemo(() => {
    if (!stats?.tasks?.weeklySuccessRate) return [];
    return stats.tasks.weeklySuccessRate;
  }, [stats]);

  const pieData = useMemo(() => {
    if (!stats) return [];
    const dist = stats.tasks?.phaseDistribution || {};
    return [
      { name: 'Created', value: dist.created || 0 },
      { name: 'Analysis', value: dist.analysis || 0 },
      { name: 'Debate', value: dist.debate || 0 },
      { name: 'Voting', value: dist.voting || 0 },
      { name: 'Done', value: dist.completed || 0 },
    ].filter(d => d.value > 0);
  }, [stats]);

  if (!mounted) return null;

  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Statistics</h1>
          </div>
          <div className="flex gap-1.5">
            {(['7d', '30d', '90d'] as const).map(p => (
              <PeriodButton key={p} active={period === p} onClick={() => { setPeriod(p); fetchStats(); }} label={p} />
            ))}
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8 space-y-6">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[...Array(4)].map((_,i) => <CardSkeleton key={i} />)}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Total Tasks" value={stats?.tasks?.total || 0} icon={BarChart3} accent="text-[var(--accent-green)]" />
              <StatCard title="Success Rate" value={`${stats?.tasks?.successRate || 0}%`} icon={CheckCircle2} accent="text-[var(--accent-blue)]" />
              <StatCard title="Avg Time" value={`${stats?.tasks?.avgTimeMinutes || 0}m`} icon={Clock} accent="text-[var(--accent-yellow)]" />
              <StatCard title="Active LLMs" value={stats?.llms?.total || 0} icon={Activity} accent="text-[var(--accent-purple)]" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle>Tasks Created</CardTitle></CardHeader>
                <CardBody>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={taskData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                      <XAxis dataKey="name" tick={{ fill: '#4a4a4a', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <YAxis tick={{ fill: '#4a4a4a', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="tasks" fill="#00ff41" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardBody>
              </Card>

              <Card>
                <CardHeader><CardTitle>Consensus Success Rate</CardTitle></CardHeader>
                <CardBody>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={successData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                      <XAxis dataKey="name" tick={{ fill: '#4a4a4a', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <YAxis tick={{ fill: '#4a4a4a', fontSize: 10, fontFamily: 'JetBrains Mono' }} domain={[0, 100]} />
                      <Tooltip {...tooltipStyle} />
                      <Line type="monotone" dataKey="success" stroke="#00aaff" strokeWidth={2} dot={{ fill: '#00aaff', r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardBody>
              </Card>

              <Card>
                <CardHeader><CardTitle>Phase Distribution</CardTitle></CardHeader>
                <CardBody>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                        label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={{ stroke: '#4a4a4a' }}>
                        {pieData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardBody>
              </Card>

              <Card>
                <CardHeader><CardTitle>Available LLMs</CardTitle></CardHeader>
                <CardBody>
                  <div className="space-y-3">
                    {stats?.llms?.models?.map((llm: any) => (
                      <div key={llm.id} className="flex items-center justify-between">
                        <Badge variant="info">{llm.name}</Badge>
                        <Badge variant="default">{llm.provider}</Badge>
                      </div>
                    )) || <p className="text-xs text-[var(--text-dim)]">No LLMs available</p>}
                  </div>
                </CardBody>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
