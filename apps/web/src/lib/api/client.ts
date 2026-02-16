// API Client
import axios, { AxiosInstance } from "axios";
import type { SystemStats } from "@/lib/store/stats";
import type { Task, DebateMessage } from "@/lib/store/tasks";

// Get API URL from localStorage or env var
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("api_url");
    if (stored) return stored;
  }
  return process.env.NEXT_PUBLIC_API_URL || "";
};

const API_BASE_URL = getApiUrl();

interface HealthResponse {
  status: string;
  timestamp: string;
}

interface TasksResponse {
  tasks: Task[];
}

interface TaskResponse {
  task: Task;
  analyses?: any[];
  votes?: any[];
  debateMessages?: DebateMessage[];
  consensus?: any;
}

export interface LLMModel {
  id: string;
  name: string;
  provider: string;
  providerType?: string;
  capabilities?: string[];
  costPer1kTokens?: number;
  outputCostPer1kTokens?: number;
  isFree?: boolean;
  isCustom?: boolean;
  baseUrl?: string;
}

export interface ProviderInfo {
  id: string;
  name: string;
  requiresApiKey: boolean;
  defaultBaseUrl?: string;
  description: string;
}

interface LLMsResponse {
  models: LLMModel[];
  custom?: LLMModel[];
  providers?: ProviderInfo[];
}

interface AddCustomModelRequest {
  provider: string;
  modelId: string;
  name?: string;
  apiKey?: string;
  baseUrl?: string;
}

interface TestProviderResponse {
  success: boolean;
  error?: string;
}

interface ProvidersResponse {
  providers: ProviderInfo[];
}

interface ConsensusResponse {
  taskId: string;
  finalDecision: string;
  confidence: number;
  agreementLevel: number;
  totalTokensUsed?: number;
  totalCost?: number;
  reachedAt: string;
}

interface WalletBalanceResponse {
  address: string;
  balance: string;
  error?: string;
}

interface ValidateApiKeyResponse {
  valid: boolean;
  error?: string;
}

export interface BurnQuoteResponse {
  baseBurn: string;
  discount: number;
  actualBurn: string;
}

interface ExtendedAxiosInstance extends AxiosInstance {
  getHealth(): Promise<HealthResponse>;
  getStats(): Promise<SystemStats>;
  getTasks(params?: {
    limit?: number;
    status?: string;
  }): Promise<TasksResponse>;
  getTask(taskId: string): Promise<TaskResponse>;
  createTask(data: {
    title: string;
    description: string;
    criteria: string[];
    assignedLLMs: string[];
    data?: Record<string, unknown>;
    deadline?: string;
    customApiKey?: string;
    providerKeys?: Record<string, string>;
    providerBaseUrls?: Record<string, string>;
    burnTxHash?: string;
    userAddress?: string;
  }): Promise<TaskResponse>;
  getBurnQuote(address: string): Promise<BurnQuoteResponse>;
  getLLMs(): Promise<LLMsResponse>;
  getLLM(modelId: string): Promise<LLMModel>;
  getConsensus(taskId: string): Promise<ConsensusResponse>;
  getWalletBalance(address: string): Promise<WalletBalanceResponse>;
  validateApiKey(apiKey: string): Promise<ValidateApiKeyResponse>;
  getProviders(): Promise<ProvidersResponse>;
  addCustomModel(data: AddCustomModelRequest): Promise<{ success: boolean; model?: LLMModel; error?: string }>;
  testProvider(data: AddCustomModelRequest): Promise<TestProviderResponse>;
}

const baseClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300_000, // 5 min — LLM calls can take a while
  headers: {
    "Content-Type": "application/json",
  },
});

// Update baseURL when it changes in localStorage
if (typeof window !== "undefined") {
  // Watch for localStorage changes and update axios instance
  const originalSetItem = localStorage.setItem;
  localStorage.setItem = function (key, value) {
    originalSetItem.call(this, key, value);
    if (key === "api_url") {
      baseClient.defaults.baseURL =
        value || process.env.NEXT_PUBLIC_API_URL || "";
    }
  };
}

