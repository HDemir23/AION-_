/**
 * @jest-environment jsdom
 */

import { renderHook, act } from "@testing-library/react";
import {
  useTasksStore,
  type Task,
  type Analysis,
  type Vote,
  type Consensus,
} from "@/lib/store/tasks";

const createMockTask = (overrides: Partial<Task> = {}): Task => ({
  id: "task-1",
  title: "Test Task",
  description: "Test description",
  data: {},
  criteria: ["criterion-1"],
  phase: "created",
  status: "pending",
  assignedLLMs: ["llm-1"],
  createdAt: "2024-01-01T00:00:00.000Z",
  deadline: "2024-12-31T23:59:59.000Z",
  ...overrides,
});

const createMockAnalysis = (overrides: Partial<Analysis> = {}): Analysis => ({
  taskId: "task-1",
  llmId: "llm-1",
  reasoning: "Test reasoning",
  confidence: 0.85,
  decision: "Test decision",
  submittedAt: "2024-01-01T00:00:00.000Z",
  ...overrides,
});

const createMockVote = (overrides: Partial<Vote> = {}): Vote => ({
  taskId: "task-1",
  llmId: "llm-1",
  decision: "approve",
  reasoning: "Test vote reasoning",
  confidence: 0.9,
  submittedAt: "2024-01-01T00:00:00.000Z",
  ...overrides,
});

const createMockConsensus = (
  overrides: Partial<Consensus> = {},
): Consensus => ({
  taskId: "task-1",
  finalDecision: "approved",
  confidence: 0.88,
  agreementLevel: 0.85,
  reachedAt: "2024-01-01T00:00:00.000Z",
  ...overrides,
});

describe("Tasks Store", () => {
  beforeEach(() => {
    useTasksStore.setState({
      tasks: [],
      currentTask: null,
      analyses: new Map(),
      votes: new Map(),
      debateMessages: new Map(),
      consensus: new Map(),
    });
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useTasksStore());

    expect(result.current.tasks).toEqual([]);
    expect(result.current.currentTask).toBeNull();
    expect(result.current.analyses).toBeInstanceOf(Map);
    expect(result.current.votes).toBeInstanceOf(Map);
    expect(result.current.debateMessages).toBeInstanceOf(Map);
    expect(result.current.consensus).toBeInstanceOf(Map);
  });

  it("should set tasks", () => {
    const { result } = renderHook(() => useTasksStore());
    const tasks = [
      createMockTask({ id: "task-1", title: "Task 1" }),
      createMockTask({ id: "task-2", title: "Task 2" }),
    ];

    act(() => {
      result.current.setTasks(tasks);
    });

    expect(result.current.tasks).toEqual(tasks);
  });

  it("should add task", () => {
    const { result } = renderHook(() => useTasksStore());
    const newTask = createMockTask({ id: "task-1", title: "New Task" });

    act(() => {
      result.current.addTask(newTask);
    });

    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0]).toEqual(newTask);
  });

  it("should set current task", () => {
    const { result } = renderHook(() => useTasksStore());
    const task = createMockTask({ id: "task-1", title: "Task 1" });

    act(() => {
      result.current.setCurrentTask(task);
    });

    expect(result.current.currentTask).toEqual(task);
  });

  it("should update task phase", () => {
    const { result } = renderHook(() => useTasksStore());
    const task = createMockTask({ id: "task-1", phase: "created" });

    act(() => {
      result.current.setTasks([task]);
    });

    act(() => {
      result.current.updateTaskPhase("task-1", "analysis");
    });

    expect(result.current.tasks[0].phase).toBe("analysis");
  });

  it("should set analyses", () => {
    const { result } = renderHook(() => useTasksStore());
    const analyses = [createMockAnalysis({ llmId: "llm-1" })];

    act(() => {
      result.current.setAnalyses("task-1", analyses);
    });

    expect(result.current.analyses.get("task-1")).toEqual(analyses);
  });

  it("should add analysis", () => {
    const { result } = renderHook(() => useTasksStore());
    const analysis = createMockAnalysis({ llmId: "llm-1" });

    act(() => {
      result.current.addAnalysis("task-1", analysis);
    });

    const storedAnalyses = result.current.analyses.get("task-1");
    expect(storedAnalyses).toBeDefined();
    expect(storedAnalyses![0]).toEqual(analysis);
  });

  it("should set votes", () => {
    const { result } = renderHook(() => useTasksStore());
    const votes = [createMockVote({ llmId: "llm-1", decision: "approve" })];

    act(() => {
      result.current.setVotes("task-1", votes);
    });

    expect(result.current.votes.get("task-1")).toEqual(votes);
  });

  it("should add vote", () => {
    const { result } = renderHook(() => useTasksStore());
    const vote = createMockVote({ llmId: "llm-1" });

    act(() => {
      result.current.addVote("task-1", vote);
    });

    const storedVotes = result.current.votes.get("task-1");
    expect(storedVotes).toBeDefined();
    expect(storedVotes![0]).toEqual(vote);
  });

  it("should set consensus", () => {
    const { result } = renderHook(() => useTasksStore());
    const consensus = createMockConsensus();

    act(() => {
      result.current.setConsensus("task-1", consensus);
    });

    expect(result.current.consensus.get("task-1")).toEqual(consensus);
  });

  it("should get task by id", () => {
    const { result } = renderHook(() => useTasksStore());
    const task = createMockTask({ id: "task-1" });

    act(() => {
      result.current.setTasks([task]);
    });

    expect(result.current.getTaskById("task-1")).toEqual(task);
    expect(result.current.getTaskById("non-existent")).toBeUndefined();
  });

  it("should get analyses by task id", () => {
    const { result } = renderHook(() => useTasksStore());
    const analyses = [createMockAnalysis({ llmId: "llm-1" })];

    act(() => {
      result.current.setAnalyses("task-1", analyses);
    });

    expect(result.current.getAnalysesByTaskId("task-1")).toEqual(analyses);
    expect(result.current.getAnalysesByTaskId("non-existent")).toEqual([]);
  });

  it("should get votes by task id", () => {
    const { result } = renderHook(() => useTasksStore());
    const votes = [createMockVote({ llmId: "llm-1" })];

    act(() => {
      result.current.setVotes("task-1", votes);
    });

    expect(result.current.getVotesByTaskId("task-1")).toEqual(votes);
    expect(result.current.getVotesByTaskId("non-existent")).toEqual([]);
  });

  it("should get consensus by task id", () => {
    const { result } = renderHook(() => useTasksStore());
    const consensus = createMockConsensus();

    act(() => {
      result.current.setConsensus("task-1", consensus);
    });

    expect(result.current.getConsensusByTaskId("task-1")).toEqual(consensus);
    expect(result.current.getConsensusByTaskId("non-existent")).toBeUndefined();
  });
});
