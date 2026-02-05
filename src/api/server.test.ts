/**
 * Unit tests for Express.js API Server
 */

import request from 'supertest';
import { APIServer } from './server';
import { ConfigurationManager } from '../config';

describe('API Server', () => {
  let server: APIServer;
  const testPort = 3001;
  const testApiKey = 'test-api-key-12345';

  // Mock components
  const mockScamDetector = {
    analyzeMessage: jest.fn().mockReturnValue({
      isScam: false,
      confidence: 0.3,
      scamType: 'unknown',
      indicators: [],
      riskScore: 0.3,
    }),
  };

  const mockConversationEngine = {
    generateResponse: jest.fn().mockResolvedValue({
      text: 'Thank you for your message.',
      confidence: 0.9,
      shouldContinue: true,
      extractedIntelligence: {},
      extractedData: null,
    }),
  };

  const mockSessionManager = {
    createSession: jest.fn().mockReturnValue({
      sessionId: 'test-session',
      startTime: Date.now(),
      lastActivity: Date.now(),
      messageCount: 1,
      conversationHistory: [],
      persona: {},
      extractedIntelligence: {},
      status: 'active',
    }),
    getSession: jest.fn().mockReturnValue(null),
    updateSession: jest.fn(),
    addMessageToSession: jest.fn(),
    getConversationContext: jest.fn().mockReturnValue({
      sessionId: 'test-session',
      messageHistory: [],
      extractedIntelligence: {},
      conversationGoals: [],
      riskLevel: 0.3,
    }),
    archiveSession: jest.fn(),
  };

  const mockIntelligenceExtractor = {
    extractFromMessage: jest.fn().mockReturnValue({
      bankAccounts: [],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: [],
    }),
    addMessageToSession: jest.fn().mockReturnValue({
      bankAccounts: [],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: [],
    }),
  };

  beforeEach(() => {
    const configManager = new ConfigurationManager();
    const config = configManager.getConfiguration();

    server = new APIServer({
      port: testPort,
      config,
      apiKeys: [testApiKey],
      enableAuth: true,
      enableRateLimit: true,
      scamDetector: mockScamDetector,
      conversationEngine: mockConversationEngine,
      sessionManager: mockSessionManager,
      intelligenceExtractor: mockIntelligenceExtractor,
    });
  });

  describe('Basic Server Setup', () => {
    test('should create server instance', () => {
      expect(server).toBeDefined();
      expect(server.getApp()).toBeDefined();
    });

    test('should respond to health check endpoint', async () => {
      const response = await request(server.getApp())
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(['healthy', 'degraded']).toContain(response.body.status);
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });

    test('should respond to API info endpoint', async () => {
      const response = await request(server.getApp())
        .get('/api/info')
        .expect(200);

      expect(response.body).toHaveProperty('name', 'Agentic Honey-Pot System');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('endpoints');
      expect(response.body.endpoints).toContain('/api/conversation');
    });

    test('should return 404 for unknown routes', async () => {
      const response = await request(server.getApp())
        .get('/unknown-route')
        .expect(404);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body).toHaveProperty('error', 'Not Found');
    });
  });

  describe('CORS Headers', () => {
    test('should include CORS headers in responses', async () => {
      const response = await request(server.getApp())
        .get('/health')
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBe('*');
      expect(response.headers['access-control-allow-methods']).toContain('GET');
      expect(response.headers['access-control-allow-methods']).toContain('POST');
    });

    test('should handle OPTIONS preflight requests', async () => {
      const response = await request(server.getApp())
        .options('/api/conversation')
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBe('*');
    });
  });

  describe('Security Headers', () => {
    test('should include security headers in responses', async () => {
      const response = await request(server.getApp())
        .get('/health')
        .expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['x-xss-protection']).toBe('1; mode=block');
      expect(response.headers['strict-transport-security']).toContain('max-age=31536000');
    });
  });

  describe('Authentication', () => {
    test('should reject requests without API key', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(401);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body).toHaveProperty('error', 'Unauthorized');
      expect(response.body.message).toContain('Missing x-api-key header');
    });

    test('should reject requests with invalid API key', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', 'invalid-key')
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(401);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body.message).toContain('Invalid API key');
    });

    test('should accept requests with valid API key', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(200);

      expect(response.body).toHaveProperty('status', 'success');
    });
  });

  describe('Rate Limiting', () => {
    test('should include rate limit headers', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(200);

      expect(response.headers['x-ratelimit-limit']).toBeDefined();
      expect(response.headers['x-ratelimit-remaining']).toBeDefined();
      expect(response.headers['x-ratelimit-reset']).toBeDefined();
    });

    test('should enforce rate limits', async () => {
      // Create server with very low rate limit for testing
      const lowLimitServer = new APIServer({
        port: testPort + 1,
        config: {
          ...new ConfigurationManager().getConfiguration(),
          api: {
            rateLimits: { windowMs: 60000, maxRequests: 2 },
            timeouts: {},
            authenticationMethods: ['api-key'],
          },
        },
        apiKeys: [testApiKey],
        enableAuth: true,
        enableRateLimit: true,
        scamDetector: mockScamDetector,
        conversationEngine: mockConversationEngine,
        sessionManager: mockSessionManager,
        intelligenceExtractor: mockIntelligenceExtractor,
      });

      const validRequest = {
        sessionId: 'test-session',
        message: {
          sender: 'user',
          text: 'Hello',
          timestamp: Date.now(),
        },
        conversationHistory: [],
        metadata: {
          channel: 'sms',
          language: 'en',
          locale: 'en-US',
        },
      };

      // First two requests should succeed
      await request(lowLimitServer.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send(validRequest)
        .expect(200);

      await request(lowLimitServer.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send(validRequest)
        .expect(200);

      // Third request should be rate limited
      const response = await request(lowLimitServer.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send(validRequest)
        .expect(429);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body).toHaveProperty('error', 'Too Many Requests');
      expect(response.headers['retry-after']).toBeDefined();
    });
  });

  describe('Request Validation', () => {
    test('should reject requests with missing sessionId', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send({
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(400);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body.details).toContain('sessionId is required and must be a string');
    });

    test('should reject requests with missing message text', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(400);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body.details).toContain('message.text is required and must be a string');
    });

    test('should reject requests with missing metadata', async () => {
      const response = await request(server.getApp())
        .post('/api/conversation')
        .set('x-api-key', testApiKey)
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
        })
        .expect(400);

      expect(response.body).toHaveProperty('status', 'error');
      expect(response.body.details).toContain('metadata is required and must be an object');
    });
  });

  describe('Server with Disabled Auth and Rate Limiting', () => {
    test('should allow requests without API key when auth is disabled', async () => {
      const noAuthServer = new APIServer({
        port: testPort + 2,
        config: new ConfigurationManager().getConfiguration(),
        apiKeys: [],
        enableAuth: false,
        enableRateLimit: false,
        scamDetector: mockScamDetector,
        conversationEngine: mockConversationEngine,
        sessionManager: mockSessionManager,
        intelligenceExtractor: mockIntelligenceExtractor,
      });

      const response = await request(noAuthServer.getApp())
        .post('/api/conversation')
        .send({
          sessionId: 'test-session',
          message: {
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
          },
          conversationHistory: [],
          metadata: {
            channel: 'sms',
            language: 'en',
            locale: 'en-US',
          },
        })
        .expect(200);

      expect(response.body).toHaveProperty('status', 'success');
    });
  });
});
