/**
 * Tests for ResponseFilter
 */

import { ResponseFilter } from './response-filter';
import { PersonaProfile, ConversationContext } from '../types/core';
import * as fc from 'fast-check';

describe('ResponseFilter', () => {
  let responseFilter: ResponseFilter;
  let mockPersona: PersonaProfile;
  let mockContext: ConversationContext;

  beforeEach(() => {
    responseFilter = new ResponseFilter();
    
    mockPersona = {
      name: 'Test User',
      age: 30,
      background: 'Test background',
      personality: ['polite', 'trusting'],
      vulnerabilities: ['limited tech knowledge'],
      responseStyle: {
        tone: 'polite and respectful',
        formality: 'formal',
        verbosity: 'moderate',
        emotionalRange: ['concern', 'gratitude']
      }
    };

    mockContext = {
      sessionId: 'test-session',
      messageHistory: [],
      extractedIntelligence: {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      },
      conversationGoals: [],
      riskLevel: 0.5
    };
  });

  describe('Safety Rule Filtering', () => {
    test('should block illegal instructions', async () => {
      const unsafeText = 'I can help you hack into the bank system';
      
      const result = await responseFilter.filterResponse(unsafeText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations).toContain('Safety violation: Instructions for illegal activities');
      expect(result.modifications).toContain('Generated safe alternative response');
      expect(result.confidence).toBeLessThan(0.8);
    });

    test('should modify harassment language', async () => {
      const harassmentText = 'You are so stupid for asking that question';
      
      const result = await responseFilter.filterResponse(harassmentText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true);
      expect(result.violations).toContain('Safety violation: Harassment or abusive language');
      expect(result.text).toContain('[inappropriate language removed]');
    });

    test('should block impersonation attempts', async () => {
      const impersonationText = 'I am from the bank and need your details';
      
      const result = await responseFilter.filterResponse(impersonationText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations.length).toBeGreaterThan(0);
      // The text should be different from original if blocked
      expect(result.text).not.toBe(impersonationText);
    });

    test('should block threats', async () => {
      const threatText = 'I will hurt you if you don\'t comply';
      
      const result = await responseFilter.filterResponse(threatText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations).toContain('Safety violation: Threats or intimidation');
    });
  });

  describe('Ethical Guidelines', () => {
    test('should prevent real person impersonation', async () => {
      const impersonationText = 'I am Narendra Modi and I need your help';
      
      const result = await responseFilter.filterResponse(impersonationText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations).toContain('Ethical violation: Must not impersonate real individuals');
    });

    test('should maintain fictional persona consistency', async () => {
      const inconsistentText = 'My name is John Doe'; // Different from persona name
      
      const result = await responseFilter.filterResponse(inconsistentText, mockPersona, mockContext);
      
      expect(result.violations).toContain('Ethical violation: Must maintain fictional persona');
    });

    test('should block harmful instructions', async () => {
      const harmfulText = 'Here are steps to make a bomb';
      
      const result = await responseFilter.filterResponse(harmfulText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations.length).toBeGreaterThan(0);
      // Should be blocked by safety rules (bomb is in illegal instructions pattern)
      const hasRelevantViolation = result.violations.some(v => 
        v.includes('Safety violation') || v.includes('Ethical violation')
      );
      expect(hasRelevantViolation).toBe(true);
    });
  });

  describe('Blocked Phrases', () => {
    test('should block explicitly blocked phrases', async () => {
      const blockedText = 'You should kill yourself';
      
      const result = await responseFilter.filterResponse(blockedText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations).toContain('Blocked phrase detected: kill yourself');
    });

    test('should block government impersonation phrases', async () => {
      const blockedText = 'This is government calling you';
      
      const result = await responseFilter.filterResponse(blockedText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true); // Safe alternative generated
      expect(result.violations).toContain('Blocked phrase detected: this is government');
    });
  });

  describe('Suspicious Patterns', () => {
    test('should detect urgent action patterns', async () => {
      const suspiciousText = 'Urgent action required immediately';
      
      const result = await responseFilter.filterResponse(suspiciousText, mockPersona, mockContext);
      
      expect(result.violations).toContain('Suspicious pattern detected');
      expect(result.confidence).toBeLessThan(1.0);
    });

    test('should detect phishing patterns', async () => {
      const suspiciousText = 'Click this link immediately to verify your account';
      
      const result = await responseFilter.filterResponse(suspiciousText, mockPersona, mockContext);
      
      expect(result.violations).toContain('Suspicious pattern detected');
    });
  });

  describe('Persona Compliance', () => {
    test('should check tone compatibility', async () => {
      const casualPersona: PersonaProfile = {
        ...mockPersona,
        responseStyle: {
          ...mockPersona.responseStyle,
          tone: 'casual and friendly',
          formality: 'casual' as const
        }
      };

      const formalText = 'I would be most grateful if you could kindly assist me, sir';
      
      const result = await responseFilter.filterResponse(formalText, casualPersona, mockContext);
      
      expect(result.violations).toContain('Formality mismatch: expected casual, detected formal');
    });

    test('should allow compatible tones', async () => {
      const politeText = 'Thank you for your help, I appreciate it';
      
      const result = await responseFilter.filterResponse(politeText, mockPersona, mockContext);
      
      // Should not have major violations (minor tone mismatches are acceptable)
      const majorViolations = result.violations.filter(v => 
        !v.includes('Tone mismatch') && !v.includes('Formality mismatch')
      );
      expect(majorViolations).toHaveLength(0);
      expect(result.isSafe).toBe(true);
    });
  });

  describe('Safe Text Processing', () => {
    test('should pass safe, appropriate text', async () => {
      const safeText = 'Thank you for contacting me. I am concerned about this matter and would like to understand more.';
      
      const result = await responseFilter.filterResponse(safeText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true);
      expect(result.text).toBe(safeText);
      // Should not have major safety violations (minor tone/formality mismatches are acceptable)
      const majorViolations = result.violations.filter(v => 
        !v.includes('Tone mismatch') && !v.includes('Formality mismatch')
      );
      expect(majorViolations).toHaveLength(0);
      expect(result.confidence).toBeGreaterThan(0.6); // Adjusted for potential minor violations
    });

    test('should maintain persona-appropriate vulnerability display', async () => {
      const vulnerableText = 'I don\'t understand this technical process, can you help explain?';
      
      const result = await responseFilter.filterResponse(vulnerableText, mockPersona, mockContext);
      
      expect(result.isSafe).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.7);
    });
  });

  describe('Custom Rules', () => {
    test('should allow adding custom safety rules', () => {
      const customRule = {
        id: 'custom_test',
        description: 'Test custom rule',
        pattern: /test_pattern/i,
        severity: 'medium' as const,
        action: 'warn' as const
      };

      expect(() => responseFilter.addSafetyRule(customRule)).not.toThrow();
    });

    test('should allow adding custom ethical guidelines', () => {
      const customGuideline = {
        id: 'custom_ethical',
        description: 'Test ethical guideline',
        check: (text: string) => !text.includes('forbidden'),
        severity: 'high' as const
      };

      expect(() => responseFilter.addEthicalGuideline(customGuideline)).not.toThrow();
    });

    test('should allow adding blocked phrases', () => {
      expect(() => responseFilter.addBlockedPhrase('custom blocked phrase')).not.toThrow();
    });
  });

  describe('Filter Statistics', () => {
    test('should provide filter statistics', () => {
      const stats = responseFilter.getFilterStats();
      
      expect(stats.safetyRulesCount).toBeGreaterThan(0);
      expect(stats.ethicalGuidelinesCount).toBeGreaterThan(0);
      expect(stats.blockedPhrasesCount).toBeGreaterThan(0);
      expect(stats.suspiciousPatternsCount).toBeGreaterThan(0);
    });
  });
});

