// Tasks Store
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Task {
  id: string;
  title: string;
  description: string;
  data: Record<string, unknown>;
  criteria: string[];
  phase: "created" | "analysis" | "debate" | "voting" | "completed";
  status: "pending" | "in_progress" | "completed" | "failed";
  assignedLLMs: string[];
  createdAt: string;
  deadline: string;
}

export interface Analysis {
  taskId: string;
  llmId: string;
  reasoning: string;
  confidence: number;
  decision: string;
  submittedAt: string;
}

export interface Vote {
  taskId: string;
  llmId: string;
  decision: string;
  reasoning: string;
  confidence: number;
  submittedAt: string;
}

export interface DebateMessage {
  taskId: string;
  llmId: string;
  round: number;
  content: string;
  referencedLlms: string[];
  submittedAt: string;
}

export interface Consensus {
  taskId: string;
  finalDecision: string;
  confidence: number;
  agreementLevel: number;
  totalTokensUsed?: number;
  totalCost?: number;
  reachedAt: string;
}

interface TasksState {
  tasks: Task[];
  currentTask: Task | null;
  analyses: Map<string, Analysis[]>;
  votes: Map<string, Vote[]>;
  debateMessages: Map<string, DebateMessage[]>;
  consensus: Map<string, Consensus>;

  setTasks: (tasks: Task[]) => void;
  addTask: (task: Task) => void;
  setCurrentTask: (task: Task | null) => void;
  updateTaskPhase: (taskId: string, phase: Task["phase"]) => void;
  removeTask: (taskId: string) => void;
  cleanupOldTasks: (keepLast?: number) => void;

  setAnalyses: (taskId: string, analyses: Analysis[]) => void;
  addAnalysis: (taskId: string, analysis: Analysis) => void;

  setVotes: (taskId: string, votes: Vote[]) => void;
  addVote: (taskId: string, vote: Vote) => void;

  setDebateMessages: (taskId: string, messages: DebateMessage[]) => void;
  addDebateMessage: (taskId: string, message: DebateMessage) => void;

  setConsensus: (taskId: string, consensus: Consensus) => void;

  getTaskById: (taskId: string) => Task | undefined;
  getAnalysesByTaskId: (taskId: string) => Analysis[];
  getVotesByTaskId: (taskId: string) => Vote[];
  getDebateMessagesByTaskId: (taskId: string) => DebateMessage[];
  getConsensusByTaskId: (taskId: string) => Consensus | undefined;

  clearAllTaskData: (taskId: string) => void;
}

