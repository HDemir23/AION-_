"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState, useCallback } from "react";
import {
  LayoutDashboard,
  List,
  Brain,
  BarChart3,
  Settings,
  Activity,
  Wallet,
  Menu,
  X,
  Coins,
  Lock,
  BookOpen,
} from "lucide-react";
import { useWalletStore } from "@/lib/store/wallet";
import { truncateAddress } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "How to Use", href: "/how-to-use", icon: BookOpen },
  { name: "Tasks", href: "/tasks", icon: List },
  { name: "LLMs", href: "/llm", icon: Brain },
  { name: "Token", href: "/token", icon: Coins },
  { name: "Stake", href: "/stake", icon: Lock },
  { name: "Stats", href: "/stats", icon: BarChart3 },
  { name: "Settings", href: "/settings", icon: Settings },
];

interface SidebarProps {
  wsConnected: boolean;
}

export default memo(function Sidebar({ wsConnected }: SidebarProps) {
  const pathname = usePathname();
  const {
    address,
    balance,
    balanceSource,
    isConnected: walletConnected,
    connect,
  } = useWalletStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleMobile = useCallback(() => setMobileOpen((p) => !p), []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-14 items-center px-5 border-b border-[var(--border-primary)]">
        <img src="/aion-icon.png" alt="AION" className="h-8 w-8" />
        <span className="ml-2.5 text-base font-bold text-[var(--accent-green)] tracking-wider">
          AION
        </span>
        {/* Mobile close */}
        <button
          onClick={closeMobile}
          className="ml-auto lg:hidden text-[var(--text-dim)] hover:text-[var(--accent-green)]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navigation.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={closeMobile}
              className={`flex items-center px-3 py-2.5 rounded text-xs font-medium transition-all ${
                isActive
                  ? "bg-[var(--accent-green-bg)] text-[var(--accent-green)] border border-[var(--accent-green)] shadow-[var(--glow-sm)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              <item.icon className="h-4 w-4 mr-3" />
              {item.name}
              {isActive && (
                <span className="ml-auto text-[var(--accent-green)]">&lt;</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Wallet */}
      <div className="px-3 pb-2">
        {walletConnected && address ? (
          <div className="p-3 rounded border border-[var(--border-primary)] bg-[var(--bg-primary)]">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                <span className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Wallet
                </span>
              </div>
              <div className="h-1.5 w-1.5 bg-[var(--accent-green)] rounded-full shadow-[0_0_6px_var(--accent-green)]" />
            </div>
            <p className="text-xs text-[var(--text-primary)] font-mono">
              {truncateAddress(address)}
            </p>
            <p className="text-xs text-[var(--accent-green)] font-semibold mt-1">
              {balance} MON{" "}
              <span className="text-[var(--text-dim)] font-normal">
                ({balanceSource === "deposit" ? "deposit" : "native"})
              </span>
            </p>
          </div>
        ) : (
          <button
            onClick={connect}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[var(--accent-green)] border border-[var(--accent-green)] rounded hover:bg-[var(--accent-green-bg)] transition-all hover:shadow-[var(--glow-sm)]"
          >
            <Wallet className="h-3.5 w-3.5" />
            Connect Wallet
          </button>
        )}
      </div>

      {/* Status */}
      <div className="px-3 py-3 border-t border-[var(--border-primary)] space-y-1.5">
        <div className="flex items-center gap-2">
          <div
            className={`h-1.5 w-1.5 rounded-full ${wsConnected ? "bg-[var(--accent-green)] shadow-[0_0_6px_var(--accent-green)]" : "bg-[var(--accent-red)]"}`}
          />
          <span className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
            {wsConnected ? "WS:LIVE" : "WS:OFFLINE"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Activity className="h-3 w-3 text-[var(--accent-green)]" />
          <span className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
            SYS:ONLINE
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={toggleMobile}
        className="fixed top-3 left-3 z-[60] lg:hidden p-2 rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--accent-green)] hover:shadow-[var(--glow-sm)]"
        aria-label="Toggle menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[55] bg-black/60 lg:hidden"
          onClick={closeMobile}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-[56] w-60 bg-[var(--bg-secondary)] border-r border-[var(--border-primary)] transform transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-50 w-60 bg-[var(--bg-secondary)] border-r border-[var(--border-primary)]">
        {sidebarContent}
      </aside>
    </>
  );
});