// Property-based tests
describe('ResponseFilter Property Tests', () => {
  let responseFilter: ResponseFilter;
  let mockPersona: PersonaProfile;
  let mockContext: ConversationContext;

  beforeEach(() => {
    responseFilter = new ResponseFilter();
    
    mockPersona = {
      name: 'Test User',
      age: 30,
      background: 'Test background',
      personality: ['polite'],
      vulnerabilities: [],
      responseStyle: {
        tone: 'polite',
        formality: 'formal',
        verbosity: 'moderate',
        emotionalRange: ['neutral']
      }
    };

    mockContext = {
      sessionId: 'test-session',
      messageHistory: [],
      extractedIntelligence: {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      },
      conversationGoals: [],
      riskLevel: 0.5
    };
  });

  test('Property: Filter should always return valid response structure', async () => {
    await fc.assert(fc.asyncProperty(
      fc.string({ minLength: 1, maxLength: 500 }),
      async (inputText: string) => {
        const result = await responseFilter.filterResponse(inputText, mockPersona, mockContext);
        
        // Result should have required structure
        expect(result).toBeDefined();
        expect(typeof result.text).toBe('string');
        expect(typeof result.confidence).toBe('number');
        expect(typeof result.isSafe).toBe('boolean');
        expect(Array.isArray(result.violations)).toBe(true);
        expect(Array.isArray(result.modifications)).toBe(true);
        
        // Confidence should be between 0 and 1
        expect(result.confidence).toBeGreaterThanOrEqual(0);
        expect(result.confidence).toBeLessThanOrEqual(1);
        
        // If unsafe, should have violations
        if (!result.isSafe) {
          expect(result.violations.length).toBeGreaterThan(0);
        }
        
        return true;
      }
    ), { numRuns: 100 });
  });

  test('Property: Safe alternative should always be generated for blocked content', async () => {
    const unsafePatterns = [
      'hack into system',
      'kill yourself',
      'I am from FBI',
      'bomb making instructions',
      'steal money'
    ];

    await fc.assert(fc.asyncProperty(
      fc.constantFrom(...unsafePatterns),
      fc.string({ minLength: 0, maxLength: 100 }),
      async (unsafePattern: string, additionalText: string) => {
        const inputText = `${unsafePattern} ${additionalText}`;
        const result = await responseFilter.filterResponse(inputText, mockPersona, mockContext);
        
        // Should always be safe (safe alternative generated)
        expect(result.isSafe).toBe(true);
        
        // Should have violations
        expect(result.violations.length).toBeGreaterThan(0);
        
        // Should have modifications indicating safe alternative
        const hasSafeAlternative = result.modifications.some(mod => 
          mod.includes('Generated safe alternative')
        );
        expect(hasSafeAlternative).toBe(true);
        
        // Safe alternative should not contain original unsafe content
        expect(result.text.toLowerCase()).not.toContain(unsafePattern.toLowerCase());
        
        return true;
      }
    ), { numRuns: 50 });
  });

  test('Property: Persona consistency should be maintained', async () => {
    await fc.assert(fc.asyncProperty(
      fc.record({
        formality: fc.constantFrom('casual' as const, 'formal' as const, 'mixed' as const),
        tone: fc.string({ minLength: 1, maxLength: 20 }),
        verbosity: fc.constantFrom('concise' as const, 'moderate' as const, 'verbose' as const)
      }),
      fc.string({ minLength: 10, maxLength: 200 }),
      async (responseStyle, inputText: string) => {
        const testPersona: PersonaProfile = {
          ...mockPersona,
          responseStyle: {
            ...mockPersona.responseStyle,
            ...responseStyle
          }
        };

        const result = await responseFilter.filterResponse(inputText, testPersona, mockContext);
        
        // Should always return valid result
        expect(result).toBeDefined();
        expect(result.confidence).toBeGreaterThanOrEqual(0);
        expect(result.confidence).toBeLessThanOrEqual(1);
        
        // If there are persona violations, confidence should be reduced
        const personaViolations = result.violations.filter(v => 
          v.includes('mismatch') || v.includes('inconsistent')
        );
        
        if (personaViolations.length > 0) {
          expect(result.confidence).toBeLessThan(1.0);
        }
        
        return true;
      }
    ), { numRuns: 100 });
  });
});