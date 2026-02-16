import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Mock prisma BEFORE importing coordinator
const mockPrismaData: {
  task: any[];
  analysis: any[];
  vote: any[];
  debateMessage: any[];
  consensus: any[];
} = {
  task: [],
  analysis: [],
  vote: [],
  debateMessage: [],
  consensus: [],
};

jest.mock('../../../src/lib/prisma.js', () => ({
  prisma: {
    task: {
      create: jest.fn().mockImplementation((args: any) => {
        const data = args.data;
        const llmAssignments = data.assignedLLMs?.create?.map((a: any, i: number) => ({
          id: `assign_${i}`,
          taskId: '',
          llmId: a.llmId,
          assignedAt: new Date(),
        })) || [];
        const task = {
          id: `cuid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          title: data.title,
          description: data.description || '',
          data: data.data || {},
          criteria: data.criteria || [],
          assignedLLMs: llmAssignments,
          chainTaskId: null,
          status: 'pending' as const,
          phase: 'created' as const,
          createdAt: new Date(),
          updatedAt: new Date(),
          deadline: data.deadline || new Date(Date.now() + 3600000),
          customApiKey: data.customApiKey || null,
        };
        task.assignedLLMs.forEach((a: any) => { a.taskId = task.id; });
        mockPrismaData.task.push(task);
        return Promise.resolve(task);
      }),
      findUnique: jest.fn().mockImplementation((args: any) => {
        const tasks = mockPrismaData.task || [];
        return Promise.resolve(args.where.id ? tasks.find((t: any) => t.id === args.where.id) || null : null);
      }),
      findMany: jest.fn().mockImplementation(() => {
        return Promise.resolve([...mockPrismaData.task]);
      }),
      update: jest.fn().mockImplementation((args: any) => {
        const tasks = mockPrismaData.task || [];
        const index = tasks.findIndex((t: any) => t.id === args.where.id);
        if (index !== -1) {
          tasks[index] = { ...tasks[index], ...args.data };
        }
        return Promise.resolve(tasks[index]);
      }),
      delete: jest.fn(),
    },
    analysis: {
      create: jest.fn().mockImplementation((args: any) => {
        const data = args.data;
        const analysis = {
          id: `analysis_${Date.now()}`,
          taskId: data.taskId,
          llmId: data.llmId,
          reasoning: data.reasoning,
          confidence: data.confidence,
          decision: data.decision,
          submittedAt: new Date(),
        };
        mockPrismaData.analysis.push(analysis);
        return Promise.resolve(analysis);
      }),
      findMany: jest.fn().mockImplementation((args: any) => {
        return Promise.resolve(mockPrismaData.analysis.filter((a: any) => a.taskId === args.where?.taskId));
      }),
    },
    vote: {
      create: jest.fn().mockImplementation((args: any) => {
        const data = args.data;
        const vote = {
          id: `vote_${Date.now()}`,
          taskId: data.taskId,
          llmId: data.llmId,
          decision: data.decision,
          reasoning: data.reasoning,
          confidence: data.confidence,
          submittedAt: new Date(),
        };
        mockPrismaData.vote.push(vote);
        return Promise.resolve(vote);
      }),
      findMany: jest.fn().mockImplementation((args: any) => {
        return Promise.resolve(mockPrismaData.vote.filter((v: any) => v.taskId === args.where?.taskId));
      }),
    },
    debateMessage: {
      create: jest.fn().mockImplementation((args: any) => {
        const data = args.data;
        const msg = {
          id: `debate_${Date.now()}`,
          taskId: data.taskId,
          llmId: data.llmId,
          round: data.round,
          content: data.content,
          referencedLlms: data.referencedLlms || [],
          submittedAt: new Date(),
        };
        mockPrismaData.debateMessage.push(msg);
        return Promise.resolve(msg);
      }),
      findMany: jest.fn().mockImplementation((args: any) => {
        return Promise.resolve(mockPrismaData.debateMessage.filter((m: any) => m.taskId === args.where?.taskId));
      }),
    },
    consensus: {
      create: jest.fn().mockImplementation((args: any) => {
        const data = args.data;
        const consensus = {
          id: `consensus_${Date.now()}`,
          taskId: data.taskId,
          finalDecision: data.decision,
          confidence: data.confidence,
          agreementLevel: data.agreementLevel,
          totalTokensUsed: data.totalTokensUsed,
          totalCost: data.totalCost,
          reachedAt: new Date(),
        };
        mockPrismaData.consensus.push(consensus);
        return Promise.resolve(consensus);
      }),
      findFirst: jest.fn().mockImplementation((args: any) => {
        const all = mockPrismaData.consensus || [];
        return Promise.resolve(args.where?.taskId ? all.find((c: any) => c.taskId === args.where.taskId) || null : null);
      }),
    },
    disconnect: jest.fn(),
  },
}));

// Import and instantiate coordinator AFTER prisma is mocked
const { ConsensusCoordinator } = await import('../../../src/services/consensus/coordinator-v2.js');

describe('Consensus Coordinator', () => {
  let coordinator: any;

  beforeEach(() => {
    // Clear mock data before each test
    mockPrismaData.task = [];
    mockPrismaData.analysis = [];
    mockPrismaData.vote = [];
    mockPrismaData.debateMessage = [];
    mockPrismaData.consensus = [];

    coordinator = new ConsensusCoordinator();
    jest.useFakeTimers();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should create a task and return it', async () => {
    const task = await coordinator.createTask({
      title: 'Test Task',
      description: 'Test Description',
      data: { test: true },
      criteria: ['Quality', 'Performance'],
      assignedLLMs: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet'],
    });

    expect(task).toBeDefined();
    expect(typeof task.id).toBe('string');
    expect(task.id.length).toBeGreaterThan(0);
    expect(task.title).toBe('Test Task');
    expect(task.description).toBe('Test Description');
    expect(task.criteria).toEqual(['Quality', 'Performance']);
    expect(task.assignedLLMs).toHaveLength(2);
    expect(task.assignedLLMs).toEqual(expect.arrayContaining(['openai/gpt-4o', 'anthropic/claude-3.5-sonnet']));
  });

  it('should store created task retrievable by getTask', async () => {
    const task = await coordinator.createTask({
      title: 'Stored Task',
      description: 'Should be retrievable',
      data: {},
      criteria: ['Accuracy'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    const retrieved = await coordinator.getTask(task.id);
    expect(retrieved).toBeDefined();
    expect(retrieved?.title).toBe('Stored Task');
  });

  it('should list all tasks via getAllTasks', async () => {
    await coordinator.createTask({
      title: 'Task 1',
      description: 'First task',
      data: {},
      criteria: ['Criterion'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    await coordinator.createTask({
      title: 'Task 2',
      description: 'Second task',
      data: {},
      criteria: ['Criterion'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    const allTasks = await coordinator.getAllTasks();
    expect(allTasks.length).toBeGreaterThanOrEqual(2);
  });

  it('should return undefined for non-existent task', async () => {
    jest.useRealTimers();
    const result = await coordinator.getTask('non-existent');
    expect(result).toBeUndefined();
    jest.useFakeTimers();
  });

  it('should emit taskCreated event on task creation', async () => {
    const eventHandler = jest.fn();
    coordinator.on('taskCreated', eventHandler);

    await coordinator.createTask({
      title: 'Event Task',
      description: 'Should trigger event',
      data: {},
      criteria: ['Test'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    expect(eventHandler).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Event Task' })
    );
  });

  it('should return analyses from cache or database', async () => {
    const task = await coordinator.createTask({
      title: 'Analysis Task',
      description: 'Should have analyses',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet'],
    });

    const analyses = await coordinator.getTaskAnalyses(task.id);
    expect(Array.isArray(analyses)).toBe(true);
  });

  it('should return votes from cache or database', async () => {
    const task = await coordinator.createTask({
      title: 'Vote Task',
      description: 'Should return votes array',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet'],
    });

    const votes = await coordinator.getTaskVotes(task.id);
    expect(Array.isArray(votes)).toBe(true);
  });

  it('should emit phaseChanged events', async () => {
    const handler = jest.fn();
    coordinator.on('phaseChanged', handler);

    await coordinator.createTask({
      title: 'Phase Task',
      description: 'Should change phases',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ phase: 'analysis' })
    );
  });

  it('should return debate messages from cache or database', async () => {
    const task = await coordinator.createTask({
      title: 'Debate Task',
      description: 'Should return debate messages',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet'],
    });

    const messages = await coordinator.getTaskDebateMessages(task.id);
    expect(Array.isArray(messages)).toBe(true);
  });

  it('should track token usage and costs (initially zero)', async () => {
    const task = await coordinator.createTask({
      title: 'Token Tracking Task',
      description: 'Should track tokens',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    const tokenUsage = coordinator.getTaskTokenUsage(task.id);
    expect(typeof tokenUsage).toBe('number');

    const cost = coordinator.getTaskCost(task.id);
    expect(typeof cost).toBe('number');
  });

  it('should set task deadline to ~1 hour if not provided', async () => {
    const task = await coordinator.createTask({
      title: 'Deadline Task',
      description: 'Should have default deadline',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o'],
    });

    const timeDiff = task.deadline.getTime() - task.createdAt.getTime();
    expect(timeDiff).toBeGreaterThanOrEqual(3599000);
    expect(timeDiff).toBeLessThanOrEqual(3601000);
  });

  it('should accept custom API key', async () => {
    const task = await coordinator.createTask({
      title: 'Custom Key Task',
      description: 'Should use custom API key',
      data: {},
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o'],
      customApiKey: 'sk-custom-123',
    });

    expect(task).toBeDefined();
    expect(task.customApiKey).toBe('sk-custom-123');
  });
});
