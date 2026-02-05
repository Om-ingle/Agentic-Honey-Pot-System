/**
 * Tests for pattern-based intelligence extractor
 */

import { PatternBasedExtractor } from './pattern-extractor';

describe('PatternBasedExtractor', () => {
  let extractor: PatternBasedExtractor;

  beforeEach(() => {
    extractor = new PatternBasedExtractor();
  });

  describe('Bank Account Extraction', () => {
    it('should extract valid Indian bank account numbers', () => {
      const message = 'Please transfer money to account 123456789012 IFSC: SBIN0001234';
      const result = extractor.extractFromMessage(message);

      expect(result.bankAccounts).toHaveLength(1);
      expect(result.bankAccounts[0].accountNumber).toBe('123456789012');
      expect(result.bankAccounts[0].ifscCode).toBe('SBIN0001234');
      expect(result.bankAccounts[0].bankName).toBe('State Bank of India');
      expect(result.bankAccounts[0].confidence).toBeGreaterThan(0.7);
    });

    it('should extract bank accounts with spaces', () => {
      const message = 'Send to 1234 5678 9012 3456';
      const result = extractor.extractFromMessage(message);

      expect(result.bankAccounts).toHaveLength(1);
      expect(result.bankAccounts[0].accountNumber).toBe('123456789012');
    });

    it('should not extract invalid account numbers', () => {
      const message = 'My phone is 12345678 and pin is 1234';
      const result = extractor.extractFromMessage(message);

      expect(result.bankAccounts).toHaveLength(0);
    });
  });

  describe('UPI ID Extraction', () => {
    it('should extract valid UPI IDs', () => {
      const message = 'Send money to john@paytm or mary@phonepe';
      const result = extractor.extractFromMessage(message);

      expect(result.upiIds).toHaveLength(2);
      expect(result.upiIds[0].upiId).toBe('john@paytm');
      expect(result.upiIds[0].provider).toBe('Paytm');
      expect(result.upiIds[1].upiId).toBe('mary@phonepe');
      expect(result.upiIds[1].provider).toBe('PhonePe');
    });

    it('should not extract regular email addresses', () => {
      const message = 'Contact me at user@gmail.com';
      const result = extractor.extractFromMessage(message);

      expect(result.upiIds).toHaveLength(0);
    });
  });

  describe('Phone Number Extraction', () => {
    it('should extract Indian mobile numbers', () => {
      const message = 'Call me at +91 9876543210 or 8765432109';
      const result = extractor.extractFromMessage(message);

      expect(result.phoneNumbers).toHaveLength(2);
      expect(result.phoneNumbers[0].number).toBe('9876543210');
      expect(result.phoneNumbers[0].country).toBe('IN');
      expect(result.phoneNumbers[0].isValid).toBe(true);
      expect(result.phoneNumbers[1].number).toBe('8765432109');
    });

    it('should extract formatted phone numbers', () => {
      const message = 'My number is 98765-43210';
      const result = extractor.extractFromMessage(message);

      expect(result.phoneNumbers).toHaveLength(1);
      expect(result.phoneNumbers[0].number).toBe('9876543210');
    });

    it('should not extract invalid phone numbers', () => {
      const message = 'Invalid numbers: 1234567890, 0987654321';
      const result = extractor.extractFromMessage(message);

      expect(result.phoneNumbers).toHaveLength(0);
    });
  });

  describe('URL Extraction', () => {
    it('should extract HTTP URLs', () => {
      const message = 'Visit https://example.com or http://test.org';
      const result = extractor.extractFromMessage(message);

      expect(result.urls.length).toBeGreaterThanOrEqual(2);
      const httpUrls = result.urls.filter(u => u.url.startsWith('http'));
      expect(httpUrls).toHaveLength(2);
      expect(httpUrls[0].url).toBe('https://example.com');
      expect(httpUrls[0].domain).toBe('example.com');
      expect(httpUrls[1].url).toBe('http://test.org');
    });

    it('should detect suspicious short URLs', () => {
      const message = 'Click bit.ly/abc123 for offer';
      const result = extractor.extractFromMessage(message);

      expect(result.urls.length).toBeGreaterThanOrEqual(1);
      const suspiciousUrl = result.urls.find(u => u.url === 'bit.ly/abc123');
      expect(suspiciousUrl).toBeDefined();
      expect(suspiciousUrl!.isPhishing).toBe(true);
      expect(suspiciousUrl!.riskScore).toBeGreaterThan(0.8);
    });

    it('should extract domain-only URLs', () => {
      const message = 'Visit example.com for more info';
      const result = extractor.extractFromMessage(message);

      expect(result.urls).toHaveLength(1);
      expect(result.urls[0].domain).toBe('example.com');
    });
  });

  describe('Keyword Extraction', () => {
    it('should extract suspicious keywords', () => {
      const message = 'Urgent! Transfer money to my bank account immediately!';
      const result = extractor.extractFromMessage(message);

      expect(result.keywords.length).toBeGreaterThan(0);
      const keywords = result.keywords.map(k => k.keyword);
      expect(keywords).toContain('urgent');
      expect(keywords).toContain('bank account');
      expect(keywords).toContain('immediately');
    });

    it('should categorize keywords correctly', () => {
      const message = 'Bank account verification required urgently';
      const result = extractor.extractFromMessage(message);

      const financialKeywords = result.keywords.filter(k => k.category === 'financial');
      const urgencyKeywords = result.keywords.filter(k => k.category === 'urgency');

      expect(financialKeywords.length).toBeGreaterThan(0);
      expect(urgencyKeywords.length).toBeGreaterThan(0);
      expect(result.keywords.length).toBeGreaterThan(0);
    });
  });

  describe('Entity Extraction', () => {
    it('should extract person names', () => {
      const message = 'Contact John Smith or Mary Johnson for help';
      const result = extractor.extractFromMessage(message);

      const personEntities = result.entities.filter(e => e.type === 'PERSON');
      expect(personEntities.length).toBeGreaterThan(0);
      expect(personEntities.some(p => p.entity.includes('Johnson'))).toBe(true);
    });

    it('should extract organization names', () => {
      const message = 'Transfer from HDFC Bank Ltd to State Bank of India';
      const result = extractor.extractFromMessage(message);

      const orgEntities = result.entities.filter(e => e.type === 'ORGANIZATION');
      expect(orgEntities.length).toBeGreaterThan(0);
    });

    it('should not extract common words as names', () => {
      const message = 'Please help me with this issue';
      const result = extractor.extractFromMessage(message);

      const personEntities = result.entities.filter(e => e.type === 'PERSON');
      const names = personEntities.map(e => e.entity);
      expect(names).not.toContain('Please');
      expect(names).not.toContain('This');
    });
  });

  describe('Report Generation', () => {
    it('should generate comprehensive intelligence report', () => {
      const sessionId = 'test-session-123';
      const messages = [
        'Send money to 123456789012 IFSC SBIN0001234',
        'My UPI is john@paytm, call 9876543210',
        'Visit https://suspicious-site.com urgently'
      ];

      const report = extractor.generateReport(sessionId, messages);

      expect(report.sessionId).toBe(sessionId);
      expect(report.totalMessages).toBe(3);
      expect(report.extractedData.bankAccounts.length).toBeGreaterThan(0);
      expect(report.extractedData.upiIds.length).toBeGreaterThan(0);
      expect(report.extractedData.phoneNumbers.length).toBeGreaterThan(0);
      expect(report.extractedData.urls.length).toBeGreaterThan(0);
      expect(report.confidenceScores['overall']).toBeGreaterThan(0);
      expect(report.agentNotes).toContain('Processed 3 messages');
    });

    it('should handle empty message list', () => {
      const sessionId = 'empty-session';
      const report = extractor.generateReport(sessionId, []);

      expect(report.sessionId).toBe(sessionId);
      expect(report.totalMessages).toBe(0);
      expect(report.agentNotes).toContain('No significant intelligence indicators found');
    });
  });

  describe('Duplicate Handling', () => {
    it('should remove duplicate extractions', () => {
      const message = 'Account 123456789012 and account 123456789012 again';
      const result = extractor.extractFromMessage(message);

      expect(result.bankAccounts).toHaveLength(1);
      expect(result.bankAccounts[0].accountNumber).toBe('123456789012');
    });

    it('should handle case-insensitive duplicates', () => {
      const message = 'UPI john@paytm and JOHN@PAYTM';
      const result = extractor.extractFromMessage(message);

      expect(result.upiIds).toHaveLength(1);
    });
  });

  describe('Context Extraction', () => {
    it('should provide meaningful context for extracted data', () => {
      const message = 'Please transfer the amount to my bank account 123456789012 as soon as possible';
      const result = extractor.extractFromMessage(message);

      expect(result.bankAccounts).toHaveLength(1);
      expect(result.bankAccounts[0].context).toContain('bank account 123456789012');
      expect(result.bankAccounts[0].context.length).toBeGreaterThan(10);
    });
  });
});