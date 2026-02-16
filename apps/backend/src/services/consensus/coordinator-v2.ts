// Consensus Coordinator - Multi-phase Orchestration
import { EventEmitter } from 'events';
import { openRouterService } from '../llm/openrouter.js';
import { contractService } from '../contract/contracts.js';
import { log } from '../../utils/logger.js';
import { sanitizeError } from '../../utils/security.js';
import { prisma } from '../../lib/prisma.js';

enum ConsensusPhase {
  Created = 'created',
  Analysis = 'analysis',
  Debate = 'debate',
  Voting = 'voting',
  Completed = 'completed',
}

enum TaskStatus {
  Pending = 'pending',
  InProgress = 'in_progress',
  Completed = 'completed',
  Failed = 'failed',
}

interface Task {
  id: string;
  title: string;
  description: string;
  data: any;
  criteria: string[];
  phase: ConsensusPhase;
  status: TaskStatus;
  assignedLLMs: string[];
  createdAt: Date;
  deadline: Date;
  customApiKey?: string;
  providerKeys?: Record<string, string>;
  providerBaseUrls?: Record<string, string>;
}

interface AnalysisResult {
  taskId: string;
  llmId: string;
  reasoning: string;
  confidence: number;
  decision: any;
  submittedAt: Date;
}

interface VoteResult {
  taskId: string;
  llmId: string;
  decision: string;
  reasoning: string;
  confidence: number;
  submittedAt: Date;
}

interface DebateMessage {
  taskId: string;
  llmId: string;
  round: number;
  content: string;
  referencedLlms: string[];
  submittedAt: Date;
}

interface ConsensusResult {
  taskId: string;
  finalDecision: any;
  confidence: number;
  agreementLevel: number;
  phaseResults: {
    analysis: AnalysisResult[];
    voting: VoteResult[];
  };
  reachedAt: Date;
}

// Phase timeouts (in milliseconds)
const PHASE_TIMEOUTS = {
  analysis: 10 * 60 * 1000,      // 10 minutes
  debate: 15 * 60 * 1000,         // 15 minutes
  voting: 5 * 60 * 1000,          // 5 minutes
};

const DEBATE_CONFIG = {
  maxRounds: 5,
  minRounds: 2,       // at least 2 full rounds before early exit
  maxTokens: 3000,
  temperature: 0.7,
};

export class ConsensusCoordinator extends EventEmitter {
  private tasks: Map<string, Task> = new Map();
  private analyses: Map<string, AnalysisResult[]> = new Map();
  private votes: Map<string, VoteResult[]> = new Map();
  private debateMessages: Map<string, DebateMessage[]> = new Map();
  private timeouts: Map<string, any> = new Map();
  private phaseResults: Map<string, any> = new Map();
  private consensusResults: Map<string, ConsensusResult> = new Map();

  constructor() {
    super();
    log.info('ConsensusCoordinator initialized');
  }

