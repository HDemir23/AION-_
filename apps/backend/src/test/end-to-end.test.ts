import { describe, it, expect, jest, beforeAll, afterAll } from '@jest/globals';

// Suppress noisy console output
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const { build } = await import('../server.js');

describe('Backend End-to-End Tests', () => {
  let app: Awaited<ReturnType<typeof build>>;

  beforeAll(async () => {
    app = await build();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check', () => {
    it('should return healthy status', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      const data = response.json();
      expect(data).toHaveProperty('status', 'healthy');
      expect(data).toHaveProperty('timestamp');
      expect(data).toHaveProperty('uptime');
      expect(data).toHaveProperty('services');
    });
  });

  describe('API Stats', () => {
    it('should return system statistics', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/stats',
      });

      expect(response.statusCode).toBe(200);
      const data = response.json();
      expect(data).toHaveProperty('tasks');
      expect(data).toHaveProperty('llms');
      expect(data).toHaveProperty('uptime');
    });
  });

  describe('LLMs', () => {
    it('should return available LLM models', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/llms',
      });

      expect(response.statusCode).toBe(200);
      const data = response.json();
      expect(data).toHaveProperty('models');
      expect(Array.isArray(data.models)).toBe(true);
      expect(data.models.length).toBeGreaterThan(0);
    });
  });

  describe('Tasks', () => {
    it('should list tasks', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tasks',
      });

      expect(response.statusCode).toBe(200);
      const data = response.json();
      expect(data).toHaveProperty('tasks');
      expect(Array.isArray(data.tasks)).toBe(true);
    });

    it('should return 404 for non-existent task', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tasks/nonexistent',
      });

      expect(response.statusCode).toBe(404);
    });

    it('should reject invalid task creation', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tasks',
        payload: {
          title: 'Test Task',
          // Missing required fields
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });
});
