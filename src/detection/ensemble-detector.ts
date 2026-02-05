/**
 * Ensemble scam detection engine combining pattern-based and ML approaches
 */

import { ScamDetectionResult, ScamType } from '../types/core';
import { DetectionEngine } from '../types/interfaces';
import { DetectionFeedback, DetectionThresholds } from '../types/config';
import { PatternBasedDetector } from './pattern-detector';
import { MLScamClassifier } from './ml-classifier';
import { LLMProvider } from '../conversation/llm-provider';

export interface EnsembleWeights {
  patternBased: number;
  mlBased: number;
}

/**
 * Ensemble detector combining pattern-based and ML-based approaches
 */
export class EnsembleDetector implements DetectionEngine {
  private patternDetector: PatternBasedDetector;
  private mlClassifier: MLScamClassifier;
  private weights: EnsembleWeights;
  private thresholds: DetectionThresholds;

  constructor(
    llmProvider: LLMProvider,
    weights: EnsembleWeights = { patternBased: 0.7, mlBased: 0.3 },
    thresholds: DetectionThresholds = {
      scamThreshold: 0.5,
      confidenceThreshold: 0.5,
      riskScoreThreshold: 0.5,
    }
  ) {
    this.patternDetector = new PatternBasedDetector();
    this.mlClassifier = new MLScamClassifier(llmProvider);
    this.weights = this.normalizeWeights(weights);
    this.thresholds = thresholds;
  }

  /**
   * Analyze message using ensemble approach
   */
  async analyzeMessage(text: string, language: string = 'english'): Promise<ScamDetectionResult> {
    // Get results from both detectors
    const patternResult = await this.patternDetector.analyzeMessage(text, language);
    const mlResult = await this.mlClassifier.classify(text, language);

    // Combine results using weighted ensemble
    const combinedConfidence = this.combineConfidence(
      patternResult.confidence,
      mlResult.scamProbability
    );

    const combinedRiskScore = this.combineRiskScore(
      patternResult.riskScore,
      mlResult.scamProbability
    );

    // Determine scam type using both approaches
    const scamType = this.determineScamType(patternResult, mlResult);

    // Combine indicators
    const indicators = this.combineIndicators(patternResult, mlResult);

    // Determine if message is a scam based on thresholds
    const isScam = this.isScamDetected(combinedConfidence, combinedRiskScore);

    return {
      isScam,
      confidence: combinedConfidence,
      scamType,
      indicators,
      riskScore: combinedRiskScore,
    };
  }

  /**
   * Combine confidence scores from both detectors
   */
  private combineConfidence(patternConfidence: number, mlProbability: number): number {
    const combined =
      patternConfidence * this.weights.patternBased +
      mlProbability * this.weights.mlBased;

    return Math.min(combined, 1.0);
  }

  /**
   * Combine risk scores
   */
  private combineRiskScore(patternRisk: number, mlProbability: number): number {
    // Use maximum risk score for conservative approach
    const weightedRisk =
      patternRisk * this.weights.patternBased +
      mlProbability * this.weights.mlBased;

    const maxRisk = Math.max(patternRisk, mlProbability);

    // Blend weighted and max approaches
    return Math.min((weightedRisk + maxRisk) / 2, 1.0);
  }

  /**
   * Determine scam type using both approaches
   */
  private determineScamType(
    patternResult: ScamDetectionResult,
    mlResult: { scamTypeScores: Record<string, number> }
  ): ScamType | 'unknown' {
    // Get ML's top scam type
    let mlTopType: ScamType | 'unknown' = 'unknown';
    let mlMaxScore = 0;

    for (const [type, score] of Object.entries(mlResult.scamTypeScores)) {
      if (score > mlMaxScore) {
        mlMaxScore = score;
        mlTopType = type as ScamType;
      }
    }

    // If pattern detector found a specific type, prefer it if confidence is high
    if (patternResult.scamType !== 'unknown' && patternResult.confidence > 0.6) {
      return patternResult.scamType;
    }

    // If ML has high confidence, use its classification
    if (mlMaxScore > 0.6) {
      return mlTopType;
    }

    // If both agree, use that type
    if (patternResult.scamType === mlTopType && patternResult.scamType !== 'unknown') {
      return patternResult.scamType;
    }

    // Otherwise, prefer pattern-based result if available
    if (patternResult.scamType !== 'unknown') {
      return patternResult.scamType;
    }

    return mlTopType;
  }

  /**
   * Combine indicators from both approaches
   */
  private combineIndicators(
    patternResult: ScamDetectionResult,
    mlResult: { features: any }
  ): string[] {
    const indicators = new Set<string>(patternResult.indicators);

    // Add ML-based indicators
    if (mlResult.features.urgencyScore > 0.5) {
      indicators.add('ml_urgency_detected');
    }
    if (mlResult.features.financialTermScore > 0.5) {
      indicators.add('ml_financial_terms');
    }
    if (mlResult.features.suspiciousPatternScore > 0.5) {
      indicators.add('ml_suspicious_patterns');
    }
    if (mlResult.features.sentimentScore > 0.5) {
      indicators.add('ml_negative_sentiment');
    }

    return Array.from(indicators);
  }

  /**
   * Determine if scam is detected based on thresholds
   */
  private isScamDetected(confidence: number, riskScore: number): boolean {
    return (
      confidence >= this.thresholds.confidenceThreshold ||
      riskScore >= this.thresholds.riskScoreThreshold
    );
  }

  /**
   * Normalize ensemble weights to sum to 1
   */
  private normalizeWeights(weights: EnsembleWeights): EnsembleWeights {
    const sum = weights.patternBased + weights.mlBased;

    if (sum === 0) {
      return { patternBased: 0.5, mlBased: 0.5 };
    }

    return {
      patternBased: weights.patternBased / sum,
      mlBased: weights.mlBased / sum,
    };
  }

  /**
   * Update model with feedback (for future ML training)
   */
  updateModel(feedback: DetectionFeedback): void {
    // In production, this would update the ML model with feedback
    // For now, we just log the feedback
    console.log('Received detection feedback:', feedback);
  }

  /**
   * Get current detection thresholds
   */
  getThresholds(): DetectionThresholds {
    return { ...this.thresholds };
  }

  /**
   * Update detection thresholds
   */
  setThresholds(thresholds: Partial<DetectionThresholds>): void {
    this.thresholds = {
      ...this.thresholds,
      ...thresholds,
    };

    // Update ML classifier threshold
    if (thresholds.confidenceThreshold !== undefined) {
      this.mlClassifier.setConfidenceThreshold(thresholds.confidenceThreshold);
    }
  }

  /**
   * Update ensemble weights
   */
  setWeights(weights: Partial<EnsembleWeights>): void {
    const newWeights = {
      ...this.weights,
      ...weights,
    };
    this.weights = this.normalizeWeights(newWeights);
  }

  /**
   * Get current ensemble weights
   */
  getWeights(): EnsembleWeights {
    return { ...this.weights };
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages(): string[] {
    return this.patternDetector.getSupportedLanguages();
  }
}
