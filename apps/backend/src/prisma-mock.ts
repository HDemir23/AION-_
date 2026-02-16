// Mock Prisma Client for tests
import { jest } from '@jest/globals';

// Stub type to satisfy PrismaClient import
export type PrismaClient = any;

class MockPrismaClient {
  private data: {
    task?: any[];
    analysis?: any[];
    vote?: any[];
    debateMessage?: any[];
    consensus?: any[];
  } = {};

  task = {
    create: jest.fn().mockImplementation((args: any) => {
      const data = args.data;
      const task = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: data.title,
        description: data.description || '',
        data: data.data || {},
        criteria: data.criteria || [],
        assignedLLMs: data.assignedLLMs || [],
        status: 'pending' as const,
        phase: 'created' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        deadline: data.deadline || new Date(Date.now() + 3600000),
        customApiKey: data.customApiKey || null,
      };
      if (!this.data.task) {
        this.data.task = [];
      }
      this.data.task.push(task);
      return Promise.resolve(task);
    }),
    findUnique: jest.fn().mockImplementation((args: any) => {
      const tasks = this.data.task || [];
      return Promise.resolve(args.where.id ? tasks.find((t: any) => t.id === args.where.id) : null);
    }),
    findMany: jest.fn().mockImplementation(() => {
      return Promise.resolve(this.data.task || []);
    }),
    update: jest.fn().mockImplementation((args: any) => {
      const tasks = this.data.task || [];
      const index = tasks.findIndex((t: any) => t.id === args.where.id);
      if (index !== -1) {
        tasks[index] = { ...tasks[index], ...args.data };
      }
      return Promise.resolve(tasks[index]);
    }),
    delete: jest.fn(),
  };

  analysis = {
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
      if (!this.data.analysis) {
        this.data.analysis = [];
      }
      this.data.analysis.push(analysis);
      return Promise.resolve(analysis);
    }),
    findMany: jest.fn().mockImplementation((args: any) => {
      const all = this.data.analysis || [];
      if (args.where?.taskId) {
        return Promise.resolve(all.filter((a: any) => a.taskId === args.where.taskId));
      }
      return Promise.resolve(all);
    }),
  };

  vote = {
    create: jest.fn().mockImplementation((args: any) => {
      const data = args.data;
      const voteItem = {
        id: `vote_${Date.now()}`,
        taskId: data.taskId,
        llmId: data.llmId,
        decision: data.decision,
        reasoning: data.reasoning,
        confidence: data.confidence,
        submittedAt: new Date(),
      };
      if (!this.data.vote) {
        this.data.vote = [];
      }
      this.data.vote.push(voteItem);
      return Promise.resolve(voteItem);
    }),
    findMany: jest.fn().mockImplementation((args: any) => {
      const all = this.data.vote || [];
      if (args.where?.taskId) {
        return Promise.resolve(all.filter((v: any) => v.taskId === args.where.taskId));
      }
      return Promise.resolve(all);
    }),
  };

  debateMessage = {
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
      if (!this.data.debateMessage) {
        this.data.debateMessage = [];
      }
      this.data.debateMessage.push(msg);
      return Promise.resolve(msg);
    }),
    findMany: jest.fn().mockImplementation((args: any) => {
      const all = this.data.debateMessage || [];
      if (args.where?.taskId) {
        return Promise.resolve(all.filter((m: any) => m.taskId === args.where.taskId));
      }
      return Promise.resolve(all);
    }),
  };

  consensus = {
    create: jest.fn().mockImplementation((args: any) => {
      const data = args.data;
      const consensusItem = {
        id: `consensus_${Date.now()}`,
        taskId: data.taskId,
        finalDecision: data.decision,
        confidence: data.confidence,
        agreementLevel: data.agreementLevel,
        totalTokensUsed: data.totalTokensUsed,
        totalCost: data.totalCost,
        reachedAt: new Date(),
      };
      if (!this.data.consensus) {
        this.data.consensus = [];
      }
      this.data.consensus.push(consensusItem);
      return Promise.resolve(consensusItem);
    }),
    findFirst: jest.fn().mockImplementation((args: any) => {
      const all = this.data.consensus || [];
      if (args.where?.taskId) {
        return Promise.resolve(all.find((c: any) => c.taskId === args.where.taskId) || null);
      }
      return Promise.resolve(null);
    }),
  };

  disconnect = jest.fn().mockReturnValue(undefined as any);

  reset() {
    this.data = {};
  }
}

export const prisma = new MockPrismaClient() as any;
