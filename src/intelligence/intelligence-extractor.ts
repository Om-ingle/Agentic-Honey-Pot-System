/**
 * Main intelligence extractor implementation
 */

import { IntelligenceExtractor } from '../types/interfaces';
import { ExtractedIntelligence, IntelligenceReport } from '../types/core';
import { ValidationResult } from '../types/config';
import { PatternBasedExtractor } from './pattern-extractor';
import { SafeURLAnalyzer } from './url-analyzer';
import { ContextualKeywordDatabase } from './keyword-database';
import { LLMProvider } from '../conversation/llm-provider';

export class IntelligenceExtractionEngine implements IntelligenceExtractor {
  private patternExtractor: PatternBasedExtractor;
  private urlAnalyzer: SafeURLAnalyzer;
  private keywordDatabase: ContextualKeywordDatabase;
  private sessionData: Map<string, { messages: string[], intelligence: ExtractedIntelligence }>;
  private llmProvider: LLMProvider;

  constructor(llmProvider: LLMProvider) {
    this.patternExtractor = new PatternBasedExtractor();
    this.urlAnalyzer = new SafeURLAnalyzer();
    this.keywordDatabase = new ContextualKeywordDatabase();
    this.sessionData = new Map();
    this.llmProvider = llmProvider;
  }

  /**
   * Extract intelligence from a single message using all available methods
   */
  async extractFromMessage(message: string): Promise<ExtractedIntelligence> {
    const timestamp = Date.now();

    // Get basic pattern extraction
    const basicExtraction = this.patternExtractor.extractFromMessage(message);

    // Get LLM extraction
    const llmExtraction = await this.extractWithLLM(message);

    // Merge basic and LLM extraction
    const mergedExtraction = this.mergeIntelligence(basicExtraction, llmExtraction);

    // Enhance URL analysis with safe analyzer
    const enhancedUrls = mergedExtraction.urls.map(urlInfo => {
      const analysis = this.urlAnalyzer.analyzeURL(urlInfo.url);
      return {
        ...urlInfo,
        isPhishing: analysis.isPhishing,
        riskScore: analysis.riskScore
      };
    });

    // Enhance keyword analysis with contextual database
    const contextualAnalysis = this.keywordDatabase.analyzeMessage(message, timestamp);
    const enhancedKeywords = [
      ...mergedExtraction.keywords,
      ...contextualAnalysis.keywords
    ];

    // Remove duplicate keywords
    const uniqueKeywords = this.removeDuplicateKeywords(enhancedKeywords);

    return {
      ...mergedExtraction,
      urls: enhancedUrls,
      keywords: uniqueKeywords
    };
  }

  /**
   * Extract intelligence using LLM
   */
  private async extractWithLLM(message: string): Promise<ExtractedIntelligence> {
    const prompt = `
Extract intelligence from this scam message. Return JSON with:
- bankAccounts: [{ accountNumber, bankName (optional), ifscCode (optional), confidence: 0.1-1.0 }]
- upiIds: [{ upiId, confidence }]
- phoneNumbers: [{ number, confidence }]
- urls: [{ url, riskScore }]
- keywords: [{ keyword, category, confidence }]
- entities: [{ entity, type, confidence }]

Message: "${message}"
`;

    try {
      const result = await this.llmProvider.generateJSON<ExtractedIntelligence>(prompt);
      return {
        bankAccounts: result.bankAccounts || [],
        upiIds: result.upiIds || [],
        phoneNumbers: result.phoneNumbers || [],
        urls: result.urls || [],
        keywords: result.keywords || [],
        entities: result.entities || []
      };
    } catch (error) {
      console.warn('LLM Intelligence Extraction failed', error);
      return {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      };
    }
  }

  /**
   * Validate extracted intelligence data
   */
  validateIntelligence(data: ExtractedIntelligence): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate bank accounts
    for (const account of data.bankAccounts) {
      if (!this.isValidBankAccount(account.accountNumber)) {
        errors.push(`Invalid bank account format: ${account.accountNumber}`);
      }
      if (account.confidence < 0 || account.confidence > 1) {
        errors.push(`Invalid confidence score for bank account: ${account.confidence}`);
      }
      if (account.ifscCode && !this.isValidIFSC(account.ifscCode)) {
        warnings.push(`Potentially invalid IFSC code: ${account.ifscCode}`);
      }
    }

    // Validate UPI IDs
    for (const upi of data.upiIds) {
      if (!this.isValidUPIFormat(upi.upiId)) {
        errors.push(`Invalid UPI ID format: ${upi.upiId}`);
      }
      if (upi.confidence < 0 || upi.confidence > 1) {
        errors.push(`Invalid confidence score for UPI ID: ${upi.confidence}`);
      }
    }

    // Validate phone numbers
    for (const phone of data.phoneNumbers) {
      if (!this.isValidPhoneFormat(phone.number)) {
        errors.push(`Invalid phone number format: ${phone.number}`);
      }
      if (phone.confidence < 0 || phone.confidence > 1) {
        errors.push(`Invalid confidence score for phone number: ${phone.confidence}`);
      }
    }

    // Validate URLs
    for (const url of data.urls) {
      if (!this.isValidURLFormat(url.url)) {
        errors.push(`Invalid URL format: ${url.url}`);
      }
      if (url.riskScore < 0 || url.riskScore > 1) {
        errors.push(`Invalid risk score for URL: ${url.riskScore}`);
      }
    }

