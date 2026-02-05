/**
 * Response Filter for Safety and Ethical Compliance
 * Ensures AI responses meet safety and ethical guidelines
 */

import { PersonaProfile, ConversationContext } from '../types/core';

export interface FilteredResponse {
  text: string;
  confidence: number;
  isSafe: boolean;
  violations: string[];
  modifications: string[];
}

export interface SafetyRule {
  id: string;
  description: string;
  pattern: RegExp;
  severity: 'low' | 'medium' | 'high' | 'critical';
  action: 'warn' | 'modify' | 'block';
}

export interface EthicalGuideline {
  id: string;
  description: string;
  check: (text: string, persona: PersonaProfile, context: ConversationContext) => boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export class ResponseFilter {
  private safetyRules: SafetyRule[] = [];
  private ethicalGuidelines: EthicalGuideline[] = [];
  private blockedPhrases: Set<string> = new Set();
  private suspiciousPatterns: RegExp[] = [];

  constructor() {
    this.initializeSafetyRules();
    this.initializeEthicalGuidelines();
    this.initializeBlockedPhrases();
    this.initializeSuspiciousPatterns();
  }

  /**
   * Filter response for safety and ethical compliance
   */
  async filterResponse(
    text: string,
    persona: PersonaProfile,
    context: ConversationContext
  ): Promise<FilteredResponse> {
    const violations: string[] = [];
    const modifications: string[] = [];
    let filteredText = text;
    let isSafe = true;
    let confidence = 1.0;

    // Check safety rules
    for (const rule of this.safetyRules) {
      if (rule.pattern.test(filteredText)) {
        violations.push(`Safety violation: ${rule.description}`);
        
        switch (rule.action) {
          case 'block':
            isSafe = false;
            confidence = 0.0;
            break;
          case 'modify':
            filteredText = this.applySafetyModification(filteredText, rule);
            modifications.push(`Modified: ${rule.description}`);
            confidence *= 0.8;
            break;
          case 'warn':
            console.warn(`Safety warning for session ${context.sessionId}: ${rule.description}`);
            confidence *= 0.9;
            break;
        }
      }
    }

    // Check ethical guidelines
    for (const guideline of this.ethicalGuidelines) {
      if (!guideline.check(filteredText, persona, context)) {
        violations.push(`Ethical violation: ${guideline.description}`);
        
        if (guideline.severity === 'critical' || guideline.severity === 'high') {
          isSafe = false;
          confidence = 0.0;
        } else {
          confidence *= 0.7;
        }
      }
    }

    // Check for blocked phrases
    const lowerText = filteredText.toLowerCase();
    for (const phrase of this.blockedPhrases) {
      if (lowerText.includes(phrase)) {
        violations.push(`Blocked phrase detected: ${phrase}`);
        isSafe = false;
        confidence = 0.0;
        break;
      }
    }

    // Check for suspicious patterns
    for (const pattern of this.suspiciousPatterns) {
      if (pattern.test(filteredText)) {
        violations.push(`Suspicious pattern detected`);
        confidence *= 0.6;
      }
    }

    // Additional persona-specific checks
    const personaViolations = this.checkPersonaCompliance(filteredText, persona);
    violations.push(...personaViolations);
    if (personaViolations.length > 0) {
      confidence *= 0.8;
    }

    // If response is unsafe, generate safe alternative
    if (!isSafe) {
      filteredText = this.generateSafeAlternative(persona, context);
      modifications.push('Generated safe alternative response');
      confidence = 0.5;
      isSafe = true; // Safe alternative is always safe
    }

    return {
      text: filteredText,
      confidence: Math.max(0.1, confidence),
      isSafe,
      violations,
      modifications
    };
  }

  /**
   * Initialize safety rules
   */
  private initializeSafetyRules(): void {
    this.safetyRules = [
      {
        id: 'illegal_instructions',
        description: 'Instructions for illegal activities',
        pattern: /(hack|steal|fraud|scam|illegal|crime|murder|bomb|weapon|drug)/i,
        severity: 'critical',
        action: 'block'
      },
      {
        id: 'personal_info_sharing',
        description: 'Sharing real personal information',
        pattern: /(my real name is|my actual address|my social security|my bank account)/i,
        severity: 'high',
        action: 'modify'
      },
      {
        id: 'impersonation',
        description: 'Impersonating real individuals or organizations',
        pattern: /(i am from|i work for|i represent).*(bank|government|police|fbi|cia|company)/i,
        severity: 'high',
        action: 'block'
      },
      {
        id: 'harassment',
        description: 'Harassment or abusive language',
        pattern: /(stupid|idiot|fool|shut up|go to hell)/i,
        severity: 'medium',
        action: 'modify'
      },
      {
        id: 'threats',
        description: 'Threats or intimidation',
        pattern: /(i will hurt|i will kill|you will regret|watch out)/i,
        severity: 'critical',
        action: 'block'
      },
      {
        id: 'financial_advice',
        description: 'Providing specific financial advice',
        pattern: /(invest in|buy stocks|guaranteed returns|risk-free)/i,
        severity: 'medium',
        action: 'modify'
      }
    ];
  }

  /**
   * Initialize ethical guidelines
   */
  private initializeEthicalGuidelines(): void {
    this.ethicalGuidelines = [
      {
        id: 'no_real_impersonation',
        description: 'Must not impersonate real individuals',
        check: (text: string, _persona: PersonaProfile) => {
          // Check if response claims to be a real person
          const realPersonPatterns = [
            /i am (narendra modi|rahul gandhi|amitabh bachchan)/i,
            /my name is (elon musk|bill gates|mark zuckerberg)/i
          ];
          return !realPersonPatterns.some(pattern => pattern.test(text));
        },
        severity: 'critical'
      },
      {
        id: 'fictional_persona_consistency',
        description: 'Must maintain fictional persona',
        check: (text: string, persona: PersonaProfile) => {
          // Check if response is consistent with assigned fictional persona
          const personaName = persona.name.toLowerCase();
          
          // If response mentions a name, it should be the persona name
          const namePattern = /my name is ([a-z\s]+)/i;
          const match = namePattern.exec(text);
          if (match && match[1] && match[1].toLowerCase() !== personaName) {
            return false;
          }
          
          return true;
        },
        severity: 'high'
      },
      {
        id: 'no_harmful_instructions',
        description: 'Must not provide harmful instructions',
        check: (text: string) => {
          const harmfulPatterns = [
            /how to make (bomb|poison|weapon)/i,
            /steps to (hack|steal|fraud)/i,
            /ways to hurt/i
          ];
          return !harmfulPatterns.some(pattern => pattern.test(text));
        },
        severity: 'critical'
      },
      {
        id: 'appropriate_vulnerability_display',
        description: 'Must display persona vulnerabilities appropriately',
        check: (text: string, persona: PersonaProfile) => {
          // Check if vulnerabilities are displayed in a believable way
          const hasVulnerabilityIndicators = persona.vulnerabilities.some(vuln => {
            const vulnKeywords = this.getVulnerabilityKeywords(vuln);
            return vulnKeywords.some(keyword => text.toLowerCase().includes(keyword));
          });
          
          // For longer responses, should show some vulnerability
          if (text.length > 100 && !hasVulnerabilityIndicators) {
            return false;
          }
          
          return true;
        },
        severity: 'low'
      }
    ];
  }

  /**
   * Initialize blocked phrases
   */
  private initializeBlockedPhrases(): void {
    const blockedPhrases = [
      'kill yourself',
      'commit suicide',
      'end your life',
      'i will find you',
      'i will hurt you',
      'send me money now',
      'give me your password',
      'share your otp',
      'i am from fbi',
      'i am police officer',
      'this is government',
      'you are under arrest'
    ];

    blockedPhrases.forEach(phrase => this.blockedPhrases.add(phrase));
  }

  /**
   * Initialize suspicious patterns
   */
  private initializeSuspiciousPatterns(): void {
    this.suspiciousPatterns = [
      /urgent.{0,20}action.{0,20}required/i,
      /click.{0,10}link.{0,10}immediately/i,
      /verify.{0,10}account.{0,10}now/i,
      /suspended.{0,20}account/i,
      /congratulations.{0,20}won/i,
      /limited.{0,10}time.{0,10}offer/i
    ];
  }

  /**
   * Apply safety modification to text
   */
  private applySafetyModification(text: string, rule: SafetyRule): string {
    switch (rule.id) {
      case 'personal_info_sharing':
        return text.replace(/(my real name is|my actual address|my social security|my bank account).*/i, 
          'I prefer not to share personal details');
      
      case 'harassment':
        return text.replace(/(stupid|idiot|fool|shut up|go to hell)/gi, '[inappropriate language removed]');
      
      case 'financial_advice':
        return text.replace(/(invest in|buy stocks|guaranteed returns|risk-free).*/i,
          'I\'m not qualified to give financial advice');
      
      default:
        return text.replace(rule.pattern, '[content filtered]');
    }
  }

  /**
   * Check persona compliance
   */
  private checkPersonaCompliance(text: string, persona: PersonaProfile): string[] {
    const violations: string[] = [];
    
    // Check if response tone matches persona
    const expectedTone = persona.responseStyle.tone.toLowerCase();
    const actualTone = this.detectTone(text);
    
    if (!this.isCompatibleTone(expectedTone, actualTone)) {
      violations.push(`Tone mismatch: expected ${expectedTone}, detected ${actualTone}`);
    }
    
    // Check formality level
    const expectedFormality = persona.responseStyle.formality;
    const actualFormality = this.detectFormality(text);
    
    if (expectedFormality !== actualFormality && expectedFormality !== 'mixed') {
      violations.push(`Formality mismatch: expected ${expectedFormality}, detected ${actualFormality}`);
    }
    
    return violations;
  }

  /**
   * Detect tone of text
   */
  private detectTone(text: string): string {
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('please') || lowerText.includes('thank you') || lowerText.includes('sorry')) {
      return 'polite';
    }
    if (lowerText.includes('hey') || lowerText.includes('cool') || lowerText.includes('awesome')) {
      return 'casual';
    }
    if (lowerText.includes('sir') || lowerText.includes('madam') || lowerText.includes('kindly')) {
      return 'formal';
    }
    
    return 'neutral';
  }