export const useTasksStore = create<TasksState>()(
  persist(
    (set, get) => ({
      tasks: [],
      currentTask: null,
      analyses: new Map(),
      votes: new Map(),
      debateMessages: new Map(),
      consensus: new Map(),

      setTasks: (tasks) => set({ tasks }),

      addTask: (task) =>
        set((state) => {
          // Check for duplicate
          if (state.tasks.some((t) => t.id === task.id)) {
            return state;
          }

          // Add task and cleanup if needed
          const newTasks = [task, ...state.tasks];

          // Auto-cleanup if too many tasks
          if (newTasks.length > 100) {
            const tasksToKeep = newTasks.slice(0, 50);
            const taskIdsToKeep = new Set(tasksToKeep.map((t) => t.id));

            const newAnalyses = new Map(state.analyses);
            const newVotes = new Map(state.votes);
            const newMessages = new Map(state.debateMessages);
            const newConsensus = new Map(state.consensus);

            for (const [taskId] of state.analyses) {
              if (!taskIdsToKeep.has(taskId)) newAnalyses.delete(taskId);
            }
            for (const [taskId] of state.votes) {
              if (!taskIdsToKeep.has(taskId)) newVotes.delete(taskId);
            }
            for (const [taskId] of state.debateMessages) {
              if (!taskIdsToKeep.has(taskId)) newMessages.delete(taskId);
            }
            for (const [taskId] of state.consensus) {
              if (!taskIdsToKeep.has(taskId)) newConsensus.delete(taskId);
            }

            return {
              tasks: tasksToKeep,
              analyses: newAnalyses,
              votes: newVotes,
              debateMessages: newMessages,
              consensus: newConsensus,
            };
          }

          return { tasks: newTasks };
        }),

      setCurrentTask: (task) => set({ currentTask: task }),

      updateTaskPhase: (taskId, phase) =>
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, phase } : t,
          ),
          currentTask:
            state.currentTask?.id === taskId
              ? { ...state.currentTask, phase }
              : state.currentTask,
        })),

      removeTask: (taskId) =>
        set((state) => {
          const newAnalyses = new Map(state.analyses);
          const newVotes = new Map(state.votes);
          const newMessages = new Map(state.debateMessages);
          const newConsensus = new Map(state.consensus);

          newAnalyses.delete(taskId);
          newVotes.delete(taskId);
          newMessages.delete(taskId);
          newConsensus.delete(taskId);

          return {
            tasks: state.tasks.filter((t) => t.id !== taskId),
            currentTask:
              state.currentTask?.id === taskId ? null : state.currentTask,
            analyses: newAnalyses,
            votes: newVotes,
            debateMessages: newMessages,
            consensus: newConsensus,
          };
        }),

      cleanupOldTasks: (keepLast = 50) =>
        set((state) => {
          if (state.tasks.length <= keepLast) return state;

          const tasksToKeep = state.tasks.slice(0, keepLast);
          const taskIdsToKeep = new Set(tasksToKeep.map((t) => t.id));

          const newAnalyses = new Map(state.analyses);
          const newVotes = new Map(state.votes);
          const newMessages = new Map(state.debateMessages);
          const newConsensus = new Map(state.consensus);

          for (const [taskId] of state.analyses) {
            if (!taskIdsToKeep.has(taskId)) newAnalyses.delete(taskId);
          }
          for (const [taskId] of state.votes) {
            if (!taskIdsToKeep.has(taskId)) newVotes.delete(taskId);
          }
          for (const [taskId] of state.debateMessages) {
            if (!taskIdsToKeep.has(taskId)) newMessages.delete(taskId);
          }
          for (const [taskId] of state.consensus) {
            if (!taskIdsToKeep.has(taskId)) newConsensus.delete(taskId);
          }

          return {
            tasks: tasksToKeep,
            analyses: newAnalyses,
            votes: newVotes,
            debateMessages: newMessages,
            consensus: newConsensus,
          };
        }),

      clearAllTaskData: (taskId) =>
        set((state) => {
          const newAnalyses = new Map(state.analyses);
          const newVotes = new Map(state.votes);
          const newMessages = new Map(state.debateMessages);
          const newConsensus = new Map(state.consensus);

          newAnalyses.delete(taskId);
          newVotes.delete(taskId);
          newMessages.delete(taskId);
          newConsensus.delete(taskId);

          return {
            analyses: newAnalyses,
            votes: newVotes,
            debateMessages: newMessages,
            consensus: newConsensus,
          };
        }),

      setAnalyses: (taskId, analyses) =>
        set((state) => {
          const newAnalyses = new Map(state.analyses);
          newAnalyses.set(taskId, analyses);
          return { analyses: newAnalyses };
        }),

      addAnalysis: (taskId, analysis) =>
        set((state) => {
          const newAnalyses = new Map(state.analyses);
          const taskAnalyses = newAnalyses.get(taskId) || [];
          newAnalyses.set(taskId, [...taskAnalyses, analysis]);
          return { analyses: newAnalyses };
        }),

      setVotes: (taskId, votes) =>
        set((state) => {
          const newVotes = new Map(state.votes);
          newVotes.set(taskId, votes);
          return { votes: newVotes };
        }),

      addVote: (taskId, vote) =>
        set((state) => {
          const newVotes = new Map(state.votes);
          const taskVotes = newVotes.get(taskId) || [];
          newVotes.set(taskId, [...taskVotes, vote]);
          return { votes: newVotes };
        }),

      setDebateMessages: (taskId, messages) =>
        set((state) => {
          const newMessages = new Map(state.debateMessages);
          newMessages.set(taskId, messages);
          return { debateMessages: newMessages };
        }),

      addDebateMessage: (taskId, message) =>
        set((state) => {
          const newMessages = new Map(state.debateMessages);
          const taskMessages = newMessages.get(taskId) || [];
          newMessages.set(taskId, [...taskMessages, message]);
          return { debateMessages: newMessages };
        }),

      setConsensus: (taskId, consensus) =>
        set((state) => {
          const newConsensus = new Map(state.consensus);
          newConsensus.set(taskId, consensus);
          return { consensus: newConsensus };
        }),

      getTaskById: (taskId) => {
        return get().tasks.find((t) => t.id === taskId);
      },

      getAnalysesByTaskId: (taskId) => {
        return get().analyses.get(taskId) || [];
      },

      getVotesByTaskId: (taskId) => {
        return get().votes.get(taskId) || [];
      },

      getDebateMessagesByTaskId: (taskId) => {
        return get().debateMessages.get(taskId) || [];
      },

      getConsensusByTaskId: (taskId) => {
        return get().consensus.get(taskId);
      },
    }),
    {
      name: "tasks-storage",
      partialize: (state) => ({
        tasks: state.tasks,
        analyses: Array.from(state.analyses.entries()),
        votes: Array.from(state.votes.entries()),
        debateMessages: Array.from(state.debateMessages.entries()),
        consensus: Array.from(state.consensus.entries()),
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.analyses) {
          state.analyses = new Map(
            state.analyses as unknown as [string, Analysis[]][],
          );
        }
        if (state?.votes) {
          state.votes = new Map(state.votes as unknown as [string, Vote[]][]);
        }
        if (state?.debateMessages) {
          state.debateMessages = new Map(
            state.debateMessages as unknown as [string, DebateMessage[]][],
          );
        }
        if (state?.consensus) {
          state.consensus = new Map(
            state.consensus as unknown as [string, Consensus][],
          );
        }
      },
    },
  ),
);
