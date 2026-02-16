import '@testing-library/jest-dom';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Test configuration for frontend
export const TEST_CONFIG = {
  API_BASE_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  WS_URL: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001/ws',
  ENABLE_MOCK: process.env.NEXT_PUBLIC_ENABLE_MOCK === 'true',
};

// Mock data for testing
export const MOCK_DATA = {
  tasks: [
    {
      id: 'task-1',
      title: 'Test Task 1',
      description: 'This is a test task for frontend validation',
      data: { test: true },
      criteria: ['Quality', 'Performance'],
      phase: 'completed' as const,
      status: 'completed' as const,
      assignedLLMs: ['llm_1', 'llm_2'],
      createdAt: new Date().toISOString(),
      deadline: new Date(Date.now() + 86400000).toISOString(),
    },
  ],
  llms: [
    {
      id: 'openai/gpt-4-turbo-preview',
      name: 'GPT-4 Turbo',
      provider: 'OpenAI',
      capabilities: ['analysis', 'reasoning', 'voting'],
      costPer1kTokens: 0.01,
    },
    {
      id: 'anthropic/claude-3-opus',
      name: 'Claude 3 Opus',
      provider: 'Anthropic',
      capabilities: ['analysis', 'reasoning', 'voting'],
      costPer1kTokens: 0.015,
    },
  ],
  stats: {
    tasks: {
      total: 10,
      completed: 5,
      inProgress: 3,
      pending: 2,
    },
    llms: {
      total: 4,
      providers: ['OpenAI', 'Anthropic', 'Google', 'Meta'],
    },
    uptime: 3600,
    timestamp: new Date().toISOString(),
  },
};
