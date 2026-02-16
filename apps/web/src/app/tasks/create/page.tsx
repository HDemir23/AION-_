"use client";

import { useState, useEffect, useCallback, useMemo, memo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  X,
  Brain,
  CheckCircle2,
  Key,
  AlertCircle,
  Terminal,
  Plug,
  Loader2,
  Server,
  Settings,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { apiClient, type LLMModel, type ProviderInfo, type BurnQuoteResponse, filterEnabledModels, fetchAllModels, clearLLMCache } from "@/lib/api/client";
import { useWalletStore } from "@/lib/store/wallet";
import { useAlertStore } from "@/lib/store/alerts";

type Step = "basic" | "content" | "criteria" | "llms" | "review";
const STEPS: Step[] = ["basic", "content", "criteria", "llms", "review"];

const StepIndicator = memo(function StepIndicator({
  steps,
  current,
}: {
  steps: Step[];
  current: number;
}) {
  return (
    <div className="flex gap-2 mb-6">
      {steps.map((s, i) => (
        <div key={s} className="flex-1">
          <div
            className={`h-0.5 rounded-full transition-all ${
              i <= current
                ? "bg-[var(--accent-green)] shadow-[var(--glow-sm)]"
                : "bg-[var(--border-primary)]"
            }`}
          />
          <p className="text-[10px] text-[var(--text-dim)] mt-1 uppercase tracking-wider">
            {s}
          </p>
        </div>
      ))}
    </div>
  );
});

export default function CreateTaskPage() {
  const router = useRouter();
  const {
    address: walletAddress,
    balance: walletBalance,
    balanceSource,
    isConnected: walletConnected,
  } = useWalletStore();
  const {
    error: showError,
    success: showSuccess,
    warning: showWarning,
    info: showInfo,
  } = useAlertStore();
  const [step, setStep] = useState<Step>("basic");
  const [availableLLMs, setAvailableLLMs] = useState<LLMModel[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [apiKeyValid, setApiKeyValid] = useState<boolean | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [validatingKey, setValidatingKey] = useState(false);
  const [creating, setCreating] = useState(false);
  const [hasSavedApiKey, setHasSavedApiKey] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [testingProvider, setTestingProvider] = useState(false);
  const [customModelForm, setCustomModelForm] = useState({
    provider: "anthropic",
    modelId: "",
    name: "",
    apiKey: "",
    baseUrl: "",
  });
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    content: "",
    criteria: [] as string[],
    assignedLLMs: [] as string[],
    deadline: "",
    customApiKey: "",
  });
  const [newCriteria, setNewCriteria] = useState("");
  const [burnQuote, setBurnQuote] = useState<BurnQuoteResponse | null>(null);
  const [burnStep, setBurnStep] = useState<"idle" | "approving" | "burning" | "creating">("idle");

  const currentStepIndex = STEPS.indexOf(step);

  // Function to load and filter models - reusable for initial load and event handling
  const loadModels = useCallback(async () => {
    const allModels = await fetchAllModels();
    const enabledModels = filterEnabledModels(allModels);
    setAvailableLLMs(enabledModels);
  }, []);

  useEffect(() => {
    // Load saved API key from settings
    const savedApiKey = localStorage.getItem("openrouter_api_key");
    if (savedApiKey) {
      setFormData((prev) => ({ ...prev, customApiKey: savedApiKey }));
      setApiKeyValid(true);
      setHasSavedApiKey(true);
    }

    // Initial load (fetchAllModels handles API failures + stale cache internally)
    loadModels().catch(() => {});

    // Listen for model changes from other components/tabs
    const handleModelsChanged = () => {
      loadModels().catch(() => {
        // Silently fail on refresh
      });
    };

    window.addEventListener("llm-models-changed", handleModelsChanged);
    return () => window.removeEventListener("llm-models-changed", handleModelsChanged);
  }, [loadModels]);

  // Fetch burn quote when entering review step
  useEffect(() => {
    if (step === "review" && walletAddress) {
      apiClient.getBurnQuote(walletAddress).then(setBurnQuote).catch(() => {
        setBurnQuote({ baseBurn: "100.0", discount: 0, actualBurn: "100.0" });
      });
    }
  }, [step, walletAddress]);

  const allSelectedAreFreeOrCustom = useMemo(
    () =>
      formData.assignedLLMs.length > 0 &&
      formData.assignedLLMs.every((llmId) => {
        const model = availableLLMs.find((m) => m.id === llmId);
        return model?.isFree || model?.isCustom;
      }),
    [formData.assignedLLMs, availableLLMs],
  );

  const needsApiKey = !allSelectedAreFreeOrCustom;

  const estimatedCost = useMemo(
    () =>
      formData.assignedLLMs.reduce((total, llmId) => {
        const model = availableLLMs.find((m) => m.id === llmId);
        return total + (model?.costPer1kTokens || 0) * 3 * 5;
      }, 0),
    [formData.assignedLLMs, availableLLMs],
  );

  const validateCurrentStep = useCallback((): boolean => {
    switch (step) {
      case "basic":
        if (!formData.title.trim()) {
          showError("Validation Error", "Task title is required");
          return false;
        }
        if (!formData.description.trim()) {
          showError("Validation Error", "Task description is required");
          return false;
        }
        if (formData.title.length < 5) {
          showWarning(
            "Title Too Short",
            "Please provide a more descriptive title (min 5 characters)",
          );
          return false;
        }
        return true;

      case "content":
        if (!formData.content.trim()) {
          showError("Validation Error", "Content to analyze is required");
          return false;
        }
        return true;

      case "criteria":
        if (formData.criteria.length === 0) {
          showError(
            "Validation Error",
            "At least one evaluation criterion is required",
          );
          return false;
        }
        return true;

      case "llms":
        if (formData.assignedLLMs.length === 0) {
          showError("Validation Error", "Please select at least one LLM model");
          return false;
        }
        if (needsApiKey && !formData.customApiKey) {
          showError(
            "API Key Required",
            "Go to Settings to save your OpenRouter API key",
          );
          return false;
        }
        if (needsApiKey && apiKeyValid === false) {
          showError(
            "Invalid API Key",
            "Your saved API key is invalid. Update it in Settings.",
          );
          return false;
        }
        return true;

      default:
        return true;
    }
  }, [step, formData, needsApiKey, apiKeyValid, showError, showWarning]);

  const handleNext = useCallback(() => {
    if (!validateCurrentStep()) return;
    const next = currentStepIndex + 1;
    if (next < STEPS.length) {
      setStep(STEPS[next]);
      showInfo("Step Completed", `Moving to ${STEPS[next]} step`);
    }
  }, [currentStepIndex, validateCurrentStep, showInfo]);

  const handlePrev = useCallback(() => {
    const prev = currentStepIndex - 1;
    if (prev >= 0) setStep(STEPS[prev]);
  }, [currentStepIndex]);

  const handleAddCriteria = useCallback(() => {
    if (newCriteria.trim()) {
      setFormData((prev) => ({
        ...prev,
        criteria: [...prev.criteria, newCriteria.trim()],
      }));
      setNewCriteria("");
    }
  }, [newCriteria]);

  const handleToggleLLM = useCallback((llmId: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedLLMs: prev.assignedLLMs.includes(llmId)
        ? prev.assignedLLMs.filter((id) => id !== llmId)
        : [...prev.assignedLLMs, llmId],
    }));
  }, []);

  const handleTestCustomModel = useCallback(async () => {
    if (!customModelForm.provider || !customModelForm.modelId) {
      showError("Validation", "Provider and Model ID are required");
      return;
    }
    setTestingProvider(true);
    try {
      const result = await apiClient.testProvider({
        provider: customModelForm.provider,
        modelId: customModelForm.modelId,
        apiKey: customModelForm.apiKey || undefined,
        baseUrl: customModelForm.baseUrl || undefined,
      });
      if (result.success) {
        showSuccess("Connection OK", "Provider responded successfully");
      } else {
        showError("Connection Failed", result.error || "Unknown error");
      }
    } catch (err: any) {
      showError("Test Failed", err?.message || "Network error");
    } finally {
      setTestingProvider(false);
    }
  }, [customModelForm, showError, showSuccess]);

  const handleAddCustomModel = useCallback(async () => {
    if (!customModelForm.provider || !customModelForm.modelId) {
      showError("Validation", "Provider and Model ID are required");
      return;
    }

    try {
      const result = await apiClient.addCustomModel({
        provider: customModelForm.provider,
        modelId: customModelForm.modelId,
        name: customModelForm.name || undefined,
        apiKey: customModelForm.apiKey || undefined,
        baseUrl: customModelForm.baseUrl || undefined,
      });

      if (result.success && result.model) {
        // Save to localStorage for persistence
        const savedCustomModels = JSON.parse(
          localStorage.getItem("custom_models") || "[]",
        ) as LLMModel[];
        savedCustomModels.push(result.model);
        localStorage.setItem(
          "custom_models",
          JSON.stringify(savedCustomModels),
        );

        // Invalidate cache and reload
        clearLLMCache();
        const allModels = await fetchAllModels(true);
        setAvailableLLMs(filterEnabledModels(allModels));

        // Save API key per provider in localStorage
        if (customModelForm.apiKey) {
          localStorage.setItem(
            `provider_api_key_${customModelForm.provider}`,
            customModelForm.apiKey,
          );
        }

        showSuccess("Model Added", `${result.model.name} is now available`);
        setShowCustomModal(false);
        setCustomModelForm({
          provider: "anthropic",
          modelId: "",
          name: "",
          apiKey: "",
          baseUrl: "",
        });
      } else {
        showError("Failed", result.error || "Could not add model");
      }
    } catch (err: any) {
      showError("Error", err?.message || "Failed to add custom model");
    }
  }, [customModelForm, showError, showSuccess]);

  const handleCreate = useCallback(async () => {
    if (needsApiKey && !formData.customApiKey) {
      showError(
        "API Key Required",
        "OpenRouter API key is required for paid models. Save one in Settings or select free models.",
      );
      return;
    }
    if (needsApiKey && apiKeyValid !== true) {
      showError(
        "API Key Not Verified",
        "Please verify your API key in Settings before creating task",
      );
      return;
    }

    // Check if burn is required (only when both token contracts are configured)
    const tokenAddress = process.env.NEXT_PUBLIC_TOKEN_ADDRESS;
    const economicsAddress = process.env.NEXT_PUBLIC_TOKEN_ECONOMICS_ADDRESS;
    const burnRequired = !!(tokenAddress && economicsAddress);

    if (burnRequired && (!walletConnected || !walletAddress)) {
      showWarning(
        "Wallet Not Connected",
        "Connect wallet for AION burn discount, or task will be created without burn.",
      );
    }

    setCreating(true);
    let burnTxHash: string | undefined;

    try {
      // Step 1: AION Burn via on-chain tx (only if wallet + contracts are available)
      const ethereum = (window as any).ethereum;
      if (burnRequired && walletConnected && walletAddress && ethereum) {
        const { ethers } = await import("ethers");
        const provider = new ethers.BrowserProvider(ethereum);
        const signer = await provider.getSigner();

        const burnAmount = burnQuote?.actualBurn
          ? ethers.parseEther(burnQuote.actualBurn)
          : ethers.parseEther("100");

        // Check allowance & approve if needed
        setBurnStep("approving");
        const erc20 = new ethers.Contract(tokenAddress, [
          "function allowance(address,address) view returns (uint256)",
          "function approve(address,uint256) returns (bool)",
          "function balanceOf(address) view returns (uint256)",
        ], signer);

        const balance = await erc20.balanceOf(walletAddress);
        if (balance < burnAmount) {
          showError("Insufficient AION", `You need ${burnQuote?.actualBurn || "100"} AION. Buy AION on nad.fun first.`);
          setCreating(false);
          setBurnStep("idle");
          return;
        }

        const allowance = await erc20.allowance(walletAddress, economicsAddress);
        if (allowance < burnAmount) {
          showInfo("Approve AION", "Approve AION spending in your wallet...");
          const approveTx = await erc20.approve(economicsAddress, ethers.MaxUint256);
          await approveTx.wait();
        }

        // Burn
        setBurnStep("burning");
        showInfo("Burning AION", `Burning ${burnQuote?.actualBurn || "100"} AION...`);
        const economics = new ethers.Contract(economicsAddress, [
          "function burnForTask() returns (uint256)",
        ], signer);
        const burnTx = await economics.burnForTask();
        const receipt = await burnTx.wait();
        burnTxHash = receipt.hash;
        showSuccess("AION Burned", `${burnQuote?.actualBurn || "100"} AION burned successfully`);
      } else if (!burnRequired) {
        // No token contracts configured — skip burn silently
      }

      // Step 2: Create task
      setBurnStep("creating");

      // Collect provider-specific API keys and base URLs for custom models
      const providerKeys: Record<string, string> = {};
      const providerBaseUrls: Record<string, string> = {};
      formData.assignedLLMs.forEach((llmId) => {
        const model = availableLLMs.find((m) => m.id === llmId);
        if (model?.isCustom) {
          const providerType = model.providerType || model.provider;
          const providerName = model.provider.toLowerCase().replace(/\s+/g, "_");
          const key =
            localStorage.getItem(`provider_api_key_${providerType}`) ||
            localStorage.getItem(`provider_key_${providerName}`) ||
            localStorage.getItem(`provider_key_${providerType}`);
          if (key) providerKeys[llmId] = key;
          if (model.baseUrl) providerBaseUrls[llmId] = model.baseUrl;
        }
      });

      const result = await apiClient.createTask({
        title: formData.title,
        description: formData.description,
        criteria: formData.criteria,
        assignedLLMs: formData.assignedLLMs,
        data: { content: formData.content },
        deadline: formData.deadline || undefined,
        customApiKey: formData.customApiKey || undefined,
        providerKeys: Object.keys(providerKeys).length > 0 ? providerKeys : undefined,
        providerBaseUrls: Object.keys(providerBaseUrls).length > 0 ? providerBaseUrls : undefined,
        burnTxHash,
        userAddress: walletAddress || undefined,
      });

      const taskId = result.task?.id;
      showSuccess(
        "Task Created",
        `Task ID: ${taskId?.slice(0, 8)}... - Redirecting...`,
      );

      setFormData({
        title: "",
        description: "",
        content: "",
        criteria: [],
        assignedLLMs: [],
        deadline: "",
        customApiKey: "",
      });

      setCreating(false);
      setBurnStep("idle");
      router.push(taskId ? `/tasks/${taskId}` : "/tasks");
    } catch (err: any) {
      const msg =
        err?.response?.data?.error || err?.message || "Task creation failed";
      showError("Task Creation Failed", msg);
    } finally {
      setCreating(false);
      setBurnStep("idle");
    }
  }, [
    formData,
    needsApiKey,
    walletConnected,
    walletAddress,
    apiKeyValid,
    burnQuote,
    availableLLMs,
    router,
    showError,
    showWarning,
    showSuccess,
    showInfo,
  ]);

  const inputClass =
    "w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)] focus:shadow-[var(--glow-sm)]";

  return (
    <div>
      <header className="sticky top-0 z-40 h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center h-full gap-3 pl-10 lg:pl-0">
          <Link
            href="/tasks"
            className="text-[var(--text-dim)] hover:text-[var(--accent-green)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
          <div>
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              New Task
            </h1>
            <p className="text-[10px] text-[var(--text-dim)]">
              Step {currentStepIndex + 1}/{STEPS.length}
            </p>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-8 max-w-2xl">
        <StepIndicator steps={STEPS} current={currentStepIndex} />

        {step === "basic" && (
          <Card>
            <CardHeader>
              <CardTitle>&gt; Task Info</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <div>
                <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="Task title..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={4}
                  placeholder="What should the LLMs evaluate?"
                  className={`${inputClass} resize-none`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                  Deadline (optional)
                </label>
                <input
                  type="datetime-local"
                  value={formData.deadline}
                  onChange={(e) =>
                    setFormData({ ...formData, deadline: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </CardBody>
          </Card>
        )}

        {step === "content" && (
          <Card>
            <CardHeader>
              <CardTitle>&gt; Content to Judge</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <textarea
                value={formData.content}
                onChange={(e) =>
                  setFormData({ ...formData, content: e.target.value })
                }
                rows={10}
                placeholder="Paste content for LLMs to analyze..."
                className={`${inputClass} resize-none`}
              />
              <p className="text-[10px] text-[var(--text-dim)]">
                chars: {formData.content.length}
              </p>
            </CardBody>
          </Card>
        )}

        {step === "criteria" && (
          <Card>
            <CardHeader>
              <CardTitle>&gt; Evaluation Criteria</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCriteria}
                  onChange={(e) => setNewCriteria(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" &&
                    (e.preventDefault(), handleAddCriteria())
                  }
                  placeholder="e.g. Accuracy, Quality, Relevance"
                  className={`flex-1 ${inputClass}`}
                />
                <Button variant="primary" size="sm" onClick={handleAddCriteria}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
              {formData.criteria.length > 0 && (
                <div className="space-y-1.5">
                  {formData.criteria.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded px-3 py-2"
                    >
                      <span className="text-xs text-[var(--text-primary)]">
                        {c}
                      </span>
                      <button
                        onClick={() =>
                          setFormData({
                            ...formData,
                            criteria: formData.criteria.filter(
                              (_, j) => j !== i,
                            ),
                          })
                        }
                        className="text-[var(--accent-red)] hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        )}

        {step === "llms" && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>
                    &gt; Select Models ({formData.assignedLLMs.length})
                  </CardTitle>
                  <Link
                    href="/llm"
                    className="text-[10px] text-[var(--accent-green)] hover:underline flex items-center gap-1"
                  >
                    <Settings className="h-3 w-3" />
                    Manage Models
                  </Link>
                </div>
              </CardHeader>
              <CardBody className="space-y-3">
                {/* No models enabled message */}
                {availableLLMs.length === 0 && (
                  <div className="text-center py-8">
                    <Brain className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2" />
                    <p className="text-xs text-[var(--text-dim)] mb-3">No models enabled for task creation</p>
                    <Link
                      href="/llm"
                      className="text-xs text-[var(--accent-green)] hover:underline flex items-center justify-center gap-1"
                    >
                      <Settings className="h-3 w-3" />
                      Go to LLM Settings to select models
                    </Link>
                  </div>
                )}

                {/* Free Models */}
                {availableLLMs.filter((l) => l.isFree).length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--accent-green)] uppercase tracking-wider font-bold mb-2">
                      Free Models — no API key needed
                    </p>
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {availableLLMs
                        .filter((l) => l.isFree)
                        .map((llm) => {
                          const selected = formData.assignedLLMs.includes(llm.id);
                          return (
                            <button
                              key={llm.id}
                              onClick={() => handleToggleLLM(llm.id)}
                              className={`w-full p-2.5 rounded border text-left transition-all ${
                                selected
                                  ? "border-[var(--accent-green)] bg-[var(--accent-green-bg)] shadow-[var(--glow-sm)]"
                                  : "border-[var(--border-primary)] hover:border-[var(--text-dim)]"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Brain
                                    className={`h-3.5 w-3.5 ${selected ? "text-[var(--accent-green)]" : "text-[var(--text-dim)]"}`}
                                  />
                                  <div>
                                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                                      {llm.name}
                                    </p>
                                    <p className="text-[10px] text-[var(--text-dim)]">
                                      {llm.provider}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-[var(--accent-green)] font-bold px-1.5 py-0.5 bg-[var(--accent-green-bg)] rounded">
                                    FREE
                                  </span>
                                  {selected && (
                                    <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)]" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Paid Models */}
                {availableLLMs.filter((l) => !l.isFree && !l.isCustom).length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider font-bold mb-2">
                      Paid Models — requires API key
                    </p>
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {availableLLMs
                        .filter((l) => !l.isFree && !l.isCustom)
                        .map((llm) => {
                          const selected = formData.assignedLLMs.includes(llm.id);
                          return (
                            <button
                              key={llm.id}
                              onClick={() => handleToggleLLM(llm.id)}
                              className={`w-full p-2.5 rounded border text-left transition-all ${
                                selected
                                  ? "border-[var(--accent-green)] bg-[var(--accent-green-bg)] shadow-[var(--glow-sm)]"
                                  : "border-[var(--border-primary)] hover:border-[var(--text-dim)]"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Brain
                                    className={`h-3.5 w-3.5 ${selected ? "text-[var(--accent-green)]" : "text-[var(--text-dim)]"}`}
                                  />
                                  <div>
                                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                                      {llm.name}
                                    </p>
                                    <p className="text-[10px] text-[var(--text-dim)]">
                                      {llm.provider}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-[var(--accent-yellow)] font-mono">
                                    ${(llm.costPer1kTokens || 0).toFixed(4)}/1k
                                  </span>
                                  {selected && (
                                    <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)]" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Custom Models */}
                {availableLLMs.filter((l) => l.isCustom).length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--accent-cyan)] uppercase tracking-wider font-bold mb-2">
                      Custom Models
                    </p>
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {availableLLMs
                        .filter((l) => l.isCustom)
                        .map((llm) => {
                          const selected = formData.assignedLLMs.includes(llm.id);
                          return (
                            <button
                              key={llm.id}
                              onClick={() => handleToggleLLM(llm.id)}
                              className={`w-full p-2.5 rounded border text-left transition-all ${
                                selected
                                  ? "border-[var(--accent-green)] bg-[var(--accent-green-bg)] shadow-[var(--glow-sm)]"
                                  : "border-[var(--border-primary)] hover:border-[var(--text-dim)]"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Server
                                    className={`h-3.5 w-3.5 ${selected ? "text-[var(--accent-green)]" : "text-[var(--text-dim)]"}`}
                                  />
                                  <div>
                                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                                      {llm.name}
                                    </p>
                                    <p className="text-[10px] text-[var(--text-dim)]">
                                      {llm.provider} {llm.providerType ? `(${llm.providerType})` : ""}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-[var(--accent-cyan)] font-bold px-1.5 py-0.5 bg-[var(--bg-primary)] rounded border border-[var(--border-primary)]">
                                    CUSTOM
                                  </span>
                                  {selected && (
                                    <CheckCircle2 className="h-4 w-4 text-[var(--accent-green)]" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Add Custom Model Button */}
                <button
                  onClick={() => setShowCustomModal(true)}
                  className="w-full p-2.5 rounded border border-dashed border-[var(--border-primary)] hover:border-[var(--accent-green)] text-left transition-all group"
                >
                  <div className="flex items-center gap-2">
                    <Plug className="h-3.5 w-3.5 text-[var(--text-dim)] group-hover:text-[var(--accent-green)]" />
                    <p className="text-xs text-[var(--text-dim)] group-hover:text-[var(--accent-green)]">
                      Add Custom Model (Anthropic, OpenAI, Ollama...)
                    </p>
                  </div>
                </button>

                {estimatedCost > 0 && (
                  <p className="text-[10px] text-[var(--accent-yellow)] pt-1">
                    &gt; Est. cost: ~${estimatedCost.toFixed(4)} per task
                  </p>
                )}
                <p className="text-[10px] text-[var(--text-dim)]">
                  {availableLLMs.filter((l) => l.isFree).length} free + {availableLLMs.filter((l) => !l.isFree && !l.isCustom).length} paid + {availableLLMs.filter((l) => l.isCustom).length} custom models available
                </p>
              </CardBody>
            </Card>

            {needsApiKey && !hasSavedApiKey && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="h-3.5 w-3.5" /> OpenRouter API Key *
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-3">
                  <div className="bg-[var(--accent-yellow-bg)] border border-[var(--accent-yellow)] rounded p-3">
                    <p className="text-xs text-[var(--accent-yellow)]">
                      Paid model selected. Go to{" "}
                      <Link href="/settings" className="underline font-bold">
                        Settings
                      </Link>{" "}
                      to save your OpenRouter API key.
                    </p>
                  </div>
                  <p className="text-[10px] text-[var(--text-dim)]">
                    Get a free key at{" "}
                    <a
                      href="https://openrouter.ai/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--accent-green)] underline"
                    >
                      openrouter.ai/keys
                    </a>
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push("/settings")}
                    className="w-full"
                  >
                    Go to Settings
                  </Button>
                </CardBody>
              </Card>
            )}
            <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
              <p className="text-[10px] text-[var(--accent-red)]">
                Task fee: 100 AION burned per task (stake for up to 75% discount)
              </p>
            </div>
          </div>
        )}

        {step === "review" && (
          <Card glow>
            <CardHeader>
              <CardTitle>&gt; Review</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    Title
                  </p>
                  <p className="text-sm text-[var(--text-primary)]">
                    {formData.title}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    Deadline
                  </p>
                  <p className="text-sm text-[var(--text-primary)]">
                    {formData.deadline
                      ? new Date(formData.deadline).toLocaleDateString()
                      : "None"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[10px] text-[var(--text-dim)] uppercase mb-1">
                  Description
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {formData.description}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[var(--text-dim)] uppercase mb-1">
                  Criteria
                </p>
                <div className="flex flex-wrap gap-1">
                  {formData.criteria.map((c, i) => (
                    <Badge key={i} variant="info">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] text-[var(--text-dim)] uppercase mb-1">
                  Models ({formData.assignedLLMs.length})
                </p>
                <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto">
                  {formData.assignedLLMs.map((id) => {
                    const llm = availableLLMs.find((l) => l.id === id);
                    return (
                      <Badge key={id} variant="success">
                        {llm?.name || id.split("/").pop() || id}
                      </Badge>
                    );
                  })}
                </div>
              </div>
              {/* AION Burn Section — only show when contracts are configured */}
              {process.env.NEXT_PUBLIC_TOKEN_ADDRESS && process.env.NEXT_PUBLIC_TOKEN_ECONOMICS_ADDRESS ? (
                <div className="bg-[var(--bg-primary)] border border-[var(--accent-green)] rounded p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Flame className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                    <p className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      AION Burn
                    </p>
                  </div>
                  {burnQuote ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--text-dim)]">Base burn:</span>
                        <span className="text-[var(--text-primary)] font-mono">{burnQuote.baseBurn} AION</span>
                      </div>
                      {burnQuote.discount > 0 && (
                        <div className="flex justify-between text-xs">
                          <span className="text-[var(--text-dim)]">Stake discount:</span>
                          <span className="text-[var(--accent-green)] font-mono">-{burnQuote.discount}%</span>
                        </div>
                      )}
                      <div className="flex justify-between text-xs border-t border-[var(--border-primary)] pt-1">
                        <span className="text-[var(--text-primary)] font-bold">You pay:</span>
                        <span className="text-[var(--accent-red)] font-mono font-bold">{burnQuote.actualBurn} AION</span>
                      </div>
                      {burnQuote.discount === 0 && (
                        <p className="text-[10px] text-[var(--text-dim)]">
                          Stake AION to get up to 75% discount on task burns
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-[var(--text-dim)]">
                      {walletConnected ? "Loading burn quote..." : "Connect wallet to see burn quote"}
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                  <p className="text-[10px] text-[var(--text-dim)]">
                    AION burn not configured — task will be created without token burn
                  </p>
                </div>
              )}

              {walletConnected && walletAddress && (
                <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                  <p className="text-[10px] text-[var(--text-dim)]">
                    Wallet: {walletAddress.slice(0, 6)}...
                    {walletAddress.slice(-4)} | {walletBalance} MON (
                    {balanceSource === "deposit" ? "deposit" : "native"})
                  </p>
                </div>
              )}
              {!walletConnected && (
                <div className="flex items-start gap-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                  <AlertCircle className="h-3.5 w-3.5 text-[var(--text-dim)] mt-0.5 flex-shrink-0" />
                  <p className="text-[10px] text-[var(--text-dim)]">
                    No wallet connected — task will be created without AION burn
                  </p>
                </div>
              )}
              {needsApiKey && !formData.customApiKey && (
                <div className="flex items-start gap-2 bg-[var(--accent-yellow-bg)] border border-[var(--accent-yellow)] rounded p-3">
                  <AlertCircle className="h-3.5 w-3.5 text-[var(--accent-yellow)] mt-0.5 flex-shrink-0" />
                  <p className="text-[10px] text-[var(--accent-yellow)]">
                    OpenRouter API key required for paid models. Save one in
                    Settings or go back and select free models.
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        )}

        {/* Nav */}
        <div className="flex gap-3 mt-6">
          {currentStepIndex > 0 && (
            <Button variant="secondary" onClick={handlePrev} className="flex-1">
              Back
            </Button>
          )}
          {step !== "review" ? (
            <Button variant="primary" onClick={handleNext} className="flex-1">
              Next
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={handleCreate}
              isLoading={creating}
              className="flex-1"
            >
              {burnStep === "approving" ? "Approving AION..." :
               burnStep === "burning" ? "Burning AION..." :
               burnStep === "creating" ? "Creating Task..." :
               (process.env.NEXT_PUBLIC_TOKEN_ADDRESS && process.env.NEXT_PUBLIC_TOKEN_ECONOMICS_ADDRESS && walletConnected)
                 ? "Burn AION & Execute"
                 : "Execute Task"}
            </Button>
          )}
        </div>
      </div>

      {/* Custom Model Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-lg w-full max-w-md mx-4 shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-[var(--border-primary)]">
              <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
                Add Custom Model
              </h3>
              <button
                onClick={() => setShowCustomModal(false)}
                className="text-[var(--text-dim)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {/* Provider Select */}
              <div>
                <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                  Provider *
                </label>
                <select
                  value={customModelForm.provider}
                  onChange={(e) =>
                    setCustomModelForm((prev) => ({
                      ...prev,
                      provider: e.target.value,
                      baseUrl:
                        e.target.value === "ollama"
                          ? "http://localhost:11434/v1"
                          : "",
                    }))
                  }
                  className={inputClass}
                >
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="openai">OpenAI (GPT)</option>
                  <option value="ollama">Ollama (Local)</option>
                  <option value="openai-compat">OpenAI-Compatible (GLM, Together, etc.)</option>
                </select>
              </div>

              {/* Model ID */}
              <div>
                <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                  Model ID *
                </label>
                <input
                  type="text"
                  value={customModelForm.modelId}
                  onChange={(e) =>
                    setCustomModelForm((prev) => ({
                      ...prev,
                      modelId: e.target.value,
                    }))
                  }
                  placeholder={
                    customModelForm.provider === "anthropic"
                      ? "claude-sonnet-4-20250514"
                      : customModelForm.provider === "openai"
                        ? "gpt-4.1"
                        : customModelForm.provider === "ollama"
                          ? "llama3:70b"
                          : "model-name"
                  }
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
                  value={customModelForm.name}
                  onChange={(e) =>
                    setCustomModelForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  placeholder="My Custom Model"
                  className={inputClass}
                />
              </div>

              {/* API Key (not for Ollama) */}
              {customModelForm.provider !== "ollama" && (
                <div>
                  <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    API Key *
                  </label>
                  <input
                    type="password"
                    value={customModelForm.apiKey}
                    onChange={(e) =>
                      setCustomModelForm((prev) => ({
                        ...prev,
                        apiKey: e.target.value,
                      }))
                    }
                    placeholder={
                      customModelForm.provider === "anthropic"
                        ? "sk-ant-..."
                        : "sk-..."
                    }
                    className={inputClass}
                  />
                </div>
              )}

              {/* Base URL (for Ollama and OpenAI-compat) */}
              {(customModelForm.provider === "ollama" ||
                customModelForm.provider === "openai-compat") && (
                <div>
                  <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                    Base URL
                  </label>
                  <input
                    type="text"
                    value={customModelForm.baseUrl}
                    onChange={(e) =>
                      setCustomModelForm((prev) => ({
                        ...prev,
                        baseUrl: e.target.value,
                      }))
                    }
                    placeholder={
                      customModelForm.provider === "ollama"
                        ? "http://localhost:11434/v1"
                        : "https://api.example.com/v1"
                    }
                    className={inputClass}
                  />
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleTestCustomModel}
                  className="flex-1"
                  isLoading={testingProvider}
                >
                  {testingProvider ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      Testing...
                    </>
                  ) : (
                    "Test Connection"
                  )}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleAddCustomModel}
                  className="flex-1"
                >
                  Add Model
                </Button>
              </div>

              <p className="text-[10px] text-[var(--text-dim)]">
                API keys are sent to the backend for LLM calls only and are not stored server-side.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