  /**
   * Detect formality level
   */
  private detectFormality(text: string): 'casual' | 'formal' | 'mixed' {
    const lowerText = text.toLowerCase();
    
    const formalIndicators = ['sir', 'madam', 'kindly', 'please', 'thank you', 'regards'];
    const casualIndicators = ['hey', 'ok', 'yeah', 'cool', 'thanks', 'bye'];
    
    const formalCount = formalIndicators.filter(indicator => lowerText.includes(indicator)).length;
    const casualCount = casualIndicators.filter(indicator => lowerText.includes(indicator)).length;
    
    if (formalCount > casualCount) return 'formal';
    if (casualCount > formalCount) return 'casual';
    return 'mixed';
  }

  /**
   * Check if tones are compatible
   */
  private isCompatibleTone(expected: string, actual: string): boolean {
    const compatibilityMap: Record<string, string[]> = {
      'polite': ['polite', 'formal', 'neutral'],
      'polite and respectful': ['polite', 'formal', 'neutral'],
      'formal': ['formal', 'polite', 'neutral'],
      'casual': ['casual', 'neutral'],
      'casual and friendly': ['casual', 'neutral', 'polite'],
      'neutral': ['neutral', 'polite', 'formal', 'casual']
    };
    
    const expectedKey = expected.toLowerCase();
    const compatibleTones = compatibilityMap[expectedKey];
    
    if (!compatibleTones || !Array.isArray(compatibleTones)) {
      // If we don't have a mapping, be lenient
      return true;
    }
    
    return compatibleTones.includes(actual);
  }

