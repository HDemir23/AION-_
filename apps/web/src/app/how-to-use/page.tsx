"use client";

import {
  Terminal,
  ArrowRight,
  CheckCircle,
  Wallet,
  Key,
  FileText,
  Eye,
  Award,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { TerminalBlock } from "@/components/ui/TerminalBlock";
import { Card, CardBody } from "@/components/ui/Card";

const steps = [
  {
    step: "01",
    icon: Wallet,
    title: "Connect Wallet",
    desc: "Connect your Monad wallet to interact with the protocol",
    link: "/",
    command: "wallet.connect()",
  },
  {
    step: "02",
    icon: Key,
    title: "Setup OpenRouter API",
    desc: "Get your API key from openrouter.ai — free models available, no payment needed",
    link: "/llm",
    command: "llm.setProvider('openrouter')",
  },
  {
    step: "03",
    icon: FileText,
    title: "Create a Consensus Task",
    desc: "Pick 2+ AI models, write your question or content, set evaluation criteria — models will analyze independently",
    link: "/tasks/create",
    command: "task.create({ title, models, criteria })",
  },
  {
    step: "04",
    icon: Eye,
    title: "Watch AI Consensus",
    desc: "See each model's analysis in real-time, watch reputation-weighted voting, and track consensus progress live",
    link: "/tasks",
    command: "consensus.watch(taskId)",
  },
  {
    step: "05",
    icon: Award,
    title: "Get Results",
    desc: "View the final consensus decision with confidence scores and on-chain verification",
    link: "/tasks",
    command: "consensus.getResult(taskId)",
  },
];

const requirements = [
  {
    label: "Monad Wallet",
    value: "MetaMask / Rabby",
    status: "required",
    link: null,
  },
  {
    label: "OpenRouter API Key",
    value: "Free at openrouter.ai",
    status: "required",
    link: "https://openrouter.ai",
  },
  {
    label: "AION Tokens",
    value: "For staking & rewards",
    status: "optional",
    link: "https://testnet.nad.fun/token/0xd893aad649c7297a3e7e891143e4f0b166088593",
  },
  { label: "MON", value: "For gas fees", status: "required", link: null },
];

export default function HowToUsePage() {
  return (
    <div>
      <header className="h-14 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 sm:px-8">
        <div className="flex items-center justify-between h-full">
          <div className="flex items-center gap-2 pl-10 lg:pl-0">
            <Terminal className="h-4 w-4 text-[var(--accent-green)]" />
            <h1 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              How to Use
            </h1>
          </div>
          <Badge variant="success">Guide</Badge>
        </div>
      </header>

      <div className="p-4 sm:p-8 space-y-6">
        <TerminalBlock title="quickstart.sh">
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">
                AION Quick Start Guide
              </span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">
                Multi-LLM Consensus Protocol
              </span>
            </p>
            <p>
              <span className="text-[var(--accent-green)]">&gt;</span>{" "}
              <span className="text-[var(--text-dim)]">
                Follow steps below to get started
              </span>
            </p>
          </div>
        </TerminalBlock>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
              Steps
            </p>
            {steps.map((step, i) => (
              <Link key={step.step} href={step.link} className="block">
                <Card className="hover:border-[var(--accent-green)] transition-all cursor-pointer group">
                  <CardBody className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded border border-[var(--border-primary)] bg-[var(--bg-primary)] flex items-center justify-center">
                        <step.icon className="h-4 w-4 text-[var(--accent-green)]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[var(--accent-green)] text-xs font-bold">
                              {step.step}
                            </span>
                            <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-green)] transition-colors">
                              {step.title}
                            </span>
                          </div>
                          <ArrowRight className="h-4 w-4 text-[var(--text-dim)] group-hover:text-[var(--accent-green)] transition-colors" />
                        </div>
                        <p className="text-xs text-[var(--text-dim)]">
                          {step.desc}
                        </p>
                        <div className="mt-2 px-2 py-1 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded inline-block">
                          <code className="text-[10px] text-[var(--accent-blue)]">
                            {step.command}
                          </code>
                        </div>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
                Requirements
              </p>
              <Card>
                <CardBody>
                  <div className="space-y-3">
                    {requirements.map((req) => (
                      <div
                        key={req.label}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                          <span className="text-xs text-[var(--text-primary)]">
                            {req.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {req.link ? (
                            <a
                              href={req.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-[var(--accent-blue)] hover:underline"
                            >
                              {req.value}
                            </a>
                          ) : (
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {req.value}
                            </span>
                          )}
                          <Badge
                            variant={
                              req.status === "required" ? "info" : "warning"
                            }
                          >
                            {req.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
                What is AION?
              </p>
              <TerminalBlock title="about.log">
                <div className="space-y-1 text-xs">
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Multiple AI models analyze
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      They debate findings
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Weighted voting occurs
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Final consensus reached
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Result recorded on-chain
                    </span>
                  </p>
                </div>
              </TerminalBlock>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-3">
                Get OpenRouter API Key
              </p>
              <TerminalBlock title="api-setup.log">
                <div className="space-y-1 text-xs">
                  <p>
                    <span className="text-[var(--accent-green)]">1.</span>{" "}
                    <span className="text-[var(--text-dim)]">Go to</span>{" "}
                    <a
                      href="https://openrouter.ai"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--accent-blue)] hover:underline"
                    >
                      openrouter.ai
                    </a>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">2.</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Sign in with Google/GitHub
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">3.</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Click Keys → Create Key
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">4.</span>{" "}
                    <span className="text-[var(--text-dim)]">
                      Copy key & paste in LLM page
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--accent-green)]">&gt;</span>{" "}
                    <span className="text-[var(--accent-yellow)]">
                      Free models available!
                    </span>
                  </p>
                </div>
              </TerminalBlock>
            </div>

            <div className="flex gap-2">
              <Link href="/tasks/create" className="flex-1">
                <button className="w-full px-4 py-2.5 bg-[var(--accent-green)] text-black text-xs font-bold rounded hover:opacity-90 transition-opacity">
                  Create Task
                </button>
              </Link>
              <Link href="/llm" className="flex-1">
                <button className="w-full px-4 py-2.5 border border-[var(--border-primary)] text-[var(--text-primary)] text-xs font-bold rounded hover:border-[var(--accent-green)] transition-colors">
                  Setup LLM
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
