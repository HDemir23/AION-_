"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Brain,
  CheckCircle2,
  Zap,
  DollarSign,
  RefreshCw,
  Search,
  Plus,
  X,
  Trash2,
  Loader2,
  Settings,
  Server,
  Eye,
  EyeOff,
  AlertCircle,
  Terminal,
  Check,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { apiClient, getEnabledModels, toggleModelEnabled, enableAllModels, disableAllModels, getEnabledModelCount, fetchAllModels, clearLLMCache } from "@/lib/api/client";

interface FetchedModel {
  id: string;
  name: string;
  provider: string;
  capabilities?: string[];
  costPer1kTokens: number;
  outputCostPer1kTokens?: number;
  isFree: boolean;
  contextLength?: number;
  isCustom?: boolean;
  providerType?: string;
}

interface FetchResult {
  free: FetchedModel[];
  paid: FetchedModel[];
  total: number;
}

interface CustomModelEntry {
  id: string;
  provider: string;
  modelId: string;
  name: string;
  apiKey?: string;
  baseUrl?: string;
  addedAt: string;
}

interface ProviderPreset {
  id: string;
  name: string;
  description: string;
  placeholder: { key: string; model: string };
  defaultBaseUrl?: string;
  noApiKey?: boolean;
  models: { id: string; name: string }[];
}

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude Haiku, Sonnet, Opus",
    placeholder: { key: "sk-ant-api03-...", model: "claude-haiku-4-20250414" },
    models: [
      { id: "claude-haiku-4-20250414", name: "Claude 4 Haiku" },
      { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4" },
      { id: "claude-opus-4-20250514", name: "Claude Opus 4" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    description: "GPT-4.1, GPT-4.1-mini, o3-mini",
    placeholder: { key: "sk-...", model: "gpt-4.1" },
    models: [
      { id: "gpt-4.1", name: "GPT-4.1" },
      { id: "gpt-4.1-mini", name: "GPT-4.1 Mini" },
      { id: "gpt-4.1-nano", name: "GPT-4.1 Nano" },
      { id: "o3-mini", name: "o3-mini" },
    ],
  },
  {
    id: "openai-compat",
    name: "GLM (Zhipu AI)",
    description: "GLM-5, GLM-4.x — pay-per-use (standard endpoint)",
    placeholder: { key: "your-glm-api-key", model: "glm-5" },
    defaultBaseUrl: "https://api.z.ai/api/paas/v4",
    models: [
      { id: "glm-5", name: "GLM-5 (Latest)" },
      { id: "glm-4.7", name: "GLM-4.7" },
      { id: "glm-4.7-flash", name: "GLM-4.7 Flash" },
      { id: "glm-4.6", name: "GLM-4.6" },
      { id: "glm-4.5", name: "GLM-4.5" },
    ],
  },
  {
    id: "openai-compat",
    name: "GLM Coding Plan",
    description: "Z.AI Coding Plan subscription (GLM-4.5/4.6/4.7)",
    placeholder: { key: "your-glm-api-key", model: "glm-4.7" },
    defaultBaseUrl: "https://api.z.ai/api/coding/paas/v4",
    models: [
      { id: "glm-4.7", name: "GLM-4.7" },
      { id: "glm-4.6", name: "GLM-4.6" },
      { id: "glm-4.5", name: "GLM-4.5" },
      { id: "glm-4.5-air", name: "GLM-4.5 Air" },
    ],
  },
  {
    id: "openai-compat",
    name: "OpenClaw",
    description: "Claude Max proxy (OpenAI-compat, local)",
    placeholder: { key: "not-needed", model: "claude-max" },
    defaultBaseUrl: "http://localhost:3456/v1",
    noApiKey: true,
    models: [
      { id: "claude-max", name: "Claude Max (via proxy)" },
    ],
  },
  {
    id: "ollama",
    name: "Ollama",
    description: "Local LLMs (Llama, Mistral, Qwen, etc.)",
    placeholder: { key: "", model: "llama3.3:70b" },
    defaultBaseUrl: "http://localhost:11434/v1",
    noApiKey: true,
    models: [
      { id: "llama3.3:70b", name: "Llama 3.3 70B" },
      { id: "llama3.3:8b", name: "Llama 3.3 8B" },
      { id: "mistral:7b", name: "Mistral 7B" },
      { id: "qwen2.5:72b", name: "Qwen 2.5 72B" },
      { id: "deepseek-r1:32b", name: "DeepSeek R1 32B" },
      { id: "gemma3:27b", name: "Gemma 3 27B" },
    ],
  },
  {
    id: "openai-compat",
    name: "LM Studio",
    description: "Local models via LM Studio server",
    placeholder: { key: "lm-studio", model: "local-model" },
    defaultBaseUrl: "http://localhost:1234/v1",
    noApiKey: true,
    models: [],
  },
  {
    id: "openai-compat",
    name: "Custom Endpoint",
    description: "Any OpenAI-compatible API (Together, Fireworks, etc.)",
    placeholder: { key: "your-api-key", model: "model-name" },
    models: [],
  },
];

export default function LLMsPage() {
  const [mounted, setMounted] = useState(false);
  const [models, setModels] = useState<FetchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"free" | "paid" | "custom">("free");
  const [searchQuery, setSearchQuery] = useState("");

  // Model selection state
  const [enabledModelIds, setEnabledModelIds] = useState<Set<string>>(new Set());
  const [enabledCount, setEnabledCount] = useState<{ free: number; paid: number; total: number }>({ free: 0, paid: 0, total: 0 });

  // Setup panel
  const [showSetup, setShowSetup] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<ProviderPreset | null>(null);
  const [customModels, setCustomModels] = useState<CustomModelEntry[]>([]);

  // Add model form
  const [formProvider, setFormProvider] = useState("");
  const [formModelId, setFormModelId] = useState("");
  const [formName, setFormName] = useState("");
  const [formApiKey, setFormApiKey] = useState("");
  const [formBaseUrl, setFormBaseUrl] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null);
  const [adding, setAdding] = useState(false);

  const fetchModels = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const allModels = await fetchAllModels(forceRefresh) as FetchedModel[];
      const free = allModels.filter((m) => m.isFree && !m.isCustom);
      const paid = allModels.filter((m) => !m.isFree && !m.isCustom);
      setModels({ free, paid, total: free.length + paid.length });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    fetchModels();

    // Load enabled models from localStorage
    const enabled = getEnabledModels();
    setEnabledModelIds(enabled);

    const saved = localStorage.getItem("custom_models_registry");
    if (saved) {
      try {
        setCustomModels(JSON.parse(saved));
      } catch { /* ignore */ }
    }
  }, [fetchModels]);

  // Update enabled count when models or enabled IDs change
  useEffect(() => {
    if (models) {
      const allModels = [...models.free, ...models.paid];
      const count = getEnabledModelCount(allModels);
      setEnabledCount(count);
    }
  }, [models, enabledModelIds]);

  const saveCustomModels = useCallback((updated: CustomModelEntry[]) => {
    setCustomModels(updated);
    localStorage.setItem("custom_models_registry", JSON.stringify(updated));
    const forTaskCreate = updated.map((m) => ({
      id: m.id,
      name: m.name,
      provider: m.provider,
      providerType: m.provider,
      capabilities: ["analysis", "reasoning", "voting"],
      costPer1kTokens: 0,
      isFree: false,
      isCustom: true,
      baseUrl: m.baseUrl,
    }));
    localStorage.setItem("custom_models", JSON.stringify(forTaskCreate));
  }, []);

  const selectPreset = useCallback((preset: ProviderPreset) => {
    setSelectedPreset(preset);
    setFormProvider(preset.id);
    setFormModelId("");
    setFormName("");
    setFormApiKey("");
    setFormBaseUrl(preset.defaultBaseUrl || "");
    setTestResult(null);

    const savedKey = localStorage.getItem(
      `provider_key_${preset.name.toLowerCase().replace(/\s+/g, "_")}`,
    );
    if (savedKey) setFormApiKey(savedKey);
  }, []);

  const handleTest = useCallback(async () => {
    if (!formModelId) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiClient.testProvider({
        provider: formProvider,
        modelId: formModelId,
        apiKey: formApiKey || undefined,
        baseUrl: formBaseUrl || undefined,
      });
      setTestResult(result);
    } catch (err: any) {
      setTestResult({ success: false, error: err?.message || "Network error" });
    } finally {
      setTesting(false);
    }
  }, [formProvider, formModelId, formApiKey, formBaseUrl]);

  const handleAdd = useCallback(async () => {
    if (!formProvider || !formModelId) return;
    setAdding(true);
    try {
      const result = await apiClient.addCustomModel({
        provider: formProvider,
        modelId: formModelId,
        name: formName || formModelId,
        apiKey: formApiKey || undefined,
        baseUrl: formBaseUrl || undefined,
      });

      if (result.success) {
        const entry: CustomModelEntry = {
          id: `${formProvider}::${formModelId}`,
          provider: selectedPreset?.name || formProvider,
          modelId: formModelId,
          name: formName || formModelId,
          apiKey: formApiKey ? "***" : undefined,
          baseUrl: formBaseUrl || undefined,
          addedAt: new Date().toISOString(),
        };

        const updated = [...customModels, entry];
        saveCustomModels(updated);

        if (formApiKey) {
          const keyName = `provider_key_${(selectedPreset?.name || formProvider).toLowerCase().replace(/\s+/g, "_")}`;
          localStorage.setItem(keyName, formApiKey);
        }

        // Invalidate cache so other pages pick up the new model
        clearLLMCache();

        setFormModelId("");
        setFormName("");
        setTestResult(null);
        setActiveTab("custom");
      } else {
        setTestResult({ success: false, error: result.error || "Failed to add model" });
      }
    } catch (err: any) {
      setTestResult({ success: false, error: err?.message || "Failed" });
    } finally {
      setAdding(false);
    }
  }, [formProvider, formModelId, formName, formApiKey, formBaseUrl, selectedPreset, customModels, saveCustomModels]);

  const handleRemoveCustomModel = useCallback(
    (id: string) => {
      const updated = customModels.filter((m) => m.id !== id);
      saveCustomModels(updated);
    },
    [customModels, saveCustomModels],
  );

  // Toggle model enabled state
  const handleToggleModel = useCallback((modelId: string) => {
    const newState = toggleModelEnabled(modelId);
    if (newState) {
      setEnabledModelIds((prev) => {
        const updated = new Set(prev);
        updated.add(modelId);
        return updated;
      });
    } else {
      setEnabledModelIds((prev) => {
        const updated = new Set(prev);
        updated.delete(modelId);
        return updated;
      });
    }
  }, []);

  // Bulk actions
  const handleEnableAll = useCallback(() => {
    if (!models) return;
    const type = activeTab === "free" ? "free" : activeTab === "paid" ? "paid" : undefined;
    enableAllModels([...models.free, ...models.paid], type);
    setEnabledModelIds(getEnabledModels());
  }, [models, activeTab]);

  const handleDisableAll = useCallback(() => {
    if (!models) return;
    const type = activeTab === "free" ? "free" : activeTab === "paid" ? "paid" : undefined;
    disableAllModels([...models.free, ...models.paid], type);
    setEnabledModelIds(getEnabledModels());
  }, [models, activeTab]);

  if (!mounted) return null;

  const currentModels =
    activeTab === "custom"
      ? []
      : models
        ? (activeTab === "free" ? models.free : models.paid) || []
        : [];

  const filteredModels = currentModels.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    
      m.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.provider.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredCustom = customModels.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.modelId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.provider.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const formatPrice = (price: number | undefined) => {
    if (price == null || price === 0) return "FREE";
    if (price < 0.0001) return `$${price.toFixed(6)}`;
    if (price < 0.01) return `$${price.toFixed(5)}`;
    return `$${price.toFixed(4)}`;
  };

  const inputClass =
    "w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)] focus:shadow-[var(--glow-sm)]";

  return (
    <div>
      <header className="sticky top-0 z-40 h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              LLM Models
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => fetchModels(true)} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button variant="primary" size="sm" onClick={() => setShowSetup(!showSetup)}>
              <Settings className="h-3.5 w-3.5 mr-1" />
              Setup
            </Button>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8 max-w-4xl">
        {error && (
          <div className="bg-[var(--accent-red-bg)] border border-[var(--accent-red)] rounded p-3 mb-4">
            <p className="text-xs text-[var(--accent-red)]">{error}</p>
          </div>
        )}

        {/* ===== SETUP PANEL ===== */}
        {showSetup && (
          <div className="mb-6 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Plus className="h-3.5 w-3.5" /> Add Custom Model
                  </span>
                  <button
                    onClick={() => { setShowSetup(false); setSelectedPreset(null); }}
                    className="text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </CardTitle>
              </CardHeader>
              <CardBody className="space-y-4">
                {/* Provider Selection Grid */}
                <div>
                  <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-2">
                    Select Provider
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {PROVIDER_PRESETS.map((preset, i) => (
                      <button
                        key={`${preset.name}-${i}`}
                        onClick={() => selectPreset(preset)}
                        className={`p-3 rounded border text-left transition-all ${
                          selectedPreset?.name === preset.name
                            ? "border-[var(--accent-green)] bg-[var(--accent-green)]/5 shadow-[var(--glow-sm)]"
                            : "border-[var(--border-primary)] hover:border-[var(--text-dim)]"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {preset.name}
                        </p>
                        <p className="text-[9px] text-[var(--text-dim)] mt-0.5 line-clamp-2">
                          {preset.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Model Configuration Form */}
                {selectedPreset && (
                  <div className="border-t border-[var(--border-primary)] pt-4 space-y-3">
                    <p className="text-xs text-[var(--accent-green)] font-semibold">
                      {selectedPreset.name} Configuration
                    </p>

                    {/* Quick model select */}
                    {selectedPreset.models.length > 0 && (
                      <div>
                        <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                          Quick Select
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedPreset.models.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => { setFormModelId(m.id); setFormName(m.name); }}
                              className={`px-2.5 py-1.5 rounded text-[10px] border transition-all ${
                                formModelId === m.id
                                  ? "border-[var(--accent-green)] bg-[var(--accent-green)]/10 text-[var(--accent-green)]"
                                  : "border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:border-[var(--text-dim)]"
                              }`}
                            >
                              {m.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Model ID */}
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                        Model ID *
                      </label>
                      <input
                        type="text"
                        value={formModelId}
                        onChange={(e) => setFormModelId(e.target.value)}
                        placeholder={selectedPreset.placeholder.model}
                        className={inputClass}
                      />
                    </div>

                    {/* Display Name */}
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder={formModelId || "Model name"}
                        className={inputClass}
                      />
                    </div>

                    {/* API Key */}
                    {!selectedPreset.noApiKey && (
                      <div>
                        <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                          API Key *
                        </label>
                        <div className="relative">
                          <input
                            type={showApiKey ? "text" : "password"}
                            value={formApiKey}
                            onChange={(e) => setFormApiKey(e.target.value)}
                            placeholder={selectedPreset.placeholder.key}
                            className={`${inputClass} pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                          >
                            {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Base URL */}
                    {(selectedPreset.defaultBaseUrl || selectedPreset.name === "Custom Endpoint") && (
                      <div>
                        <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                          Base URL{selectedPreset.name === "Custom Endpoint" ? " *" : ""}
                        </label>
                        <input
                          type="text"
                          value={formBaseUrl}
                          onChange={(e) => setFormBaseUrl(e.target.value)}
                          placeholder={selectedPreset.defaultBaseUrl || "https://api.example.com/v1"}
                          className={inputClass}
                        />
                        {selectedPreset.defaultBaseUrl && (
                          <p className="text-[9px] text-[var(--text-dim)] mt-0.5">
                            Default: {selectedPreset.defaultBaseUrl}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Test Result */}
                    {testResult && (
                      <div className={`flex items-center gap-2 p-2 rounded border ${
                        testResult.success
                          ? "bg-[var(--accent-green)]/5 border-[var(--accent-green)]"
                          : "bg-[var(--accent-red)]/5 border-[var(--accent-red)]"
                      }`}>
                        {testResult.success ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                        )}
                        <span className={`text-xs ${testResult.success ? "text-[var(--accent-green)]" : "text-[var(--accent-red)]"}`}>
                          {testResult.success ? "Connection successful!" : testResult.error || "Connection failed"}
                        </span>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-1">
                      <Button variant="secondary" size="sm" onClick={handleTest} disabled={!formModelId || testing} className="flex-1">
                        {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Zap className="h-3.5 w-3.5 mr-1" />}
                        Test Connection
                      </Button>
                      <Button variant="primary" size="sm" onClick={handleAdd} disabled={!formModelId || adding} className="flex-1">
                        {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
                        Add Model
                      </Button>
                    </div>

                    <p className="text-[9px] text-[var(--text-dim)]">
                      API keys are stored locally in your browser and only sent to the backend during LLM calls. Never stored server-side.
                    </p>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        )}

        {loading && !models && (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin text-[var(--accent-green)]" />
            <span className="ml-2 text-sm text-[var(--text-dim)]">Fetching models...</span>
          </div>
        )}

        {(models || customModels.length > 0) && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-4 gap-3 mb-6">
              <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                <p className="text-[10px] text-[var(--text-dim)] uppercase">Total</p>
                <p className="text-xl font-bold text-[var(--text-primary)]">
                  {(models?.total || 0) + customModels.length}
                </p>
              </div>
              <div className="bg-[var(--accent-green)]/5 border border-[var(--accent-green)]/30 rounded p-3">
                <p className="text-[10px] text-[var(--accent-green)] uppercase">Free</p>
                <p className="text-xl font-bold text-[var(--accent-green)]">{models?.free.length || 0}</p>
              </div>
              <div className="bg-[var(--accent-yellow)]/5 border border-[var(--accent-yellow)]/30 rounded p-3">
                <p className="text-[10px] text-[var(--accent-yellow)] uppercase">Paid</p>
                <p className="text-xl font-bold text-[var(--accent-yellow)]">{models?.paid.length || 0}</p>
              </div>
              <div className="bg-[var(--accent-purple)]/5 border border-[var(--accent-purple)]/30 rounded p-3">
                <p className="text-[10px] text-[var(--accent-purple)] uppercase">Custom</p>
                <p className="text-xl font-bold text-[var(--accent-purple)]">{customModels.length}</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab("free")}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-all ${
                    activeTab === "free"
                      ? "bg-[var(--accent-green)] text-black"
                      : "bg-[var(--bg-primary)] border border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Free ({models?.free.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab("paid")}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-all ${
                    activeTab === "paid"
                      ? "bg-[var(--accent-yellow)] text-black"
                      : "bg-[var(--bg-primary)] border border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <DollarSign className="h-3.5 w-3.5" />
                  Paid ({models?.paid.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab("custom")}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-all ${
                    activeTab === "custom"
                      ? "bg-[var(--accent-purple)] text-black"
                      : "bg-[var(--bg-primary)] border border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Server className="h-3.5 w-3.5" />
                  Custom ({customModels.length})
                </button>
              </div>

              {/* Selection count badge */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                  <span className="text-xs text-[var(--text-primary)]">
                    {enabledCount.total} enabled for tasks
                  </span>
                  <span className="text-[10px] text-[var(--text-dim)]">
                    ({enabledCount.free} free + {enabledCount.paid} paid)
                  </span>
                </div>
              </div>
            </div>

            {/* Bulk Actions Bar */}
            {activeTab !== "custom" && (
              <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded mb-4">
                <span className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Select models to enable in task creation
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={handleEnableAll}
                    className="flex items-center gap-1 px-2.5 py-1 text-[10px] border border-[var(--accent-green)] text-[var(--accent-green)] rounded hover:bg-[var(--accent-green-bg)] transition-all"
                  >
                    <Check className="h-3 w-3" />
                    Enable All
                  </button>
                  <button
                    onClick={handleDisableAll}
                    className="flex items-center gap-1 px-2.5 py-1 text-[10px] border border-[var(--text-dim)] text-[var(--text-dim)] rounded hover:border-[var(--accent-red)] hover:text-[var(--accent-red)] transition-all"
                  >
                    <X className="h-3 w-3" />
                    Disable All
                  </button>
                </div>
              </div>
            )}

            {/* Search */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search models..."
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)]"
              />
            </div>

            {/* Model List - Free/Paid */}
            {activeTab !== "custom" && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {activeTab === "free" ? (
                      <Zap className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                    ) : (
                      <DollarSign className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                    )}
                    {activeTab === "free" ? "Free Models" : "Paid Models"} ({filteredModels.length})
                  </CardTitle>
                </CardHeader>
                <CardBody className="max-h-[60vh] overflow-y-auto space-y-2">
                  {filteredModels.length === 0 ? (
                    <p className="text-xs text-[var(--text-dim)] text-center py-4">No models found</p>
                  ) : (
                    filteredModels.map((model) => {
                      const isEnabled = enabledModelIds.has(model.id);
                      return (
                        <div
                          key={model.id}
                          className={`p-3 bg-[var(--bg-primary)] border rounded transition-all ${
                            isEnabled
                              ? "border-[var(--accent-green)] shadow-[var(--glow-sm)]"
                              : "border-[var(--border-primary)] opacity-70 hover:opacity-100"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleToggleModel(model.id)}
                                  className={`flex-shrink-0 w-5 h-5 rounded border flex items-center justify-center transition-all ${
                                    isEnabled
                                      ? "bg-[var(--accent-green)] border-[var(--accent-green)]"
                                      : "border-[var(--border-primary)] hover:border-[var(--accent-green)]"
                                  }`}
                                  title={isEnabled ? "Disable for tasks" : "Enable for tasks"}
                                >
                                  {isEnabled && <Check className="h-3 w-3 text-black" />}
                                </button>
                                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{model.name}</p>
                                {isEnabled && (
                                  <Badge variant="success" className="text-[9px] px-1 py-0">Enabled</Badge>
                                )}
                              </div>
                              <p className="text-[10px] text-[var(--text-dim)] font-mono truncate ml-7">{model.id}</p>
                              <div className="flex items-center gap-2 mt-1 ml-7">
                                <span className="text-[9px] px-1.5 py-0.5 bg-[var(--bg-secondary)] rounded uppercase">{model.provider}</span>
                                {model.contextLength && (
                                  <span className="text-[9px] text-[var(--text-dim)]">{(model.contextLength / 1000).toFixed(0)}k ctx</span>
                                )}
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              {model.isFree ? (
                                <span className="text-[10px] text-[var(--accent-green)] font-bold">FREE</span>
                              ) : (
                                <div>
                                  <p className="text-[10px] text-[var(--text-dim)]">In: {formatPrice(model.costPer1kTokens)}</p>
                                  {model.outputCostPer1kTokens !== undefined && (
                                    <p className="text-[10px] text-[var(--text-dim)]">Out: {formatPrice(model.outputCostPer1kTokens)}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardBody>
              </Card>
            )}

            {/* Custom Models List */}
            {activeTab === "custom" && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Server className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
                      Custom Models ({filteredCustom.length})
                    </span>
                    {customModels.length === 0 && (
                      <Button variant="primary" size="sm" onClick={() => setShowSetup(true)}>
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Add First Model
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-2">
                  {filteredCustom.length === 0 ? (
                    <div className="text-center py-8">
                      <Server className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2" />
                      <p className="text-xs text-[var(--text-dim)]">No custom models yet</p>
                      <p className="text-[10px] text-[var(--text-dim)] mt-1">
                        Click &quot;Setup&quot; to add Anthropic, OpenAI, GLM, OpenClaw, Ollama, or LM Studio models
                      </p>
                    </div>
                  ) : (
                    filteredCustom.map((model) => (
                      <div
                        key={model.id}
                        className="p-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded hover:border-[var(--text-dim)] transition-all group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{model.name}</p>
                              <Badge variant="info">{model.provider}</Badge>
                            </div>
                            <p className="text-[10px] text-[var(--text-dim)] font-mono truncate mt-0.5">{model.id}</p>
                            {model.baseUrl && (
                              <p className="text-[9px] text-[var(--text-dim)] truncate mt-0.5">{model.baseUrl}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="active">ACTIVE</Badge>
                            <button
                              onClick={() => handleRemoveCustomModel(model.id)}
                              className="text-[var(--text-dim)] hover:text-[var(--accent-red)] opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Remove model"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
