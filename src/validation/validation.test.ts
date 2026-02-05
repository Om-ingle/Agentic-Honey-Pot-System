/**
 * Unit tests for validation functions
 */

import {
  validateMessage,
  validateAPIRequest,
  validateAPIResponse,
  validateScamClassification,
  validateScamIndicator,
  validateExtractedIntelligence,
  validateBankAccountInfo,
  validateUPIInfo,
  validateURLInfo,
  validatePhoneInfo,
  validateSession,
  validatePersonaProfile,
  validateResponseStyle,
  validateIntelligenceReport,
} from './index';

import {
  Message,
  APIRequest,
  APIResponse,
  ScamClassification,
  ScamIndicator,
  ExtractedIntelligence,
  BankAccountInfo,
  UPIInfo,
  URLInfo,
  PhoneInfo,
  Session,
  PersonaProfile,
  ResponseStyle,
  IntelligenceReport,
  ScamType,
} from '../types/core';

describe('Validation Functions', () => {
  describe('validateMessage', () => {
    test('should validate a correct message', () => {
      const validMessage: Message = {
        id: 'msg-123',
        sessionId: 'session-456',
        sender: 'user',
        text: 'Hello, I need help with my bank account',
        timestamp: Date.now(),
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: false,
          scamIndicators: ['bank', 'urgent'],
        },
      };

      const result = validateMessage(validMessage);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject message with missing required fields', () => {
      const invalidMessage = {
        id: 'msg-123',
        // missing sessionId
        sender: 'user',
        text: 'Hello',
        timestamp: Date.now(),
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: false,
        },
      };

      const result = validateMessage(invalidMessage);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Message sessionId is required and must be a string');
    });

    test('should reject message with invalid sender', () => {
      const invalidMessage = {
        id: 'msg-123',
        sessionId: 'session-456',
        sender: 'invalid',
        text: 'Hello',
        timestamp: Date.now(),
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: false,
        },
      };

      const result = validateMessage(invalidMessage);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Message sender is required and must be "user" or "agent"');
    });
  });

  describe('validateAPIRequest', () => {
    test('should validate a correct API request', () => {
      const validRequest: APIRequest = {
        sessionId: 'session-123',
        message: {
          sender: 'user',
          text: 'I got a call about my bank account',
          timestamp: Date.now(),
        },
        conversationHistory: [],
        metadata: {
          channel: 'sms',
          language: 'en',
          locale: 'en-US',
        },
      };

      const result = validateAPIRequest(validRequest);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject API request with invalid conversation history', () => {
      const invalidRequest = {
        sessionId: 'session-123',
        message: {
          sender: 'user',
          text: 'Hello',
          timestamp: Date.now(),
        },
        conversationHistory: [
          {
            id: 'msg-1',
            // missing sessionId
            sender: 'user',
            text: 'Previous message',
            timestamp: Date.now(),
            metadata: {
              channel: 'sms',
              language: 'en',
              processed: true,
            },
          },
        ],
        metadata: {
          channel: 'sms',
          language: 'en',
          locale: 'en-US',
        },
      };

      const result = validateAPIRequest(invalidRequest);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('conversationHistory[0]'))).toBe(true);
    });
  });

  describe('validateAPIResponse', () => {
    test('should validate a correct success response', () => {
      const validResponse: APIResponse = {
        status: 'success',
        reply: 'Thank you for contacting us',
        sessionId: 'session-123',
        metadata: {
          scamDetected: false,
          confidence: 0.2,
          agentActivated: false,
        },
      };

      const result = validateAPIResponse(validResponse);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should validate a correct error response', () => {
      const validResponse: APIResponse = {
        status: 'error',
        error: 'Invalid session ID',
        sessionId: 'session-123',
      };

      const result = validateAPIResponse(validResponse);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject response with invalid confidence score', () => {
      const invalidResponse = {
        status: 'success',
        reply: 'Hello',
        sessionId: 'session-123',
        metadata: {
          scamDetected: true,
          confidence: 1.5, // Invalid: > 1
          agentActivated: true,
        },
      };

      const result = validateAPIResponse(invalidResponse);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('API response metadata.confidence must be a number between 0 and 1 if provided');
    });
  });

  describe('validateScamClassification', () => {
    test('should validate a correct scam classification', () => {
      const validClassification: ScamClassification = {
        type: ScamType.BANK_FRAUD,
        subtype: 'account_verification',
        confidence: 0.85,
        indicators: [
          {
            type: 'keyword',
            value: 'bank account',
            confidence: 0.9,
            context: 'Message mentions bank account verification',
          },
        ],
        riskLevel: 'high',
      };

      const result = validateScamClassification(validClassification);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject classification with invalid risk level', () => {
      const invalidClassification = {
        type: ScamType.PHISHING,
        confidence: 0.75,
        indicators: [],
        riskLevel: 'extreme', // Invalid risk level
      };

      const result = validateScamClassification(invalidClassification);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Scam classification riskLevel is required and must be "low", "medium", "high", or "critical"');
    });
  });

  describe('validateExtractedIntelligence', () => {
    test('should validate correct extracted intelligence', () => {
      const validIntelligence: ExtractedIntelligence = {
        bankAccounts: [
          {
            accountNumber: '1234567890',
            ifscCode: 'HDFC0001234',
            bankName: 'HDFC Bank',
            confidence: 0.95,
            context: 'Account number mentioned in message',
            extractedAt: Date.now(),
          },
        ],
        upiIds: [
          {
            upiId: 'user@paytm',
            provider: 'Paytm',
            confidence: 0.9,
            context: 'UPI ID shared for payment',
            extractedAt: Date.now(),
          },
        ],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: [],
      };

      const result = validateExtractedIntelligence(validIntelligence);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject intelligence with invalid bank account', () => {
      const invalidIntelligence = {
        bankAccounts: [
          {
            accountNumber: '1234567890',
            confidence: 1.5, // Invalid: > 1
            context: 'Account number mentioned',
            extractedAt: Date.now(),
          },
        ],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: [],
      };

      const result = validateExtractedIntelligence(invalidIntelligence);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('bankAccounts[0]'))).toBe(true);
    });
  });

  describe('validatePersonaProfile', () => {
    test('should validate a correct persona profile', () => {
      const validPersona: PersonaProfile = {
        name: 'Rajesh Kumar',
        age: 45,
        background: 'Middle-aged businessman from Mumbai, runs a small textile shop',
        personality: ['trusting', 'helpful', 'family-oriented'],
        vulnerabilities: ['financial pressure', 'technology unfamiliarity'],
        responseStyle: {
          tone: 'friendly',
          formality: 'casual',
          verbosity: 'moderate',
          emotionalRange: ['concern', 'curiosity', 'gratitude'],
        },
      };

      const result = validatePersonaProfile(validPersona);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject persona with invalid age', () => {
      const invalidPersona = {
        name: 'Test User',
        age: 200, // Invalid: > 150
        background: 'Test background',
        personality: ['friendly'],
        vulnerabilities: ['none'],
        responseStyle: {
          tone: 'friendly',
          formality: 'casual',
          verbosity: 'moderate',
          emotionalRange: ['happy'],
        },
      };

      const result = validatePersonaProfile(invalidPersona);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Persona age is required and must be a number between 1 and 150');
    });
  });

  describe('validateResponseStyle', () => {
    test('should validate a correct response style', () => {
      const validStyle: ResponseStyle = {
        tone: 'friendly',
        formality: 'casual',
        verbosity: 'moderate',
        emotionalRange: ['happy', 'concerned', 'curious'],
      };

      const result = validateResponseStyle(validStyle);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject style with invalid formality', () => {
      const invalidStyle = {
        tone: 'friendly',
        formality: 'super-formal', // Invalid
        verbosity: 'moderate',
        emotionalRange: ['happy'],
      };

      const result = validateResponseStyle(invalidStyle);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Response style formality is required and must be "casual", "formal", or "mixed"');
    });
  });

  describe('validateIntelligenceReport', () => {
    test('should validate a correct intelligence report', () => {
      const validReport: IntelligenceReport = {
        sessionId: 'session-123',
        totalMessages: 5,
        extractedData: {
          bankAccounts: [],
          upiIds: [],
          phoneNumbers: [],
          urls: [],
          keywords: [],
          entities: [],
        },
        confidenceScores: {
          overall: 0.8,
          bankAccounts: 0.9,
          phoneNumbers: 0.7,
        },
        agentNotes: 'Conversation involved potential bank fraud attempt',
        timestamp: Date.now(),
      };

      const result = validateIntelligenceReport(validReport);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject report with negative message count', () => {
      const invalidReport = {
        sessionId: 'session-123',
        totalMessages: -1, // Invalid: negative
        extractedData: {
          bankAccounts: [],
          upiIds: [],
          phoneNumbers: [],
          urls: [],
          keywords: [],
          entities: [],
        },
        confidenceScores: {},
        agentNotes: 'Test notes',
        timestamp: Date.now(),
      };

      const result = validateIntelligenceReport(invalidReport);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Intelligence report totalMessages is required and must be a non-negative number');
    });
  });
});