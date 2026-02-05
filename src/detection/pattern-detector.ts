/**
 * Pattern-based scam detection engine
 */

import { ScamDetectionResult, ScamType, ScamIndicator } from '../types/core';
import {
  BANK_ACCOUNT_PATTERNS,
  IFSC_PATTERNS,
  UPI_PATTERNS,
  PHONE_PATTERNS,
  URL_PATTERNS,
  SCAM_KEYWORDS,
  SCAM_TYPE_PATTERNS,
  DetectionPattern,
} from './patterns';

export interface PatternMatch {
  pattern: DetectionPattern;
  matches: string[];
  positions: number[];
}

export class PatternBasedDetector {
  private supportedLanguages: string[] = ['english', 'hindi'];

  /**
   * Analyze message for scam patterns
   */
  async analyzeMessage(text: string, language: string = 'english'): Promise<ScamDetectionResult> {
    const normalizedLang = this.normalizeLanguage(language);

    // Extract all pattern matches
    const financialMatches = this.extractFinancialPatterns(text);
    const keywordMatches = this.extractKeywordPatterns(text, normalizedLang);
    const scamTypeMatches = this.classifyScamType(text);

    // Calculate confidence and risk score
    const indicators = this.buildIndicators(financialMatches, keywordMatches, scamTypeMatches);
    const confidence = this.calculateConfidence(indicators);
    const riskScore = this.calculateRiskScore(indicators, financialMatches);
    const scamType = this.determineScamType(scamTypeMatches, indicators);
    const isScam = confidence >= 0.5 || riskScore >= 0.6;

    return {
      isScam,
      confidence,
      scamType,
      indicators: indicators.map(ind => ind.type),
      riskScore,
    };
  }

  /**
   * Extract financial patterns (bank accounts, UPI, phone, URLs)
   */
  private extractFinancialPatterns(text: string): PatternMatch[] {
    const matches: PatternMatch[] = [];

    const patternGroups = [
      BANK_ACCOUNT_PATTERNS,
      IFSC_PATTERNS,
      UPI_PATTERNS,
      PHONE_PATTERNS,
      URL_PATTERNS,
    ];

    for (const patterns of patternGroups) {
      for (const pattern of patterns) {
        const found = this.findMatches(text, pattern);
        if (found.matches.length > 0) {
          matches.push(found);
        }
      }
    }

    return matches;
  }

  /**
   * Extract keyword patterns based on language
   */
  private extractKeywordPatterns(text: string, language: string): PatternMatch[] {
    const matches: PatternMatch[] = [];
    const keywords = SCAM_KEYWORDS[language] || SCAM_KEYWORDS['english'];

    for (const pattern of keywords) {
      const found = this.findMatches(text, pattern);
      if (found.matches.length > 0) {
        matches.push(found);
      }
    }

    return matches;
  }

  /**
   * Classify scam type based on patterns
   */
  private classifyScamType(text: string): Record<string, PatternMatch[]> {
    const typeMatches: Record<string, PatternMatch[]> = {};

    for (const [scamType, patterns] of Object.entries(SCAM_TYPE_PATTERNS)) {
      const matches: PatternMatch[] = [];

      for (const pattern of patterns) {
        const found = this.findMatches(text, pattern);
        if (found.matches.length > 0) {
          matches.push(found);
        }
      }

      if (matches.length > 0) {
        typeMatches[scamType] = matches;
      }
    }

    return typeMatches;
  }

  /**
   * Find all matches for a pattern
   */
  private findMatches(text: string, pattern: DetectionPattern): PatternMatch {
    const matches: string[] = [];
    const positions: number[] = [];

    // Reset regex lastIndex
    const regex = new RegExp(pattern.pattern.source, pattern.pattern.flags);
    let match;

    while ((match = regex.exec(text)) !== null) {
      matches.push(match[0]);
      positions.push(match.index);
    }

    return {
      pattern,
      matches,
      positions,
    };
  }

