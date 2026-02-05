/**
 * Conversation Strategy and Goal Management
 * Manages conversation steering toward intelligence extraction goals
 */

import { ConversationContext, PersonaProfile, ExtractedIntelligence } from '../types/core';

export interface ConversationStrategy {
  description: string;
  goals: string[];
  priority: number;
  shouldDisengage: boolean;
  nextActions: string[];
  extractionTargets: ExtractionTarget[];
}

export interface ExtractionTarget {
  type: 'bank_account' | 'upi_id' | 'phone_number' | 'url' | 'keyword' | 'entity';
  priority: number;
  extracted: boolean;
  attempts: number;
  maxAttempts: number;
}

export interface ConversationGoal {
  id: string;
  description: string;
  type: 'intelligence' | 'engagement' | 'verification' | 'disengagement';
  priority: number;
  completed: boolean;
  progress: number; // 0-1
}

export interface StrategyConfig {
  maxExtractionAttempts: number;
  minEngagementTurns: number;
  maxEngagementTurns: number;
  intelligenceThreshold: number;
  disengagementTriggers: string[];
}

export class ConversationStrategyManager {
  private config: StrategyConfig;
  private sessionGoals: Map<string, ConversationGoal[]> = new Map();
  private sessionStrategies: Map<string, ConversationStrategy> = new Map();
  private extractionPatterns: Map<string, RegExp[]> = new Map();

  constructor(config: StrategyConfig) {
    this.config = config;
    this.initializeExtractionPatterns();
  }

  /**
   * Generate conversation strategy based on context and persona
   */
  generateStrategy(context: ConversationContext, persona: PersonaProfile): ConversationStrategy {
    const goals = this.getOrCreateSessionGoals(context.sessionId, context);
    
    // Determine conversation phase
    const phase = this.determineConversationPhase(context, goals);
    
    // Generate strategy based on phase
    let strategy: ConversationStrategy;
    
    switch (phase) {
      case 'initial_engagement':
        strategy = this.generateInitialEngagementStrategy(context, persona, goals);
        break;
      case 'trust_building':
        strategy = this.generateTrustBuildingStrategy(context, persona, goals);
        break;
      case 'intelligence_extraction':
        strategy = this.generateIntelligenceExtractionStrategy(context, persona, goals);
        break;
      case 'verification':
        strategy = this.generateVerificationStrategy(context, persona, goals);
        break;
      case 'disengagement':
        strategy = this.generateDisengagementStrategy(context, persona, goals);
        break;
      default:
        strategy = this.generateDefaultStrategy(context, persona, goals);
    }

    // Update session strategy
    this.sessionStrategies.set(context.sessionId, strategy);
    
    return strategy;
  }

  /**
   * Check if intelligence extraction goals are met
   */
  areIntelligenceGoalsMet(context: ConversationContext): boolean {
    const goals = this.sessionGoals.get(context.sessionId) || [];
    const intelligenceGoals = goals.filter(goal => goal.type === 'intelligence');
    
    if (intelligenceGoals.length === 0) {
      return false;
    }

    // Check if we have extracted sufficient intelligence
    const extractedData = context.extractedIntelligence;
    const extractionScore = this.calculateExtractionScore(extractedData);
    
    return extractionScore >= this.config.intelligenceThreshold;
  }