  async createTask(config: {
    title: string;
    description: string;
    data: any;
    criteria: string[];
    assignedLLMs: string[];
    deadline?: Date;
    customApiKey?: string;
    providerKeys?: Record<string, string>;
    providerBaseUrls?: Record<string, string>;
  }): Promise<Task> {
    try {
      const taskId = `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const deadline = config.deadline || new Date(Date.now() + 60 * 60 * 1000); // 1 hour default

      const task: Task = {
        id: taskId,
        title: config.title,
        description: config.description,
        data: config.data,
        criteria: config.criteria,
        phase: ConsensusPhase.Created,
        status: TaskStatus.Pending,
        assignedLLMs: config.assignedLLMs,
        createdAt: new Date(),
        deadline,
        customApiKey: config.customApiKey,
        providerKeys: config.providerKeys,
        providerBaseUrls: config.providerBaseUrls,
      };

      this.tasks.set(taskId, task);
      this.analyses.set(taskId, []);
      this.votes.set(taskId, []);

      // Persist to DB
      await this.persistTask(task);

      // Create task on blockchain
      // await contractService.createTask(
      //   task.title,
      //   task.description,
      //   ethers.keccak256(JSON.stringify(task.data)),
      //   task.assignedLLMs.map(id => parseInt(id.split('_')[1]))
      // );

      log.info(`Task created: ${taskId}`);
      this.emit('taskCreated', task);

      // Start analysis phase
      await this.startAnalysisPhase(taskId);

      return task;
    } catch (error) {
      log.error(`Failed to create task: ${error}`);
      throw error;
    }
  }

  private async startAnalysisPhase(taskId: string): Promise<void> {
    try {
      const task = this.tasks.get(taskId);
      if (!task) throw new Error(`Task not found: ${taskId}`);

      task.phase = ConsensusPhase.Analysis;
      task.status = TaskStatus.InProgress;
      await this.persistTask(task);

      log.info(`Starting analysis phase for task: ${taskId}`);
      this.emit('phaseChanged', { taskId, phase: task.phase, fromPhase: ConsensusPhase.Created });

      // Set phase timeout — if analysis takes too long, skip to voting or fail
      this.setPhaseTimeout(taskId, 'analysis', async () => {
        const t = this.tasks.get(taskId);
        if (t && t.phase === ConsensusPhase.Analysis) {
          log.warn(`Analysis phase timed out for task: ${taskId}`);
          const partialAnalyses = this.analyses.get(taskId) || [];
          if (partialAnalyses.length > 0) {
            await this.startVotingPhase(taskId);
          } else {
            t.status = TaskStatus.Failed;
            t.phase = ConsensusPhase.Completed;
            await this.persistTask(t);
            this.emit('taskFailed', { taskId, reason: 'Analysis phase timed out with no responses' });
          }
        }
      });

      // Trigger analysis from all assigned LLMs
      const analysisPromises = task.assignedLLMs.map(llmId =>
        this.performAnalysis(taskId, llmId, task)
      );

      await Promise.allSettled(analysisPromises);

      // Clear analysis timeout — phase completed normally
      this.clearPhaseTimeout(taskId, 'analysis');

      // Check how many analyses we got
      const analyses = this.analyses.get(taskId) || [];
      log.info(`Analyses received: ${analyses.length}/${task.assignedLLMs.length}`);

      if (analyses.length === 0) {
        // ALL models failed — mark task as failed, don't proceed
        log.error(`All LLMs failed analysis for task: ${taskId} — marking as failed`);
        task.status = TaskStatus.Failed;
        task.phase = ConsensusPhase.Completed;
        await this.persistTask(task);
        this.emit('taskFailed', { taskId, reason: 'All LLMs failed during analysis phase. Check API key and model availability.' });
        return;
      }

      if (analyses.length >= 2) {
        // Need at least 2 analyses to have a meaningful debate
        await this.startDebatePhase(taskId);
      } else {
        log.info(`Only ${analyses.length} analysis, skipping debate`);
        await this.startVotingPhase(taskId);
      }
    } catch (error) {
      log.error(`Failed to start analysis phase for task: ${taskId}: ${error}`);
      throw error;
    }
  }

  private async performAnalysis(taskId: string, llmId: string, task: Task): Promise<AnalysisResult | null> {
    try {
      log.info(`LLM ${llmId} analyzing task: ${taskId}`);

      // Pass llmId as the modelId so each LLM actually uses its own model
      // Use model-specific API key if available, fall back to task-level key
      const apiKey = task.providerKeys?.[llmId] || task.customApiKey;
      if (!apiKey) {
        log.warn(`No API key for LLM ${llmId} on task ${taskId} — skipping analysis`);
        this.emit('analysisError', { taskId, llmId, error: 'No API key provided for this model' });
        return null;
      }
      const baseUrl = task.providerBaseUrls?.[llmId];
      const result = await openRouterService.analyzeTask(
        {
          title: task.title,
          description: task.description,
          criteria: task.criteria,
        },
        llmId,
        apiKey,
        baseUrl,
      );

      const analysis: AnalysisResult = {
        taskId,
        llmId,
        reasoning: result.reasoning,
        confidence: result.confidence,
        decision: result.decision,
        submittedAt: new Date(),
      };

      const analyses = this.analyses.get(taskId) || [];
      analyses.push(analysis);
      this.analyses.set(taskId, analyses);
      await this.persistAnalysis(analysis);

      log.info(`LLM ${llmId} completed analysis for task: ${taskId}`);
      this.emit('analysisSubmitted', analysis);

      return analysis;
    } catch (error) {
      log.error(`LLM ${llmId} failed to analyze task: ${taskId}: ${error}`);
      this.emit('analysisError', { taskId, llmId, error: sanitizeError(error) });
      // Don't throw — let other models continue
      return null;
    }
  }

  private async startDebatePhase(taskId: string): Promise<void> {
    try {
      const task = this.tasks.get(taskId);
      if (!task) throw new Error(`Task not found: ${taskId}`);

      // Clear previous timeout
      this.clearPhaseTimeout(taskId, 'analysis');

      task.phase = ConsensusPhase.Debate;
      await this.persistTask(task);
      log.info(`Starting debate phase for task: ${taskId}`);
      this.emit('phaseChanged', { taskId, phase: task.phase, fromPhase: ConsensusPhase.Analysis });

      await this.runDebate(taskId);

      // Proceed to voting after debate completes
      await this.startVotingPhase(taskId);
    } catch (error) {
      log.error(`Failed to start debate phase for task: ${taskId}: ${error}`);
      // If debate fails, still try to proceed to voting
      log.warn(`Debate failed, proceeding to voting for task: ${taskId}`);
      await this.startVotingPhase(taskId);
    }
  }

  private async runDebate(taskId: string): Promise<void> {
    const task = this.tasks.get(taskId)!;
    const analyses = this.analyses.get(taskId) || [];
    const messages: DebateMessage[] = [];
    this.debateMessages.set(taskId, messages);

    for (let round = 1; round <= DEBATE_CONFIG.maxRounds; round++) {
      const roundLabels: Record<number, string> = {
        1: 'Initial Reactions',
        2: 'Counter-Arguments',
        3: 'Refinement',
        4: 'Convergence',
        5: 'Final Positions',
      };
      const roundLabel = roundLabels[round] || `Round ${round}`;
      log.info(`Debate round ${round}/${DEBATE_CONFIG.maxRounds} — ${roundLabel}`);

      for (const llmId of task.assignedLLMs) {
        try {
          const apiKey = task.providerKeys?.[llmId] || task.customApiKey;
          if (!apiKey) {
            log.warn(`No API key for LLM ${llmId} — skipping debate round ${round}`);
            continue;
          }
          const baseUrl = task.providerBaseUrls?.[llmId];

          const result = await openRouterService.generateDebateMessage({
            task: { title: task.title, description: task.description, criteria: task.criteria },
            analyses: analyses.map(a => ({
              llmId: a.llmId, reasoning: a.reasoning, confidence: a.confidence, decision: a.decision,
            })),
            debateHistory: messages.map(m => ({ llmId: m.llmId, round: m.round, content: m.content })),
            currentLlmId: llmId,
            round,
            totalRounds: DEBATE_CONFIG.maxRounds,
            modelId: llmId,
            customApiKey: apiKey,
            baseUrl,
          });

          const msg: DebateMessage = {
            taskId,
            llmId,
            round,
            content: result.content,
            referencedLlms: result.referencedLlms,
            submittedAt: new Date(),
          };

          messages.push(msg);
          await this.persistDebateMessage(msg);
          this.emit('debateMessage', msg);

          log.info(`${llmId} (round ${round}): ${result.content.slice(0, 80)}...`);
        } catch (error) {
          log.error(`${llmId} failed in debate round ${round}: ${error}`);
          const failMsg: DebateMessage = {
            taskId,
            llmId,
            round,
            content: `[${llmId} could not respond in this round]`,
            referencedLlms: [],
            submittedAt: new Date(),
          };
          messages.push(failMsg);
          await this.persistDebateMessage(failMsg);
          this.emit('debateMessage', failMsg);
        }
      }

      // Early convergence check: after minRounds, if all LLMs express agreement
      if (round >= DEBATE_CONFIG.minRounds && round < DEBATE_CONFIG.maxRounds) {
        const roundMessages = messages.filter(m => m.round === round);
        const agreementSignals = ['agree', 'consensus', 'aligned', 'concur', 'same conclusion', 'in agreement', 'converge'];
        const allAgree = roundMessages.length >= 2 && roundMessages.every(m =>
          agreementSignals.some(signal => m.content.toLowerCase().includes(signal))
        );
        if (allAgree) {
          log.info(`Early convergence detected at round ${round}`);
          break;
        }
      }
    }

    log.info(`Debate completed: ${messages.length} total messages`);
  }

  private async startVotingPhase(taskId: string): Promise<void> {
    try {
      const task = this.tasks.get(taskId);
      if (!task) throw new Error(`Task not found: ${taskId}`);

      // Clear previous phase timeouts
      this.clearPhaseTimeout(taskId, 'analysis');
      this.clearPhaseTimeout(taskId, 'debate');

      task.phase = ConsensusPhase.Voting;
      await this.persistTask(task);
      log.info(`Starting voting phase for task: ${taskId}`);
      this.emit('phaseChanged', { taskId, phase: task.phase, fromPhase: ConsensusPhase.Debate });

      // Set voting phase timeout
      this.setPhaseTimeout(taskId, 'voting', async () => {
        const t = this.tasks.get(taskId);
        if (t && t.phase === ConsensusPhase.Voting) {
          log.warn(`Voting phase timed out for task: ${taskId}`);
          const partialVotes = this.votes.get(taskId) || [];
          if (partialVotes.length > 0) {
            await this.calculateConsensus(taskId);
          } else {
            t.status = TaskStatus.Failed;
            t.phase = ConsensusPhase.Completed;
            await this.persistTask(t);
            this.emit('taskFailed', { taskId, reason: 'Voting phase timed out with no votes' });
          }
        }
      });

      const analyses = this.analyses.get(taskId) || [];
      
      // Aggregate decisions from analyses
      const decisionAggregates = new Map<string, number>();
      for (const analysis of analyses) {
        const decisionStr = JSON.stringify(analysis.decision);
        const count = decisionAggregates.get(decisionStr) || 0;
        decisionAggregates.set(decisionStr, count + 1);
      }

      // Find most common decision
      let maxCount = 0;
      let topDecision = '';
      for (const [decision, count] of decisionAggregates) {
        if (count > maxCount) {
          maxCount = count;
          topDecision = decision;
        }
      }

      // Get debate messages for voting context
      const debateMessages = this.debateMessages.get(taskId) || [];

      // Trigger voting
      const votingPromises = task.assignedLLMs.map(llmId =>
        this.performVote(taskId, llmId, task, analyses, topDecision, debateMessages)
      );

      await Promise.allSettled(votingPromises);

      // Clear voting timeout — phase completed normally
      this.clearPhaseTimeout(taskId, 'voting');

      const votesReceived = this.votes.get(taskId) || [];
      log.info(`Votes received: ${votesReceived.length}/${task.assignedLLMs.length}`);

      if (votesReceived.length === 0) {
        log.error(`All LLMs failed voting for task: ${taskId} — marking as failed`);
        task.status = TaskStatus.Failed;
        task.phase = ConsensusPhase.Completed;
        await this.persistTask(task);
        this.emit('taskFailed', { taskId, reason: 'All LLMs failed during voting phase.' });
        return;
      }

      // Calculate consensus after voting
      await this.calculateConsensus(taskId);
    } catch (error) {
      log.error(`Failed to start voting phase for task: ${taskId}: ${error}`);
      throw error;
    }
  }

  private async performVote(
    taskId: string,
    llmId: string,
    task: Task,
    analyses: AnalysisResult[],
    proposedDecision: string,
    debateMessages?: DebateMessage[],
  ): Promise<VoteResult | null> {
    try {
      log.info(`LLM ${llmId} voting on task: ${taskId}`);

      // Pass llmId as modelId so each LLM uses its own model for voting
      const apiKey = task.providerKeys?.[llmId] || task.customApiKey;
      if (!apiKey) {
        log.warn(`No API key for LLM ${llmId} on task ${taskId} — skipping vote`);
        this.emit('voteError', { taskId, llmId, error: 'No API key provided for this model' });
        return null;
      }
      const baseUrl = task.providerBaseUrls?.[llmId];
      const debateContext = debateMessages?.map(m => ({ llmId: m.llmId, round: m.round, content: m.content }));
      const result = await openRouterService.voteOnTask(
        {
          title: task.title,
          description: task.description,
          analyses,
        },
        proposedDecision,
        llmId,
        apiKey,
        baseUrl,
        debateContext,
      );

      const vote: VoteResult = {
        taskId,
        llmId,
        decision: proposedDecision,
        reasoning: result.reasoning,
        confidence: result.confidence,
        submittedAt: new Date(),
      };

      const votes = this.votes.get(taskId) || [];
      votes.push(vote);
      this.votes.set(taskId, votes);
      await this.persistVote(vote);

      log.info(`LLM ${llmId} voted on task: ${taskId}`);
      this.emit('voteSubmitted', vote);

      return vote;
    } catch (error) {
      log.error(`LLM ${llmId} failed to vote on task: ${taskId}: ${error}`);
      this.emit('voteError', { taskId, llmId, error: sanitizeError(error) });
      return null;
    }
  }

  private async calculateConsensus(taskId: string): Promise<ConsensusResult> {
    try {
      const task = this.tasks.get(taskId);
      if (!task) throw new Error(`Task not found: ${taskId}`);

      const analyses = this.analyses.get(taskId) || [];
      const votes = this.votes.get(taskId) || [];

      // Count votes
      const voteCounts = new Map<string, number>();
      for (const vote of votes) {
        const count = voteCounts.get(vote.decision) || 0;
        voteCounts.set(vote.decision, count + 1);
      }

      // Find majority decision
      let maxVotes = 0;
      let finalDecision = '';
      for (const [decision, count] of voteCounts) {
        if (count > maxVotes) {
          maxVotes = count;
          finalDecision = decision;
        }
      }

      // Calculate agreement level
      const totalVotes = votes.length;
      const agreementLevel = totalVotes > 0 ? maxVotes / totalVotes : 0;

      // Calculate average confidence
      const avgConfidence =
        votes.length > 0
          ? votes.reduce((sum, v) => sum + v.confidence, 0) / votes.length
          : 0.5;

      let parsedDecision: any;
      try {
        parsedDecision = JSON.parse(finalDecision || '{}');
      } catch {
        parsedDecision = { raw: finalDecision };
      }

      const result: ConsensusResult = {
        taskId,
        finalDecision: parsedDecision,
        confidence: avgConfidence,
        agreementLevel,
        phaseResults: {
          analysis: analyses,
          voting: votes,
        },
        reachedAt: new Date(),
      };

      // Store consensus result for retrieval
      this.consensusResults.set(taskId, result);
      await this.persistConsensus(result);

      log.info(`Consensus reached for task: ${taskId} | Agreement: ${(agreementLevel * 100).toFixed(1)}% | Confidence: ${(avgConfidence * 100).toFixed(1)}%`);

      this.emit('consensusReached', result);

      // Update task status
      task.phase = ConsensusPhase.Completed;
      task.status = TaskStatus.Completed;
      this.tasks.set(taskId, task);
      await this.persistTask(task);

      // Update reputation based on accuracy (simplified)
      await this.updateReputation(taskId, analyses, votes);

      // Submit to blockchain
      // await contractService.submitVote(parseInt(taskId.split('_')[1]), ethers.keccak256(ethers.toUtf8Bytes(finalDecision)));

      return result;
    } catch (error) {
      log.error(`Failed to calculate consensus for task: ${taskId}: ${error}`);
      throw error;
    }
  }

  private async updateReputation(taskId: string, analyses: AnalysisResult[], votes: VoteResult[]): Promise<void> {
    try {
      // Simplified reputation update: reward participants
      const participants = new Set<string>();
      
      analyses.forEach(a => participants.add(a.llmId));
      votes.forEach(v => participants.add(v.llmId));

      for (const llmId of participants) {
        // +1 for participation
        // await contractService.updateReputation(parseInt(llmId.split('_')[1]), 1);
        
        log.info(`Reputation updated for LLM: ${llmId}`);
      }
    } catch (error) {
      log.error(`Failed to update reputation for task: ${taskId}: ${error}`);
    }
  }

  private setPhaseTimeout(taskId: string, phase: string, callback: () => void | Promise<void>): void {
    const timeoutId = setTimeout(async () => {
      log.warn(`Phase timeout for ${taskId}: ${phase}`);
      try {
        await callback();
      } catch (err) {
        log.error(`Phase timeout callback error for ${taskId}/${phase}: ${err}`);
      }
    }, PHASE_TIMEOUTS[phase as keyof typeof PHASE_TIMEOUTS]);

    const timeouts = this.timeouts.get(taskId) || {};
    timeouts[phase] = timeoutId;
    this.timeouts.set(taskId, timeouts);
  }

  private clearPhaseTimeout(taskId: string, phase: string): void {
    const timeouts = this.timeouts.get(taskId);
    if (timeouts && timeouts[phase]) {
      clearTimeout(timeouts[phase]);
      delete timeouts[phase];
      this.timeouts.set(taskId, timeouts);
    }
  }

  // ============ DB Persistence ============

  private async persistTask(task: Task): Promise<void> {
    try {
      await prisma.task.upsert({
        where: { id: task.id },
        update: {
          phase: task.phase,
          status: task.status,
          updatedAt: new Date(),
        },
        create: {
          id: task.id,
          title: task.title,
          description: task.description,
          data: task.data || {},
          criteria: task.criteria,
          phase: task.phase,
          status: task.status,
          deadline: task.deadline,
          assignedLLMs: {
            create: task.assignedLLMs.map(llmId => ({ llmId })),
          },
        },
      })
    } catch (err) {
      log.error(`Failed to persist task ${task.id}: ${err}`)
    }
  }

  private async persistAnalysis(a: AnalysisResult): Promise<void> {
    try {
      await prisma.analysis.create({
        data: {
          taskId: a.taskId,
          llmId: a.llmId,
          reasoning: a.reasoning,
          confidence: a.confidence,
          decision: a.decision || {},
          submittedAt: a.submittedAt,
        },
      })
    } catch (err) {
      log.error(`Failed to persist analysis: ${err}`)
    }
  }

  private async persistVote(v: VoteResult): Promise<void> {
    try {
      await prisma.vote.create({
        data: {
          taskId: v.taskId,
          llmId: v.llmId,
          decision: v.decision,
          reasoning: v.reasoning,
          confidence: v.confidence,
          weight: 1.0,
          votedAt: v.submittedAt,
        },
      })
    } catch (err) {
      log.error(`Failed to persist vote: ${err}`)
    }
  }

  private async persistDebateMessage(m: DebateMessage): Promise<void> {
    try {
      await prisma.debateMessage.create({
        data: {
          taskId: m.taskId,
          llmId: m.llmId,
          round: m.round,
          content: m.content,
          referencedLlms: m.referencedLlms,
          submittedAt: m.submittedAt,
        },
      })
    } catch (err) {
      log.error(`Failed to persist debate message: ${err}`)
    }
  }

  private async persistConsensus(r: ConsensusResult): Promise<void> {
    try {
      await prisma.consensus.create({
        data: {
          taskId: r.taskId,
          finalDecision: r.finalDecision || {},
          confidence: r.confidence,
          agreementLevel: r.agreementLevel,
          reachedAt: r.reachedAt,
        },
      })
    } catch (err) {
      log.error(`Failed to persist consensus: ${err}`)
    }
  }

  // ============ Public Query Methods ============

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  getAllTasks(): Task[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Load tasks from DB (call on startup to restore state)
   */
  async loadFromDB(): Promise<void> {
    try {
      const dbTasks = await prisma.task.findMany({
        where: {
          OR: [
            { status: 'in_progress' },
            { status: 'pending' },
            { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
        include: {
          assignedLLMs: true,
          analyses: true,
          votes: true,
          debateMessages: { orderBy: { round: 'asc' } },
          consensus: true,
        },
      })

      for (const dt of dbTasks) {
        const task: Task = {
          id: dt.id,
          title: dt.title,
          description: dt.description,
          data: dt.data,
          criteria: dt.criteria,
          phase: dt.phase as ConsensusPhase,
          status: dt.status as TaskStatus,
          assignedLLMs: dt.assignedLLMs.map((a: any) => a.llmId),
          createdAt: dt.createdAt,
          deadline: dt.deadline,
        }
        this.tasks.set(dt.id, task)

        this.analyses.set(dt.id, dt.analyses.map((a: any) => ({
          taskId: a.taskId, llmId: a.llmId, reasoning: a.reasoning,
          confidence: a.confidence, decision: a.decision, submittedAt: a.submittedAt,
        })))

        this.votes.set(dt.id, dt.votes.map((v: any) => ({
          taskId: v.taskId, llmId: v.llmId, decision: v.decision,
          reasoning: v.reasoning || '', confidence: v.confidence, submittedAt: v.votedAt,
        })))

        this.debateMessages.set(dt.id, dt.debateMessages.map((m: any) => ({
          taskId: m.taskId, llmId: m.llmId, round: m.round,
          content: m.content, referencedLlms: m.referencedLlms, submittedAt: m.submittedAt,
        })))

        if (dt.consensus) {
          this.consensusResults.set(dt.id, {
            taskId: dt.id,
            finalDecision: dt.consensus.finalDecision,
            confidence: dt.consensus.confidence,
            agreementLevel: dt.consensus.agreementLevel,
            phaseResults: { analysis: this.analyses.get(dt.id) || [], voting: this.votes.get(dt.id) || [] },
            reachedAt: dt.consensus.reachedAt,
          })
        }
      }

      log.info(`Loaded ${dbTasks.length} tasks from database`)

      // Stuck task recovery: fail in_progress tasks older than 30 minutes
      const maxAge = 30 * 60 * 1000;
      for (const [taskId, task] of this.tasks) {
        if (task.status === TaskStatus.InProgress) {
          const age = Date.now() - task.createdAt.getTime();
          if (age > maxAge) {
            log.warn(`Recovering stuck task ${taskId} (phase: ${task.phase}, age: ${Math.round(age / 60000)}min)`);
            task.status = TaskStatus.Failed;
            task.phase = ConsensusPhase.Completed;
            await this.persistTask(task);
            this.emit('taskFailed', { taskId, reason: `Task stuck in ${task.phase} phase after server restart` });
          }
        }
      }
    } catch (err) {
      log.warn(`Failed to load tasks from DB (may not be connected): ${err}`)
    }
  }

  getTaskAnalyses(taskId: string): AnalysisResult[] {
    return this.analyses.get(taskId) || [];
  }

  getTaskVotes(taskId: string): VoteResult[] {
    return this.votes.get(taskId) || [];
  }

  getTaskDebateMessages(taskId: string): DebateMessage[] {
    return this.debateMessages.get(taskId) || [];
  }

  getTaskConsensus(taskId: string): ConsensusResult | undefined {
    return this.consensusResults.get(taskId);
  }
}

// Singleton instance
export const consensusCoordinator = new ConsensusCoordinator();
