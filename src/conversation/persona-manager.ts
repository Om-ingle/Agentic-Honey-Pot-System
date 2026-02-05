/**
 * Persona Management System
 * Manages AI agent personas for believable conversations
 */

import { PersonaProfile, PersonaUpdates, ConversationContext } from '../types/core';

export interface PersonaSelectionCriteria {
  scamType: string;
  channel: string;
  language: string;
  riskLevel: number;
}

export interface PersonaConsistencyCheck {
  isConsistent: boolean;
  violations: string[];
  confidence: number;
}

export class PersonaManager {
  private personas: Map<string, PersonaProfile> = new Map();
  private sessionPersonas: Map<string, string> = new Map(); // sessionId -> personaId
  private defaultPersonas: PersonaProfile[] = [];

  constructor() {
    this.initializeDefaultPersonas();
  }

  /**
   * Initialize default persona profiles
   */
  private initializeDefaultPersonas(): void {
    const defaultPersonas: PersonaProfile[] = [
      {
        name: 'Rajesh Kumar',
        age: 45,
        background: 'Small business owner from Mumbai, runs a textile shop, moderately tech-savvy',
        personality: ['trusting', 'cautious with money', 'family-oriented', 'hardworking'],
        vulnerabilities: ['unfamiliar with digital banking security', 'eager for business opportunities', 'trusts authority figures'],
        responseStyle: {
          tone: 'polite and respectful',
          formality: 'formal',
          verbosity: 'moderate',
          emotionalRange: ['concern', 'curiosity', 'mild anxiety', 'gratitude']
        }
      },
      {
        name: 'Priya Sharma',
        age: 28,
        background: 'Software engineer from Bangalore, tech-savvy but busy with work',
        personality: ['analytical', 'time-conscious', 'security-aware', 'independent'],
        vulnerabilities: ['rushed decision-making', 'trusts technical-sounding explanations', 'values convenience'],
        responseStyle: {
          tone: 'direct and efficient',
          formality: 'casual',
          verbosity: 'concise',
          emotionalRange: ['skepticism', 'impatience', 'professional courtesy']
        }
      },
      {
        name: 'Amit Patel',
        age: 35,
        background: 'Middle-class government employee from Delhi, conservative with finances',
        personality: ['rule-following', 'methodical', 'family-focused', 'traditional'],
        vulnerabilities: ['fears missing official deadlines', 'trusts government communications', 'limited tech knowledge'],
        responseStyle: {
          tone: 'formal and deferential',
          formality: 'formal',
          verbosity: 'verbose',
          emotionalRange: ['worry', 'compliance', 'confusion', 'relief']
        }
      },
      {
        name: 'Sunita Devi',
        age: 52,
        background: 'Homemaker from Pune, manages household finances, limited digital experience',
        personality: ['caring', 'protective of family', 'cautious', 'traditional'],
        vulnerabilities: ['limited tech knowledge', 'fears for family safety', 'trusts helpful strangers'],
        responseStyle: {
          tone: 'warm but cautious',
          formality: 'mixed',
          verbosity: 'moderate',
          emotionalRange: ['maternal concern', 'gratitude', 'confusion', 'protective instinct']
        }
      }
    ];

    this.defaultPersonas = defaultPersonas;
    defaultPersonas.forEach((persona, index) => {
      this.personas.set(`default_${index}`, persona);
    });
  }

  /**
   * Select appropriate persona based on conversation context
   */
  selectPersona(criteria: PersonaSelectionCriteria): PersonaProfile {
    // Simple selection logic based on scam type and channel
    const defaultPersona = this.defaultPersonas[0];
    if (!defaultPersona) {
      throw new Error('No default personas available');
    }
    
    let selectedPersona: PersonaProfile = defaultPersona; // Default fallback

    switch (criteria.scamType.toLowerCase()) {
      case 'bank_fraud':
      case 'upi_fraud':
        // Use business owner or government employee for financial scams
        selectedPersona = criteria.riskLevel > 0.7 
          ? (this.defaultPersonas[0] || defaultPersona) // Rajesh - business owner
          : (this.defaultPersonas[2] || defaultPersona); // Amit - government employee
        break;
      
      case 'tech_support':
      case 'phishing':
        // Use tech-savvy persona for technical scams
        selectedPersona = this.defaultPersonas[1] || defaultPersona; // Priya - software engineer
        break;
      
      case 'investment_scam':
      case 'fake_offer':
        // Use cautious homemaker for investment/offer scams
        selectedPersona = this.defaultPersonas[3] || defaultPersona; // Sunita - homemaker
        break;
      
      default:
        // Default to business owner persona
        selectedPersona = this.defaultPersonas[0] || defaultPersona;
    }

    // Adapt persona based on channel
    return this.adaptPersonaForChannel(selectedPersona, criteria.channel);
  }