  /**
   * Extract intelligence from conversation exchange
   */
  extractIntelligenceFromExchange(userMessage: string, agentResponse: string): Partial<ExtractedIntelligence> {
    const extracted: Partial<ExtractedIntelligence> = {
      bankAccounts: [],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: []
    };

    const combinedText = `${userMessage} ${agentResponse}`;
    const timestamp = Date.now();

    // Extract bank accounts
    const bankAccountPatterns = this.extractionPatterns.get('bank_account') || [];
    bankAccountPatterns.forEach(pattern => {
      const matches = combinedText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          extracted.bankAccounts!.push({
            accountNumber: match,
            confidence: 0.8,
            context: userMessage,
            extractedAt: timestamp
          });
        });
      }
    });

    // Extract UPI IDs
    const upiPatterns = this.extractionPatterns.get('upi_id') || [];
    upiPatterns.forEach(pattern => {
      const matches = combinedText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          extracted.upiIds!.push({
            upiId: match,
            confidence: 0.9,
            context: userMessage,
            extractedAt: timestamp
          });
        });
      }
    });

    // Extract phone numbers
    const phonePatterns = this.extractionPatterns.get('phone_number') || [];
    phonePatterns.forEach(pattern => {
      const matches = combinedText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          extracted.phoneNumbers!.push({
            number: match,
            country: 'IN',
            isValid: true,
            confidence: 0.8,
            context: userMessage,
            extractedAt: timestamp
          });
        });
      }
    });

    // Extract URLs
    const urlPatterns = this.extractionPatterns.get('url') || [];
    urlPatterns.forEach(pattern => {
      const matches = combinedText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const domain = this.extractDomain(match);
          extracted.urls!.push({
            url: match,
            domain: domain,
            isPhishing: this.isPhishingUrl(match),
            riskScore: this.calculateUrlRiskScore(match),
            context: userMessage,
            extractedAt: timestamp
          });
        });
      }
    });

    // Extract suspicious keywords
    const suspiciousKeywords = this.extractSuspiciousKeywords(combinedText);
    suspiciousKeywords.forEach(keyword => {
      extracted.keywords!.push({
        keyword: keyword.word,
        category: keyword.category,
        confidence: keyword.confidence,
        context: userMessage,
        extractedAt: timestamp
      });
    });

    return extracted;
  }

  /**
   * Determine conversation phase
   */
  private determineConversationPhase(context: ConversationContext, goals: ConversationGoal[]): string {
    const agentMessageCount = context.messageHistory.filter(msg => msg.sender === 'agent').length;
    
    // Initial engagement phase
    if (agentMessageCount < 2) {
      return 'initial_engagement';
    }
    
    // Check if we should disengage
    if (this.shouldDisengage(context, goals)) {
      return 'disengagement';
    }
    
    // Trust building phase
    if (agentMessageCount < this.config.minEngagementTurns) {
      return 'trust_building';
    }
    
    // Intelligence extraction phase
    const extractionScore = this.calculateExtractionScore(context.extractedIntelligence);
    if (extractionScore < this.config.intelligenceThreshold && agentMessageCount < this.config.maxEngagementTurns) {
      return 'intelligence_extraction';
    }
    
    // Verification phase
    if (extractionScore >= this.config.intelligenceThreshold) {
      return 'verification';
    }
    
    return 'disengagement';
  }

  /**
   * Generate initial engagement strategy
   */
  private generateInitialEngagementStrategy(
    _context: ConversationContext, 
    _persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    return {
      description: 'Initial engagement to establish believable persona and build rapport',
      goals: [
        'Establish persona credibility',
        'Show appropriate vulnerability',
        'Express initial interest or concern'
      ],
      priority: 1,
      shouldDisengage: false,
      nextActions: [
        'Respond with persona-appropriate tone',
        'Show vulnerability indicators',
        'Ask clarifying questions'
      ],
      extractionTargets: this.initializeExtractionTargets()
    };
  }

  /**
   * Generate trust building strategy
   */
  private generateTrustBuildingStrategy(
    context: ConversationContext, 
    _persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    return {
      description: 'Build trust and rapport while gathering initial intelligence',
      goals: [
        'Maintain persona consistency',
        'Build scammer confidence',
        'Gather preliminary information'
      ],
      priority: 2,
      shouldDisengage: false,
      nextActions: [
        'Share fictional personal details',
        'Express trust and gratitude',
        'Ask for more information'
      ],
      extractionTargets: this.updateExtractionTargets(context.sessionId, 'trust_building')
    };
  }

  /**
   * Generate intelligence extraction strategy
   */
  private generateIntelligenceExtractionStrategy(
    context: ConversationContext, 
    persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    const missingTargets = this.getMissingExtractionTargets(context);
    
    return {
      description: 'Actively extract intelligence while maintaining believability',
      goals: [
        'Extract bank account information',
        'Obtain contact details',
        'Gather operational intelligence'
      ],
      priority: 3,
      shouldDisengage: false,
      nextActions: this.generateExtractionActions(missingTargets, persona),
      extractionTargets: missingTargets
    };
  }

  /**
   * Generate verification strategy
   */
  private generateVerificationStrategy(
    context: ConversationContext, 
    _persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    return {
      description: 'Verify extracted intelligence and gather additional details',
      goals: [
        'Confirm extracted information',
        'Gather additional context',
        'Prepare for disengagement'
      ],
      priority: 4,
      shouldDisengage: false,
      nextActions: [
        'Confirm details subtly',
        'Ask for verification',
        'Express final concerns'
      ],
      extractionTargets: this.getExtractionTargets(context.sessionId)
    };
  }

  /**
   * Generate disengagement strategy
   */
  private generateDisengagementStrategy(
    _context: ConversationContext, 
    _persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    return {
      description: 'Gracefully disengage from conversation',
      goals: [
        'End conversation naturally',
        'Maintain persona until end',
        'Avoid suspicion'
      ],
      priority: 5,
      shouldDisengage: true,
      nextActions: [
        'Express need to leave',
        'Thank for information',
        'Provide polite closure'
      ],
      extractionTargets: []
    };
  }

  /**
   * Generate default strategy
   */
  private generateDefaultStrategy(
    _context: ConversationContext, 
    _persona: PersonaProfile, 
    _goals: ConversationGoal[]
  ): ConversationStrategy {
    return {
      description: 'Default conversation strategy',
      goals: ['Maintain conversation flow'],
      priority: 0,
      shouldDisengage: false,
      nextActions: ['Respond appropriately'],
      extractionTargets: []
    };
  }

  /**
   * Get or create session goals
   */
  private getOrCreateSessionGoals(sessionId: string, _context: ConversationContext): ConversationGoal[] {
    if (!this.sessionGoals.has(sessionId)) {
      const goals: ConversationGoal[] = [
        {
          id: 'extract_bank_info',
          description: 'Extract bank account or UPI information',
          type: 'intelligence',
          priority: 1,
          completed: false,
          progress: 0
        },
        {
          id: 'extract_contact_info',
          description: 'Extract phone numbers or contact details',
          type: 'intelligence',
          priority: 2,
          completed: false,
          progress: 0
        },
        {
          id: 'extract_operational_info',
          description: 'Extract URLs, keywords, or operational details',
          type: 'intelligence',
          priority: 3,
          completed: false,
          progress: 0
        },
        {
          id: 'maintain_engagement',
          description: 'Maintain believable conversation',
          type: 'engagement',
          priority: 4,
          completed: false,
          progress: 0
        }
      ];
      
      this.sessionGoals.set(sessionId, goals);
    }
    
    return this.sessionGoals.get(sessionId)!;
  }

  /**
   * Initialize extraction targets
   */
  private initializeExtractionTargets(): ExtractionTarget[] {
    return [
      { type: 'bank_account', priority: 1, extracted: false, attempts: 0, maxAttempts: 3 },
      { type: 'upi_id', priority: 1, extracted: false, attempts: 0, maxAttempts: 3 },
      { type: 'phone_number', priority: 2, extracted: false, attempts: 0, maxAttempts: 2 },
      { type: 'url', priority: 3, extracted: false, attempts: 0, maxAttempts: 2 },
      { type: 'keyword', priority: 4, extracted: false, attempts: 0, maxAttempts: 1 }
    ];
  }

  /**
   * Update extraction targets based on phase
   */
  private updateExtractionTargets(sessionId: string, phase: string): ExtractionTarget[] {
    const strategy = this.sessionStrategies.get(sessionId);
    if (!strategy) {
      return this.initializeExtractionTargets();
    }
    
    return strategy.extractionTargets.map(target => ({
      ...target,
      priority: phase === 'intelligence_extraction' ? target.priority : target.priority + 1
    }));
  }

  /**
   * Get missing extraction targets
   */
  private getMissingExtractionTargets(context: ConversationContext): ExtractionTarget[] {
    const strategy = this.sessionStrategies.get(context.sessionId);
    if (!strategy) {
      return this.initializeExtractionTargets();
    }
    
    return strategy.extractionTargets.filter(target => 
      !target.extracted && target.attempts < target.maxAttempts
    );
  }

  /**
   * Get extraction targets for session
   */
  private getExtractionTargets(sessionId: string): ExtractionTarget[] {
    const strategy = this.sessionStrategies.get(sessionId);
    return strategy?.extractionTargets || [];
  }

  /**
   * Generate extraction actions based on missing targets
   */
  private generateExtractionActions(targets: ExtractionTarget[], _persona: PersonaProfile): string[] {
    const actions: string[] = [];
    
    targets.forEach(target => {
      switch (target.type) {
        case 'bank_account':
          actions.push('Ask about payment or transfer details');
          break;
        case 'upi_id':
          actions.push('Inquire about UPI or digital payment methods');
          break;
        case 'phone_number':
          actions.push('Request contact information for follow-up');
          break;
        case 'url':
          actions.push('Ask for links or website information');
          break;
        case 'keyword':
          actions.push('Encourage detailed explanations');
          break;
      }
    });
    
    return actions;
  }

  /**
   * Calculate extraction score
   */
  private calculateExtractionScore(intelligence: ExtractedIntelligence): number {
    let score = 0;
    
    score += intelligence.bankAccounts.length * 0.3;
    score += intelligence.upiIds.length * 0.3;
    score += intelligence.phoneNumbers.length * 0.2;
    score += intelligence.urls.length * 0.1;
    score += intelligence.keywords.length * 0.05;
    score += intelligence.entities.length * 0.05;
    
    return Math.min(1.0, score);
  }

  /**
   * Check if should disengage
   */
  private shouldDisengage(context: ConversationContext, _goals: ConversationGoal[]): boolean {
    const messageCount = context.messageHistory.length;
    
    // Check message limit
    if (messageCount >= this.config.maxEngagementTurns * 2) {
      return true;
    }
    
    // Check for disengagement triggers
    const recentMessages = context.messageHistory.slice(-3);
    const hasDisengagementTrigger = this.config.disengagementTriggers.some(trigger =>
      recentMessages.some(msg => msg.text.toLowerCase().includes(trigger.toLowerCase()))
    );
    
    return hasDisengagementTrigger;
  }

  /**
   * Initialize extraction patterns
   */
  private initializeExtractionPatterns(): void {
    this.extractionPatterns.set('bank_account', [
      /\b\d{9,18}\b/g, // Bank account numbers
      /\b[A-Z]{4}0[A-Z0-9]{6}\b/g // IFSC codes
    ]);
    
    this.extractionPatterns.set('upi_id', [
      /\b[\w.-]+@[\w.-]+\b/g // UPI ID pattern
    ]);
    
    this.extractionPatterns.set('phone_number', [
      /\b(?:\+91|91)?[6-9]\d{9}\b/g // Indian phone numbers
    ]);
    
    this.extractionPatterns.set('url', [
      /https?:\/\/[^\s]+/g, // URLs
      /www\.[^\s]+/g // www URLs
    ]);
  }

  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);
      return urlObj.hostname;
    } catch {
      return url.split('/')[0] || url;
    }
  }

  /**
   * Check if URL is phishing
   */
  private isPhishingUrl(url: string): boolean {
    const phishingIndicators = [
      'bit.ly', 'tinyurl.com', 'short.link',
      'secure-bank', 'verify-account', 'urgent-action'
    ];
    
    return phishingIndicators.some(indicator => url.toLowerCase().includes(indicator));
  }

  /**
   * Calculate URL risk score
   */
  private calculateUrlRiskScore(url: string): number {
    let riskScore = 0;
    
    if (this.isPhishingUrl(url)) riskScore += 0.5;
    if (url.includes('http://')) riskScore += 0.2; // Non-HTTPS
    if (url.includes('ip-address')) riskScore += 0.3; // IP instead of domain
    
    return Math.min(1.0, riskScore);
  }

  /**
   * Extract suspicious keywords
   */
  private extractSuspiciousKeywords(text: string): Array<{word: string, category: string, confidence: number}> {
    const keywordCategories = {
      financial: ['bank', 'account', 'money', 'transfer', 'payment', 'upi', 'paytm'],
      urgency: ['urgent', 'immediate', 'quickly', 'now', 'asap'],
      authority: ['police', 'government', 'official', 'legal', 'court'],
      threat: ['suspend', 'block', 'arrest', 'fine', 'penalty']
    };
    
    const keywords: Array<{word: string, category: string, confidence: number}> = [];
    const lowerText = text.toLowerCase();
    
    Object.entries(keywordCategories).forEach(([category, words]) => {
      words.forEach(word => {
        if (lowerText.includes(word)) {
          keywords.push({
            word,
            category,
            confidence: 0.8
          });
        }
      });
    });
    
    return keywords;
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions(expiredSessionIds: string[]): void {
    expiredSessionIds.forEach(sessionId => {
      this.sessionGoals.delete(sessionId);
      this.sessionStrategies.delete(sessionId);
    });
  }
}