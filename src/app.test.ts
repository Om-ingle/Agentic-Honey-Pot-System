/**
 * Integration tests for the complete application
 */

import { HoneypotApplication, createApplication } from './app';

describe('HoneypotApplication Integration', () => {
  let app: HoneypotApplication;

  beforeEach(async () => {
    // Create application with test configuration
    app = await createApplication({
      port: 3001,
      enableAuth: false,
      enableRateLimit: false,
      geminiApiKey: 'test-key'
    });
  });

  afterEach(async () => {
    if (app && app.isApplicationRunning()) {
      await app.stop();
    }
  });

  describe('Application Lifecycle', () => {
    it('should initialize all components', () => {
      const components = app.getComponents();
      
      expect(components.scamDetector).toBeDefined();
      expect(components.conversationEngine).toBeDefined();
      expect(components.sessionManager).toBeDefined();
      expect(components.intelligenceExtractor).toBeDefined();
      expect(components.evaluationReporter).toBeDefined();
      expect(components.apiServer).toBeDefined();
      expect(components.workflowOrchestrator).toBeDefined();
    });

    it('should have valid configuration', () => {
      const config = app.getConfiguration();
      
      expect(config.detection).toBeDefined();
      expect(config.conversation).toBeDefined();
      expect(config.intelligence).toBeDefined();
      expect(config.api).toBeDefined();
    });

    it('should not be running initially', () => {
      expect(app.isApplicationRunning()).toBe(false);
    });
  });

  describe('Component Integration', () => {
    it('should have scam detector with correct thresholds', () => {
      const components = app.getComponents();
      const thresholds = components.scamDetector.getThresholds();
      
      expect(thresholds).toBeDefined();
      expect(thresholds.scamThreshold).toBeGreaterThan(0);
      expect(thresholds.confidenceThreshold).toBeGreaterThan(0);
    });

    it('should have session manager ready', () => {
      const components = app.getComponents();
      const metrics = components.sessionManager.getMetrics();
      
      expect(metrics).toBeDefined();
      expect(metrics.totalSessions).toBe(0);
      expect(metrics.activeSessions).toBe(0);
    });

    it('should have intelligence extractor ready', () => {
      const components = app.getComponents();
      const sessions = components.intelligenceExtractor.getActiveSessions();
      
      expect(sessions).toBeDefined();
      expect(Array.isArray(sessions)).toBe(true);
      expect(sessions.length).toBe(0);
    });
  });

  describe('End-to-End Workflow', () => {
    it('should process a scam message through the workflow', async () => {
      const components = app.getComponents();
      
      // Simulate a scam message with multiple indicators
      const scamMessage = 'URGENT! Your bank account will be blocked. Verify immediately by sending your account number, IFSC code, and OTP to claim your prize of 1 crore rupees. Call 9876543210 now!';
      
      // Test scam detection
      const detectionResult = components.scamDetector.analyzeMessage(scamMessage, 'english');
      expect(detectionResult.isScam).toBe(true);
      expect(detectionResult.confidence).toBeGreaterThan(0.5);
      
      // Test session creation
      const sessionId = `test-session-${Date.now()}`;
      const session = components.sessionManager.createSession({
        sessionId,
        initialMessage: {
          id: 'msg-1',
          sessionId,
          sender: 'user',
          text: scamMessage,
          timestamp: Date.now(),
          metadata: {
            channel: 'sms',
            language: 'english',
            processed: true
          }
        },
        persona: {
          name: 'Test User',
          age: 40,
          background: 'Test background',
          personality: ['trusting'],
          vulnerabilities: ['limited tech knowledge'],
          responseStyle: {
            tone: 'polite',
            formality: 'formal',
            verbosity: 'moderate',
            emotionalRange: ['calm']
          }
        }
      });
      
      expect(session).toBeDefined();
      expect(session.sessionId).toBe(sessionId);
      
      // Test intelligence extraction
      const intelligence = components.intelligenceExtractor.addMessageToSession(sessionId, scamMessage);
      expect(intelligence).toBeDefined();
      
      // Cleanup
      components.sessionManager.archiveSession(sessionId);
      components.intelligenceExtractor.clearSession(sessionId);
    });

    it('should handle non-scam messages correctly', async () => {
      const components = app.getComponents();
      
      // Simulate a normal message
      const normalMessage = 'Hello, how are you today?';
      
      // Test scam detection
      const detectionResult = components.scamDetector.analyzeMessage(normalMessage, 'english');
      expect(detectionResult.isScam).toBe(false);
      expect(detectionResult.confidence).toBeLessThan(0.5);
    });

    it('should extract intelligence from messages with financial data', async () => {
      const components = app.getComponents();
      
      const sessionId = `test-session-${Date.now()}`;
      const messageWithData = 'Please send money to account 123456789012 IFSC: SBIN0001234 or UPI: scammer@paytm';
      
      const intelligence = components.intelligenceExtractor.addMessageToSession(sessionId, messageWithData);
      
      expect(intelligence.bankAccounts.length).toBeGreaterThan(0);
      expect(intelligence.upiIds.length).toBeGreaterThan(0);
      
      // Cleanup
      components.intelligenceExtractor.clearSession(sessionId);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid session gracefully', () => {
      const components = app.getComponents();
      
      const session = components.sessionManager.getSession('non-existent-session');
      expect(session).toBeNull();
    });

    it('should validate extracted intelligence', () => {
      const components = app.getComponents();
      
      const validationResult = components.intelligenceExtractor.validateIntelligence({
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      });
      
      expect(validationResult.isValid).toBe(true);
      expect(validationResult.errors.length).toBe(0);
    });
  });
});
