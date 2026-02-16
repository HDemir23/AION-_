import {
  describe,
  it,
  expect,
  jest,
  beforeEach,
  afterEach,
} from "@jest/globals";
import {
  OpenRouterService,
  AVAILABLE_MODELS,
} from "../../../src/services/llm/openrouter.js";

// Save original fetch
const originalFetch = globalThis.fetch;

const TEST_API_KEY = "sk-or-test-key-for-unit-tests";

describe("OpenRouter Service", () => {
  let service: OpenRouterService;
  let mockFetch: jest.Mock<any>;

  beforeEach(() => {
    mockFetch = jest.fn<any>();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    service = new OpenRouterService();
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("should analyze a task with JSON response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-1",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: JSON.stringify({
                reasoning: "Task analysis result",
                confidence: 0.85,
                decision: "Approve",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      }),
    });

    const result = await service.analyzeTask(
      {
        title: "Test Task",
        description: "Test Description",
        criteria: ["Quality", "Performance"],
      },
      undefined,
      TEST_API_KEY,
    );

    expect(result.reasoning).toBe("Task analysis result");
    expect(result.confidence).toBe(0.85);
    expect(result.decision).toBe("Approve");
    expect((result as any).usage).toEqual({
      promptTokens: 100,
      completionTokens: 50,
      totalTokens: 150,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/chat/completions");
    expect(options.method).toBe("POST");
  });

  it("should analyze a task with non-JSON response (fallback)", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-2",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "This is plain text, not JSON.",
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      }),
    });

    const result = await service.analyzeTask(
      {
        title: "Test Task",
        description: "Test Description",
        criteria: ["Quality"],
      },
      undefined,
      TEST_API_KEY,
    );

    expect(result.reasoning).toBe("This is plain text, not JSON.");
    expect(result.confidence).toBe(0.5);
    expect(result.decision).toBe("This is plain text, not JSON.");
    expect((result as any).usage.totalTokens).toBe(150);
  });

  it("should analyze a task with a specific model", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-5",
        model: "anthropic/claude-sonnet-4",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: JSON.stringify({
                reasoning: "Claude analysis",
                confidence: 0.9,
                decision: "Approve",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      }),
    });

    const result = await service.analyzeTask(
      { title: "Test", description: "Test", criteria: [] },
      "anthropic/claude-sonnet-4",
      TEST_API_KEY,
    );

    expect(result.reasoning).toBe("Claude analysis");
    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(options.body as string);
    expect(body.model).toBe("anthropic/claude-sonnet-4");
  });

  it("should vote on a task and parse confidence from JSON", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-3",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: JSON.stringify({
                reasoning: "Vote reasoning content",
                confidence: 0.88,
              }),
            },
          },
        ],
        usage: {
          prompt_tokens: 200,
          completion_tokens: 100,
          total_tokens: 300,
        },
      }),
    });

    const result = await service.voteOnTask(
      {
        title: "Test Task",
        description: "Test Description",
        analyses: [
          { llmId: "gpt-4", reasoning: "Analysis result", confidence: 0.9 },
        ],
      },
      "Approve",
      undefined,
      TEST_API_KEY,
    );

    expect(result.reasoning).toBe("Vote reasoning content");
    expect(result.confidence).toBe(0.88);
    expect((result as any).usage?.totalTokens).toBe(300);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("should vote on a task with plain text response (fallback confidence)", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-3b",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "Plain text vote reasoning",
            },
          },
        ],
        usage: {
          prompt_tokens: 200,
          completion_tokens: 100,
          total_tokens: 300,
        },
      }),
    });

    const result = await service.voteOnTask(
      { title: "Test Task", description: "Test Description", analyses: [] },
      "Approve",
      undefined,
      TEST_API_KEY,
    );

    expect(result.reasoning).toBe("Plain text vote reasoning");
    expect(result.confidence).toBe(0.5);
  });

  it("should get available models (paid + free)", () => {
    const models = service.getAvailableModels();
    expect(models).toEqual(AVAILABLE_MODELS);
    const freeCount = models.filter((m) => m.isFree).length;
    const paidCount = models.filter((m) => !m.isFree && !m.isCustom).length;
    expect(service.getFreeModels().length).toBe(freeCount);
    expect(service.getPaidModels().length).toBe(paidCount);
  });

  it("should get model by id", () => {
    const model = service.getModelById("anthropic/claude-sonnet-4");
    expect(model).toBeDefined();
    expect(model?.name).toBe("Claude Sonnet 4");
    expect(model?.provider).toBe("Anthropic");
  });

  it("should return undefined for unknown model id", () => {
    const model = service.getModelById("unknown/model");
    expect(model).toBeUndefined();
  });

  it("should handle API errors", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => "Internal Server Error",
    });

    await expect(
      service.analyzeTask(
        {
          title: "Test Task",
          description: "Test Description",
          criteria: ["Quality"],
        },
        undefined,
        TEST_API_KEY,
      ),
    ).rejects.toThrow("OpenRouter API error: 500");
  });

  it("should handle network errors", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));

    await expect(
      service.analyzeTask(
        {
          title: "Test Task",
          description: "Test Description",
          criteria: ["Quality"],
        },
        undefined,
        TEST_API_KEY,
      ),
    ).rejects.toThrow("Network error");
  });

  it("should include authorization header in requests", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-4",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "{}" },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      }),
    });

    await service.analyzeTask(
      {
        title: "Test",
        description: "Test",
        criteria: [],
      },
      undefined,
      TEST_API_KEY,
    );

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = options.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers["Authorization"]).toBe(`Bearer ${TEST_API_KEY}`);
    expect(headers["X-Title"]).toBe("Monad LLM Consensus");
  });

  it("should use custom API key when provided", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "chat-6",
        model: "openai/gpt-4o",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: JSON.stringify({
                reasoning: "test",
                confidence: 0.8,
                decision: "ok",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      }),
    });

    await service.analyzeTask(
      { title: "Test", description: "Test", criteria: [] },
      undefined,
      "sk-custom-key-123",
    );

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = options.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer sk-custom-key-123");
  });

  // Note: calculateCost, debateRound methods were removed from OpenRouterService
  // Skip these tests until updated implementation is available
  console.log(
    "⚠️ Skipping cost/debate tests - methods not available in current implementation",
  );
});
