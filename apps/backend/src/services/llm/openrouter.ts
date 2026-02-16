// OpenRouter LLM Service — Multi-Provider Support
import { z } from 'zod';
import { webSearchTool } from '../../tools/web-search.js';
import { providerRegistry, ProviderRegistry } from './providers.js';
import { log } from '../../utils/logger.js';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const BACKEND_REFERER = process.env.BACKEND_URL || 'http://localhost:3001';

// Request/Response Schemas
export const LLMRequestSchema = z.object({
  model: z.string(),
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string(),
  })),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().optional(),
});

export type LLMRequest = z.infer<typeof LLMRequestSchema>;

export const LLMResponseSchema = z.object({
  id: z.string(),
  model: z.string(),
  choices: z.array(z.object({
    index: z.number(),
    message: z.object({
      role: z.string(),
      content: z.string(),
    }),
    finish_reason: z.string().optional(),
  })),
  usage: z.object({
    prompt_tokens: z.number(),
    completion_tokens: z.number(),
    total_tokens: z.number(),
  }),
});

export type LLMResponse = z.infer<typeof LLMResponseSchema>;

// Model definition with free/paid split
export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  providerType: 'openrouter' | 'anthropic' | 'openai' | 'ollama' | 'openai-compat';
  capabilities: string[];
  costPer1kTokens: number;
  isFree: boolean;
  isCustom?: boolean;
  baseUrl?: string;
}

