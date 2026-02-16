import { describe, it, expect, jest, beforeAll, afterAll } from '@jest/globals';

// Suppress noisy console output during tests
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const { build } = await import('../../src/server.js');

describe('API Integration Tests', () => {
  let app: Awaited<ReturnType<typeof build>>;

  beforeAll(async () => {
    app = await build();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload).toMatchObject({
        status: 'healthy',
        timestamp: expect.any(String),
      });
      expect(payload).toHaveProperty('uptime');
      expect(payload).toHaveProperty('services');
    });
  });

  describe('GET /api/stats', () => {
    it('should return system statistics', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/stats',
      });

      expect(response.statusCode).toBe(200);
      const stats = JSON.parse(response.payload);
      expect(stats).toHaveProperty('tasks');
      expect(stats).toHaveProperty('llms');
      expect(stats).toHaveProperty('uptime');
      expect(stats).toHaveProperty('timestamp');
      expect(stats.tasks).toHaveProperty('total');
      expect(stats.tasks).toHaveProperty('completed');
      expect(stats.tasks).toHaveProperty('inProgress');
      expect(stats.tasks).toHaveProperty('pending');
      expect(stats.llms).toHaveProperty('total');
      expect(stats.llms).toHaveProperty('providers');
    });
  });

  describe('GET /api/tasks', () => {
    it('should return list of tasks', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tasks',
      });

      expect(response.statusCode).toBe(200);
      const data = JSON.parse(response.payload);
      expect(data).toHaveProperty('tasks');
      expect(data).toHaveProperty('total');
      expect(Array.isArray(data.tasks)).toBe(true);
    });

    it('should accept status filter', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tasks?status=completed',
      });

      expect(response.statusCode).toBe(200);
      const data = JSON.parse(response.payload);
      expect(Array.isArray(data.tasks)).toBe(true);
    });
  });

  describe('GET /api/tasks/:id', () => {
    it('should return 404 for non-existent task', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tasks/non-existent',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('POST /api/tasks', () => {
    it('should reject task with missing required fields', async () => {
      const invalidTask = {
        title: 'Test Task',
        // Missing: description, criteria, assignedLLMs
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/tasks',
        payload: invalidTask,
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /api/llms', () => {
    it('should return list of available LLMs', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/llms',
      });

      expect(response.statusCode).toBe(200);
      const data = JSON.parse(response.payload);
      expect(data).toHaveProperty('models');
      expect(data).toHaveProperty('total');
      expect(Array.isArray(data.models)).toBe(true);
      expect(data.total).toBeGreaterThan(0);

      if (data.models.length > 0) {
        expect(data.models[0]).toHaveProperty('id');
        expect(data.models[0]).toHaveProperty('name');
        expect(data.models[0]).toHaveProperty('provider');
      }
    });
  });

  describe('404 handling', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/unknown-route',
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