// Extend the axios instance with custom methods
export const apiClient = baseClient as ExtendedAxiosInstance;

// Health check
apiClient.getHealth = async () => {
  const response = await baseClient.get("/health");
  return response.data;
};

// System stats
apiClient.getStats = async () => {
  const response = await baseClient.get("/api/stats");
  return response.data;
};

// Tasks
apiClient.getTasks = async (params?: { limit?: number; status?: string }) => {
  const response = await baseClient.get("/api/tasks", { params });
  return response.data;
};

apiClient.getTask = async (taskId: string) => {
  const response = await baseClient.get(`/api/tasks/${taskId}`);
  return response.data;
};

apiClient.createTask = async (data: {
  title: string;
  description: string;
  criteria: string[];
  assignedLLMs: string[];
  data?: Record<string, unknown>;
  deadline?: string;
  customApiKey?: string;
  providerKeys?: Record<string, string>;
  providerBaseUrls?: Record<string, string>;
  burnTxHash?: string;
  userAddress?: string;
}) => {
  const response = await baseClient.post("/api/tasks", data);
  return response.data;
};

// Burn quote
apiClient.getBurnQuote = async (address: string) => {
  const response = await baseClient.get(`/api/tasks/burn-quote/${address}`);
  return response.data;
};

// LLMs
apiClient.getLLMs = async () => {
  const response = await baseClient.get("/api/llms");
  return response.data;
};

apiClient.getLLM = async (modelId: string) => {
  const response = await baseClient.get(`/api/llms/${modelId}`);
  return response.data;
};

// Consensus
apiClient.getConsensus = async (taskId: string) => {
  const response = await baseClient.get(`/api/consensus/${taskId}`);
  return response.data;
};

// Wallet
apiClient.getWalletBalance = async (address: string) => {
  const response = await baseClient.get(`/api/wallet/balance/${address}`);
  return response.data;
};

// API Key validation
apiClient.validateApiKey = async (apiKey: string) => {
  const response = await baseClient.post("/api/llms/validate", { apiKey });
  return response.data;
};

// Providers
apiClient.getProviders = async () => {
  const response = await baseClient.get("/api/providers");
  return response.data;
};

apiClient.addCustomModel = async (data: AddCustomModelRequest) => {
  const response = await baseClient.post("/api/llms/custom", data);
  return response.data;
};

apiClient.testProvider = async (data: AddCustomModelRequest) => {
  const response = await baseClient.post("/api/llms/test", data);
  return response.data;
};

// ===== LLM Model Cache =====

const LLM_CACHE_KEY = 'cached_llm_models';
const LLM_CACHE_TTL = 60 * 60 * 1000; // 1 hour

interface LLMCache {
  models: LLMModel[];
  timestamp: number;
}

function getCachedModels(): LLMModel[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LLM_CACHE_KEY);
    if (!raw) return null;
    const cache: LLMCache = JSON.parse(raw);
    if (Date.now() - cache.timestamp > LLM_CACHE_TTL) return null;
    return cache.models;
  } catch {
    return null;
  }
}

