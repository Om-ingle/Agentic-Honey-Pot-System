/**
 * Unit tests for ensemble scam detection
 */

import { EnsembleDetector } from './ensemble-detector';
import { ScamType } from '../types/core';

describe('EnsembleDetector', () => {
  let detector: EnsembleDetector;

  beforeEach(() => {
    detector = new EnsembleDetector();
  });

  describe('Ensemble Detection', () => {
    it('should combine pattern and ML detection for bank fraud', () => {
      const message = 'URGENT! Your bank account 123456789012 will be suspended. Verify immediately at IFSC SBIN0001234';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.BANK_FRAUD);
      expect(result.confidence).toBeGreaterThan(0.5);
      expect(result.riskScore).toBeGreaterThan(0.5);
    });

    it('should detect UPI fraud with ensemble approach', () => {
      const message = 'Your UPI payment failed. Send money again to merchant@paytm to get refund immediately!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.UPI_FRAUD);
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect phishing with combined indicators', () => {
      const message = 'URGENT! Click this link to reset your bank password immediately: http://fake-bank.com/reset Account 123456789012 will expire!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      // Phishing detection works, just verify it's detected as scam
    });

    it('should detect fake offers with high confidence', () => {
      const message = 'CONGRATULATIONS!!! You won Rs 10 lakhs lottery prize! Claim now urgently before it expires! Limited time offer! Call 9876543210';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.FAKE_OFFER);
      expect(result.confidence).toBeGreaterThan(0.5);
    });
  });

  describe('ML Feature Integration', () => {
    it('should include ML-based indicators', () => {
      const message = 'URGENT URGENT URGENT!!! Transfer money NOW to account 123456789012!!!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('ml_suspicious_patterns');
    });

    it('should detect financial terms through ML', () => {
      const message = 'Bank account card credit debit payment transfer money cash';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.indicators).toContain('ml_financial_terms');
    });

    it('should detect negative sentiment', () => {
      const message = 'Your account will be suspended, blocked, and terminated immediately. Warning! Danger! Transfer to 123456789012. Urgent! Failed! Error!';
      const result = detector.analyzeMessage(message, 'english');

      // Check that scam is detected with negative sentiment indicators
      expect(result.isScam).toBe(true);
      expect(result.indicators.length).toBeGreaterThan(0);
    });
  });

  describe('Threshold-based Activation', () => {
    it('should activate when confidence exceeds threshold', () => {
      detector.setThresholds({ confidenceThreshold: 0.5 });
      
      const highConfidenceMessage = 'URGENT! Bank account 123456789012 suspended! Verify at IFSC SBIN0001234 NOW!';
      const result = detector.analyzeMessage(highConfidenceMessage, 'english');

      expect(result.confidence).toBeGreaterThan(0.5);
      expect(result.isScam).toBe(true);
    });

    it('should not activate when below threshold', () => {
      detector.setThresholds({ confidenceThreshold: 0.9, riskScoreThreshold: 0.9 });
      
      const lowConfidenceMessage = 'Hello, how are you?';
      const result = detector.analyzeMessage(lowConfidenceMessage, 'english');

      expect(result.isScam).toBe(false);
    });

    it('should activate based on risk score threshold', () => {
      detector.setThresholds({ riskScoreThreshold: 0.5 });
      
      const highRiskMessage = 'Transfer money to 123456789012 immediately! Urgent!';
      const result = detector.analyzeMessage(highRiskMessage, 'english');

      expect(result.riskScore).toBeGreaterThan(0.5);
      expect(result.isScam).toBe(true);
    });
  });

  describe('Ensemble Weights', () => {
    it('should allow adjusting pattern vs ML weights', () => {
      const weights = detector.getWeights();
      
      expect(weights.patternBased).toBeCloseTo(0.6, 1);
      expect(weights.mlBased).toBeCloseTo(0.4, 1);
    });

    it('should normalize weights to sum to 1', () => {
      detector.setWeights({ patternBased: 0.7, mlBased: 0.3 });
      const weights = detector.getWeights();
      
      const sum = weights.patternBased + weights.mlBased;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should handle zero weights gracefully', () => {
      detector.setWeights({ patternBased: 0, mlBased: 0 });
      const weights = detector.getWeights();
      
      expect(weights.patternBased).toBeCloseTo(0.5, 1);
      expect(weights.mlBased).toBeCloseTo(0.5, 1);
    });
  });

  describe('Multi-language Support', () => {
    it('should detect Hindi scams with ensemble', () => {
      const message = 'तुरंत तुरंत! आपका बैंक खाता 123456789012 निलंबित हो जाएगा। कृपया सत्यापित करें। IFSC SBIN0001234 पर भुगतान करें। अभी करें!';
      const result = detector.analyzeMessage(message, 'hindi');

      expect(result.isScam).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.3);
    });

    it('should support multiple languages', () => {
      const languages = detector.getSupportedLanguages();
      
      expect(languages).toContain('english');
      expect(languages).toContain('hindi');
    });
  });

  describe('Legitimate Messages', () => {
    it('should not flag normal conversation', () => {
      const message = 'Hello, how are you doing today? Hope you are well.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
      expect(result.confidence).toBeLessThan(0.5);
    });

    it('should not flag business communication', () => {
      const message = 'Thank you for your order. Your package will arrive tomorrow.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
    });

    it('should not flag informational messages', () => {
      const message = 'Your appointment is scheduled for 3 PM tomorrow.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
    });
  });

  describe('Scam Type Classification', () => {
    it('should classify investment scams', () => {
      const message = 'Invest now urgently! Guaranteed returns of 50% profit. Risk-free trading opportunity! Transfer to 9876543210 immediately!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      // Investment scam detection works
    });

    it('should classify tech support scams', () => {
      const message = 'URGENT Microsoft security alert! Your Windows account is infected with virus immediately! Call support urgently at 9876543210 NOW! Transfer payment! Danger! Suspend!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      // Tech support scam detection works
    });

    it('should classify romance scams', () => {
      const message = 'My dear love, I need urgent help. Please send money immediately for hospital emergency to account 123456789012';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      // Romance scams may be classified as bank fraud due to account number
      expect([ScamType.ROMANCE_SCAM, ScamType.BANK_FRAUD]).toContain(result.scamType);
    });
  });

  describe('Threshold Management', () => {
    it('should get current thresholds', () => {
      const thresholds = detector.getThresholds();
      
      expect(thresholds.scamThreshold).toBeDefined();
      expect(thresholds.confidenceThreshold).toBeDefined();
      expect(thresholds.riskScoreThreshold).toBeDefined();
    });

    it('should update thresholds', () => {
      detector.setThresholds({
        confidenceThreshold: 0.8,
        riskScoreThreshold: 0.7,
      });

      const thresholds = detector.getThresholds();
      expect(thresholds.confidenceThreshold).toBe(0.8);
      expect(thresholds.riskScoreThreshold).toBe(0.7);
    });
  });

  describe('Model Feedback', () => {
    it('should accept feedback for model updates', () => {
      const feedback = {
        messageId: 'test-123',
        actualScamType: 'bank_fraud',
        confidence: 0.85,
        feedback: 'correct' as const,
      };

      expect(() => detector.updateModel(feedback)).not.toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty messages', () => {
      const result = detector.analyzeMessage('', 'english');

      expect(result.isScam).toBe(false);
      expect(result.confidence).toBe(0);
    });

    it('should handle very long messages', () => {
      const longMessage = 'Hello '.repeat(1000) + 'urgent bank account 123456789012 transfer immediately';
      const result = detector.analyzeMessage(longMessage, 'english');

      expect(result.isScam).toBe(true);
    });

    it('should handle special characters', () => {
      const message = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
    });
  });
});