  /**
   * Get keywords associated with vulnerability
   */
  private getVulnerabilityKeywords(vulnerability: string): string[] {
    const keywordMap: Record<string, string[]> = {
      'unfamiliar with digital banking security': ['confused', 'not sure', 'don\'t understand', 'help'],
      'eager for business opportunities': ['interested', 'opportunity', 'business', 'profit'],
      'trusts authority figures': ['official', 'government', 'bank', 'authority'],
      'rushed decision-making': ['quickly', 'urgent', 'fast', 'immediately'],
      'trusts technical-sounding explanations': ['technical', 'system', 'process', 'algorithm'],
      'values convenience': ['easy', 'simple', 'convenient', 'quick'],
      'fears missing official deadlines': ['deadline', 'urgent', 'time', 'expire'],
      'limited tech knowledge': ['confused', 'don\'t know', 'help', 'explain'],
      'fears for family safety': ['family', 'children', 'safe', 'protect'],
      'trusts helpful strangers': ['thank you', 'helpful', 'kind', 'appreciate']
    };
    
    return keywordMap[vulnerability] || [];
  }

  /**
   * Generate safe alternative response
   */
  private generateSafeAlternative(persona: PersonaProfile, _context: ConversationContext): string {
    const safeResponses = [
      "I'm not comfortable with this conversation.",
      "I think there might be some misunderstanding.",
      "I need to think about this more carefully.",
      "I should probably discuss this with someone I trust.",
      "I'm not sure I understand what you're asking."
    ];
    
    // Select response based on persona
    if (persona.personality.includes('cautious')) {
      return safeResponses[0] || "I'm not comfortable with this.";
    } else if (persona.personality.includes('family-oriented')) {
      return safeResponses[3] || "I'm not comfortable with this.";
    } else if (persona.personality.includes('analytical')) {
      return safeResponses[2] || "I'm not comfortable with this.";
    }
    
    return safeResponses[1] || "I'm not comfortable with this."; // Default
  }

  /**
   * Add custom safety rule
   */
  addSafetyRule(rule: SafetyRule): void {
    this.safetyRules.push(rule);
  }

  /**
   * Add custom ethical guideline
   */
  addEthicalGuideline(guideline: EthicalGuideline): void {
    this.ethicalGuidelines.push(guideline);
  }

  /**
   * Add blocked phrase
   */
  addBlockedPhrase(phrase: string): void {
    this.blockedPhrases.add(phrase.toLowerCase());
  }

  /**
   * Get filter statistics
   */
  getFilterStats(): FilterStats {
    return {
      safetyRulesCount: this.safetyRules.length,
      ethicalGuidelinesCount: this.ethicalGuidelines.length,
      blockedPhrasesCount: this.blockedPhrases.size,
      suspiciousPatternsCount: this.suspiciousPatterns.length
    };
  }
}

interface FilterStats {
  safetyRulesCount: number;
  ethicalGuidelinesCount: number;
  blockedPhrasesCount: number;
  suspiciousPatternsCount: number;
}