function setCachedModels(models: LLMModel[]): void {
  if (typeof window === "undefined") return;
  const cache: LLMCache = { models, timestamp: Date.now() };
  try {
    localStorage.setItem(LLM_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // localStorage full — silently ignore
  }
}

export function clearLLMCache(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(LLM_CACHE_KEY);
}

/**
 * Fetch all LLM models (curated + OpenRouter catalog + local custom), merged and cached.
 * Returns cached data if available and TTL is valid.
 * On API failure, returns stale cache if available.
 */
export async function fetchAllModels(forceRefresh = false): Promise<LLMModel[]> {
  // Check cache first
  if (!forceRefresh) {
    const cached = getCachedModels();
    if (cached) return cached;
  }

  // Load custom models from localStorage
  let localCustomModels: LLMModel[] = [];
  if (typeof window !== "undefined") {
    const savedCustomModels = localStorage.getItem("custom_models");
    if (savedCustomModels) {
      try {
        localCustomModels = JSON.parse(savedCustomModels) as LLMModel[];
      } catch { /* ignore */ }
    }
  }

  try {
    // Fetch curated models from backend (has cost info)
    const res = await apiClient.getLLMs();
    const curatedModels = res.models || [];
    const curatedMap = new Map(curatedModels.map((m) => [m.id, m]));

    // Fetch full OpenRouter catalog
    let fetchedModels: LLMModel[] = [];
    try {
      const apiBase =
        (typeof window !== "undefined" && localStorage.getItem("api_url")) ||
        process.env.NEXT_PUBLIC_API_URL ||
        "http://localhost:3001";
      const fetchRes = await fetch(`${apiBase}/api/llms/fetch`);
      if (fetchRes.ok) {
        const fetchData = await fetchRes.json();
        fetchedModels = (fetchData.models || []).map((m: any) => {
          const curated = curatedMap.get(m.id);
          return {
            id: m.id,
            name: curated?.name || m.name,
            provider: curated?.provider || m.provider || m.id.split("/")[0],
            isFree: m.isFree ?? curated?.isFree,
            costPer1kTokens: curated?.costPer1kTokens || 0,
            capabilities: curated?.capabilities || [],
            contextLength: m.contextLength,
          } as LLMModel;
        });
      }
    } catch {
      // Fall back to curated models only
    }

    // Merge: fetched catalog + curated-only models + custom models
    const fetchedIds = new Set(fetchedModels.map((m) => m.id));
    const allModels = [
      ...fetchedModels,
      ...curatedModels.filter((m) => !fetchedIds.has(m.id)),
      ...localCustomModels.filter(
        (m) => !fetchedIds.has(m.id) && !curatedMap.has(m.id),
      ),
    ];

    setCachedModels(allModels);
    return allModels;
  } catch {
    // API down — return stale cache if available, otherwise custom models only
    const stale = getCachedModels();
    if (stale) return stale;

    // Force read stale cache (ignoring TTL)
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(LLM_CACHE_KEY);
        if (raw) {
          const cache: LLMCache = JSON.parse(raw);
          return cache.models;
        }
      } catch { /* ignore */ }
    }

    return localCustomModels;
  }
}

// ===== Model Selection for Tasks =====

// Default free models that are enabled on first visit
// These are the exact free models from backend's AVAILABLE_MODELS
const DEFAULT_FREE_MODELS = [
  "deepseek/deepseek-r1-0528:free",
  "stepfun/step-3.5-flash:free",
  "arcee-ai/trinity-large-preview:free",
  "upstage/solar-pro-3:free",
  "google/gemma-3-12b-it:free",
  "nvidia/nemotron-nano-9b-v2:free",
];

/**
 * Get the set of enabled model IDs from localStorage.
 * Returns default free models if no selection exists.
 */
export function getEnabledModels(): Set<string> {
  if (typeof window === "undefined") return new Set(DEFAULT_FREE_MODELS);

  try {
    const saved = localStorage.getItem("enabled_models");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return new Set(parsed);
      }
    }
  } catch {
    // Ignore parse errors
  }

  // First visit - enable all default free models
  const defaults = new Set(DEFAULT_FREE_MODELS);
  localStorage.setItem("enabled_models", JSON.stringify([...defaults]));
  return defaults;
}

/**
 * Set the enabled models in localStorage.
 * Ensures at least one free model remains enabled.
 */
export function setEnabledModels(modelIds: string[]): void {
  if (typeof window === "undefined") return;

  const filtered = modelIds.filter((id) => {
    // Keep all non-free models (user can disable them)
    if (!id.includes(":free")) return true;
    // For free models, keep them
    return true;
  });

  // Prevent disabling all models - keep at least one free model
  const freeModels = filtered.filter((id) => id.includes(":free"));
  if (freeModels.length === 0 && DEFAULT_FREE_MODELS.length > 0) {
    filtered.push(DEFAULT_FREE_MODELS[0]);
  }

  localStorage.setItem("enabled_models", JSON.stringify(filtered));
}

/**
 * Filter models to only include enabled ones.
 * Custom models are always included.
 */
