"use client";

import { useState, useEffect, useCallback, useMemo, useRef, memo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Brain,
  MessageSquare,
  Terminal,
  CheckCircle2,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { getTask } from "@/lib/api/client";
import {
  getPhaseTag,
  getStatusTag,
  getPhaseColor,
  getStatusColor,
  formatConfidence,
  formatTimestamp,
  asciiProgress,
} from "@/lib/utils";
import {
  useTasksStore,
  type Analysis,
  type Vote,
  type DebateMessage,
} from "@/lib/store/tasks";
import { Badge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

const TabButton = memo(function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 text-xs font-mono font-medium border-b-2 transition-all ${
        active
          ? "border-[var(--accent-green)] text-[var(--accent-green)]"
          : "border-transparent text-[var(--text-dim)] hover:text-[var(--text-secondary)]"
      }`}
    >
      {label}
      {count !== undefined && count > 0 && (
        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-tertiary)] border border-[var(--border-primary)]">
          {count}
        </span>
      )}
    </button>
  );
});

const AnalysisCard = memo(function AnalysisCard({
  analysis,
}: {
  analysis: Analysis;
}) {
  return (
    <Card>
      <CardBody>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Brain className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
            <span className="text-xs font-bold text-[var(--accent-blue)]">
              {analysis.llmId}
            </span>
          </div>
          <Badge variant="info">{formatConfidence(analysis.confidence)}</Badge>
        </div>
        <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3 mb-3">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {analysis.reasoning}
          </p>
        </div>
        <span className="text-[10px] text-[var(--text-dim)]">
          {formatTimestamp(analysis.submittedAt)}
        </span>
      </CardBody>
    </Card>
  );
});

const DebateCard = memo(function DebateCard({
  message,
}: {
  message: DebateMessage;
}) {
  return (
    <div className="flex gap-3 animate-fade-in-up">
      <div className="flex-shrink-0 w-1 rounded bg-[var(--accent-yellow)]" />
      <div className="flex-1 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-3 w-3 text-[var(--accent-yellow)]" />
            <span className="text-xs font-bold text-[var(--accent-yellow)]">
              {message.llmId}
            </span>
          </div>
          <Badge variant="warning">R{message.round}</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {message.content}
        </p>
        {message.referencedLlms.length > 0 && (
          <div className="flex gap-1 mt-2">
            <span className="text-[10px] text-[var(--text-dim)]">@</span>
            {message.referencedLlms.map((llm, i) => (
              <span key={i} className="text-[10px] text-[var(--accent-yellow)]">
                {llm}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

const VoteCard = memo(function VoteCard({ vote }: { vote: Vote }) {
  return (
    <div className="flex items-center gap-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
      <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)] flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {vote.llmId}
          </span>
          <Badge variant="success">{vote.decision}</Badge>
        </div>
        <p className="text-[10px] text-[var(--text-dim)] truncate">
          {vote.reasoning}
        </p>
      </div>
      <span className="text-xs text-[var(--accent-green)] font-bold flex-shrink-0">
        {formatConfidence(vote.confidence)}
      </span>
    </div>
  );
});

export default function TaskDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [taskId, setTaskId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<
    "overview" | "analysis" | "debate" | "voting" | "consensus"
  >("overview");
  const debateEndRef = useRef<HTMLDivElement>(null);
  const {
    getTaskById,
    getAnalysesByTaskId,
    getVotesByTaskId,
    getDebateMessagesByTaskId,
    getConsensusByTaskId,
    addTask,
    setAnalyses,
    setVotes,
    setDebateMessages,
    setConsensus,
  } = useTasksStore();

  useEffect(() => {
    params.then((p) => setTaskId(p.id));
  }, [params]);

  const task = useMemo(
    () => (taskId ? getTaskById(taskId) : undefined),
    [taskId, getTaskById],
  );
  const analyses = useMemo(
    () => (taskId ? getAnalysesByTaskId(taskId) : []),
    [taskId, getAnalysesByTaskId],
  );
  const votes = useMemo(
    () => (taskId ? getVotesByTaskId(taskId) : []),
    [taskId, getVotesByTaskId],
  );
  const debateMessages = useMemo(
    () => (taskId ? getDebateMessagesByTaskId(taskId) : []),
    [taskId, getDebateMessagesByTaskId],
  );
  const consensus = useMemo(
    () => (taskId ? getConsensusByTaskId(taskId) : undefined),
    [taskId, getConsensusByTaskId],
  );

  const fetchTask = useCallback(
    async (isRefresh = false) => {
      if (!taskId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const response = await getTask(taskId);

        if (response.task) {
          addTask(response.task);
        }

        if (response.analyses && Array.isArray(response.analyses)) {
          setAnalyses(taskId, response.analyses);
        }

        if (response.votes && Array.isArray(response.votes)) {
          setVotes(taskId, response.votes);
        }

        if (response.debateMessages && Array.isArray(response.debateMessages)) {
          setDebateMessages(taskId, response.debateMessages);
        }

        if (response.consensus) {
          setConsensus(taskId, response.consensus);
        }
      } catch {
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [taskId, addTask, setAnalyses, setVotes, setDebateMessages, setConsensus],
  );

  const handleRefresh = useCallback(() => {
    fetchTask(true);
  }, [fetchTask]);

  useEffect(() => {
    setMounted(true);
    if (taskId) fetchTask();
  }, [taskId, fetchTask]);

  useEffect(() => {
    if (!task || task.status === "completed" || task.status === "failed")
      return;
    const interval = setInterval(() => {
      fetchTask(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [task, fetchTask]);

  // Auto-switch to active phase tab
  useEffect(() => {
    if (!task) return;
    if (task.phase === "debate" && activeTab !== "debate") {
      setActiveTab("debate");
    } else if (task.phase === "voting" && activeTab === "debate") {
      setActiveTab("voting");
    } else if (task.phase === "completed" && activeTab === "voting") {
      setActiveTab("consensus");
    }
  }, [task?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll debate to latest message
  useEffect(() => {
    if (activeTab === "debate" && debateMessages.length > 0) {
      debateEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [debateMessages.length, activeTab]);

  if (!mounted || !taskId) return null;

  if (loading && !task) {
    return (
      <div className="flex items-center justify-center py-24">
        <p className="text-xs text-[var(--text-dim)]">&gt; Loading task..._</p>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex items-center justify-center py-24">
        <p className="text-xs text-[var(--accent-red)]">
          &gt; ERROR: Task not found_
        </p>
      </div>
    );
  }

  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-3 pl-10 lg:pl-0">
            <Link
              href="/tasks"
              className="text-[var(--text-dim)] hover:text-[var(--accent-green)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] truncate max-w-xs sm:max-w-md">
              {task.title}
            </h1>
            {task.status === "in_progress" && (
              <div className="h-2 w-2 bg-[var(--accent-green)] rounded-full animate-pulse shadow-[0_0_6px_var(--accent-green)]" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="xs"
              onClick={handleRefresh}
              disabled={refreshing}
              className="text-[var(--text-dim)] hover:text-[var(--accent-green)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </Button>
            <span
              className={`text-xs font-mono font-bold ${getPhaseColor(task.phase)}`}
            >
              {getPhaseTag(task.phase)}
            </span>
            <span
              className={`text-xs font-mono font-bold ${getStatusColor(task.status)}`}
            >
              {getStatusTag(task.status)}
            </span>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8">
        {/* Description */}
        <Card className="mb-6">
          <CardBody>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {task.description}
            </p>
            {task.criteria?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {task.criteria.map((c, i) => (
                  <Badge key={i} variant="info">
                    {c}
                  </Badge>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Tabs */}
        <div className="border-b border-[var(--border-primary)] mb-6 flex flex-wrap gap-0">
          <TabButton
            active={activeTab === "overview"}
            onClick={() => setActiveTab("overview")}
            label="Overview"
          />
          <TabButton
            active={activeTab === "analysis"}
            onClick={() => setActiveTab("analysis")}
            label="Analysis"
            count={analyses.length}
          />
          <TabButton
            active={activeTab === "debate"}
            onClick={() => setActiveTab("debate")}
            label="Debate"
            count={debateMessages.length}
          />
          <TabButton
            active={activeTab === "voting"}
            onClick={() => setActiveTab("voting")}
            label="Voting"
            count={votes.length}
          />
          <TabButton
            active={activeTab === "consensus"}
            onClick={() => setActiveTab("consensus")}
            label="Consensus"
          />
        </div>

        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Task Info</CardTitle>
              </CardHeader>
              <CardBody>
                <div className="space-y-2.5 text-xs">
                  {[
                    {
                      label: "Created",
                      value: formatTimestamp(task.createdAt),
                    },
                    {
                      label: "Deadline",
                      value: formatTimestamp(task.deadline),
                    },
                    {
                      label: "LLMs",
                      value: `${task.assignedLLMs?.length || 0} assigned`,
                    },
                    { label: "Phase", value: task.phase },
                  ].map((item) => (
                    <div key={item.label} className="flex justify-between">
                      <span className="text-[var(--text-dim)]">
                        {item.label}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Progress</CardTitle>
              </CardHeader>
              <CardBody>
                <div className="space-y-2.5 text-xs font-mono">
                  <div>
                    <span className="text-[var(--text-dim)]">Analyses: </span>
                    <span className="text-[var(--accent-blue)]">
                      {asciiProgress(
                        (task.assignedLLMs?.length || 0) > 0
                          ? Math.round(
                              (analyses.length / task.assignedLLMs.length) *
                                100,
                            )
                          : 0,
                        15,
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-dim)]">Debates: </span>
                    <span className="text-[var(--accent-yellow)]">
                      {debateMessages.length} messages
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-dim)]">Votes: </span>
                    <span className="text-[var(--accent-purple)]">
                      {asciiProgress(
                        (task.assignedLLMs?.length || 0) > 0
                          ? Math.round(
                              (votes.length / task.assignedLLMs.length) * 100,
                            )
                          : 0,
                        15,
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-dim)]">Status: </span>
                    <span
                      className={
                        consensus
                          ? "text-[var(--accent-green)]"
                          : "text-[var(--accent-yellow)]"
                      }
                    >
                      {consensus ? "[CONSENSUS_REACHED]" : "[IN_PROGRESS]"}
                    </span>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        )}

        {activeTab === "analysis" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {analyses.length === 0 ? (
              <p className="text-xs text-[var(--text-dim)] col-span-2">
                &gt; Waiting for analyses..._
              </p>
            ) : (
              analyses.map((a) => (
                <AnalysisCard key={`${a.taskId}-${a.llmId}`} analysis={a} />
              ))
            )}
          </div>
        )}

        {activeTab === "debate" && (
          <div className="space-y-3 max-w-2xl">
            {task.phase === "debate" && (
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 bg-[var(--accent-yellow)] rounded-full animate-pulse shadow-[0_0_6px_var(--accent-yellow)]" />
                <span className="text-xs font-mono text-[var(--accent-yellow)]">
                  LIVE DEBATE
                </span>
                {debateMessages.length > 0 && (
                  <span className="text-[10px] text-[var(--text-dim)]">
                    Round {debateMessages[debateMessages.length - 1].round} | {debateMessages.length} messages
                  </span>
                )}
              </div>
            )}
            {debateMessages.length === 0 && task.phase !== "debate" ? (
              <p className="text-xs text-[var(--text-dim)]">
                &gt; No debate messages_
              </p>
            ) : debateMessages.length === 0 && task.phase === "debate" ? (
              <div className="flex items-center gap-2 text-xs text-[var(--text-dim)]">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Waiting for first debate message...</span>
              </div>
            ) : (
              <>
                {debateMessages.map((msg, i) => {
                  const showRoundHeader =
                    i === 0 || msg.round !== debateMessages[i - 1].round;
                  return (
                    <div key={`${msg.taskId}-${msg.llmId}-${msg.round}-${i}`}>
                      {showRoundHeader && (
                        <div className="flex items-center gap-2 pt-2 pb-1">
                          <div className="h-px flex-1 bg-[var(--border-primary)]" />
                          <span className="text-[10px] font-mono text-[var(--text-dim)] uppercase tracking-wider">
                            Round {msg.round}
                          </span>
                          <div className="h-px flex-1 bg-[var(--border-primary)]" />
                        </div>
                      )}
                      <DebateCard message={msg} />
                    </div>
                  );
                })}
                {task.phase === "debate" && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-dim)] pt-1">
                    <Loader2 className="h-3 w-3 animate-spin text-[var(--accent-yellow)]" />
                    <span>Waiting for next response...</span>
                  </div>
                )}
              </>
            )}
            <div ref={debateEndRef} />
          </div>
        )}

        {activeTab === "voting" && (
          <div className="space-y-3 max-w-2xl">
            {votes.length === 0 ? (
              <p className="text-xs text-[var(--text-dim)]">
                &gt; No votes yet_
              </p>
            ) : (
              votes.map((v) => (
                <VoteCard key={`${v.taskId}-${v.llmId}`} vote={v} />
              ))
            )}
          </div>
        )}

        {activeTab === "consensus" && consensus && (
          <Card glow>
            <CardBody>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    Decision
                  </p>
                  <p className="text-lg font-bold text-[var(--accent-green)]">
                    {String(consensus.finalDecision)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    Confidence
                  </p>
                  <p className="text-lg font-bold text-[var(--accent-blue)]">
                    {formatConfidence(consensus.confidence)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    Agreement
                  </p>
                  <p className="text-lg font-bold text-[var(--accent-green)]">
                    {formatConfidence(consensus.agreementLevel)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    Reached
                  </p>
                  <p className="text-xs text-[var(--text-primary)]">
                    {formatTimestamp(consensus.reachedAt)}
                  </p>
                </div>
              </div>
              {(consensus.totalTokensUsed || consensus.totalCost) && (
                <div className="flex gap-6 mt-4 pt-3 border-t border-[var(--border-primary)]">
                  {consensus.totalTokensUsed !== undefined && (
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)]">
                        Tokens
                      </p>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {consensus.totalTokensUsed.toLocaleString()}
                      </p>
                    </div>
                  )}
                  {consensus.totalCost !== undefined && (
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)]">Cost</p>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        ${consensus.totalCost.toFixed(6)}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        )}

        {activeTab === "consensus" && !consensus && (
          <p className="text-xs text-[var(--text-dim)]">
            &gt; Consensus not yet reached..._
          </p>
        )}
      </div>
    </div>
  );
}
