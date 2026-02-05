/**
 * Contextual keyword database for suspicious pattern recognition
 */

import { KeywordInfo } from '../types/core';

export interface KeywordEntry {
  keyword: string;
  category: string;
  weight: number;
  contexts: string[];
  frequency: number;
  lastSeen: number;
  confidence: number;
}

export interface KeywordPattern {
  pattern: RegExp;
  category: string;
  weight: number;
  description: string;
}

export interface KeywordCombination {
  keywords: string[];
  category: string;
  weight: number;
  description: string;
  minMatches: number;
}

export interface ContextualAnalysisResult {
  keywords: KeywordInfo[];
  suspiciousPatterns: string[];
  riskScore: number;
  categories: Record<string, number>;
  combinations: string[];
}

export class ContextualKeywordDatabase {
  private keywordEntries: Map<string, KeywordEntry> = new Map();
  private keywordPatterns: KeywordPattern[] = [];
  private keywordCombinations: KeywordCombination[] = [];
  private categoryWeights: Record<string, number> = {};

  constructor() {
    this.initializeDatabase();
    this.initializePatterns();
    this.initializeCombinations();
    this.initializeCategoryWeights();
  }

  /**
   * Analyze message for contextual keywords and patterns
   */
  analyzeMessage(message: string, timestamp: number = Date.now()): ContextualAnalysisResult {
    const lowerMessage = message.toLowerCase();
    const keywords: KeywordInfo[] = [];
    const suspiciousPatterns: string[] = [];
    const categories: Record<string, number> = {};
    const combinations: string[] = [];

    // Direct keyword matching
    for (const [keyword, entry] of this.keywordEntries) {
      if (lowerMessage.includes(keyword.toLowerCase())) {
        const keywordInfo = this.createKeywordInfo(keyword, entry, message, timestamp);
        keywords.push(keywordInfo);
        
        // Update frequency and last seen
        entry.frequency++;
        entry.lastSeen = timestamp;
        
        // Accumulate category scores
        categories[entry.category] = (categories[entry.category] || 0) + entry.weight;
      }
    }

    // Pattern matching
    for (const pattern of this.keywordPatterns) {
      const matches = message.match(pattern.pattern);
      if (matches) {
        for (const match of matches) {
          suspiciousPatterns.push(`${pattern.description}: ${match}`);
          categories[pattern.category] = (categories[pattern.category] || 0) + pattern.weight;
          
          // Add as keyword info
          keywords.push({
            keyword: match,
            category: pattern.category,
            confidence: 0.8,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    // Combination analysis
    const detectedCombinations = this.detectCombinations(lowerMessage);
    for (const combo of detectedCombinations) {
      combinations.push(combo.description);
      categories[combo.category] = (categories[combo.category] || 0) + combo.weight;
    }

    // Calculate overall risk score
    const riskScore = this.calculateRiskScore(categories, combinations.length);

    return {
      keywords,
      suspiciousPatterns,
      riskScore,
      categories,
      combinations
    };
  }

  /**
   * Add or update keyword in database
   */
  addKeyword(keyword: string, category: string, weight: number = 1.0, contexts: string[] = []): void {
    const existing = this.keywordEntries.get(keyword.toLowerCase());
    
    if (existing) {
      existing.weight = Math.max(existing.weight, weight);
      existing.contexts = [...new Set([...existing.contexts, ...contexts])];
      existing.frequency++;
    } else {
      this.keywordEntries.set(keyword.toLowerCase(), {
        keyword,
        category,
        weight,
        contexts,
        frequency: 1,
        lastSeen: Date.now(),
        confidence: 0.8
      });
    }
  }

  /**
   * Update keyword relevance based on context
   */
  updateKeywordRelevance(keyword: string, context: string, isRelevant: boolean): void {
    const entry = this.keywordEntries.get(keyword.toLowerCase());
    if (!entry) return;

    if (isRelevant) {
      entry.contexts.push(context);
      entry.confidence = Math.min(1.0, entry.confidence + 0.1);
      entry.weight = Math.min(2.0, entry.weight + 0.1);
    } else {
      entry.confidence = Math.max(0.1, entry.confidence - 0.1);
      entry.weight = Math.max(0.1, entry.weight - 0.1);
    }
  }

  /**
   * Get keywords by category
   */
  getKeywordsByCategory(category: string): KeywordEntry[] {
    return Array.from(this.keywordEntries.values())
      .filter(entry => entry.category === category)
      .sort((a, b) => b.weight - a.weight);
  }

  /**
   * Get most frequent keywords
   */
  getMostFrequentKeywords(limit: number = 10): KeywordEntry[] {
    return Array.from(this.keywordEntries.values())
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, limit);
  }

  /**
   * Get recently seen keywords
   */
  getRecentKeywords(hours: number = 24): KeywordEntry[] {
    const cutoff = Date.now() - (hours * 60 * 60 * 1000);
    return Array.from(this.keywordEntries.values())
      .filter(entry => entry.lastSeen > cutoff)
      .sort((a, b) => b.lastSeen - a.lastSeen);
  }

  /**
   * Clean up old or low-relevance keywords
   */
  cleanupDatabase(maxAge: number = 30 * 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - maxAge;
    
    for (const [keyword, entry] of this.keywordEntries) {
      // Remove very old, infrequent, or low-confidence keywords
      if (entry.lastSeen < cutoff && entry.frequency < 3 && entry.confidence < 0.3) {
        this.keywordEntries.delete(keyword);
      }
    }
  }

  /**
   * Export database for persistence
   */
  exportDatabase(): Record<string, KeywordEntry> {
    return Object.fromEntries(this.keywordEntries);
  }

  /**
   * Import database from persistence
   */
  importDatabase(data: Record<string, KeywordEntry>): void {
    this.keywordEntries.clear();
    for (const [keyword, entry] of Object.entries(data)) {
      this.keywordEntries.set(keyword, entry);
    }
  }

  // Private methods

  private initializeDatabase(): void {
    // Financial keywords
    const financialKeywords = [
      'bank account', 'account number', 'ifsc code', 'upi id', 'payment', 'transfer money',
      'send money', 'urgent payment', 'immediate transfer', 'verify account', 'update account',
      'account suspended', 'account blocked', 'payment failed', 'transaction failed'
    ];

    for (const keyword of financialKeywords) {
      this.addKeyword(keyword, 'financial', 1.5);
    }

    // Urgency keywords
    const urgencyKeywords = [
      'urgent', 'immediately', 'asap', 'right now', 'emergency', 'critical',
      'time sensitive', 'expires today', 'limited time', 'act now', 'hurry'
    ];

    for (const keyword of urgencyKeywords) {
      this.addKeyword(keyword, 'urgency', 1.2);
    }

    // Verification keywords
    const verificationKeywords = [
      'verify', 'confirm', 'update', 'validate', 'authenticate', 'security check',
      'identity verification', 'otp', 'one time password', 'security code'
    ];

    for (const keyword of verificationKeywords) {
      this.addKeyword(keyword, 'verification', 1.3);
    }

    // Reward/prize keywords
    const rewardKeywords = [
      'congratulations', 'winner', 'won', 'prize', 'reward', 'cashback',
      'bonus', 'gift', 'free', 'lottery', 'jackpot', 'selected'
    ];

    for (const keyword of rewardKeywords) {
      this.addKeyword(keyword, 'rewards', 1.4);
    }

    // Social engineering keywords
    const socialKeywords = [
      'help me', 'please help', 'stuck', 'stranded', 'emergency funds',
      'need money', 'loan', 'advance', 'family emergency', 'medical emergency'
    ];

    for (const keyword of socialKeywords) {
      this.addKeyword(keyword, 'social_engineering', 1.6);
    }

    // Additional keywords for combinations
    const additionalKeywords = [
      // For lottery scam
      'claim', 'transfer', 'fees',
      // For investment scam
      'investment', 'guaranteed', 'returns', 'profit', 'risk free', 'earn',
      // For account threats
      'suspended', 'blocked',
      // For romance scam
      'love', 'relationship', 'travel', 'visa',
      // General
      'bank', 'account', 'money'
    ];

    for (const keyword of additionalKeywords) {
      this.addKeyword(keyword, 'general', 1.0);
    }
  }

  private initializePatterns(): void {
    this.keywordPatterns = [
      // Amount patterns
      {
        pattern: /(?:rs\.?|rupees?|inr)\s*\d+(?:,\d{3})*(?:\.\d{2})?/gi,
        category: 'financial_amount',
        weight: 1.0,
        description: 'Currency amount mentioned'
      },
      {
        pattern: /\d+(?:,\d{3})*(?:\.\d{2})?\s*(?:rs\.?|rupees?|inr)/gi,
        category: 'financial_amount',
        weight: 1.0,
        description: 'Currency amount mentioned'
      },

      // Time pressure patterns
      {
        pattern: /(?:within|in)\s+\d+\s+(?:minutes?|hours?|days?)/gi,
        category: 'time_pressure',
        weight: 1.3,
        description: 'Time pressure deadline'
      },
      {
        pattern: /(?:expires?|deadline|due)\s+(?:today|tomorrow|soon)/gi,
        category: 'time_pressure',
        weight: 1.2,
        description: 'Expiration pressure'
      },

      // Authority impersonation
      {
        pattern: /(?:rbi|reserve bank|income tax|it department|cyber crime|police)/gi,
        category: 'authority_impersonation',
        weight: 1.8,
        description: 'Government/authority impersonation'
      },

      // Technical support scam patterns
      {
        pattern: /(?:microsoft|apple|google)\s+(?:support|technical|security)/gi,
        category: 'tech_support_scam',
        weight: 1.5,
        description: 'Tech support impersonation'
      },

      // Threat patterns
      {
        pattern: /(?:account will be|will be blocked|will be suspended|legal action)/gi,
        category: 'threats',
        weight: 1.4,
        description: 'Threatening language'
      }
    ];
  }

  private initializeCombinations(): void {
    this.keywordCombinations = [
      // Financial + Urgency
      {
        keywords: ['bank', 'urgent', 'verify'],
        category: 'financial_urgency',
        weight: 2.0,
        description: 'Urgent banking verification request',
        minMatches: 2
      },
      {
        keywords: ['account', 'suspended', 'immediately'],
        category: 'account_threat',
        weight: 2.2,
        description: 'Account suspension threat',
        minMatches: 2
      },

      // Prize + Action
      {
        keywords: ['congratulations', 'winner', 'claim'],
        category: 'fake_prize',
        weight: 1.8,
        description: 'Fake prize notification',
        minMatches: 2
      },
      {
        keywords: ['lottery', 'won', 'transfer'],
        category: 'lottery_scam',
        weight: 1.9,
        description: 'Lottery scam pattern',
        minMatches: 2
      },

      // Investment scam
      {
        keywords: ['investment', 'guaranteed', 'returns'],
        category: 'investment_scam',
        weight: 1.7,
        description: 'Investment scam pattern',
        minMatches: 2
      },
      {
        keywords: ['profit', 'risk free', 'earn'],
        category: 'investment_scam',
        weight: 1.6,
        description: 'Risk-free profit claim',
        minMatches: 2
      },

      // Romance scam
      {
        keywords: ['love', 'relationship', 'money'],
        category: 'romance_scam',
        weight: 1.5,
        description: 'Romance scam pattern',
        minMatches: 2
      },
      {
        keywords: ['travel', 'visa', 'emergency'],
        category: 'romance_scam',
        weight: 1.4,
        description: 'Travel emergency scam',
        minMatches: 2
      }
    ];
  }

  private initializeCategoryWeights(): void {
    this.categoryWeights = {
      'financial': 1.5,
      'urgency': 1.2,
      'verification': 1.3,
      'rewards': 1.4,
      'social_engineering': 1.6,
      'financial_amount': 1.0,
      'time_pressure': 1.3,
      'authority_impersonation': 1.8,
      'tech_support_scam': 1.5,
      'threats': 1.4,
      'financial_urgency': 2.0,
      'account_threat': 2.2,
      'fake_prize': 1.8,
      'lottery_scam': 1.9,
      'investment_scam': 1.7,
      'romance_scam': 1.5
    };
  }

  private createKeywordInfo(keyword: string, entry: KeywordEntry, message: string, timestamp: number): KeywordInfo {
    return {
      keyword: entry.keyword,
      category: entry.category,
      confidence: entry.confidence,
      context: this.getContext(message, keyword),
      extractedAt: timestamp
    };
  }

  private getContext(message: string, keyword: string): string {
    const index = message.toLowerCase().indexOf(keyword.toLowerCase());
    if (index === -1) return message.substring(0, 50);
    
    const start = Math.max(0, index - 30);
    const end = Math.min(message.length, index + keyword.length + 30);
    return message.substring(start, end).trim();
  }

  private detectCombinations(message: string): KeywordCombination[] {
    const detected: KeywordCombination[] = [];
    
    for (const combination of this.keywordCombinations) {
      const matches = combination.keywords.filter(keyword => 
        message.includes(keyword.toLowerCase())
      );
      
      if (matches.length >= combination.minMatches) {
        detected.push(combination);
      }
    }
    
    return detected;
  }

  private calculateRiskScore(categories: Record<string, number>, combinationCount: number): number {
    let totalScore = 0;
    let maxCategoryScore = 0;
    
    // Calculate weighted category scores
    for (const [category, score] of Object.entries(categories)) {
      const weight = this.categoryWeights[category] || 1.0;
      const weightedScore = score * weight;
      totalScore += weightedScore;
      maxCategoryScore = Math.max(maxCategoryScore, weightedScore);
    }
    
    // Add bonus for combinations
    const combinationBonus = combinationCount * 0.3;
    
    // Normalize to 0-1 range
    const normalizedScore = Math.min(1.0, (totalScore + combinationBonus) / 10);
    
    return normalizedScore;
  }
}