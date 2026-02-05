/**
 * Tests for comprehensive logging system
 */

import { Logger, LogLevel, LogCategory, SecurityIncident, AuditLogEntry } from './logger';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    // Create a new logger instance for each test with console only
    logger = new Logger({
      level: LogLevel.DEBUG,
      enableConsole: false, // Disable console for tests
      enableFile: false, // Disable file logging for tests
    });
  });

  describe('Basic Logging', () => {
    it('should log error messages', () => {
      expect(() => {
        logger.error('Test error message', {
          category: LogCategory.SYSTEM,
          sessionId: 'test-session',
        });
      }).not.toThrow();
    });

    it('should log warning messages', () => {
      expect(() => {
        logger.warn('Test warning message', {
          category: LogCategory.API,
        });
      }).not.toThrow();
    });

    it('should log info messages', () => {
      expect(() => {
        logger.info('Test info message', {
          category: LogCategory.DETECTION,
        });
      }).not.toThrow();
    });

    it('should log debug messages', () => {
      expect(() => {
        logger.debug('Test debug message', {
          category: LogCategory.CONVERSATION,
        });
      }).not.toThrow();
    });
  });

  describe('Security Incident Logging', () => {
    it('should log authentication failures', () => {
      const incident: SecurityIncident = {
        type: 'authentication_failure',
        severity: 'high',
        details: 'Invalid API key provided',
        metadata: {
          ipAddress: '192.168.1.1',
          attemptedKey: 'invalid-key',
        },
      };

      expect(() => {
        logger.logSecurityIncident(incident);
      }).not.toThrow();
    });

    it('should log rate limit exceeded incidents', () => {
      const incident: SecurityIncident = {
        type: 'rate_limit_exceeded',
        severity: 'medium',
        details: 'Client exceeded rate limit',
        metadata: {
          ipAddress: '192.168.1.1',
          requestCount: 150,
        },
      };

      expect(() => {
        logger.logSecurityIncident(incident);
      }).not.toThrow();
    });

    it('should log suspicious activity', () => {
      const incident: SecurityIncident = {
        type: 'suspicious_activity',
        severity: 'critical',
        details: 'Multiple failed authentication attempts',
        metadata: {
          ipAddress: '192.168.1.1',
          attemptCount: 10,
        },
      };

      expect(() => {
        logger.logSecurityIncident(incident);
      }).not.toThrow();
    });
  });

  describe('Audit Trail Logging', () => {
    it('should log successful actions', () => {
      const entry: AuditLogEntry = {
        action: 'conversation_started',
        actor: 'api-user-123',
        resource: 'session-456',
        result: 'success',
        details: 'New conversation session initiated',
      };

      expect(() => {
        logger.logAudit(entry);
      }).not.toThrow();
    });

    it('should log failed actions', () => {
      const entry: AuditLogEntry = {
        action: 'intelligence_extraction',
        actor: 'system',
        resource: 'session-789',
        result: 'failure',
        details: 'No intelligence data found',
      };

      expect(() => {
        logger.logAudit(entry);
      }).not.toThrow();
    });

    it('should include metadata in audit logs', () => {
      const entry: AuditLogEntry = {
        action: 'scam_detected',
        actor: 'detection-engine',
        resource: 'message-123',
        result: 'success',
        details: 'Bank fraud detected',
        metadata: {
          confidence: 0.95,
          scamType: 'bank_fraud',
        },
      };

      expect(() => {
        logger.logAudit(entry);
      }).not.toThrow();
    });
  });

  describe('Specialized Logging Methods', () => {
    it('should log API requests', () => {
      expect(() => {
        logger.logAPIRequest('POST', '/api/conversation', 200, 150, {
          requestId: 'req-123',
          sessionId: 'session-456',
        });
      }).not.toThrow();
    });

    it('should log scam detection events', () => {
      expect(() => {
        logger.logDetection(true, 0.92, 'bank_fraud', {
          sessionId: 'session-789',
          indicators: ['bank_account', 'urgent_language'],
        });
      }).not.toThrow();
    });

    it('should log conversation events', () => {
      expect(() => {
        logger.logConversation('session-123', 'agent_activated', {
          personaType: 'vulnerable_senior',
          messageCount: 5,
        });
      }).not.toThrow();
    });

    it('should log intelligence extraction', () => {
      expect(() => {
        logger.logIntelligence('session-456', ['bank_account', 'phone_number'], {
          extractionCount: 2,
          confidence: 0.88,
        });
      }).not.toThrow();
    });

    it('should log performance metrics', () => {
      expect(() => {
        logger.logPerformance('scam_detection', 45, {
          modelVersion: 'v1.2.3',
          inputLength: 250,
        });
      }).not.toThrow();
    });
  });

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = Logger.getInstance();
      const instance2 = Logger.getInstance();
      expect(instance1).toBe(instance2);
    });
  });
});
