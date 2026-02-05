/**
 * Unit tests for pattern-based scam detection
 */

import { PatternBasedDetector } from './pattern-detector';
import { ScamType } from '../types/core';

describe('PatternBasedDetector', () => {
  let detector: PatternBasedDetector;

  beforeEach(() => {
    detector = new PatternBasedDetector();
  });

  describe('Bank Fraud Detection', () => {
    it('should detect bank account numbers', () => {
      const message = 'Please transfer money to account number 123456789012';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('bank_account');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect IFSC codes', () => {
      const message = 'Send to IFSC code SBIN0001234';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('ifsc_code');
    });

    it('should detect bank fraud patterns', () => {
      const message = 'Your bank account will be suspended. Please verify your account details immediately.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.BANK_FRAUD);
      expect(result.riskScore).toBeGreaterThan(0.1);
    });

    it('should detect Hindi bank fraud messages', () => {
      const message = 'आपका बैंक खाता निलंबित हो जाएगा। कृपया तुरंत सत्यापित करें। खाता संख्या 123456789012';
      const result = detector.analyzeMessage(message, 'hindi');

      expect(result.isScam).toBe(true);
      expect(result.indicators.length).toBeGreaterThan(0);
    });
  });

  describe('UPI Fraud Detection', () => {
    it('should detect UPI IDs', () => {
      const message = 'Send payment to user@paytm';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('upi_id');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect UPI fraud patterns', () => {
      const message = 'Your UPI payment failed. Send money again to merchant@phonepe to claim refund.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.UPI_FRAUD);
    });
  });

  describe('Phone Number Detection', () => {
    it('should detect Indian phone numbers', () => {
      const message = 'Call me at 9876543210 for details';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('phone_number');
    });

    it('should detect phone numbers with country code', () => {
      const message = 'WhatsApp me on +919876543210';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('phone_number');
    });
  });

  describe('URL Detection', () => {
    it('should detect suspicious URLs', () => {
      const message = 'Click here to verify: http://suspicious-bank-site.com/verify';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('url');
    });

    it('should detect shortened URLs', () => {
      const message = 'Visit bit.ly/xyz123 to claim your prize';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('shortened_url');
    });
  });

  describe('Phishing Detection', () => {
    it('should detect phishing patterns', () => {
      const message = 'Click this link to reset your password: http://fake-bank.com/reset';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.PHISHING);
    });
  });

  describe('Fake Offer Detection', () => {
    it('should detect fake offer patterns', () => {
      const message = 'Congratulations! You won a lottery prize of Rs 10 lakhs. Claim now before it expires!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(true);
      expect(result.scamType).toBe(ScamType.FAKE_OFFER);
      expect(result.indicators).toContain('fake_offer_keyword');
    });
  });

  describe('Legitimate Messages', () => {
    it('should not flag normal conversation', () => {
      const message = 'Hello, how are you doing today?';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
      expect(result.confidence).toBeLessThan(0.5);
      expect(result.riskScore).toBeLessThan(0.6);
    });

    it('should not flag business communication', () => {
      const message = 'Thank you for your order. Your package will arrive tomorrow.';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.isScam).toBe(false);
    });
  });

  describe('Multi-language Support', () => {
    it('should support English language', () => {
      const languages = detector.getSupportedLanguages();
      expect(languages).toContain('english');
    });

    it('should support Hindi language', () => {
      const languages = detector.getSupportedLanguages();
      expect(languages).toContain('hindi');
    });

    it('should normalize language codes', () => {
      const message = 'Your account will expire';
      
      const result1 = detector.analyzeMessage(message, 'en');
      const result2 = detector.analyzeMessage(message, 'english');
      const result3 = detector.analyzeMessage(message, 'EN');

      expect(result1.isScam).toBe(result2.isScam);
      expect(result2.isScam).toBe(result3.isScam);
    });
  });

  describe('Risk Score Calculation', () => {
    it('should assign high risk to financial data + urgency', () => {
      const message = 'URGENT! Transfer money to account 123456789012 immediately or your account will be blocked!';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.riskScore).toBeGreaterThan(0.7);
    });

    it('should assign medium risk to suspicious URLs', () => {
      const message = 'Click here: http://bit.ly/xyz123';
      const result = detector.analyzeMessage(message, 'english');

      expect(result.riskScore).toBeGreaterThan(0.2);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty messages', () => {
      const result = detector.analyzeMessage('', 'english');

      expect(result.isScam).toBe(false);
      expect(result.confidence).toBe(0);
      expect(result.indicators).toHaveLength(0);
    });

    it('should handle messages with only whitespace', () => {
      const result = detector.analyzeMessage('   \n\t  ', 'english');

      expect(result.isScam).toBe(false);
      expect(result.confidence).toBe(0);
    });

    it('should handle very long messages', () => {
      const longMessage = 'Hello '.repeat(1000) + 'account 123456789012';
      const result = detector.analyzeMessage(longMessage, 'english');

      expect(result.isScam).toBe(true);
      expect(result.indicators).toContain('bank_account');
    });
  });
});