  /**
   * Build scam indicators from matches
   */
  private buildIndicators(
    financialMatches: PatternMatch[],
    keywordMatches: PatternMatch[],
    scamTypeMatches: Record<string, PatternMatch[]>
  ): ScamIndicator[] {
    const indicators: ScamIndicator[] = [];

    // Add financial indicators
    for (const match of financialMatches) {
      for (let i = 0; i < match.matches.length; i++) {
        indicators.push({
          type: match.pattern.type,
          value: match.matches[i],
          confidence: match.pattern.confidence,
          context: `Found at position ${match.positions[i]}`,
        });
      }
    }

    // Add keyword indicators
    for (const match of keywordMatches) {
      indicators.push({
        type: match.pattern.type,
        value: match.matches.join(', '),
        confidence: match.pattern.confidence,
        context: `${match.matches.length} keyword(s) detected`,
      });
    }

    // Add scam type indicators
    for (const [scamType, matches] of Object.entries(scamTypeMatches)) {
      for (const match of matches) {
        indicators.push({
          type: `${scamType}_pattern`,
          value: match.matches[0] || scamType,
          confidence: match.pattern.confidence,
          context: `Scam type pattern detected`,
        });
      }
    }

    return indicators;
  }

  /**
   * Calculate overall confidence score
   */
  private calculateConfidence(indicators: ScamIndicator[]): number {
    if (indicators.length === 0) return 0;

    // Weight different indicator types
    const weights: Record<string, number> = {
      bank_account: 1.2,
      ifsc_code: 1.3,
      upi_id: 1.2,
      phone_number: 1.0,
      url: 0.8,
      suspicious_url: 1.1,
      shortened_url: 1.0,
      urgency_keyword: 0.9,
      fake_offer_keyword: 1.0,
      financial_keyword: 1.1,
      transaction_keyword: 1.0,
    };

    let totalScore = 0;
    let totalWeight = 0;

    for (const indicator of indicators) {
      const weight = weights[indicator.type] || 1.0;
      totalScore += indicator.confidence * weight;
      totalWeight += weight;
    }

    const confidence = totalWeight > 0 ? totalScore / totalWeight : 0;
    return Math.min(confidence, 1.0);
  }

  /**
   * Calculate risk score based on indicator combinations
   */
  private calculateRiskScore(
    indicators: ScamIndicator[],
    financialMatches: PatternMatch[]
  ): number {
    let riskScore = 0;

    // High risk if financial data + urgency keywords
    const hasFinancialData = financialMatches.length > 0;
    const hasUrgencyKeywords = indicators.some(ind => ind.type === 'urgency_keyword');
    const hasTransactionKeywords = indicators.some(ind => ind.type === 'transaction_keyword');

    if (hasFinancialData && hasUrgencyKeywords) {
      riskScore += 0.4;
    }

    if (hasFinancialData && hasTransactionKeywords) {
      riskScore += 0.3;
    }

    // Medium risk for suspicious URLs
    const hasSuspiciousUrl = indicators.some(
      ind => ind.type === 'suspicious_url' || ind.type === 'shortened_url'
    );
    if (hasSuspiciousUrl) {
      riskScore += 0.25;
    }

    // Add base risk from indicator count
    const indicatorRisk = Math.min(indicators.length * 0.05, 0.3);
    riskScore += indicatorRisk;

    return Math.min(riskScore, 1.0);
  }

  /**
   * Determine primary scam type
   */
  private determineScamType(
    scamTypeMatches: Record<string, PatternMatch[]>,
    indicators: ScamIndicator[]
  ): ScamType | 'unknown' {
    // Find scam type with highest confidence
    let maxConfidence = 0;
    let detectedType: ScamType | 'unknown' = 'unknown';

    for (const [scamType, matches] of Object.entries(scamTypeMatches)) {
      const avgConfidence = matches.reduce(
        (sum, m) => sum + m.pattern.confidence,
        0
      ) / matches.length;

      if (avgConfidence > maxConfidence) {
        maxConfidence = avgConfidence;
        detectedType = scamType as ScamType;
      }
    }

    // Fallback classification based on indicators
    if (detectedType === 'unknown' && indicators.length > 0) {
      if (indicators.some(ind => ind.type.includes('bank') || ind.type === 'ifsc_code')) {
        detectedType = ScamType.BANK_FRAUD;
      } else if (indicators.some(ind => ind.type === 'upi_id')) {
        detectedType = ScamType.UPI_FRAUD;
      } else if (indicators.some(ind => ind.type.includes('url'))) {
        detectedType = ScamType.PHISHING;
      } else if (indicators.some(ind => ind.type === 'fake_offer_keyword')) {
        detectedType = ScamType.FAKE_OFFER;
      }
    }

    return detectedType;
  }

  /**
   * Normalize language code
   */
  private normalizeLanguage(language: string): string {
    const normalized = language.toLowerCase();

    if (normalized.includes('hi') || normalized.includes('hindi')) {
      return 'hindi';
    }

    return 'english';
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages(): string[] {
    return [...this.supportedLanguages];
  }
}