  /**
   * Adapt persona characteristics for specific communication channel
   */
  private adaptPersonaForChannel(persona: PersonaProfile, channel: string): PersonaProfile {
    const adaptedPersona = { ...persona };

    switch (channel.toLowerCase()) {
      case 'sms':
        adaptedPersona.responseStyle = {
          ...persona.responseStyle,
          verbosity: 'concise',
          formality: 'casual'
        };
        break;
      
      case 'whatsapp':
        adaptedPersona.responseStyle = {
          ...persona.responseStyle,
          verbosity: 'moderate',
          formality: 'casual'
        };
        break;
      
      case 'email':
        adaptedPersona.responseStyle = {
          ...persona.responseStyle,
          verbosity: 'verbose',
          formality: 'formal'
        };
        break;
      
      case 'chat':
        adaptedPersona.responseStyle = {
          ...persona.responseStyle,
          verbosity: 'moderate',
          formality: 'mixed'
        };
        break;
    }

    return adaptedPersona;
  }

  /**
   * Assign persona to a session
   */
  assignPersonaToSession(sessionId: string, persona: PersonaProfile): void {
    const personaId = `session_${sessionId}`;
    this.personas.set(personaId, persona);
    this.sessionPersonas.set(sessionId, personaId);
  }

  /**
   * Get persona for a session
   */
  getSessionPersona(sessionId: string): PersonaProfile | null {
    const personaId = this.sessionPersonas.get(sessionId);
    if (!personaId) {
      return null;
    }
    return this.personas.get(personaId) || null;
  }

  /**
   * Update persona for a session
   */
  updateSessionPersona(sessionId: string, updates: PersonaUpdates): boolean {
    const personaId = this.sessionPersonas.get(sessionId);
    if (!personaId) {
      return false;
    }

    const currentPersona = this.personas.get(personaId);
    if (!currentPersona) {
      return false;
    }

    const updatedPersona: PersonaProfile = {
      ...currentPersona,
      ...updates,
      responseStyle: updates.responseStyle 
        ? { ...currentPersona.responseStyle, ...updates.responseStyle }
        : currentPersona.responseStyle
    };

    this.personas.set(personaId, updatedPersona);
    return true;
  }

  /**
   * Check persona consistency across conversation
   */
  checkPersonaConsistency(
    sessionId: string, 
    context: ConversationContext
  ): PersonaConsistencyCheck {
    const persona = this.getSessionPersona(sessionId);
    if (!persona) {
      return {
        isConsistent: false,
        violations: ['No persona assigned to session'],
        confidence: 0
      };
    }

    const violations: string[] = [];
    let consistencyScore = 1.0;

    // Check for personality consistency in recent messages
    const recentMessages = context.messageHistory.slice(-5);
    const agentMessages = recentMessages.filter(msg => msg.sender === 'agent');

    // Simple consistency checks
    if (agentMessages.length > 0) {
      // Check response style consistency
      const expectedVerbosity = persona.responseStyle.verbosity;
      const avgMessageLength = agentMessages.reduce((sum, msg) => sum + msg.text.length, 0) / agentMessages.length;
      
      if (expectedVerbosity === 'concise' && avgMessageLength > 100) {
        violations.push('Response verbosity inconsistent with persona');
        consistencyScore -= 0.2;
      } else if (expectedVerbosity === 'verbose' && avgMessageLength < 50) {
        violations.push('Response too brief for persona');
        consistencyScore -= 0.2;
      }

      // Check formality consistency
      const formalityIndicators = ['sir', 'madam', 'please', 'thank you', 'kindly'];
      const casualIndicators = ['hey', 'ok', 'yeah', 'cool', 'thanks'];
      
      agentMessages.forEach(msg => {
        const text = msg.text.toLowerCase();
        const formalCount = formalityIndicators.filter(indicator => text.includes(indicator)).length;
        const casualCount = casualIndicators.filter(indicator => text.includes(indicator)).length;
        
        if (persona.responseStyle.formality === 'formal' && casualCount > formalCount) {
          violations.push('Formality level inconsistent with persona');
          consistencyScore -= 0.1;
        } else if (persona.responseStyle.formality === 'casual' && formalCount > casualCount) {
          violations.push('Formality level inconsistent with persona');
          consistencyScore -= 0.1;
        }
      });
    }

    // Check for personality trait consistency
    const personalityKeywords = this.getPersonalityKeywords(persona);
    const conversationText = agentMessages.map(msg => msg.text).join(' ').toLowerCase();
    
    let personalityAlignment = 0;
    personalityKeywords.forEach(keyword => {
      if (conversationText.includes(keyword)) {
        personalityAlignment += 1;
      }
    });

    if (personalityAlignment === 0 && agentMessages.length > 2) {
      violations.push('No personality traits reflected in conversation');
      consistencyScore -= 0.3;
    }

    return {
      isConsistent: violations.length === 0,
      violations,
      confidence: Math.max(0, consistencyScore)
    };
  }

