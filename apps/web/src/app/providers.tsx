"use client";

import { memo } from "react";
import { useWebSocket } from "@/lib/hooks/useWebSocket";
import Sidebar from "@/components/Sidebar";
import { AlertContainer } from "@/components/AlertContainer";
import { AlphaBanner } from "@/components/AlphaBanner";

export default memo(function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isConnected } = useWebSocket();

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      <Sidebar wsConnected={isConnected} />
      <div className="lg:pl-60 min-h-screen">
        <AlphaBanner />
        <main>{children}</main>
      </div>
      <AlertContainer />
    </div>
  );
});
