// Multi-Provider LLM Abstraction Layer

export interface CompletionParams {
  model: string;
  messages: { role: string; content: string }[];
  temperature?: number;
  maxTokens?: number;
  apiKey?: string;
  baseUrl?: string; // per-request override for OpenAI-compat providers
}

export interface CompletionResult {
  content: string;
  model: string;
}

export interface LLMProvider {
  id: string;
  name: string;
  generateCompletion(params: CompletionParams): Promise<CompletionResult>;
}

export interface ProviderInfo {
  id: string;
  name: string;
  requiresApiKey: boolean;
  defaultBaseUrl?: string;
  description: string;
}

// --- OpenRouter Provider ---

export class OpenRouterProvider implements LLMProvider {
  id = 'openrouter';
  name = 'OpenRouter';

  private baseUrl = 'https://openrouter.ai/api/v1';
  private defaultApiKey = process.env.OPENROUTER_API_KEY || '';

  async generateCompletion(params: CompletionParams): Promise<CompletionResult> {
    const key = params.apiKey || this.defaultApiKey;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 300_000);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.BACKEND_URL || 'http://localhost:3001',
          'X-Title': 'AION Consensus',
        },
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: params.temperature ?? 0.7,
          max_tokens: params.maxTokens ?? 1000,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json() as any;
      return {
        content: data.choices?.[0]?.message?.content || '',
        model: data.model || params.model,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

// --- Anthropic Provider ---

export class AnthropicProvider implements LLMProvider {
  id = 'anthropic';
  name = 'Anthropic';

  private baseUrl = 'https://api.anthropic.com/v1';

  async generateCompletion(params: CompletionParams): Promise<CompletionResult> {
    if (!params.apiKey) {
      throw new Error('Anthropic provider requires an API key');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 300_000);

    // Convert messages: separate system message from user/assistant messages
    const systemMsg = params.messages.find(m => m.role === 'system');
    const chatMessages = params.messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    try {
      const body: Record<string, unknown> = {
        model: params.model,
        messages: chatMessages,
        max_tokens: params.maxTokens ?? 1000,
        temperature: params.temperature ?? 0.7,
      };

      if (systemMsg) {
        body.system = systemMsg.content;
      }

      const response = await fetch(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'x-api-key': params.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Anthropic API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json() as any;
      const content = data.content
        ?.filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('') || '';

      return {
        content,
        model: data.model || params.model,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

// --- OpenAI-Compatible Provider (OpenAI, GLM, Together, Fireworks, Ollama) ---

export class OpenAICompatProvider implements LLMProvider {
  id: string;
  name: string;
  private baseUrl: string;

  constructor(config?: { id?: string; name?: string; baseUrl?: string }) {
    this.id = config?.id || 'openai';
    this.name = config?.name || 'OpenAI';
    this.baseUrl = config?.baseUrl || 'https://api.openai.com/v1';
  }

  async generateCompletion(params: CompletionParams): Promise<CompletionResult> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 300_000);

    // Allow per-request base URL override (for custom endpoints like GLM, OpenClaw)
    const effectiveBaseUrl = params.baseUrl || this.baseUrl;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Ollama doesn't need auth, others do
    if (params.apiKey) {
      headers['Authorization'] = `Bearer ${params.apiKey}`;
    }

    try {
      const response = await fetch(`${effectiveBaseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: params.temperature ?? 0.7,
          max_tokens: params.maxTokens ?? 1000,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMsg = `${this.name} API error (${response.status})`;
        try {
          const parsed = JSON.parse(errorText);
          const detail = parsed?.error?.message || parsed?.message || errorText;
          errorMsg = `${this.name}: ${detail}`;
        } catch {
          errorMsg += `: ${errorText.slice(0, 150)}`;
        }
        throw new Error(errorMsg);
      }

      const data = await response.json() as any;
      return {
        content: data.choices?.[0]?.message?.content || '',
        model: data.model || params.model,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

// --- Provider Registry ---

export class ProviderRegistry {
  private providers: Map<string, LLMProvider> = new Map();

  constructor() {
    // Register built-in providers
    this.register(new OpenRouterProvider());
    this.register(new AnthropicProvider());
    this.register(new OpenAICompatProvider({ id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' }));
    this.register(new OpenAICompatProvider({ id: 'ollama', name: 'Ollama', baseUrl: 'http://localhost:11434/v1' }));
    // Generic OpenAI-compatible (for GLM, OpenClaw, LM Studio, Together, Fireworks, etc.)
    // Base URL is overridden per-request via the custom model's baseUrl
    this.register(new OpenAICompatProvider({ id: 'openai-compat', name: 'OpenAI Compatible', baseUrl: 'https://api.openai.com/v1' }));
  }

  register(provider: LLMProvider): void {
    this.providers.set(provider.id, provider);
  }

  registerCustom(id: string, name: string, baseUrl: string): void {
    this.register(new OpenAICompatProvider({ id, name, baseUrl }));
  }

  getProvider(id: string): LLMProvider | undefined {
    return this.providers.get(id);
  }

  listProviders(): ProviderInfo[] {
    return [
      {
        id: 'openrouter',
        name: 'OpenRouter',
        requiresApiKey: false,
        defaultBaseUrl: 'https://openrouter.ai/api/v1',
        description: 'Access 200+ models through OpenRouter (free models available)',
      },
      {
        id: 'anthropic',
        name: 'Anthropic',
        requiresApiKey: true,
        defaultBaseUrl: 'https://api.anthropic.com/v1',
        description: 'Direct access to Claude models via Anthropic API',
      },
      {
        id: 'openai',
        name: 'OpenAI',
        requiresApiKey: true,
        defaultBaseUrl: 'https://api.openai.com/v1',
        description: 'Direct access to GPT models via OpenAI API',
      },
      {
        id: 'ollama',
        name: 'Ollama',
        requiresApiKey: false,
        defaultBaseUrl: 'http://localhost:11434/v1',
        description: 'Local LLMs via Ollama (no API key needed)',
      },
    ];
  }

  /**
   * Parse a model ID string into provider + model parts.
   * Format: "provider::model_id" or just "model_id" (defaults to openrouter)
   */
  static parseModelId(modelId: string): { providerId: string; model: string } {
    const separatorIndex = modelId.indexOf('::');
    if (separatorIndex !== -1) {
      return {
        providerId: modelId.slice(0, separatorIndex),
        model: modelId.slice(separatorIndex + 2),
      };
    }
    // No prefix — default to openrouter (backward compatible)
    return { providerId: 'openrouter', model: modelId };
  }
}

// Singleton
export const providerRegistry = new ProviderRegistry();
