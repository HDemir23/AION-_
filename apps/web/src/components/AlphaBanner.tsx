"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export function AlphaBanner() {
  const [dismissed, setDismissed] = useState(true); // start hidden to avoid flash

  useEffect(() => {
    const wasDismissed = sessionStorage.getItem("alpha_banner_dismissed");
    if (!wasDismissed) setDismissed(false);
  }, []);

  if (dismissed) return null;

  return (
    <div className="sticky top-0 z-50 bg-[var(--accent-yellow)] text-black px-4 py-1.5 flex items-center justify-between">
      <div className="flex items-center gap-2 text-xs font-medium min-w-0 flex-1">
        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
        <span className="break-words">
          EARLY ACCESS — You&apos;re among the first to use AION. Some features
          may be unstable. Your API keys never leave your browser.
        </span>
      </div>
      <button
        onClick={() => {
          setDismissed(true);
          sessionStorage.setItem("alpha_banner_dismissed", "1");
        }}
        className="text-black/60 hover:text-black"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
