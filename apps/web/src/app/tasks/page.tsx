'use client';

import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import Link from 'next/link';
import { Plus, Clock, Brain, Terminal, X, Wallet, Settings } from 'lucide-react';
import { getTasks, createTask, filterEnabledModels, getEnabledModels, fetchAllModels } from '@/lib/api/client';
import { useWalletStore } from '@/lib/store/wallet';
import { useAlertStore } from '@/lib/store/alerts';
import { getPhaseTag, getStatusTag, getPhaseColor, getStatusColor, formatTimestamp } from '@/lib/utils';
import { useTasksStore, Task } from '@/lib/store/tasks';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { CardSkeleton } from '@/components/ui/Skeleton';

const FilterButton = memo(function FilterButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded border text-xs font-mono font-medium transition-all ${
        active
          ? 'bg-[var(--accent-green-bg)] border-[var(--accent-green)] text-[var(--accent-green)] shadow-[var(--glow-sm)]'
          : 'bg-transparent border-[var(--border-primary)] text-[var(--text-dim)] hover:border-[var(--text-secondary)] hover:text-[var(--text-secondary)]'
      }`}
    >
      {label}
    </button>
  );
});

const TaskCard = memo(function TaskCard({ task }: { task: Task }) {
  return (
    <Link href={`/tasks/${task.id}`}>
      <Card className="cursor-pointer h-full">
        <CardBody>
          <div className="flex items-start justify-between mb-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] line-clamp-1">{task.title}</h3>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            <span className={`text-xs font-mono font-bold ${getPhaseColor(task.phase)}`}>
              {getPhaseTag(task.phase)}
            </span>
            <span className={`text-xs font-mono font-bold ${getStatusColor(task.status)}`}>
              {getStatusTag(task.status)}
            </span>
          </div>
          <p className="text-xs text-[var(--text-dim)] mb-3 line-clamp-2">
            {task.description}
          </p>
          <div className="flex items-center justify-between text-[10px] text-[var(--text-dim)]">
            <div className="flex items-center gap-1">
              <Brain className="h-3 w-3" />
              <span>{task.assignedLLMs.length} LLMs</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>{formatTimestamp(task.createdAt)}</span>
            </div>
          </div>
        </CardBody>
      </Card>
    </Link>
  );
});

function CreateTaskDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (task: Task) => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [hasSavedApiKey, setHasSavedApiKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [llms, setLlms] = useState<any[]>([]);
  const [selectedLLMs, setSelectedLLMs] = useState<string[]>([]);
  const { address, balance, isConnected } = useWalletStore();
  const { error: showError } = useAlertStore();

  // Function to load and filter models - reusable for initial load and event handling
  const loadModels = useCallback(async () => {
    const allModels = await fetchAllModels();
    const enabledModels = filterEnabledModels(allModels);
    setLlms(enabledModels);

    // Auto-select 2 free models by default from enabled models (only if nothing selected yet)
    if (selectedLLMs.length === 0) {
      const freeModels = enabledModels.filter((m: any) => m.isFree).slice(0, 2);
      if (freeModels.length >= 2) {
        setSelectedLLMs(freeModels.map((m: any) => m.id));
      }
    }
  }, [selectedLLMs.length]);

  useEffect(() => {
    // Load saved API key from settings
    const savedKey = localStorage.getItem('openrouter_api_key');
    if (savedKey) {
      setCustomApiKey(savedKey);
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

    window.addEventListener('llm-models-changed', handleModelsChanged);
    return () => window.removeEventListener('llm-models-changed', handleModelsChanged);
  }, [loadModels]);

  const freeLLMs = llms.filter(m => m.isFree && !m.isCustom);
  const paidLLMs = llms.filter(m => !m.isFree && !m.isCustom);
  const customLLMs = llms.filter(m => m.isCustom);
  const allSelectedAreFreeOrCustom = selectedLLMs.length > 0 && selectedLLMs.every(id => {
    const model = llms.find((m: any) => m.id === id);
    return model?.isFree || model?.isCustom;
  });
  const needsApiKey = !allSelectedAreFreeOrCustom;

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Validation
      if (!title.trim() || !description.trim() || !criteria.trim()) {
        showError('Validation Error', 'Please fill in all required fields');
        setLoading(false);
        return;
      }

      if (selectedLLMs.length < 2) {
        showError('Validation Error', 'Please select at least 2 LLMs for consensus');
        setLoading(false);
        return;
      }

      if (needsApiKey && !customApiKey.trim()) {
        showError('API Key Required', 'OpenRouter API key is required for paid models. Save one in Settings or select free models.');
        setLoading(false);
        return;
      }

      if (!isConnected || !address) {
        showError('Wallet Required', 'Please connect your wallet to burn AION and create tasks.');
        setLoading(false);
        return;
      }

      // Collect provider-specific API keys and base URLs for custom models
      const providerKeys: Record<string, string> = {};
      const providerBaseUrls: Record<string, string> = {};
      selectedLLMs.forEach((llmId) => {
        const model = llms.find((m: any) => m.id === llmId);
        if (model?.isCustom) {
          const providerType = model.providerType || model.provider;
          const providerName = (model.provider || '').toLowerCase().replace(/\s+/g, '_');
          const key =
            localStorage.getItem(`provider_api_key_${providerType}`) ||
            localStorage.getItem(`provider_key_${providerName}`) ||
            localStorage.getItem(`provider_key_${providerType}`);
          if (key) providerKeys[llmId] = key;
          if (model.baseUrl) providerBaseUrls[llmId] = model.baseUrl;
        }
      });

      const data = await createTask({
        title,
        description,
        criteria: criteria.split(',').map(c => c.trim()),
        assignedLLMs: selectedLLMs,
        customApiKey: customApiKey || undefined,
        providerKeys: Object.keys(providerKeys).length > 0 ? providerKeys : undefined,
        providerBaseUrls: Object.keys(providerBaseUrls).length > 0 ? providerBaseUrls : undefined,
        userAddress: address,
      });

      onCreated(data.task);
      onClose();
    } catch (error: any) {
      const msg = error?.response?.data?.error || error?.message || 'Failed to create task. Please try again.';
      showError('Task Creation Failed', msg);
    } finally {
      setLoading(false);
    }
  }, [title, description, criteria, selectedLLMs, customApiKey, needsApiKey, isConnected, address, llms, onCreated, onClose]);

  const toggleLLM = (llmId: string) => {
    setSelectedLLMs(prev =>
      prev.includes(llmId)
        ? prev.filter(id => id !== llmId)
        : [...prev, llmId]
    );
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--bg-secondary)] border border-[var(--accent-green)] rounded shadow-[var(--glow-md)] max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--accent-green)] uppercase tracking-wider">&gt; New Task</h2>
          <button onClick={onClose} className="text-[var(--text-dim)] hover:text-[var(--text-primary)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
              Title <span className="text-[var(--accent-red)]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title..."
              maxLength={200}
              required
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)]"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
              Description <span className="text-[var(--accent-red)]">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you want consensus on..."
              maxLength={5000}
              required
              rows={3}
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)] resize-none"
            />
          </div>

          {/* Criteria */}
          <div>
            <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
              Evaluation Criteria <span className="text-[var(--accent-red)]">*</span>
            </label>
            <input
              type="text"
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              placeholder="accuracy, completeness, clarity (comma separated)"
              required
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)]"
            />
            <p className="text-[10px] text-[var(--text-dim)] mt-1">Separate multiple criteria with commas</p>
          </div>

          {/* LLM Selection */}
          <div>
            <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-2">
              Select LLMs <span className="text-[var(--accent-red)]">*</span>
              <span className="ml-2 text-[var(--accent-green)]">({selectedLLMs.length} selected)</span>
            </label>

            {llms.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-xs text-[var(--text-dim)] mb-2">No models enabled for task creation</p>
                <Link href="/llm" className="text-xs text-[var(--accent-green)] hover:underline flex items-center justify-center gap-1">
                  <Settings className="h-3 w-3" />
                  Go to LLM Settings to select models
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Free Models */}
                {freeLLMs.length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--accent-green)] font-bold mb-1.5">Free Models — no API key needed</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
                      {freeLLMs.map((llm: any) => (
                        <label key={llm.id} className={`flex items-center gap-2 px-3 py-2 bg-[var(--bg-primary)] border rounded cursor-pointer transition-all ${selectedLLMs.includes(llm.id) ? 'border-[var(--accent-green)] bg-[var(--accent-green-bg)]' : 'border-[var(--border-primary)] hover:border-[var(--accent-green)]'}`}>
                          <input type="checkbox" checked={selectedLLMs.includes(llm.id)} onChange={() => toggleLLM(llm.id)} className="accent-green" />
                          <span className="text-xs text-[var(--text-primary)] flex-1">{llm.name}</span>
                          <span className="text-[10px] text-[var(--accent-green)] font-bold">FREE</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {/* Paid Models */}
                {paidLLMs.length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--text-dim)] font-bold mb-1.5">Paid Models — requires API key</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
                      {paidLLMs.map((llm: any) => (
                        <label key={llm.id} className={`flex items-center gap-2 px-3 py-2 bg-[var(--bg-primary)] border rounded cursor-pointer transition-all ${selectedLLMs.includes(llm.id) ? 'border-[var(--accent-green)] bg-[var(--accent-green-bg)]' : 'border-[var(--border-primary)] hover:border-[var(--accent-green)]'}`}>
                          <input type="checkbox" checked={selectedLLMs.includes(llm.id)} onChange={() => toggleLLM(llm.id)} className="accent-green" />
                          <span className="text-xs text-[var(--text-primary)] flex-1">{llm.name}</span>
                          <span className="text-[10px] text-[var(--accent-yellow)] font-mono">${(llm.costPer1kTokens || 0).toFixed(4)}/1k</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {/* Custom Models */}
                {customLLMs.length > 0 && (
                  <div>
                    <p className="text-[10px] text-[var(--accent-cyan)] font-bold mb-1.5">Custom Models</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
                      {customLLMs.map((llm: any) => (
                        <label key={llm.id} className={`flex items-center gap-2 px-3 py-2 bg-[var(--bg-primary)] border rounded cursor-pointer transition-all ${selectedLLMs.includes(llm.id) ? 'border-[var(--accent-green)] bg-[var(--accent-green-bg)]' : 'border-[var(--border-primary)] hover:border-[var(--accent-green)]'}`}>
                          <input type="checkbox" checked={selectedLLMs.includes(llm.id)} onChange={() => toggleLLM(llm.id)} className="accent-green" />
                          <span className="text-xs text-[var(--text-primary)] flex-1">{llm.name}</span>
                          <span className="text-[10px] text-[var(--accent-cyan)] font-bold">CUSTOM</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <p className="text-[10px] text-[var(--text-dim)] mt-2">
              {freeLLMs.length} free + {paidLLMs.length} paid + {customLLMs.length} custom models
            </p>
          </div>

          {/* Wallet Status */}
          <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--accent-green)]" />
              <span className="text-xs text-[var(--text-primary)]">
                {isConnected ? `${address?.slice(0, 8)}... (Deposit: ${balance} MON)` : 'Not connected'}
              </span>
            </div>
            {!isConnected && <span className="text-[10px] text-[var(--accent-yellow)]">Wallet required</span>}
          </div>

          {/* OpenRouter API Key - only show if needed and not saved */}
          {needsApiKey && !hasSavedApiKey && (
            <div>
              <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                OpenRouter API Key <span className="text-[var(--accent-red)]">*</span>
              </label>
              <input
                type="password"
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder="sk-or-v1-..."
                className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)]"
              />
              <p className="text-[10px] text-[var(--text-dim)] mt-1">
                Save your key in <Link href="/settings" className="text-[var(--accent-green)] underline">Settings</Link> or get a free one at <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-[var(--accent-green)] underline">openrouter.ai/keys</a>
              </p>
            </div>
          )}
          {hasSavedApiKey && needsApiKey && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-primary)] border border-[var(--accent-green)] rounded">
              <span className="text-[10px] text-[var(--accent-green)]">API key loaded from Settings</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={loading || selectedLLMs.length < 2 || (needsApiKey && !customApiKey.trim()) || !isConnected}>
              {loading ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TasksPage() {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'in_progress' | 'completed'>('all');
  const [showDialog, setShowDialog] = useState(false);
  const { tasks, setTasks, addTask } = useTasksStore();

  const fetchTasks = useCallback(async () => {
    try {
      const data = await getTasks();
      setTasks(data.tasks || []);
    } catch (error) {
      // Tasks fetch failed silently - store may have cached data
    }
  }, [setTasks]);

  useEffect(() => {
    setMounted(true);
    fetchTasks();
  }, [fetchTasks]);

  const filteredTasks = useMemo(() => {
    if (filter === 'all') return tasks;
    return tasks.filter((t: Task) => t.status === filter);
  }, [tasks, filter]);

  const handleTaskCreated = useCallback((task: Task) => {
    addTask(task);
  }, [addTask]);

  if (!mounted) return null;

  return (
    <div>
      <header className="sticky top-0 z-40 h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Tasks</h1>
          </div>
          <Button variant="primary" size="sm" onClick={() => setShowDialog(true)}>
            <Plus className="h-3.5 w-3.5" /> New Task
          </Button>
        </div>
      </header>

      <div className="p-4 sm:p-8">
        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {(['all', 'pending', 'in_progress', 'completed'] as const).map(f => (
            <FilterButton key={f} active={filter === f} onClick={() => setFilter(f)} label={f === 'in_progress' ? 'Active' : f.charAt(0).toUpperCase() + f.slice(1)} />
          ))}
        </div>

        {/* Task List */}
        {tasks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-xs text-[var(--text-dim)] mb-3">&gt; No tasks yet_</p>
            <p className="text-[10px] text-[var(--text-dim)]">Create your first consensus task to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTasks.map(task => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        )}
      </div>

      {showDialog && (
        <CreateTaskDialog
          onClose={() => setShowDialog(false)}
          onCreated={handleTaskCreated}
        />
      )}
    </div>
  );
}
