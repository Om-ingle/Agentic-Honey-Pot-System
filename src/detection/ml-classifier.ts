/**
 * ML-based scam classification engine
 * This is a mock implementation that simulates ML behavior
 * In production, this would integrate with actual transformer models
 */

import { ScamDetectionResult, ScamType } from '../types/core';
import { LLMProvider } from '../conversation/llm-provider';

export interface MLFeatures {
  textLength: number;
  wordCount: number;
  urgencyScore: number;
  financialTermScore: number;
  suspiciousPatternScore: number;
  sentimentScore: number;
}

export interface MLClassificationResult {
  scamProbability: number;
  scamTypeScores: Record<string, number>;
  features: MLFeatures;
}

/**
 * AI-based scam classifier using Gemini LLM
 */
export class MLScamClassifier {
  private modelVersion: string = '2.1.0-hybrid';
  private confidenceThreshold: number = 0.6;
  private llmProvider: LLMProvider;

  constructor(llmProvider: LLMProvider) {
    this.llmProvider = llmProvider;
  }

  /**
   * Classify message using Hybrid approach (Local Features + LLM)
   */
  async classify(text: string, language: string = 'english'): Promise<MLClassificationResult> {
    // 1. Calculate local features first (The "ML" baseline)
    const localFeatures = this.extractFeatures(text);

    // 2. Use LLM for advanced analysis, providing local features as context ("API for more support")
    const prompt = `
Analyze this message for scam intent. I have already calculated some local features:
- Urgency Score: ${localFeatures.urgencyScore}
- Financial Term Score: ${localFeatures.financialTermScore}
- Suspicious Pattern Score: ${localFeatures.suspiciousPatternScore}

Based on the text and these indicators, return a JSON object with:
- scamProbability: 0.0 to 1.0 (float)
- scamTypeScores: Object with keys ('bank_fraud', 'upi_fraud', 'phishing', 'fake_offer', 'investment_scam', 'romance_scam', 'tech_support') and values 0.0-1.0
- features: Object with refined feature scores

Message: "${text}"
Language: ${language}
`;

    try {
      const result = await this.llmProvider.generateJSON<MLClassificationResult>(prompt);

      // 3. Hybrid Logic: If LLM fails to return valid concepts but API call succeeded, fallback to local
      if (!result || typeof result.scamProbability !== 'number') {
        throw new Error('Invalid LLM response structure');
      }

      // Hybrid Confidence Adjustment: Boost confidence if local and LLM agree
      let finalProbability = result.scamProbability;
      const localProbability = (localFeatures.urgencyScore + localFeatures.financialTermScore) / 2;

      if (Math.abs(finalProbability - localProbability) < 0.2) {
        // High agreement - boost confidence slightly
        finalProbability = Math.min(finalProbability + 0.05, 1.0);
      }

      return {
        scamProbability: finalProbability,
        scamTypeScores: result.scamTypeScores || {},
        features: {
          ...localFeatures, // Start with local features
          ...result.features // Override with LLM refined features if available
        }
      };
    } catch (error) {
      console.warn('LLM Classification failed, falling back to local ML features', error);
      return this.heuristicFallback(localFeatures);
    }
  }

  /**
   * Fallback using pre-calculated features
   */
  private heuristicFallback(features: MLFeatures): MLClassificationResult {
    return {
      scamProbability: (features.urgencyScore * 0.4) + (features.financialTermScore * 0.4) + (features.suspiciousPatternScore * 0.2),
      scamTypeScores: {},
      features
    };
  }

  /**
   * Extract local NLP-lite features
   */
  private extractFeatures(text: string): MLFeatures {
    const lowerText = text.toLowerCase();

    // Urgency detection
    const urgencyPatterns = /urgent|immediately|now|otp|block|suspend|24 hours|today only|expired/i;
    const urgencyScore = urgencyPatterns.test(text) ? 0.8 : 0.1;

    // Financial term density
    const financialPatterns = /bank|account|upi|pay|credit|debit|card|kyc|refund|loan|tax/i;
    const financialTermScore = financialPatterns.test(text) ? 0.8 : 0.1;

    // Suspicious patterns (links, phone numbers, mixed scripts)
    const urlPattern = /http[s]?:\/\/[^\s]+|www\.[^\s]+|[a-z0-9]+\.[a-z]{2,}/i;
    const phonePattern = /\+?\d[\d -]{8,}\d/;
    const suspiciousPatternScore = (urlPattern.test(text) || phonePattern.test(text)) ? 0.7 : 0.1;

    // Simple sentiment analysis (basic negative/fear detection)
    const fearPatterns = /warning|danger|fraud|illegal|police|arrest/i;
    const sentimentScore = fearPatterns.test(text) ? 0.9 : 0.3;

    return {
      textLength: text.length,
      wordCount: text.split(/\s+/).length,
      urgencyScore,
      financialTermScore,
      suspiciousPatternScore,
      sentimentScore
    };
  }

  setConfidenceThreshold(threshold: number): void {
    this.confidenceThreshold = threshold;
  }

  getConfidenceThreshold(): number {
    return this.confidenceThreshold;
  }

  getModelVersion(): string {
    return this.modelVersion;
  }
}
