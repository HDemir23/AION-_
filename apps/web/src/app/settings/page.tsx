"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Terminal,
  Server,
  Wifi,
  User,
  Shield,
  Key,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useWalletStore } from "@/lib/store/wallet";
import { apiClient } from "@/lib/api/client";

export default function SettingsPage() {
  const [mounted, setMounted] = useState(false);
  const [apiUrl, setApiUrl] = useState("http://localhost:3001");
  const [wsUrl, setWsUrl] = useState("ws://localhost:3001/ws");
  const [openRouterKey, setOpenRouterKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyValid, setApiKeyValid] = useState<boolean | null>(null);
  const [validatingKey, setValidatingKey] = useState(false);
  const {
    address,
    isConnected: walletConnected,
    disconnect,
    connect,
  } = useWalletStore();

  useEffect(() => {
    setMounted(true);
    setApiUrl(
      localStorage.getItem("api_url") ||
        process.env.NEXT_PUBLIC_API_URL ||
        "http://localhost:3001",
    );
    setWsUrl(
      localStorage.getItem("ws_url") ||
        process.env.NEXT_PUBLIC_WS_URL ||
        "ws://localhost:3001/ws",
    );
    setOpenRouterKey(localStorage.getItem("openrouter_api_key") || "");
  }, []);

  const handleSave = useCallback(() => {
    localStorage.setItem("api_url", apiUrl);
    localStorage.setItem("ws_url", wsUrl);
    window.location.reload();
  }, [apiUrl, wsUrl]);

  const handleSaveApiKey = useCallback(async () => {
    if (!openRouterKey.trim()) {
      localStorage.removeItem("openrouter_api_key");
      setApiKeyValid(null);
      return;
    }

    setValidatingKey(true);
    setApiKeyValid(null);

    try {
      const result = await apiClient.validateApiKey(openRouterKey);
      if (result.valid) {
        localStorage.setItem("openrouter_api_key", openRouterKey);
        setApiKeyValid(true);
      } else {
        setApiKeyValid(false);
      }
    } catch {
      setApiKeyValid(false);
    } finally {
      setValidatingKey(false);
    }
  }, [openRouterKey]);

  if (!mounted) return null;

  const inputClass =
    "w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-green)] focus:shadow-[var(--glow-sm)]";

  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Settings
            </h1>
          </div>
          <Button variant="primary" size="sm" onClick={handleSave}>
            Save
          </Button>
        </div>
      </header>

      <div className="p-4 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-4xl">
          {/* API Config — dev only */}
          {process.env.NODE_ENV === "development" && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Server className="h-3.5 w-3.5" /> API Configuration
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                      API URL
                    </label>
                    <input
                      type="text"
                      value={apiUrl}
                      onChange={(e) => setApiUrl(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </CardBody>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Wifi className="h-3.5 w-3.5" /> WebSocket
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1">
                      WS URL
                    </label>
                    <input
                      type="text"
                      value={wsUrl}
                      onChange={(e) => setWsUrl(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </CardBody>
              </Card>
            </>
          )}

          {/* Account */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-3.5 w-3.5" /> Account
              </CardTitle>
            </CardHeader>
            <CardBody className="space-y-3">
              <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded p-3">
                <p className="text-[10px] text-[var(--text-dim)] uppercase">
                  Wallet
                </p>
                <p className="text-xs text-[var(--text-primary)] font-mono mt-1">
                  {walletConnected && address ? address : "Not connected"}
                </p>
              </div>
              {walletConnected ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={disconnect}
                  className="w-full"
                >
                  Disconnect
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={connect}
                  className="w-full"
                >
                  Connect Wallet
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Security */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5" /> Security
              </CardTitle>
            </CardHeader>
            <CardBody>
              <p className="text-xs text-[var(--text-dim)]">
                Managed by your wallet provider.
              </p>
              <div className="flex items-center gap-2 mt-3">
                <Badge variant="success">ENCRYPTED</Badge>
                <Badge variant="success">SECURE</Badge>
              </div>
            </CardBody>
          </Card>

          {/* OpenRouter API Key */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-3.5 w-3.5" /> OpenRouter API Key
              </CardTitle>
            </CardHeader>
            <CardBody className="space-y-3">
              <p className="text-xs text-[var(--text-dim)]">
                Your API key is stored locally in your browser and never sent to
                our servers. Get a free key at{" "}
                <a
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent-green)] underline"
                >
                  openrouter.ai/keys
                </a>
              </p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={openRouterKey}
                    onChange={(e) => {
                      setOpenRouterKey(e.target.value);
                      setApiKeyValid(null);
                    }}
                    placeholder="sk-or-v1-..."
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                  >
                    {showApiKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSaveApiKey}
                  isLoading={validatingKey}
                >
                  Save & Verify
                </Button>
              </div>
              {apiKeyValid === true && (
                <div className="flex items-center gap-2 text-[var(--accent-green)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span className="text-xs">API key saved and verified</span>
                </div>
              )}
              {apiKeyValid === false && (
                <div className="flex items-center gap-2 text-[var(--accent-red)]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span className="text-xs">Invalid API key</span>
                </div>
              )}
              {localStorage.getItem("openrouter_api_key") &&
                apiKeyValid === null && (
                  <div className="flex items-center gap-2 text-[var(--accent-green)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span className="text-xs">
                      API key saved (click Save & Verify to validate)
                    </span>
                  </div>
                )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