  /**
   * Get keywords associated with personality traits
   */
  private getPersonalityKeywords(persona: PersonaProfile): string[] {
    const keywordMap: Record<string, string[]> = {
      'trusting': ['trust', 'believe', 'sure', 'confident'],
      'cautious': ['careful', 'worried', 'concerned', 'hesitant'],
      'family-oriented': ['family', 'children', 'home', 'relatives'],
      'hardworking': ['work', 'business', 'effort', 'dedication'],
      'analytical': ['analyze', 'think', 'consider', 'evaluate'],
      'time-conscious': ['time', 'quick', 'fast', 'urgent'],
      'security-aware': ['secure', 'safe', 'protection', 'verify'],
      'independent': ['myself', 'own', 'independent', 'self'],
      'rule-following': ['rules', 'proper', 'correct', 'official'],
      'methodical': ['step', 'process', 'systematic', 'order'],
      'traditional': ['traditional', 'usual', 'normal', 'standard'],
      'caring': ['care', 'help', 'support', 'concern'],
      'protective': ['protect', 'safe', 'secure', 'guard']
    };

    const keywords: string[] = [];
    persona.personality.forEach(trait => {
      if (keywordMap[trait]) {
        keywords.push(...keywordMap[trait]);
      }
    });

    return keywords;
  }

  /**
   * Generate persona-appropriate response style guidelines
   */
  generateResponseGuidelines(persona: PersonaProfile): string {
    const guidelines: string[] = [];

    // Add personality-based guidelines
    guidelines.push(`Personality: ${persona.personality.join(', ')}`);
    guidelines.push(`Background: ${persona.background}`);
    
    // Add response style guidelines
    guidelines.push(`Tone: ${persona.responseStyle.tone}`);
    guidelines.push(`Formality: ${persona.responseStyle.formality}`);
    guidelines.push(`Verbosity: ${persona.responseStyle.verbosity}`);
    guidelines.push(`Emotional range: ${persona.responseStyle.emotionalRange.join(', ')}`);
    
    // Add vulnerability-based guidelines
    if (persona.vulnerabilities.length > 0) {
      guidelines.push(`Vulnerabilities to consider: ${persona.vulnerabilities.join(', ')}`);
    }

    return guidelines.join('\n');
  }

  /**
   * Clean up expired session personas
   */
  cleanupExpiredSessions(expiredSessionIds: string[]): void {
    expiredSessionIds.forEach(sessionId => {
      const personaId = this.sessionPersonas.get(sessionId);
      if (personaId) {
        this.personas.delete(personaId);
        this.sessionPersonas.delete(sessionId);
      }
    });
  }

  /**
   * Get all available default personas
   */
  getDefaultPersonas(): PersonaProfile[] {
    return [...this.defaultPersonas];
  }

  /**
   * Add custom persona
   */
  addCustomPersona(personaId: string, persona: PersonaProfile): void {
    this.personas.set(personaId, persona);
  }

  /**
   * Remove custom persona
   */
  removeCustomPersona(personaId: string): boolean {
    if (personaId.startsWith('default_')) {
      return false; // Cannot remove default personas
    }
    return this.personas.delete(personaId);
  }
}