// Available LLM models — verified working on OpenRouter 2026-02-13
export const AVAILABLE_MODELS: ModelInfo[] = [
  // === FREE MODELS (use backend OPENROUTER_API_KEY) ===
  {
    id: 'deepseek/deepseek-r1-0528:free',
    name: 'DeepSeek R1 0528',
    provider: 'DeepSeek',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  {
    id: 'stepfun/step-3.5-flash:free',
    name: 'Step 3.5 Flash',
    provider: 'StepFun',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  {
    id: 'arcee-ai/trinity-large-preview:free',
    name: 'Trinity Large Preview',
    provider: 'Arcee AI',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  {
    id: 'upstage/solar-pro-3:free',
    name: 'Solar Pro 3',
    provider: 'Upstage',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  {
    id: 'google/gemma-3-12b-it:free',
    name: 'Gemma 3 12B',
    provider: 'Google',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  {
    id: 'nvidia/nemotron-nano-9b-v2:free',
    name: 'Nemotron Nano 9B',
    provider: 'NVIDIA',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0,
    isFree: true,
  },
  // === PAID MODELS (require user API key or credits) ===
  {
    id: 'anthropic/claude-opus-4',
    name: 'Claude Opus 4',
    provider: 'Anthropic',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.015,
    isFree: false,
  },
  {
    id: 'anthropic/claude-sonnet-4.5',
    name: 'Claude Sonnet 4.5',
    provider: 'Anthropic',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.003,
    isFree: false,
  },
  {
    id: 'anthropic/claude-haiku-4.5',
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.001,
    isFree: false,
  },
  {
    id: 'openai/gpt-4.1',
    name: 'GPT-4.1',
    provider: 'OpenAI',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.002,
    isFree: false,
  },
  {
    id: 'openai/o3-mini',
    name: 'o3-mini',
    provider: 'OpenAI',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.0011,
    isFree: false,
  },
  {
    id: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.00125,
    isFree: false,
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.0003,
    isFree: false,
  },
  {
    id: 'google/gemini-3-pro-preview',
    name: 'Gemini 3 Pro',
    provider: 'Google',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.002,
    isFree: false,
  },
  {
    id: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'DeepSeek',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.0007,
    isFree: false,
  },
  {
    id: 'deepseek/deepseek-chat-v3.1',
    name: 'DeepSeek V3.1',
    provider: 'DeepSeek',
    providerType: 'openrouter',
    capabilities: ['analysis', 'reasoning', 'voting'],
    costPer1kTokens: 0.00015,
    isFree: false,
  },
];

// Runtime custom models (added via API, in-memory)
const customModels: ModelInfo[] = [];

export class OpenRouterService {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    if (!OPENROUTER_API_KEY) {
      log.warn('OPENROUTER_API_KEY not set. LLM calls will fail.');
    }
    this.apiKey = OPENROUTER_API_KEY;
    this.baseUrl = OPENROUTER_BASE_URL;
  }

  private async request<T>(endpoint: string, body: any, apiKey?: string): Promise<T> {
    const key = apiKey;
    if (!key) {
      throw new Error('API key is required. Please provide your own OpenRouter API key.');
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 300_000); // 5 min — reasoning models need time

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': BACKEND_REFERER,
          'X-Title': 'AION Consensus',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        log.error(`OpenRouter API error (${response.status}): ${errorText}`);
        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      return response.json() as Promise<T>;
    } finally {
      clearTimeout(timeout);
    }
  }

  // Retry wrapper — retries up to maxRetries times with delay
  // On 429 (rate limit), tries a fallback free model if available
  private async requestWithRetry<T>(endpoint: string, body: any, apiKey?: string, maxRetries = 2): Promise<T> {
    let lastError: Error | undefined;
    const originalModel = body.model;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.request<T>(endpoint, body, apiKey);
      } catch (err: any) {
        lastError = err;
        const is429 = err.message?.includes('429') || err.message?.includes('rate-limited');
        log.warn(`Request attempt ${attempt + 1}/${maxRetries + 1} failed (${originalModel}): ${err.message?.slice(0, 100)}`);

        if (attempt < maxRetries) {
          // On rate limit, try a different free model
          if (is429 && body.model?.includes(':free')) {
            const fallback = this.getRandomFreeModel(body.model);
            if (fallback) {
              log.info(`Fallback: switching from ${body.model} to ${fallback}`);
              body = { ...body, model: fallback };
            }
          }
          await new Promise(r => setTimeout(r, 3000 + attempt * 2000));
        }
      }
    }
    throw lastError;
  }

  // Pick a random different free model for fallback
  private getRandomFreeModel(exclude: string): string | null {
    const freeModels = AVAILABLE_MODELS.filter(m => m.isFree && m.id !== exclude);
    if (freeModels.length === 0) return null;
    return freeModels[Math.floor(Math.random() * freeModels.length)].id;
  }

  async generateCompletion(request: LLMRequest, apiKey?: string): Promise<LLMResponse> {
    try {
      log.info(`Generating completion for model: ${request.model}`);

      const validatedRequest = LLMRequestSchema.parse(request);

      const response = await this.requestWithRetry<LLMResponse>('/chat/completions', {
        ...validatedRequest,
        temperature: validatedRequest.temperature ?? 0.7,
        max_tokens: validatedRequest.max_tokens ?? 1000,
      }, apiKey);

      log.info(`Completion generated (${request.model})`);
      return response;
    } catch (error) {
      log.error(`Failed to generate completion (${request.model}): ${error}`);
      throw error;
    }
  }

  // Web search for context enrichment
  async searchForContext(query: string): Promise<string> {
    try {
      const results = await webSearchTool.search(query, 3);
      if (results.length === 0) return '';

      return results
        .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}\nSource: ${r.url}`)
        .join('\n\n');
    } catch (error) {
      log.warn(`Web search failed, continuing without search context: ${error}`);
      return '';
    }
  }

  // Validate an API key by making a lightweight auth request
  async validateApiKey(apiKey: string): Promise<{ valid: boolean; label?: string; error?: string }> {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
      });
      if (!response.ok) return { valid: false, error: `HTTP ${response.status}` };
      const data = await response.json() as any;
      return { valid: true, label: data?.data?.label };
    } catch (err: any) {
      return { valid: false, error: err.message };
    }
  }

  async analyzeTask(
    task: {
      title: string;
      description: string;
      criteria: string[];
    },
    modelId?: string,
    customApiKey?: string,
    baseUrl?: string,
  ): Promise<{
    reasoning: string;
    confidence: number;
    decision: any;
  }> {
    try {
      // Web search for relevant context
      const searchQuery = `${task.title} ${task.description}`.slice(0, 120);
      const webContext = await this.searchForContext(searchQuery);

      const prompt = this.buildAnalysisPrompt(task, webContext);
      const rawModelId = modelId || 'deepseek/deepseek-r1-0528:free';

      const messages = [
        {
          role: 'system' as const,
          content: 'You are an expert analyst participating in a multi-LLM consensus system. Provide clear, structured analysis with confidence scores (0-1). Output valid JSON only.',
        },
        {
          role: 'user' as const,
          content: prompt,
        },
      ];

      const content = await this.generateViaProvider(rawModelId, messages, customApiKey, 0.5, 2000, baseUrl);

      // Try to extract JSON from response (some models wrap in markdown)
      const jsonStr = this.extractJson(content);

      try {
        const parsed = JSON.parse(jsonStr);
        return {
          reasoning: parsed.reasoning || content,
          confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
          decision: parsed.decision || content,
        };
      } catch {
        return {
          reasoning: content,
          confidence: 0.5,
          decision: content,
        };
      }
    } catch (error) {
      log.error(`Failed to analyze task: ${error}`);
      throw error;
    }
  }

  async voteOnTask(
    task: {
      title: string;
      description: string;
      analyses: any[];
    },
    decision: string,
    modelId?: string,
    customApiKey?: string,
    baseUrl?: string,
    debateMessages?: { llmId: string; round: number; content: string }[],
  ): Promise<{
    reasoning: string;
    confidence: number;
  }> {
    try {
      const prompt = this.buildVotingPrompt(task, decision, debateMessages);
      const rawModelId = modelId || 'deepseek/deepseek-r1-0528:free';

      const messages = [
        {
          role: 'system' as const,
          content: 'You are a voting specialist in a multi-LLM consensus system. Evaluate proposals and provide reasoning with confidence (0-1). Output valid JSON only.',
        },
        {
          role: 'user' as const,
          content: prompt,
        },
      ];

      const content = await this.generateViaProvider(rawModelId, messages, customApiKey, 0.3, 1000, baseUrl);

      const jsonStr = this.extractJson(content);
      try {
        const parsed = JSON.parse(jsonStr);
        return {
          reasoning: parsed.reasoning || content,
          confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
        };
      } catch {
        return {
          reasoning: content,
          confidence: 0.5,
        };
      }
    } catch (error) {
      log.error(`Failed to vote on task: ${error}`);
      throw error;
    }
  }

  /**
   * Route a completion request through the appropriate provider.
   * Model IDs with "::" prefix (e.g. "anthropic::claude-sonnet-4-20250514") go to that provider.
   * Plain IDs (e.g. "deepseek/deepseek-r1-0528:free") go to OpenRouter (backward compatible).
   */
  private async generateViaProvider(
    rawModelId: string,
    messages: { role: string; content: string }[],
    customApiKey?: string,
    temperature?: number,
    maxTokens?: number,
    overrideBaseUrl?: string,
  ): Promise<string> {
    const { providerId, model } = ProviderRegistry.parseModelId(rawModelId);

    // For openrouter, use the existing retry/fallback logic
    if (providerId === 'openrouter') {
      const request: LLMRequest = {
        model,
        messages: messages.map(m => ({
          role: m.role as 'system' | 'user' | 'assistant',
          content: m.content,
        })),
        temperature,
        max_tokens: maxTokens,
      };
      const response = await this.generateCompletion(request, customApiKey);
      return response.choices[0].message.content;
    }

    // For other providers, use the provider registry
    const provider = providerRegistry.getProvider(providerId);
    if (!provider) {
      throw new Error(`Unknown LLM provider: ${providerId}. Available: openrouter, anthropic, openai, ollama, openai-compat`);
    }

    // Look up custom model's stored config (baseUrl + apiKey)
    const modelInfo = this.getModelById(rawModelId);
    const baseUrl = overrideBaseUrl || modelInfo?.baseUrl;
    const apiKey = customApiKey;

    log.info(`Routing to provider "${providerId}" with model "${model}"${baseUrl ? ` (baseUrl: ${baseUrl})` : ''}`);
    const result = await provider.generateCompletion({
      model,
      messages,
      temperature,
      maxTokens,
      apiKey,
      baseUrl,
    });

    return result.content;
  }

  // Extract JSON from model output that may contain markdown code fences
  private extractJson(text: string): string {
    // Try raw parse first
    try { JSON.parse(text); return text; } catch { /* continue */ }

    // Try extracting from ```json ... ``` blocks
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) return jsonMatch[1].trim();

    // Try finding first { ... } block
    const braceMatch = text.match(/\{[\s\S]*\}/);
    if (braceMatch) return braceMatch[0];

    return text;
  }

  private buildAnalysisPrompt(
    task: { title: string; description: string; criteria: string[] },
    webContext: string,
  ): string {
    let prompt = `# Task Analysis Request

**Title:** ${task.title}

**Description:** ${task.description}

**Evaluation Criteria:**
${task.criteria.map(c => `- ${c}`).join('\n')}`;

    if (webContext) {
      prompt += `

# Web Research Context
The following information was gathered from the web to help your analysis:

${webContext}`;
    }

    prompt += `

# Instructions

1. Analyze the task based on the criteria
2. Use the web research context if provided to support your analysis
3. Provide clear reasoning for your analysis
4. Give a confidence score (0-1) for your analysis

Respond ONLY with valid JSON (no markdown, no code fences):
{"reasoning": "Your detailed reasoning", "confidence": 0.85, "decision": "Your final decision or recommendation"}`;

    return prompt;
  }

  async generateDebateMessage(params: {
    task: { title: string; description: string; criteria: string[] };
    analyses: { llmId: string; reasoning: string; confidence: number; decision: any }[];
    debateHistory: { llmId: string; round: number; content: string }[];
    currentLlmId: string;
    round: number;
    totalRounds: number;
    modelId: string;
    customApiKey?: string;
    baseUrl?: string;
  }): Promise<{ content: string; referencedLlms: string[] }> {
    const prompt = this.buildDebatePrompt(params);
    const messages = [
      {
        role: 'system' as const,
        content: `You are ${params.currentLlmId} participating in a structured multi-LLM debate. Multiple AI models are collaborating to reach consensus on a task. Engage directly with other models' arguments — agree, challenge, or refine their points. Reference other models by their ID when responding to their points. Be constructive but critical. Keep your response focused and under 500 words.`,
      },
      { role: 'user' as const, content: prompt },
    ];

    const content = await this.generateViaProvider(
      params.modelId, messages, params.customApiKey, 0.7, 3000, params.baseUrl,
    );

    // Extract referenced LLMs from content
    const otherLlms = params.analyses.map(a => a.llmId).filter(id => id !== params.currentLlmId);
    const referencedLlms = otherLlms.filter(id => content.includes(id));

    return { content, referencedLlms };
  }

  private buildDebatePrompt(params: {
    task: { title: string; description: string; criteria: string[] };
    analyses: { llmId: string; reasoning: string; confidence: number; decision: any }[];
    debateHistory: { llmId: string; round: number; content: string }[];
    currentLlmId: string;
    round: number;
    totalRounds: number;
  }): string {
    const { task, analyses, debateHistory, currentLlmId, round, totalRounds } = params;

    let prompt = `# Debate — Round ${round}/${totalRounds}

**Task:** ${task.title}
**Description:** ${task.description}
**Criteria:** ${task.criteria.join(', ')}

## Analyses from all models:
`;
    for (const a of analyses) {
      const tag = a.llmId === currentLlmId ? '(you)' : '';
      prompt += `\n### ${a.llmId} ${tag} — confidence ${a.confidence}
${a.reasoning}
`;
    }

    if (debateHistory.length > 0) {
      prompt += `\n## Debate so far:\n`;
      let prevRound = 0;
      for (const msg of debateHistory) {
        if (msg.round !== prevRound) {
          prompt += `\n--- Round ${msg.round} ---\n`;
          prevRound = msg.round;
        }
        prompt += `\n**${msg.llmId}:** ${msg.content}\n`;
      }
    }

    const roundLabels: Record<number, string> = {
      1: 'Share your initial reaction to the other models\' analyses. What do you agree with? What concerns you? What did others miss?',
      2: 'Challenge the weakest arguments you\'ve seen. Point out logical gaps, missing considerations, or flawed assumptions. Be specific.',
      3: 'Respond to critiques of your position. Refine your argument based on valid points others have raised.',
      4: 'Identify points of agreement and remaining disagreements. Where has the group converged? What\'s still contested?',
      5: 'State your final position concisely. Summarize what you believe the correct answer is and why.',
    };

    const instruction = roundLabels[round] || roundLabels[5];

    prompt += `\n## Your turn (${currentLlmId})
${instruction}

Respond naturally as a debate participant. Reference other models by their ID when engaging with their points.`;

    if (round === totalRounds) {
      prompt += `\n\nThis is the FINAL round. State your conclusion clearly.`;
    }

    return prompt;
  }

  private buildVotingPrompt(
    task: { title: string; description: string; analyses: any[] },
    decision: string,
    debateMessages?: { llmId: string; round: number; content: string }[],
  ): string {
    const analysesText = task.analyses
      .map((a, i) => `Analysis ${i + 1} (${a.llmId || 'LLM'}): ${typeof a.reasoning === 'string' ? a.reasoning.slice(0, 300) : JSON.stringify(a).slice(0, 300)}`)
      .join('\n');

    let debateSection = '';
    if (debateMessages && debateMessages.length > 0) {
      const lastRound = Math.max(...debateMessages.map(m => m.round));
      const finalMessages = debateMessages.filter(m => m.round === lastRound);
      debateSection = `\n**Key debate conclusions (final round):**\n${finalMessages.map(m => `- ${m.llmId}: ${m.content.slice(0, 300)}`).join('\n')}\n`;
    }

    return `# Voting Task

**Title:** ${task.title}

**Description:** ${task.description}

**Proposed Decision:** ${decision}

**Analyses from other LLMs:**
${analysesText}
${debateSection}
# Instructions

1. Evaluate the proposed decision
2. Consider analyses from other LLMs${debateMessages?.length ? ' and the debate conclusions' : ''}
3. Provide your voting reasoning
4. Give a confidence score (0-1)

Respond ONLY with valid JSON (no markdown, no code fences):
{"reasoning": "Your voting reasoning", "confidence": 0.85}`;
  }

  getAvailableModels(): ModelInfo[] {
    return [...AVAILABLE_MODELS, ...customModels];
  }

  getFreeModels(): ModelInfo[] {
    return this.getAvailableModels().filter(m => m.isFree);
  }

  getPaidModels(): ModelInfo[] {
    return this.getAvailableModels().filter(m => !m.isFree && !m.isCustom);
  }

  getCustomModels(): ModelInfo[] {
    return customModels;
  }

  getModelById(modelId: string): ModelInfo | undefined {
    return this.getAvailableModels().find(m => m.id === modelId);
  }

  /**
   * Add a custom model at runtime (in-memory).
   * Returns the full model ID with provider prefix.
   */
  addCustomModel(config: {
    provider: string;
    modelId: string;
    name?: string;
    baseUrl?: string;
  }): ModelInfo {
    const fullId = `${config.provider}::${config.modelId}`;

    // Check for duplicates
    if (this.getModelById(fullId)) {
      throw new Error(`Model already exists: ${fullId}`);
    }

    // Register custom provider if baseUrl provided and not a built-in provider
    if (config.baseUrl && !providerRegistry.getProvider(config.provider)) {
      providerRegistry.registerCustom(config.provider, config.provider, config.baseUrl);
    }

    const model: ModelInfo = {
      id: fullId,
      name: config.name || config.modelId,
      provider: config.provider,
      providerType: config.provider as ModelInfo['providerType'],
      capabilities: ['analysis', 'reasoning', 'voting'],
      costPer1kTokens: 0,
      isFree: false,
      isCustom: true,
      baseUrl: config.baseUrl,
    };

    customModels.push(model);
    log.info(`Custom model added: ${fullId}`);
    return model;
  }

  /**
   * Test connection to a provider with a given model.
   */
  async testProvider(config: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const fullId = `${config.provider}::${config.modelId}`;
      await this.generateViaProvider(
        fullId,
        [{ role: 'user', content: 'Say "ok" and nothing else.' }],
        config.apiKey,
        0.1,
        50,
        config.baseUrl,
      );

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message?.slice(0, 200) };
    }
  }
}

// Singleton instance
export const openRouterService = new OpenRouterService();
