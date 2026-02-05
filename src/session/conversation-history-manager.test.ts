/**
 * Tests for conversation history management
 */

import { ConversationHistoryManager } from './conversation-history-manager';
import { Message, ExtractedIntelligence } from '../types/core';

describe('ConversationHistoryManager', () => {
  let historyManager: ConversationHistoryManager;
  let mockMessages: Message[];
  let mockIntelligence: ExtractedIntelligence;

  beforeEach(() => {
    historyManager = new ConversationHistoryManager({
      maxHistoryLength: 10,
      contextWindowSize: 5,
      compressionThreshold: 8
    });

    mockMessages = [
      {
        id: 'msg-1',
        sessionId: 'test-session',
        sender: 'user',
        text: 'Hello, I got your message about winning a lottery',
        timestamp: Date.now() - 5000,
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true,
          scamIndicators: ['lottery', 'winner']
        }
      },
      {
        id: 'msg-2',
        sessionId: 'test-session',
        sender: 'agent',
        text: 'Congratulations! You have won $10,000. To claim your prize, please provide your bank account details.',
        timestamp: Date.now() - 4000,
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true
        }
      },
      {
        id: 'msg-3',
        sessionId: 'test-session',
        sender: 'user',
        text: 'Really? That sounds amazing! What do I need to do?',
        timestamp: Date.now() - 3000,
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true
        }
      },
      {
        id: 'msg-4',
        sessionId: 'test-session',
        sender: 'agent',
        text: 'Please transfer $100 as processing fee to account 1234567890 HDFC Bank IFSC: HDFC0001234',
        timestamp: Date.now() - 2000,
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true,
          scamIndicators: ['processing fee', 'transfer']
        }
      },
      {
        id: 'msg-5',
        sessionId: 'test-session',
        sender: 'user',
        text: 'I am not sure about this. Can you call me at 9876543210?',
        timestamp: Date.now() - 1000,
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true
        }
      }
    ];

    mockIntelligence = {
      bankAccounts: [{
        accountNumber: '1234567890',
        ifscCode: 'HDFC0001234',
        bankName: 'HDFC Bank',
        confidence: 0.95,
        context: 'Please transfer processing fee',
        extractedAt: Date.now()
      }],
      upiIds: [],
      phoneNumbers: [{
        number: '9876543210',
        country: 'IN',
        isValid: true,
        confidence: 0.9,
        context: 'Can you call me',
        extractedAt: Date.now()
      }],
      urls: [],
      keywords: [
        {
          keyword: 'lottery',
          category: 'scam_type',
          confidence: 0.9,
          context: 'winning a lottery',
          extractedAt: Date.now()
        },
        {
          keyword: 'processing fee',
          category: 'financial',
          confidence: 0.85,
          context: 'transfer processing fee',
          extractedAt: Date.now()
        }
      ],
      entities: []
    };
  });

  describe('Message Addition', () => {
    it('should add new message to history', () => {
      const newMessage: Message = {
        id: 'msg-6',
        sessionId: 'test-session',
        sender: 'agent',
        text: 'Sure, I will call you shortly',
        timestamp: Date.now(),
        metadata: {
          channel: 'sms',
          language: 'en',
          processed: true
        }
      };

      const updatedHistory = historyManager.addMessage(mockMessages, newMessage);
      
      expect(updatedHistory).toHaveLength(6);
      expect(updatedHistory[5]).toEqual(newMessage);
    });

    it('should compress history when threshold is exceeded', () => {
      const initialHistory = [...mockMessages];
      
      // Add messages to exceed compression threshold (8)
      for (let i = 6; i <= 10; i++) {
        const newMessage: Message = {
          id: `msg-${i}`,
          sessionId: 'test-session',
          sender: i % 2 === 0 ? 'agent' : 'user',
          text: `Message ${i}`,
          timestamp: Date.now() + i * 1000,
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        };
        initialHistory.push(newMessage);
      }

      const compressedHistory = historyManager.addMessage(initialHistory.slice(0, -1), initialHistory[initialHistory.length - 1]);
      
      expect(compressedHistory.length).toBeLessThanOrEqual(10); // maxHistoryLength
      expect(compressedHistory[0]).toEqual(mockMessages[0]); // First message preserved
      expect(compressedHistory[compressedHistory.length - 1]).toEqual(initialHistory[initialHistory.length - 1]); // Last message preserved
    });
  });

  describe('Context Extraction', () => {
    it('should extract conversation context correctly', () => {
      const context = historyManager.getConversationContext(
        'test-session',
        mockMessages,
        mockIntelligence
      );

      expect(context.sessionId).toBe('test-session');
      expect(context.messageHistory).toHaveLength(5); // All messages within context window
      expect(context.extractedIntelligence).toEqual(mockIntelligence);
      expect(context.conversationGoals).toContain('extract_urls'); // No URLs extracted yet
      expect(context.riskLevel).toBeGreaterThan(0);
    });

    it('should extract message context with relevant information', () => {
      const messageContext = historyManager.extractMessageContext(mockMessages, mockIntelligence);

      expect(messageContext.recentMessages).toHaveLength(5);
      expect(messageContext.relevantHistory).toHaveLength(5);
      expect(messageContext.conversationSummary).toContain('3 user messages');
      expect(messageContext.keyTopics).toContain('lottery');
      expect(messageContext.keyTopics).toContain('banking');
      expect(messageContext.extractedIntelligence).toEqual(mockIntelligence);
    });

    it('should limit recent messages to context window size', () => {
      const largeHistory = [...mockMessages];
      
      // Add more messages
      for (let i = 6; i <= 15; i++) {
        largeHistory.push({
          id: `msg-${i}`,
          sessionId: 'test-session',
          sender: i % 2 === 0 ? 'agent' : 'user',
          text: `Message ${i}`,
          timestamp: Date.now() + i * 1000,
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        });
      }

      const context = historyManager.getConversationContext(
        'test-session',
        largeHistory,
        mockIntelligence
      );

      expect(context.messageHistory).toHaveLength(5); // Limited by context window
      expect(context.messageHistory[0].id).toBe('msg-11'); // Most recent 5 messages
    });
  });

  describe('Conversation Analysis', () => {
    it('should detect significant intelligence extraction', () => {
      const shouldArchive = historyManager.shouldArchiveConversation(mockMessages, mockIntelligence);
      expect(shouldArchive).toBe(true); // Actually has 2 pieces of intelligence (bank + phone) and disengagement patterns

      // Add more intelligence to test the threshold
      const richIntelligence: ExtractedIntelligence = {
        ...mockIntelligence,
        upiIds: [{
          upiId: 'scammer@paytm',
          provider: 'Paytm',
          confidence: 0.9,
          context: 'Send money to this UPI',
          extractedAt: Date.now()
        }],
        urls: [{
          url: 'https://fake-bank.com/login',
          domain: 'fake-bank.com',
          isPhishing: true,
          riskScore: 9,
          context: 'Click here to verify',
          extractedAt: Date.now()
        }]
      };

      const shouldArchiveRich = historyManager.shouldArchiveConversation(mockMessages, richIntelligence);
      expect(shouldArchiveRich).toBe(true); // 4 pieces of intelligence (bank + phone + upi + phishing url)
    });

    it('should detect disengagement patterns', () => {
      const disengagementMessages: Message[] = [
        ...mockMessages,
        {
          id: 'msg-6',
          sessionId: 'test-session',
          sender: 'user',
          text: 'No',
          timestamp: Date.now(),
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        },
        {
          id: 'msg-7',
          sessionId: 'test-session',
          sender: 'agent',
          text: 'Are you sure?',
          timestamp: Date.now() + 1000,
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        },
        {
          id: 'msg-8',
          sessionId: 'test-session',
          sender: 'user',
          text: 'Stop',
          timestamp: Date.now() + 2000,
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        }
      ];

      const shouldArchive = historyManager.shouldArchiveConversation(disengagementMessages, mockIntelligence);
      expect(shouldArchive).toBe(true);
    });

    it('should detect natural conclusion', () => {
      const conclusionMessages: Message[] = [
        ...mockMessages,
        {
          id: 'msg-6',
          sessionId: 'test-session',
          sender: 'user',
          text: 'Thanks for the information, goodbye',
          timestamp: Date.now(),
          metadata: {
            channel: 'sms',
            language: 'en',
            processed: true
          }
        }
      ];

      const shouldArchive = historyManager.shouldArchiveConversation(conclusionMessages, mockIntelligence);
      expect(shouldArchive).toBe(true);
    });
  });

  describe('Risk Assessment', () => {
    it('should calculate risk level based on intelligence and patterns', () => {
      const context = historyManager.getConversationContext(
        'test-session',
        mockMessages,
        mockIntelligence
      );

      expect(context.riskLevel).toBeGreaterThan(0);
      expect(context.riskLevel).toBeLessThanOrEqual(10);
    });

    it('should increase risk level with more intelligence', () => {
      const lowIntelligence: ExtractedIntelligence = {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      };

      const contextLow = historyManager.getConversationContext(
        'test-session',
        mockMessages,
        lowIntelligence
      );

      const contextHigh = historyManager.getConversationContext(
        'test-session',
        mockMessages,
        mockIntelligence
      );

      expect(contextHigh.riskLevel).toBeGreaterThan(contextLow.riskLevel);
    });
  });

  describe('Topic Extraction', () => {
    it('should extract key topics from conversation', () => {
      const messageContext = historyManager.extractMessageContext(mockMessages, mockIntelligence);
      
      expect(messageContext.keyTopics).toContain('lottery');
      expect(messageContext.keyTopics).toContain('banking');
      expect(messageContext.keyTopics).toContain('payment');
    });

    it('should handle empty conversation', () => {
      const messageContext = historyManager.extractMessageContext([], mockIntelligence);
      
      expect(messageContext.recentMessages).toHaveLength(0);
      expect(messageContext.keyTopics).toHaveLength(0);
      expect(messageContext.conversationSummary).toBe('');
    });
  });

  describe('Configuration', () => {
    it('should update configuration correctly', () => {
      const newConfig = {
        maxHistoryLength: 20,
        contextWindowSize: 8
      };

      historyManager.updateConfig(newConfig);
      const config = historyManager.getConfig();

      expect(config.maxHistoryLength).toBe(20);
      expect(config.contextWindowSize).toBe(8);
      expect(config.compressionThreshold).toBe(8); // Should remain unchanged
    });
  });
});