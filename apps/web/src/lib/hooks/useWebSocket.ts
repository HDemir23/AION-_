"use client";

import { useState, useEffect, useCallback } from "react";
import { wsClient } from "@/lib/ws/client";
import {
  useTasksStore,
  type Task,
  type DebateMessage,
  type Consensus,
} from "@/lib/store/tasks";
import { useAlertStore } from "@/lib/store/alerts";

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const {
    addTask,
    updateTaskPhase,
    addAnalysis,
    addVote,
    addDebateMessage,
    setConsensus,
  } = useTasksStore();
  const {
    error: showError,
    warning: showWarning,
    success: showSuccess,
  } = useAlertStore();

  const handleConnected = useCallback(() => {
    setIsConnected(true);
    setReconnectAttempts(0);
    showSuccess("WebSocket Connected", "Real-time updates active");
  }, [showSuccess]);

  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
    showWarning("WebSocket Disconnected", "Reconnecting...");
  }, [showWarning]);

  const handleError = useCallback(
    (err?: any) => {
      const message = err?.message || "Connection error occurred";
      showError("WebSocket Error", message);
    },
    [showError],
  );

  const handleReconnectAttempt = useCallback(
    (attempt: number) => {
      setReconnectAttempts(attempt);
      showWarning("Reconnecting", `Attempt ${attempt} of 5`);
    },
    [showWarning],
  );

  const handleMaxReconnectAttempts = useCallback(() => {
    setIsConnected(false);
    showError(
      "Connection Failed",
      "Max reconnection attempts reached. Please refresh the page.",
    );
  }, [showError]);

  const handleTaskCreated = useCallback(
    (data: Record<string, unknown>) => {
      addTask(data as unknown as Task);
    },
    [addTask],
  );

  const handlePhaseChanged = useCallback(
    (data: Record<string, unknown>) => {
      const { taskId, phase } = data as {
        taskId: string;
        phase: Task["phase"];
      };
      updateTaskPhase(taskId, phase);
    },
    [updateTaskPhase],
  );

  const handleAnalysisSubmitted = useCallback(
    (data: Record<string, unknown>) => {
      addAnalysis(data.taskId as string, {
        taskId: data.taskId as string,
        llmId: data.llmId as string,
        reasoning: (data.reasoning as string) || "",
        confidence: (data.confidence as number) || 0,
        decision: (data.decision as string) || "",
        submittedAt: (data.submittedAt as string) || new Date().toISOString(),
      });
    },
    [addAnalysis],
  );

  const handleVoteSubmitted = useCallback(
    (data: Record<string, unknown>) => {
      addVote(data.taskId as string, {
        taskId: data.taskId as string,
        llmId: data.llmId as string,
        decision: (data.decision as string) || "",
        reasoning: (data.reasoning as string) || "",
        confidence: (data.confidence as number) || 0,
        submittedAt: (data.votedAt as string) || new Date().toISOString(),
      });
    },
    [addVote],
  );

  const handleDebateMessage = useCallback(
    (data: Record<string, unknown>) => {
      addDebateMessage(data.taskId as string, data as unknown as DebateMessage);
    },
    [addDebateMessage],
  );

  const handleConsensusReached = useCallback(
    (data: Record<string, unknown>) => {
      const taskId = data.taskId as string;
      setConsensus(taskId, data as unknown as Consensus);
      updateTaskPhase(taskId, "completed");
      showSuccess(
        "Consensus Reached",
        `Task ${taskId.slice(0, 8)} completed successfully`,
      );
    },
    [setConsensus, updateTaskPhase, showSuccess],
  );

  useEffect(() => {
    wsClient.connect();
    setIsConnected(wsClient.isConnected()); // eslint-disable-line react-hooks/set-state-in-effect -- sync initial WS state

    wsClient.on("connected", handleConnected);
    wsClient.on("disconnected", handleDisconnect);
    wsClient.on("error", handleError);
    wsClient.on("reconnectAttempt", handleReconnectAttempt);
    wsClient.on("maxReconnectAttemptsReached", handleMaxReconnectAttempts);
    wsClient.on("taskCreated", handleTaskCreated);
    wsClient.on("phaseChanged", handlePhaseChanged);
    wsClient.on("analysisSubmitted", handleAnalysisSubmitted);
    wsClient.on("voteSubmitted", handleVoteSubmitted);
    wsClient.on("debateMessage", handleDebateMessage);
    wsClient.on("consensusReached", handleConsensusReached);

    return () => {
      wsClient.removeListener("connected", handleConnected);
      wsClient.removeListener("disconnected", handleDisconnect);
      wsClient.removeListener("error", handleError);
      wsClient.removeListener("reconnectAttempt", handleReconnectAttempt);
      wsClient.removeListener(
        "maxReconnectAttemptsReached",
        handleMaxReconnectAttempts,
      );
      wsClient.removeListener("taskCreated", handleTaskCreated);
      wsClient.removeListener("phaseChanged", handlePhaseChanged);
      wsClient.removeListener("analysisSubmitted", handleAnalysisSubmitted);
      wsClient.removeListener("voteSubmitted", handleVoteSubmitted);
      wsClient.removeListener("debateMessage", handleDebateMessage);
      wsClient.removeListener("consensusReached", handleConsensusReached);
    };
  }, [
    handleConnected,
    handleDisconnect,
    handleError,
    handleReconnectAttempt,
    handleMaxReconnectAttempts,
    handleTaskCreated,
    handlePhaseChanged,
    handleAnalysisSubmitted,
    handleVoteSubmitted,
    handleDebateMessage,
    handleConsensusReached,
  ]);

  return { isConnected, reconnectAttempts };
}
