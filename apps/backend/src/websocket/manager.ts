// WebSocket Manager - Real-time Event Broadcasting
import { WebSocket } from 'ws';
import { log } from '../utils/logger.js';

interface WebSocketConnection {
  socket: WebSocket;
  id: string;
  subscriptions: string[];
}

export class WebSocketManager {
  private connections: Map<string, WebSocketConnection> = new Map();
  private connectionIdCounter: number = 0;

  addConnection(socket: WebSocket): string {
    const connectionId = `conn_${this.connectionIdCounter++}`;

    this.connections.set(connectionId, {
      socket,
      id: connectionId,
      subscriptions: ['*'], // Default: subscribe to all
    });

    log.info(`WebSocket connection added: ${connectionId} (total: ${this.connections.size})`);

    // Send welcome message
    this.sendToConnection(connectionId, {
      type: 'connected',
      connectionId,
      timestamp: new Date().toISOString(),
    });

    return connectionId;
  }

  removeConnection(connectionId: string): void {
    this.connections.delete(connectionId);
    log.info(`WebSocket connection removed: ${connectionId} (total: ${this.connections.size})`);
  }

  sendToConnection(connectionId: string, data: any): boolean {
    const connection = this.connections.get(connectionId);

    if (!connection || connection.socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      connection.socket.send(JSON.stringify(data));
      return true;
    } catch (error) {
      log.error(`Failed to send to connection ${connectionId}`, error);
      return false;
    }
  }

  broadcast(data: any, filter?: (connectionId: string) => boolean): void {
    const payload = {
      ...data,
      timestamp: new Date().toISOString(),
    };

    let sentCount = 0;

    for (const [id, connection] of this.connections.entries()) {
      // Apply filter if provided
      if (filter && !filter(id)) {
        continue;
      }

      // Check if socket is open
      if (connection.socket.readyState !== WebSocket.OPEN) {
        continue;
      }

      try {
        connection.socket.send(JSON.stringify(payload));
        sentCount++;
      } catch (error) {
        log.error(`Failed to broadcast to ${id}`, error);
      }
    }

    if (sentCount > 0) {
      log.info(`Broadcast sent to ${sentCount} connections: ${data.type}`);
    }
  }

  // Specific event broadcasters
  broadcastTaskCreated(task: any): void {
    this.broadcast({
      type: 'taskCreated',
      data: {
        id: task.id,
        title: task.title,
        phase: task.phase,
        status: task.status,
        assignedLLMs: task.assignedLLMs,
        createdAt: task.createdAt,
      },
    });
  }

  broadcastPhaseChanged(event: any): void {
    this.broadcast({
      type: 'phaseChanged',
      data: {
        taskId: event.taskId,
        phase: event.phase,
        fromPhase: event.fromPhase,
      },
    });
  }

  broadcastAnalysisSubmitted(analysis: any): void {
    this.broadcast({
      type: 'analysisSubmitted',
      data: {
        taskId: analysis.taskId,
        llmId: analysis.llmId,
        submittedAt: analysis.submittedAt,
      },
    });
  }

  broadcastVoteSubmitted(vote: any): void {
    this.broadcast({
      type: 'voteSubmitted',
      data: {
        taskId: vote.taskId,
        llmId: vote.llmId,
        votedAt: vote.votedAt,
      },
    });
  }

  broadcastConsensusReached(result: any): void {
    this.broadcast({
      type: 'consensusReached',
      data: {
        taskId: result.taskId,
        finalDecision: result.finalDecision,
        confidence: result.confidence,
        agreementLevel: result.agreementLevel,
        reachedAt: result.reachedAt,
      },
    });
  }

  broadcastError(error: any): void {
    this.broadcast({
      type: 'error',
      data: {
        message: typeof error?.message === 'string' ? error.message.split('\n')[0].slice(0, 200) : 'An error occurred',
        code: error.code,
      },
    });
  }

  getConnectionCount(): number {
    return this.connections.size;
  }

  getConnections(): Array<{ id: string; subscriptions: string[] }> {
    return Array.from(this.connections.values()).map(conn => ({
      id: conn.id,
      subscriptions: conn.subscriptions,
    }));
  }
}

// Singleton instance
export const webSocketManager = new WebSocketManager();
