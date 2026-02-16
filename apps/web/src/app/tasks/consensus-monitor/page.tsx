'use client';

import { useState, useEffect, useCallback, useMemo, memo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Clock, MessageSquare, Terminal, Brain } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useTasksStore } from '@/lib/store/tasks';
import { getTasks } from '@/lib/api/client';
import { formatConfidence, formatTimestamp, asciiProgress } from '@/lib/utils';
import { useWebSocket } from '@/lib/hooks/useWebSocket';

const PhaseRow = memo(function PhaseRow({ name, status, progress, count }: {
  name: string; status: 'completed' | 'in_progress' | 'pending'; progress: number; count: string;
}) {
  return (
    <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {status === 'completed' && <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)]" />}
          {status === 'in_progress' && <div className="h-4 w-4 rounded-full border-2 border-[var(--accent-yellow)] border-t-transparent animate-spin" />}
          {status === 'pending' && <Clock className="h-4 w-4 text-[var(--text-dim)]" />}
          <span className="text-xs font-semibold text-[var(--text-primary)]">{name}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[var(--text-dim)]">{count}</span>
          <Badge variant={status === 'completed' ? 'success' : status === 'in_progress' ? 'warning' : 'default'}>
            {status === 'in_progress' ? 'ACTIVE' : status.toUpperCase()}
          </Badge>
        </div>
      </div>
      <div className="font-mono text-[10px] text-[var(--accent-green)]">
        {asciiProgress(progress, 30)}
      </div>
    </div>
  );
});

export default function ConsensusMonitorPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-[var(--text-dim)]">&gt; Loading monitor..._</div>}>
      <ConsensusMonitorContent />
    </Suspense>
  );
}