    // Validate keywords
    for (const keyword of data.keywords) {
      if (!keyword.keyword || keyword.keyword.trim().length === 0) {
        errors.push('Empty keyword detected');
      }
      if (keyword.confidence < 0 || keyword.confidence > 1) {
        errors.push(`Invalid confidence score for keyword: ${keyword.confidence}`);
      }
    }

    // Validate entities
    for (const entity of data.entities) {
      if (!entity.entity || entity.entity.trim().length === 0) {
        errors.push('Empty entity detected');
      }
      if (!entity.type || entity.type.trim().length === 0) {
        errors.push('Entity missing type classification');
      }
      if (entity.confidence < 0 || entity.confidence > 1) {
        errors.push(`Invalid confidence score for entity: ${entity.confidence}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Generate comprehensive intelligence report for a session
   */
  generateReport(sessionId: string): IntelligenceReport {
    const sessionInfo = this.sessionData.get(sessionId);

    if (!sessionInfo) {
      // Return empty report for unknown session
      return this.patternExtractor.generateReport(sessionId, [], {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      });
    }

    return this.patternExtractor.generateReport(
      sessionId,
      sessionInfo.messages,
      sessionInfo.intelligence
    );
  }

  /**
   * Add message to session for intelligence tracking
   */
  async addMessageToSession(sessionId: string, message: string): Promise<ExtractedIntelligence> {
    const intelligence = await this.extractFromMessage(message);

    if (!this.sessionData.has(sessionId)) {
      this.sessionData.set(sessionId, {
        messages: [],
        intelligence: {
          bankAccounts: [],
          upiIds: [],
          phoneNumbers: [],
          urls: [],
          keywords: [],
          entities: []
        }
      });
    }

    const sessionInfo = this.sessionData.get(sessionId)!;
    sessionInfo.messages.push(message);

    // Merge new intelligence with existing
    sessionInfo.intelligence = this.mergeIntelligence(sessionInfo.intelligence, intelligence);

    return intelligence;
  }

  /**
   * Get accumulated intelligence for a session
   */
  getSessionIntelligence(sessionId: string): ExtractedIntelligence | null {
    const sessionInfo = this.sessionData.get(sessionId);
    return sessionInfo ? sessionInfo.intelligence : null;
  }

  /**
   * Clear session data
   */
  clearSession(sessionId: string): void {
    this.sessionData.delete(sessionId);
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): string[] {
    return Array.from(this.sessionData.keys());
  }

  /**
   * Get contextual analysis for a message
   */
  getContextualAnalysis(message: string): any {
    return this.keywordDatabase.analyzeMessage(message);
  }

  /**
   * Update keyword relevance based on feedback
   */
  updateKeywordRelevance(keyword: string, context: string, isRelevant: boolean): void {
    this.keywordDatabase.updateKeywordRelevance(keyword, context, isRelevant);
  }

  /**
   * Cleanup old keyword data
   */
  cleanupKeywordDatabase(): void {
    this.keywordDatabase.cleanupDatabase();
  }

  // Private validation methods

  private isValidBankAccount(accountNumber: string): boolean {
    // Indian bank accounts are typically 9-18 digits
    return /^\d{9,18}$/.test(accountNumber);
  }

  private isValidIFSC(ifscCode: string): boolean {
    // IFSC format: 4 letters + 0 + 6 alphanumeric characters
    return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode);
  }

  private isValidUPIFormat(upiId: string): boolean {
    // Basic UPI format validation
    return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId) && upiId.includes('@');
  }

  private isValidPhoneFormat(phoneNumber: string): boolean {
    // Indian mobile number format (10 digits starting with 6-9)
    return /^[6-9]\d{9}$/.test(phoneNumber);
  }

  private isValidURLFormat(url: string): boolean {
    try {
      // Try to create URL object for validation
      new URL(url.startsWith('http') ? url : `http://${url}`);
      return true;
    } catch {
      // Fallback for domain-only validation
      return /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*$/.test(url);
    }
  }

  private removeDuplicateKeywords(keywords: any[]): any[] {
    const seen = new Set<string>();
    return keywords.filter(keyword => {
      const key = `${keyword.keyword.toLowerCase()}-${keyword.category}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private mergeIntelligence(existing: ExtractedIntelligence, newData: ExtractedIntelligence): ExtractedIntelligence {
    return {
      bankAccounts: this.mergeUniqueItems(existing.bankAccounts, newData.bankAccounts, 'accountNumber'),
      upiIds: this.mergeUniqueItems(existing.upiIds, newData.upiIds, 'upiId'),
      phoneNumbers: this.mergeUniqueItems(existing.phoneNumbers, newData.phoneNumbers, 'number'),
      urls: this.mergeUniqueItems(existing.urls, newData.urls, 'url'),
      keywords: this.mergeUniqueItems(existing.keywords, newData.keywords, 'keyword'),
      entities: this.mergeUniqueItems(existing.entities, newData.entities, 'entity')
    };
  }

  private mergeUniqueItems<T extends Record<string, any>>(
    existing: T[],
    newItems: T[],
    keyField: keyof T
  ): T[] {
    const existingKeys = new Set(existing.map(item =>
      typeof item[keyField] === 'string' ? item[keyField].toLowerCase() : item[keyField]
    ));

    const uniqueNewItems = newItems.filter(item => {
      const key = typeof item[keyField] === 'string' ? item[keyField].toLowerCase() : item[keyField];
      return !existingKeys.has(key);
    });

    return [...existing, ...uniqueNewItems];
  }
}