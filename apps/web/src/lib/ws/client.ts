// WebSocket Client
import { EventEmitter } from 'events';

const getWsUrl = () => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('ws_url');
    if (stored) return stored;
  }
  return process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001/ws';
};

const WS_URL = getWsUrl();

export interface WebSocketMessage {
  type: 'connected' | 'taskCreated' | 'phaseChanged' | 'analysisSubmitted' | 'voteSubmitted' | 'debateMessage' | 'consensusReached' | 'error' | 'pong';
  data?: Record<string, unknown>;
  timestamp: string;
}

export class WebSocketClient extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 3000;
  private manualClose = false;
  private eventHandlersAttached = false;

  connect() {
    // Close existing connection if any
    if (this.ws && this.ws.readyState !== WebSocket.CLOSED) {
      this.manualClose = true;
      this.ws.close();
      this.ws = null;
    }

    try {
      this.ws = new WebSocket(WS_URL);
      this.setupEventHandlers();
      this.manualClose = false;
    } catch {
      this.scheduleReconnect();
    }
  }

  private setupEventHandlers() {
    if (!this.ws) return;

    // Remove old handlers to avoid duplicates
    if (this.eventHandlersAttached) {
      return;
    }

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.eventHandlersAttached = true;
      this.emit('connected');
    };

    this.ws.onmessage = (event: MessageEvent) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        this.emit(message.type, message.data);
      } catch {
        // Silently ignore parse errors
      }
    };

    this.ws.onclose = (event: CloseEvent) => {
      this.eventHandlersAttached = false;

      // Only reconnect if not manually closed
      if (!this.manualClose) {
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = (error: Event) => {
      this.emit('error', error);
    };
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => this.connect(), this.reconnectInterval);
    } else {
      this.emit('maxReconnectAttemptsReached');
    }
  }

  send(message: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  ping() {
    this.send({ type: 'ping' });
  }

  disconnect() {
    this.manualClose = true;
    if (this.ws) {
      this.ws.close();
    }
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

// Singleton instance
export const wsClient = new WebSocketClient();