export function filterEnabledModels(models: LLMModel[]): LLMModel[] {
  const enabled = getEnabledModels();
  return models.filter((m) => enabled.has(m.id) || m.isCustom);
}

/**
 * Check if a specific model is enabled.
 */
export function isModelEnabled(modelId: string): boolean {
  const enabled = getEnabledModels();
  return enabled.has(modelId);
}

/**
 * Toggle a model's enabled state.
 */
export function toggleModelEnabled(modelId: string): boolean {
  const enabled = getEnabledModels();
  const newState = new Set(enabled);

  if (newState.has(modelId)) {
    // Prevent disabling if it's the last free model
    const isFree = modelId.includes(":free");
    if (isFree) {
      const otherFree = [...newState].filter((id) => id.includes(":free") && id !== modelId);
      if (otherFree.length === 0) {
        // Can't disable the last free model
        return false;
      }
    }
    newState.delete(modelId);
  } else {
    newState.add(modelId);
  }

  setEnabledModels([...newState]);

  // Dispatch event for other tabs/components
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("llm-models-changed", { detail: { modelId } }));
  }

  return newState.has(modelId);
}

/**
 * Enable all models of a given type.
 */
export function enableAllModels(models: LLMModel[], type?: "free" | "paid"): void {
  const toEnable = type
    ? models.filter((m) => (type === "free" ? m.isFree : !m.isFree && !m.isCustom))
    : models.filter((m) => !m.isCustom);

  const enabled = getEnabledModels();
  toEnable.forEach((m) => enabled.add(m.id));
  setEnabledModels([...enabled]);

  // Dispatch event for other tabs/components
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("llm-models-changed", { detail: { type: "enableAll" } }));
  }
}

/**
 * Disable all models of a given type.
 * Keeps at least one free model enabled.
 */
export function disableAllModels(models: LLMModel[], type?: "free" | "paid"): void {
  const enabled = getEnabledModels();
  const toDisable = type
    ? models.filter((m) => (type === "free" ? m.isFree : !m.isFree && !m.isCustom))
    : models.filter((m) => !m.isCustom);

  // Check if disabling would remove all free models
  const freeModelsToDisable = toDisable.filter((m) => m.isFree);
  const currentFreeModels = [...enabled].filter((id) => id.includes(":free"));

  if (freeModelsToDisable.length > 0 && currentFreeModels.length <= freeModelsToDisable.length) {
    // Keep at least one free model
    const toKeep = freeModelsToDisable[0];
    toDisable.splice(toDisable.findIndex((m) => m.id === toKeep.id), 1);
  }

  toDisable.forEach((m) => enabled.delete(m.id));
  setEnabledModels([...enabled]);

  // Dispatch event for other tabs/components
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("llm-models-changed", { detail: { type: "disableAll" } }));
  }
}

/**
 * Get count of enabled models by type.
 */
export function getEnabledModelCount(models: LLMModel[]): { free: number; paid: number; total: number } {
  const enabled = getEnabledModels();
  const freeEnabled = models.filter((m) => m.isFree && enabled.has(m.id)).length;
  const paidEnabled = models.filter((m) => !m.isFree && !m.isCustom && enabled.has(m.id)).length;
  return { free: freeEnabled, paid: paidEnabled, total: freeEnabled + paidEnabled };
}

// Export standalone functions for backwards compatibility
export const getHealth = apiClient.getHealth;
export const getStats = apiClient.getStats;
export const getTasks = apiClient.getTasks;
export const getTask = apiClient.getTask;
export const createTask = apiClient.createTask;
export const getBurnQuote = apiClient.getBurnQuote;
export const getLLMs = apiClient.getLLMs;
export const getLLM = apiClient.getLLM;
export const getConsensus = apiClient.getConsensus;
export const getWalletBalance = apiClient.getWalletBalance;
export const validateApiKey = apiClient.validateApiKey;
export const getProviders = apiClient.getProviders;
export const addCustomModel = apiClient.addCustomModel;
export const testProvider = apiClient.testProvider;
