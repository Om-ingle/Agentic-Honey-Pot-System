/**
 * Tests for PersonaManager
 */

import { PersonaManager, PersonaSelectionCriteria } from './persona-manager';
import { ConversationContext, PersonaProfile, Message } from '../types/core';
import * as fc from 'fast-check';

describe('PersonaManager', () => {
  let personaManager: PersonaManager;

  beforeEach(() => {
    personaManager = new PersonaManager();
  });

  describe('Persona Selection', () => {
    test('should select appropriate persona for bank fraud', () => {
      const criteria: PersonaSelectionCriteria = {
        scamType: 'bank_fraud',
        channel: 'sms',
        language: 'en',
        riskLevel: 0.8
      };

      const persona = personaManager.selectPersona(criteria);
      
      expect(persona).toBeDefined();
      expect(persona.name).toBeDefined();
      expect(persona.vulnerabilities).toContain('unfamiliar with digital banking security');
    });

    test('should select tech-savvy persona for tech support scams', () => {
      const criteria: PersonaSelectionCriteria = {
        scamType: 'tech_support',
        channel: 'email',
        language: 'en',
        riskLevel: 0.6
      };

      const persona = personaManager.selectPersona(criteria);
      
      expect(persona).toBeDefined();
      expect(persona.personality).toContain('analytical');
    });

    test('should adapt persona for different channels', () => {
      const criteria: PersonaSelectionCriteria = {
        scamType: 'fake_offer',
        channel: 'sms',
        language: 'en',
        riskLevel: 0.5
      };

      const persona = personaManager.selectPersona(criteria);
      
      expect(persona.responseStyle.verbosity).toBe('concise');
      expect(persona.responseStyle.formality).toBe('casual');
    });
  });

  describe('Session Management', () => {
    test('should assign and retrieve persona for session', () => {
      const sessionId = 'test-session-1';
      const persona = personaManager.getDefaultPersonas()[0];

      personaManager.assignPersonaToSession(sessionId, persona);
      const retrievedPersona = personaManager.getSessionPersona(sessionId);

      expect(retrievedPersona).toEqual(persona);
    });

    test('should update session persona', () => {
      const sessionId = 'test-session-2';
      const persona = personaManager.getDefaultPersonas()[0];

      personaManager.assignPersonaToSession(sessionId, persona);
      
      const updates = {
        background: 'Updated background',
        personality: ['updated', 'traits']
      };

      const success = personaManager.updateSessionPersona(sessionId, updates);
      expect(success).toBe(true);

      const updatedPersona = personaManager.getSessionPersona(sessionId);
      expect(updatedPersona?.background).toBe('Updated background');
      expect(updatedPersona?.personality).toEqual(['updated', 'traits']);
    });

    test('should return null for non-existent session', () => {
      const persona = personaManager.getSessionPersona('non-existent');
      expect(persona).toBeNull();
    });
  });

  describe('Persona Consistency', () => {
    test('should check persona consistency', () => {
      const sessionId = 'test-session-3';
      const persona: PersonaProfile = {
        name: 'Test User',
        age: 30,
        background: 'Test background',
        personality: ['polite', 'formal'],
        vulnerabilities: ['trusting'],
        responseStyle: {
          tone: 'polite and respectful',
          formality: 'formal',
          verbosity: 'moderate',
          emotionalRange: ['concern', 'gratitude']
        }
      };

      personaManager.assignPersonaToSession(sessionId, persona);

      const context: ConversationContext = {
        sessionId,
        messageHistory: [
          {
            id: '1',
            sessionId,
            sender: 'user',
            text: 'Hello, I need help',
            timestamp: Date.now(),
            metadata: { channel: 'sms', language: 'en', processed: true }
          },
          {
            id: '2',
            sessionId,
            sender: 'agent',
            text: 'Thank you sir, I am happy to help you with this matter.',
            timestamp: Date.now(),
            metadata: { channel: 'sms', language: 'en', processed: true }
          }
        ],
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

      const consistency = personaManager.checkPersonaConsistency(sessionId, context);
      
      expect(consistency).toBeDefined();
      expect(consistency.isConsistent).toBe(true);
      expect(consistency.confidence).toBeGreaterThan(0.5);
    });

    test('should detect inconsistency in formality', () => {
      const sessionId = 'test-session-4';
      const persona: PersonaProfile = {
        name: 'Test User',
        age: 30,
        background: 'Test background',
        personality: ['formal'],
        vulnerabilities: [],
        responseStyle: {
          tone: 'formal',
          formality: 'formal',
          verbosity: 'moderate',
          emotionalRange: ['respect']
        }
      };

      personaManager.assignPersonaToSession(sessionId, persona);

      const context: ConversationContext = {
        sessionId,
        messageHistory: [
          {
            id: '1',
            sessionId,
            sender: 'user',
            text: 'Hello',
            timestamp: Date.now(),
            metadata: { channel: 'sms', language: 'en', processed: true }
          },
          {
            id: '2',
            sessionId,
            sender: 'agent',
            text: 'Hey dude, yeah cool!',
            timestamp: Date.now(),
            metadata: { channel: 'sms', language: 'en', processed: true }
          }
        ],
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

      const consistency = personaManager.checkPersonaConsistency(sessionId, context);
      
      expect(consistency.isConsistent).toBe(false);
      expect(consistency.violations).toContain('Formality level inconsistent with persona');
    });
  });

  describe('Response Guidelines', () => {
    test('should generate response guidelines', () => {
      const persona = personaManager.getDefaultPersonas()[0];
      const guidelines = personaManager.generateResponseGuidelines(persona);

      expect(guidelines).toContain(persona.background);
      expect(guidelines).toContain(persona.responseStyle.tone);
      expect(guidelines).toContain('Personality:');
    });
  });

  describe('Cleanup', () => {
    test('should cleanup expired sessions', () => {
      const sessionId = 'expired-session';
      const persona = personaManager.getDefaultPersonas()[0];

      personaManager.assignPersonaToSession(sessionId, persona);
      expect(personaManager.getSessionPersona(sessionId)).toBeDefined();

      personaManager.cleanupExpiredSessions([sessionId]);
      expect(personaManager.getSessionPersona(sessionId)).toBeNull();
    });
  });

  describe('Custom Personas', () => {
    test('should add and remove custom personas', () => {
      const customPersona: PersonaProfile = {
        name: 'Custom User',
        age: 25,
        background: 'Custom background',
        personality: ['custom'],
        vulnerabilities: ['custom vulnerability'],
        responseStyle: {
          tone: 'custom tone',
          formality: 'casual',
          verbosity: 'concise',
          emotionalRange: ['custom emotion']
        }
      };

      personaManager.addCustomPersona('custom-1', customPersona);
      
      // Cannot directly test retrieval of custom persona without exposing internal method
      // This tests the method exists and doesn't throw
      expect(() => personaManager.addCustomPersona('custom-2', customPersona)).not.toThrow();
      
      const removed = personaManager.removeCustomPersona('custom-1');
      expect(removed).toBe(true);
      
      // Cannot remove default personas
      const cannotRemove = personaManager.removeCustomPersona('default_0');
      expect(cannotRemove).toBe(false);
    });
  });
});

// Property-based tests
describe('PersonaManager Property Tests', () => {
  let personaManager: PersonaManager;

  beforeEach(() => {
    personaManager = new PersonaManager();
  });

  test('Property: Persona selection should always return valid persona', () => {
    fc.assert(fc.property(
      fc.record({
        scamType: fc.constantFrom('bank_fraud', 'upi_fraud', 'phishing', 'fake_offer', 'tech_support'),
        channel: fc.constantFrom('sms', 'whatsapp', 'email', 'chat'),
        language: fc.constantFrom('en', 'hi'),
        riskLevel: fc.float({ min: 0, max: 1 })
      }),
      (criteria: PersonaSelectionCriteria) => {
        const persona = personaManager.selectPersona(criteria);
        
        // Persona should be valid
        expect(persona).toBeDefined();
        expect(persona.name).toBeDefined();
        expect(persona.age).toBeGreaterThan(0);
        expect(persona.background).toBeDefined();
        expect(persona.personality).toBeInstanceOf(Array);
        expect(persona.vulnerabilities).toBeInstanceOf(Array);
        expect(persona.responseStyle).toBeDefined();
        
        // Response style should be adapted for channel
        if (criteria.channel === 'sms') {
          expect(persona.responseStyle.verbosity).toBe('concise');
        } else if (criteria.channel === 'email') {
          expect(persona.responseStyle.verbosity).toBe('verbose');
        }
        
        return true;
      }
    ), { numRuns: 100 });
  });

  test('Property: Session management should maintain consistency', () => {
    fc.assert(fc.property(
      fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 10 }),
      (sessionIds: string[]) => {
        const defaultPersonas = personaManager.getDefaultPersonas();
        
        // Assign personas to sessions
        sessionIds.forEach((sessionId, index) => {
          const persona = defaultPersonas[index % defaultPersonas.length];
          personaManager.assignPersonaToSession(sessionId, persona);
        });
        
        // Verify all sessions have personas
        sessionIds.forEach(sessionId => {
          const persona = personaManager.getSessionPersona(sessionId);
          expect(persona).toBeDefined();
        });
        
        // Cleanup half the sessions
        const toCleanup = sessionIds.slice(0, Math.floor(sessionIds.length / 2));
        personaManager.cleanupExpiredSessions(toCleanup);
        
        // Verify cleanup worked
        toCleanup.forEach(sessionId => {
          const persona = personaManager.getSessionPersona(sessionId);
          expect(persona).toBeNull();
        });
        
        // Verify remaining sessions still have personas
        const remaining = sessionIds.slice(Math.floor(sessionIds.length / 2));
        remaining.forEach(sessionId => {
          const persona = personaManager.getSessionPersona(sessionId);
          expect(persona).toBeDefined();
        });
        
        return true;
      }
    ), { numRuns: 50 });
  });
});