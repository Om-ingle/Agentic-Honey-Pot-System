/**
 * Pattern-based intelligence extractor implementation
 */

import {
  ExtractedIntelligence,
  BankAccountInfo,
  UPIInfo,
  PhoneInfo,
  URLInfo,
  KeywordInfo,
  EntityInfo,
  IntelligenceReport
} from '../types/core';

import {
  ALL_PATTERNS,
  BANK_ACCOUNT_PATTERNS,
  IFSC_PATTERNS,
  UPI_PATTERNS,
  PHONE_PATTERNS,
  URL_PATTERNS,
  SUSPICIOUS_KEYWORDS,
  KEYWORD_CATEGORIES,
  ExtractionPattern
} from './patterns';

export class PatternBasedExtractor {
  private extractionCount = 0;

  /**
   * Extract intelligence from a message using pattern matching
   */
  extractFromMessage(message: string): ExtractedIntelligence {
    const timestamp = Date.now();
    
    return {
      bankAccounts: this.extractBankAccounts(message, timestamp),
      upiIds: this.extractUPIIds(message, timestamp),
      phoneNumbers: this.extractPhoneNumbers(message, timestamp),
      urls: this.extractURLs(message, timestamp),
      keywords: this.extractKeywords(message, timestamp),
      entities: this.extractEntities(message, timestamp)
    };
  }