function ConsensusMonitorContent() {
  const searchParams = useSearchParams();
  const taskId = searchParams.get('taskId');
  const [mounted, setMounted] = useState(false);
  const { isConnected } = useWebSocket();
  const { tasks, setTasks, getTaskById, getAnalysesByTaskId, getVotesByTaskId, getDebateMessagesByTaskId, getConsensusByTaskId } = useTasksStore();

  const fetchTasks = useCallback(async () => {
    try { const data = await getTasks(); setTasks(data.tasks || []); } catch { /* store may have data */ }
  }, [setTasks]);

  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect -- SSR hydration guard
    fetchTasks();
  }, [fetchTasks]);

  const task = useMemo(() => taskId ? getTaskById(taskId) : undefined, [taskId, getTaskById]);
  const analyses = useMemo(() => taskId ? getAnalysesByTaskId(taskId) : [], [taskId, getAnalysesByTaskId]);
  const votes = useMemo(() => taskId ? getVotesByTaskId(taskId) : [], [taskId, getVotesByTaskId]);
  const debateMessages = useMemo(() => taskId ? getDebateMessagesByTaskId(taskId) : [], [taskId, getDebateMessagesByTaskId]);
  const consensus = useMemo(() => taskId ? getConsensusByTaskId(taskId) : undefined, [taskId, getConsensusByTaskId]);

  if (!mounted) return null;

  // No taskId: task selector
  if (!taskId) {
    const activeTasks = tasks.filter(t => t.status === 'in_progress' || t.status === 'pending');
    return (
      <div>
        <header className="sticky top-0 z-40 h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
          <div className="flex items-center h-full gap-3 pl-10 lg:pl-0">
            <Link href="/tasks" className="text-[var(--text-dim)] hover:text-[var(--accent-green)]"><ArrowLeft className="h-4 w-4" /></Link>
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Consensus Monitor</h1>
          </div>
        </header>
        <div className="p-4 sm:p-8">
          <p className="text-xs text-[var(--text-dim)] mb-4">&gt; Select a task to monitor:</p>
          {activeTasks.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-xs text-[var(--text-dim)] mb-3">&gt; No active tasks_</p>
              <Link href="/tasks/create" className="text-xs text-[var(--accent-green)] hover:underline">[CREATE_TASK]</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeTasks.map(t => (
                <Link key={t.id} href={`/tasks/consensus-monitor?taskId=${t.id}`}>
                  <Card className="cursor-pointer">
                    <CardBody className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">{t.title}</span>
                        <Badge variant={t.status === 'in_progress' ? 'active' : 'default'}>{t.phase}</Badge>
                      </div>
                      <p className="text-[10px] text-[var(--text-dim)] line-clamp-1">{t.description}</p>
                    </CardBody>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="p-8 text-center">
        <p className="text-xs text-[var(--accent-red)]">&gt; Task not found_</p>
      </div>
    );
  }

  const totalLLMs = task.assignedLLMs.length;
  const phaseOrder = ['analysis', 'debate', 'voting', 'completed'];
  const currentIdx = phaseOrder.indexOf(task.phase);

  const phases = [
    { name: 'Analysis', key: 'analysis', progress: totalLLMs > 0 ? Math.round((analyses.length / totalLLMs) * 100) : 0, count: `${analyses.length}/${totalLLMs}` },
    { name: 'Debate', key: 'debate', progress: debateMessages.length > 0 ? Math.min(100, Math.round((debateMessages.length / (totalLLMs * 2)) * 100)) : 0, count: `${debateMessages.length} msgs` },
    { name: 'Voting', key: 'voting', progress: totalLLMs > 0 ? Math.round((votes.length / totalLLMs) * 100) : 0, count: `${votes.length}/${totalLLMs}` },
    { name: 'Consensus', key: 'completed', progress: consensus ? 100 : 0, count: consensus ? 'Done' : '...' },
  ];

  const getStatus = (key: string): 'completed' | 'in_progress' | 'pending' => {
    const idx = phaseOrder.indexOf(key);
    if (idx < currentIdx) return 'completed';
    if (idx === currentIdx) return 'in_progress';
    return 'pending';
  };

  return (
    <div>
      <header className="sticky top-0 z-40 h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-3 pl-10 lg:pl-0">
            <Link href="/tasks/consensus-monitor" className="text-[var(--text-dim)] hover:text-[var(--accent-green)]"><ArrowLeft className="h-4 w-4" /></Link>
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <div>
              <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Monitor</h1>
              <p className="text-[10px] text-[var(--text-dim)]">{task.title}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${isConnected ? 'bg-[var(--accent-green)]' : 'bg-[var(--accent-red)]'}`} />
            {!consensus && <div className="h-2 w-2 bg-[var(--accent-yellow)] rounded-full animate-pulse shadow-[0_0_6px_var(--accent-yellow)]" />}
            <span className="text-[10px] text-[var(--text-dim)] uppercase">{consensus ? 'COMPLETE' : 'LIVE'}</span>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8 space-y-6">
        {/* Phases */}
        <div className="space-y-2">
          {phases.map(p => <PhaseRow key={p.key} name={p.name} status={getStatus(p.key)} progress={p.progress} count={p.count} />)}
        </div>

        {/* Analyses */}
        {analyses.length > 0 && (
          <div>
            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-3">Analyses ({analyses.length})</p>
            <div className="space-y-2">
              {analyses.map(a => (
                <div key={`${a.taskId}-${a.llmId}`} className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Brain className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                      <span className="text-xs font-bold text-[var(--accent-blue)]">{a.llmId}</span>
                    </div>
                    <Badge variant="info">{formatConfidence(a.confidence)}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{a.reasoning}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Debate */}
        {debateMessages.length > 0 && (
          <div>
            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-3">Debate ({debateMessages.length})</p>
            <div className="space-y-2">
              {debateMessages.map((msg, i) => (
                <div key={`${msg.taskId}-${msg.llmId}-${msg.round}-${i}`} className="flex gap-2">
                  <div className="w-0.5 flex-shrink-0 rounded bg-[var(--accent-yellow)]" />
                  <div className="flex-1 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <MessageSquare className="h-3 w-3 text-[var(--accent-yellow)]" />
                      <span className="text-xs font-bold text-[var(--accent-yellow)]">{msg.llmId}</span>
                      <Badge variant="warning">R{msg.round}</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{msg.content}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Votes */}
        {votes.length > 0 && (
          <div>
            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-3">Votes ({votes.length})</p>
            <div className="space-y-2">
              {votes.map(v => (
                <div key={`${v.taskId}-${v.llmId}`} className="flex items-center gap-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)] flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{v.llmId}</span>
                    <p className="text-[10px] text-[var(--text-dim)] truncate">{v.reasoning}</p>
                  </div>
                  <span className="text-xs font-bold text-[var(--accent-green)]">{formatConfidence(v.confidence)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Consensus */}
        {consensus && (
          <Card glow>
            <CardBody>
              <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-3">&gt; CONSENSUS REACHED</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-[10px] text-[var(--text-dim)]">Decision</p>
                  <p className="text-sm font-bold text-[var(--accent-green)]">{String(consensus.finalDecision)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)]">Confidence</p>
                  <p className="text-sm font-bold text-[var(--accent-blue)]">{formatConfidence(consensus.confidence)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)]">Agreement</p>
                  <p className="text-sm font-bold text-[var(--accent-green)]">{formatConfidence(consensus.agreementLevel)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)]">Reached</p>
                  <p className="text-xs text-[var(--text-primary)]">{formatTimestamp(consensus.reachedAt)}</p>
                </div>
              </div>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
