import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios from 'axios';
import { apiClient } from '@/lib/api/client';

// Mock axios
vi.mock('axios', () => {
  const mockInstance = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    defaults: { headers: { common: {} } },
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return {
    default: {
      create: vi.fn(() => mockInstance),
      ...mockInstance,
    },
  };
});

// Get the mocked instance that axios.create returns
const mockedAxiosInstance = axios.create() as any;

describe('API Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch health status', async () => {
    const mockResponse = { status: 'ok', timestamp: '2026-02-07T12:00:00.000Z' };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getHealth();
    expect(result).toEqual(mockResponse);
  });

  it('should fetch stats', async () => {
    const mockResponse = {
      tasks: { total: 10, completed: 5, inProgress: 3, pending: 2 },
      llms: { total: 4, providers: ['OpenAI', 'Anthropic'] },
      uptime: 3600,
    };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getStats();
    expect(result).toEqual(mockResponse);
  });

  it('should fetch tasks', async () => {
    const mockResponse = [
      { id: 'task-1', title: 'Task 1' },
      { id: 'task-2', title: 'Task 2' },
    ];
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getTasks();
    expect(result).toEqual(mockResponse);
  });

  it('should fetch tasks with filters', async () => {
    const mockResponse = [{ id: 'task-1', title: 'Task 1', status: 'completed' }];
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getTasks({ status: 'completed' });
    expect(result).toEqual(mockResponse);
  });

  it('should fetch task by id', async () => {
    const mockResponse = { id: 'task-1', title: 'Task 1', description: 'Description' };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getTask('task-1');
    expect(result).toEqual(mockResponse);
  });

  it('should create task', async () => {
    const mockResponse = { id: 'task-1', title: 'New Task', description: 'Description' };
    mockedAxiosInstance.post.mockResolvedValueOnce({ data: mockResponse });

    const newTask = {
      title: 'New Task',
      description: 'Description',
      criteria: ['Quality', 'Performance'],
      assignedLLMs: ['openai/gpt-4'],
    };

    const result = await apiClient.createTask(newTask);
    expect(result).toEqual(mockResponse);
  });

  it('should fetch LLMs', async () => {
    const mockResponse = [
      { id: 'openai/gpt-4', name: 'GPT-4', provider: 'OpenAI' },
      { id: 'anthropic/claude-3-opus', name: 'Claude 3 Opus', provider: 'Anthropic' },
    ];
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getLLMs();
    expect(result).toEqual(mockResponse);
  });

  it('should fetch LLM by id', async () => {
    const mockResponse = { id: 'openai/gpt-4', name: 'GPT-4', provider: 'OpenAI' };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getLLM('openai/gpt-4');
    expect(result).toEqual(mockResponse);
  });

  it('should fetch consensus', async () => {
    const mockResponse = { decision: 'approve', confidence: 90, agreementLevel: 0.8 };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getConsensus('task-1');
    expect(result).toEqual(mockResponse);
  });

  it('should create task with custom API key', async () => {
    const mockResponse = { id: 'task-1', title: 'New Task' };
    mockedAxiosInstance.post.mockResolvedValueOnce({ data: mockResponse });

    const newTask = {
      title: 'New Task',
      description: 'Description',
      criteria: ['Quality'],
      assignedLLMs: ['openai/gpt-4o'],
      customApiKey: 'sk-custom-123',
      userAddress: '0xUserAddress',
    };

    const result = await apiClient.createTask(newTask);
    expect(result).toEqual(mockResponse);
  });

  it('should fetch wallet balance', async () => {
    const mockResponse = { address: '0xUserAddress', balance: '1000000000000000000' };
    mockedAxiosInstance.get.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.getWalletBalance('0xUserAddress');
    expect(result).toEqual(mockResponse);
  });

  it('should validate API key', async () => {
    const mockResponse = { valid: true };
    mockedAxiosInstance.post.mockResolvedValueOnce({ data: mockResponse });

    const result = await apiClient.validateApiKey('sk-test-key');
    expect(result).toEqual(mockResponse);
  });

  it('should handle API errors', async () => {
    const mockError = new Error('API Error');
    mockedAxiosInstance.get.mockRejectedValueOnce(mockError);

    await expect(apiClient.getHealth()).rejects.toThrow('API Error');
  });
});
