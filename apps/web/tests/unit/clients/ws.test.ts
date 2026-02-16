import { describe, it, expect, beforeEach, vi } from 'vitest';
import { WebSocketClient } from '@/lib/ws/client';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  url: string;
  readyState: number;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    this.readyState = MockWebSocket.CONNECTING;
    // Simulate async open
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      if (this.onopen) this.onopen(new Event('open'));
    }, 5);
  }

  send(data: string) {
    // Echo back the data as a message event
    setTimeout(() => {
      if (this.onmessage) {
        this.onmessage(new MessageEvent('message', { data }));
      }
    }, 5);
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) this.onclose();
  }
}

// Setup global WebSocket
(global as any).WebSocket = MockWebSocket;

function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('WebSocket Client', () => {
  let client: WebSocketClient;

  beforeEach(() => {
    client = new WebSocketClient();
  });

  it('should connect to WebSocket server', async () => {
    client.connect();
    await waitFor(20);
    expect(client.isConnected()).toBe(true);
    client.disconnect();
  });

  it('should disconnect from WebSocket server', async () => {
    client.connect();
    await waitFor(20);
    client.disconnect();
    expect(client.isConnected()).toBe(false);
  });

  it('should emit "connected" event when connected', async () => {
    const handler = vi.fn();
    client.on('connected', handler);
    client.connect();
    await waitFor(20);
    expect(handler).toHaveBeenCalled();
    client.disconnect();
  });

  it('should send message when connected', async () => {
    client.connect();
    await waitFor(20);
    const message = { type: 'ping' };
    // Should not throw
    expect(() => client.send(message)).not.toThrow();
    client.disconnect();
  });

  it('should parse incoming JSON messages and emit by type', async () => {
    const handler = vi.fn();
    client.on('taskCreated', handler);
    client.connect();
    await waitFor(20);

    const task = { id: 'task-1', title: 'New Task' };
    client.send({ type: 'taskCreated', data: task, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(task);
    client.disconnect();
  });

  it('should handle "phaseChanged" event', async () => {
    const handler = vi.fn();
    client.on('phaseChanged', handler);
    client.connect();
    await waitFor(20);

    const event = { taskId: 'task-1', phase: 'analysis' };
    client.send({ type: 'phaseChanged', data: event, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(event);
    client.disconnect();
  });

  it('should handle "analysisSubmitted" event', async () => {
    const handler = vi.fn();
    client.on('analysisSubmitted', handler);
    client.connect();
    await waitFor(20);

    const analysis = { taskId: 'task-1', llmId: 'llm-1', content: 'Analysis' };
    client.send({ type: 'analysisSubmitted', data: analysis, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(analysis);
    client.disconnect();
  });

  it('should handle "voteSubmitted" event', async () => {
    const handler = vi.fn();
    client.on('voteSubmitted', handler);
    client.connect();
    await waitFor(20);

    const vote = { taskId: 'task-1', llmId: 'llm-1', decision: 'approve' };
    client.send({ type: 'voteSubmitted', data: vote, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(vote);
    client.disconnect();
  });

  it('should handle "consensusReached" event', async () => {
    const handler = vi.fn();
    client.on('consensusReached', handler);
    client.connect();
    await waitFor(20);

    const consensus = { taskId: 'task-1', decision: 'approve', confidence: 90 };
    client.send({ type: 'consensusReached', data: consensus, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(consensus);
    client.disconnect();
  });

  it('should handle "error" event from server', async () => {
    const handler = vi.fn();
    client.on('error', handler);
    client.connect();
    await waitFor(20);

    const error = { message: 'Test error' };
    client.send({ type: 'error', data: error, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(handler).toHaveBeenCalledWith(error);
    client.disconnect();
  });

  it('should handle multiple event listeners', async () => {
    const listener1 = vi.fn();
    const listener2 = vi.fn();
    client.on('taskCreated', listener1);
    client.on('taskCreated', listener2);
    client.connect();
    await waitFor(20);

    const task = { id: 'task-1', title: 'New Task' };
    client.send({ type: 'taskCreated', data: task, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(listener1).toHaveBeenCalled();
    expect(listener2).toHaveBeenCalled();
    client.disconnect();
  });

  it('should remove event listener', async () => {
    const listener = vi.fn();
    client.on('taskCreated', listener);
    client.off('taskCreated', listener);
    client.connect();
    await waitFor(20);

    const task = { id: 'task-1', title: 'New Task' };
    client.send({ type: 'taskCreated', data: task, timestamp: new Date().toISOString() });
    await waitFor(20);

    expect(listener).not.toHaveBeenCalled();
    client.disconnect();
  });

  it('should report not connected when disconnected', () => {
    expect(client.isConnected()).toBe(false);
  });
});