  /**
   * Extract bank account information
   */
  private extractBankAccounts(message: string, timestamp: number): BankAccountInfo[] {
    const accounts: BankAccountInfo[] = [];
    const processedAccounts = new Set<string>();

    for (const pattern of BANK_ACCOUNT_PATTERNS) {
      const matches = message.match(pattern.pattern);
      if (matches) {
        for (const match of matches) {
          if (pattern.validator && !pattern.validator(match)) continue;
          
          const cleanedAccount = match.replace(/\s/g, '');
          if (processedAccounts.has(cleanedAccount)) continue;
          processedAccounts.add(cleanedAccount);

          // Look for IFSC code in the same message
          const ifscCode = this.findNearbyIFSC(message, match);
          
          accounts.push({
            accountNumber: cleanedAccount,
            ifscCode: ifscCode || undefined,
            bankName: ifscCode ? this.getBankNameFromIFSC(ifscCode) : undefined,
            confidence: pattern.confidence,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    return accounts;
  }

  /**
   * Extract UPI IDs
   */
  private extractUPIIds(message: string, timestamp: number): UPIInfo[] {
    const upiIds: UPIInfo[] = [];
    const processedUPIs = new Set<string>();

    for (const pattern of UPI_PATTERNS) {
      const matches = message.match(pattern.pattern);
      if (matches) {
        for (const match of matches) {
          if (pattern.validator && !pattern.validator(match)) continue;
          if (processedUPIs.has(match.toLowerCase())) continue;
          processedUPIs.add(match.toLowerCase());

          const provider = this.getUPIProvider(match);
          
          upiIds.push({
            upiId: match,
            provider: provider || undefined,
            confidence: pattern.confidence,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    return upiIds;
  }

  /**
   * Extract phone numbers
   */
  private extractPhoneNumbers(message: string, timestamp: number): PhoneInfo[] {
    const phoneNumbers: PhoneInfo[] = [];
    const processedNumbers = new Set<string>();

    for (const pattern of PHONE_PATTERNS) {
      const matches = message.match(pattern.pattern);
      if (matches) {
        for (const match of matches) {
          if (pattern.validator && !pattern.validator(match)) continue;
          
          const cleanedNumber = this.cleanPhoneNumber(match);
          if (processedNumbers.has(cleanedNumber)) continue;
          processedNumbers.add(cleanedNumber);

          phoneNumbers.push({
            number: cleanedNumber,
            country: 'IN',
            isValid: this.validateIndianMobile(cleanedNumber),
            confidence: pattern.confidence,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    return phoneNumbers;
  }

  /**
   * Extract URLs
   */
  private extractURLs(message: string, timestamp: number): URLInfo[] {
    const urls: URLInfo[] = [];
    const processedURLs = new Set<string>();

    for (const pattern of URL_PATTERNS) {
      const matches = message.match(pattern.pattern);
      if (matches) {
        for (const match of matches) {
          if (pattern.validator && !pattern.validator(match)) continue;
          
          const normalizedUrl = match.toLowerCase();
          if (processedURLs.has(normalizedUrl)) continue;
          processedURLs.add(normalizedUrl);

          const domain = this.extractDomain(match);
          const isPhishing = this.assessPhishingRisk(match, domain);
          const riskScore = this.calculateURLRiskScore(match, domain, pattern.category);

          urls.push({
            url: match,
            domain,
            isPhishing,
            riskScore,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    return urls;
  }

  /**
   * Extract suspicious keywords
   */
  private extractKeywords(message: string, timestamp: number): KeywordInfo[] {
    const keywords: KeywordInfo[] = [];
    const lowerMessage = message.toLowerCase();

    for (const keyword of SUSPICIOUS_KEYWORDS) {
      if (lowerMessage.includes(keyword.toLowerCase())) {
        const category = this.categorizeKeyword(keyword);
        const confidence = this.calculateKeywordConfidence(keyword, message);

        keywords.push({
          keyword,
          category,
          confidence,
          context: this.getContext(message, keyword),
          extractedAt: timestamp
        });
      }
    }

    return keywords;
  }

  /**
   * Extract named entities (basic implementation)
   */
  private extractEntities(message: string, timestamp: number): EntityInfo[] {
    const entities: EntityInfo[] = [];
    
    // Extract potential person names (capitalized words)
    const namePattern = /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/g;
    const nameMatches = message.match(namePattern);
    
    if (nameMatches) {
      for (const match of nameMatches) {
        // Filter out common words that might be capitalized
        if (!this.isCommonWord(match)) {
          entities.push({
            entity: match,
            type: 'PERSON',
            confidence: 0.6,
            context: this.getContext(message, match),
            extractedAt: timestamp
          });
        }
      }
    }

    // Extract potential organization names
    const orgPattern = /\b[A-Z][a-zA-Z\s&]*(?:Bank|Ltd|Limited|Corp|Corporation|Inc|Company|Pvt)\b/g;
    const orgMatches = message.match(orgPattern);
    
    if (orgMatches) {
      for (const match of orgMatches) {
        entities.push({
          entity: match.trim(),
          type: 'ORGANIZATION',
          confidence: 0.7,
          context: this.getContext(message, match),
          extractedAt: timestamp
        });
      }
    }

    return entities;
  }

  /**
   * Generate intelligence report for a session
   */
  generateReport(sessionId: string, messages: string[] = [], extractedData?: ExtractedIntelligence): IntelligenceReport {
    const timestamp = Date.now();
    
    // If no extracted data provided, extract from messages
    let intelligence = extractedData;
    if (!intelligence && messages.length > 0) {
      intelligence = this.combineExtractions(messages.map(msg => this.extractFromMessage(msg)));
    }
    
    if (!intelligence) {
      intelligence = {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      };
    }

    const confidenceScores = this.calculateOverallConfidenceScores(intelligence);
    const agentNotes = this.generateAgentNotes(intelligence, messages.length);

    return {
      sessionId,
      totalMessages: messages.length,
      extractedData: intelligence,
      confidenceScores,
      agentNotes,
      timestamp
    };
  }

  // Helper methods

  private findNearbyIFSC(message: string, accountNumber: string): string | undefined {
    const ifscPattern = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
    const matches = message.match(ifscPattern);
    return matches ? matches[0] : undefined;
  }

  private getBankNameFromIFSC(ifscCode: string): string | undefined {
    const bankCodes: Record<string, string> = {
      'SBIN': 'State Bank of India',
      'HDFC': 'HDFC Bank',
      'ICIC': 'ICICI Bank',
      'AXIS': 'Axis Bank',
      'PUNB': 'Punjab National Bank',
      'UBIN': 'Union Bank of India',
      'CNRB': 'Canara Bank',
      'BARB': 'Bank of Baroda'
    };
    
    const bankCode = ifscCode.substring(0, 4);
    return bankCodes[bankCode];
  }

  private getUPIProvider(upiId: string): string | undefined {
    const domain = upiId.split('@')[1]?.toLowerCase();
    if (!domain) return undefined;

    const providers: Record<string, string> = {
      'paytm': 'Paytm',
      'phonepe': 'PhonePe',
      'gpay': 'Google Pay',
      'googlepay': 'Google Pay',
      'amazonpay': 'Amazon Pay',
      'bhim': 'BHIM',
      'ybl': 'Yes Bank',
      'okhdfcbank': 'HDFC Bank',
      'okicici': 'ICICI Bank',
      'oksbi': 'State Bank of India',
      'okaxis': 'Axis Bank'
    };

    for (const [key, value] of Object.entries(providers)) {
      if (domain.includes(key)) {
        return value;
      }
    }

    return undefined;
  }

  private cleanPhoneNumber(phoneNumber: string): string {
    let cleaned = phoneNumber.replace(/[\s\-\+\.]/g, '');
    if (cleaned.startsWith('91') && cleaned.length === 12) {
      cleaned = cleaned.substring(2);
    }
    return cleaned;
  }

  private validateIndianMobile(phoneNumber: string): boolean {
    return /^[6-9]\d{9}$/.test(phoneNumber);
  }

  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);
      return urlObj.hostname;
    } catch {
      // Fallback for domain-only matches
      const domainMatch = url.match(/^(?:https?:\/\/)?([^\/]+)/);
      return domainMatch ? domainMatch[1] : url;
    }
  }

  private assessPhishingRisk(url: string, domain: string): boolean {
    const suspiciousDomains = [
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'short.link', 'tiny.cc'
    ];
    
    const phishingIndicators = [
      /\d+\.\d+\.\d+\.\d+/, // IP addresses
      /[0-9]{4,}/, // Long numbers in domain
      /-{2,}/, // Multiple dashes
      /[a-z]{20,}/ // Very long subdomains
    ];

    if (suspiciousDomains.some(suspicious => domain.includes(suspicious))) {
      return true;
    }

    return phishingIndicators.some(pattern => pattern.test(domain));
  }

  private calculateURLRiskScore(url: string, domain: string, category: string): number {
    let riskScore = 0.1; // Base risk

    if (category === 'suspicious_url') riskScore += 0.8;
    if (this.assessPhishingRisk(url, domain)) riskScore += 0.6;
    if (url.includes('http://')) riskScore += 0.3; // Non-HTTPS
    if (domain.split('.').length > 3) riskScore += 0.2; // Multiple subdomains

    return Math.min(riskScore, 1.0);
  }

  private categorizeKeyword(keyword: string): string {
    const lowerKeyword = keyword.toLowerCase();
    
    for (const [category, keywords] of Object.entries(KEYWORD_CATEGORIES)) {
      if (keywords.some(k => lowerKeyword.includes(k))) {
        return category;
      }
    }
    
    return 'general';
  }

  private calculateKeywordConfidence(keyword: string, message: string): number {
    const lowerMessage = message.toLowerCase();
    const lowerKeyword = keyword.toLowerCase();
    
    let confidence = 0.5; // Base confidence
    
    // Increase confidence based on context
    if (lowerMessage.includes('urgent') && lowerKeyword.includes('urgent')) confidence += 0.3;
    if (lowerMessage.includes('money') && lowerKeyword.includes('money')) confidence += 0.2;
    if (lowerMessage.includes('account') && lowerKeyword.includes('account')) confidence += 0.2;
    
    return Math.min(confidence, 1.0);
  }

  private isCommonWord(word: string): boolean {
    const commonWords = [
      'The', 'This', 'That', 'These', 'Those', 'And', 'But', 'Or', 'So',
      'Please', 'Thank', 'Thanks', 'Hello', 'Hi', 'Dear', 'Sir', 'Madam'
    ];
    return commonWords.includes(word);
  }

  private extractFullOrganizationName(message: string, match: string): string {
    const index = message.indexOf(match);
    const start = Math.max(0, index - 20);
    const end = Math.min(message.length, index + match.length + 20);
    const context = message.substring(start, end);
    
    // Try to extract a fuller organization name
    const orgPattern = /\b[A-Z][a-zA-Z\s&]+(?:Bank|Ltd|Limited|Corp|Corporation|Inc|Company|Pvt)\b/;
    const fullMatch = context.match(orgPattern);
    
    return fullMatch ? fullMatch[0].trim() : match;
  }

  private getContext(message: string, match: string): string {
    const index = message.indexOf(match);
    const start = Math.max(0, index - 30);
    const end = Math.min(message.length, index + match.length + 30);
    return message.substring(start, end).trim();
  }

  private combineExtractions(extractions: ExtractedIntelligence[]): ExtractedIntelligence {
    const combined: ExtractedIntelligence = {
      bankAccounts: [],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: []
    };

    for (const extraction of extractions) {
      combined.bankAccounts.push(...extraction.bankAccounts);
      combined.upiIds.push(...extraction.upiIds);
      combined.phoneNumbers.push(...extraction.phoneNumbers);
      combined.urls.push(...extraction.urls);
      combined.keywords.push(...extraction.keywords);
      combined.entities.push(...extraction.entities);
    }

    // Remove duplicates
    combined.bankAccounts = this.removeDuplicateBankAccounts(combined.bankAccounts);
    combined.upiIds = this.removeDuplicateUPIs(combined.upiIds);
    combined.phoneNumbers = this.removeDuplicatePhones(combined.phoneNumbers);
    combined.urls = this.removeDuplicateURLs(combined.urls);
    combined.keywords = this.removeDuplicateKeywords(combined.keywords);
    combined.entities = this.removeDuplicateEntities(combined.entities);

    return combined;
  }

  private removeDuplicateBankAccounts(accounts: BankAccountInfo[]): BankAccountInfo[] {
    const seen = new Set<string>();
    return accounts.filter(account => {
      if (seen.has(account.accountNumber)) return false;
      seen.add(account.accountNumber);
      return true;
    });
  }

  private removeDuplicateUPIs(upis: UPIInfo[]): UPIInfo[] {
    const seen = new Set<string>();
    return upis.filter(upi => {
      const key = upi.upiId.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private removeDuplicatePhones(phones: PhoneInfo[]): PhoneInfo[] {
    const seen = new Set<string>();
    return phones.filter(phone => {
      if (seen.has(phone.number)) return false;
      seen.add(phone.number);
      return true;
    });
  }

  private removeDuplicateURLs(urls: URLInfo[]): URLInfo[] {
    const seen = new Set<string>();
    return urls.filter(url => {
      const key = url.url.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private removeDuplicateKeywords(keywords: KeywordInfo[]): KeywordInfo[] {
    const seen = new Set<string>();
    return keywords.filter(keyword => {
      const key = keyword.keyword.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private removeDuplicateEntities(entities: EntityInfo[]): EntityInfo[] {
    const seen = new Set<string>();
    return entities.filter(entity => {
      const key = `${entity.entity.toLowerCase()}-${entity.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private calculateOverallConfidenceScores(intelligence: ExtractedIntelligence): Record<string, number> {
    const scores: Record<string, number> = {};

    scores['bankAccounts'] = this.averageConfidence(intelligence.bankAccounts.map(b => b.confidence));
    scores['upiIds'] = this.averageConfidence(intelligence.upiIds.map(u => u.confidence));
    scores['phoneNumbers'] = this.averageConfidence(intelligence.phoneNumbers.map(p => p.confidence));
    scores['urls'] = this.averageConfidence(intelligence.urls.map(u => u.riskScore));
    scores['keywords'] = this.averageConfidence(intelligence.keywords.map(k => k.confidence));
    scores['entities'] = this.averageConfidence(intelligence.entities.map(e => e.confidence));

    scores['overall'] = this.averageConfidence(Object.values(scores).filter(s => s > 0));

    return scores;
  }

  private averageConfidence(confidences: number[]): number {
    if (confidences.length === 0) return 0;
    return confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length;
  }

  private generateAgentNotes(intelligence: ExtractedIntelligence, messageCount: number): string {
    const notes: string[] = [];
    
    notes.push(`Processed ${messageCount} messages for intelligence extraction.`);
    
    if (intelligence.bankAccounts.length > 0) {
      notes.push(`Extracted ${intelligence.bankAccounts.length} bank account(s).`);
    }
    
    if (intelligence.upiIds.length > 0) {
      notes.push(`Identified ${intelligence.upiIds.length} UPI ID(s).`);
    }
    
    if (intelligence.phoneNumbers.length > 0) {
      notes.push(`Found ${intelligence.phoneNumbers.length} phone number(s).`);
    }
    
    if (intelligence.urls.length > 0) {
      const suspiciousUrls = intelligence.urls.filter(u => u.isPhishing || u.riskScore > 0.7).length;
      notes.push(`Detected ${intelligence.urls.length} URL(s), ${suspiciousUrls} potentially suspicious.`);
    }
    
    if (intelligence.keywords.length > 0) {
      const highConfidenceKeywords = intelligence.keywords.filter(k => k.confidence > 0.7).length;
      notes.push(`Identified ${intelligence.keywords.length} suspicious keywords, ${highConfidenceKeywords} with high confidence.`);
    }

    if (intelligence.entities.length > 0) {
      notes.push(`Extracted ${intelligence.entities.length} named entities.`);
    }

    if (notes.length === 1) {
      notes.push('No significant intelligence indicators found.');
    }

    return notes.join(' ');
  }
}