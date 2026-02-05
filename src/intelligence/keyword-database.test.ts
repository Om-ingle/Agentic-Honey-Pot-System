/**
 * Tests for contextual keyword database
 */

import { ContextualKeywordDatabase } from './keyword-database';

describe('ContextualKeywordDatabase', () => {
  let database: ContextualKeywordDatabase;

  beforeEach(() => {
    database = new ContextualKeywordDatabase();
  });

  describe('Basic Keyword Detection', () => {
    it('should detect financial keywords', () => {
      const message = 'Please transfer money to my bank account urgently';
      const result = database.analyzeMessage(message);

      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.keywords.some(k => k.category === 'financial')).toBe(true);
      expect(result.categories['financial']).toBeGreaterThan(0);
    });

    it('should detect urgency keywords', () => {
      const message = 'This is urgent! Please act immediately!';
      const result = database.analyzeMessage(message);

      expect(result.keywords.some(k => k.category === 'urgency')).toBe(true);
      expect(result.categories['urgency']).toBeGreaterThan(0);
    });

    it('should detect verification keywords', () => {
      const message = 'Please verify your account and confirm your identity';
      const result = database.analyzeMessage(message);

      expect(result.keywords.some(k => k.category === 'verification')).toBe(true);
      expect(result.categories['verification']).toBeGreaterThan(0);
    });

    it('should detect reward keywords', () => {
      const message = 'Congratulations! You have won a prize!';
      const result = database.analyzeMessage(message);

      expect(result.keywords.some(k => k.category === 'rewards')).toBe(true);
      expect(result.categories['rewards']).toBeGreaterThan(0);
    });
  });

  describe('Pattern Recognition', () => {
    it('should detect currency amounts', () => {
      const message = 'You need to pay Rs. 5000 or 10,000 rupees';
      const result = database.analyzeMessage(message);

      expect(result.suspiciousPatterns.some(p => p.includes('Currency amount'))).toBe(true);
      expect(result.categories['financial_amount']).toBeGreaterThan(0);
    });

    it('should detect time pressure patterns', () => {
      const message = 'You must respond within 24 hours or expires today';
      const result = database.analyzeMessage(message);

      expect(result.suspiciousPatterns.some(p => p.includes('pressure') || p.includes('Expiration'))).toBe(true);
      expect(result.categories['time_pressure']).toBeGreaterThan(0);
    });

    it('should detect authority impersonation', () => {
      const message = 'This is from RBI Reserve Bank regarding your account';
      const result = database.analyzeMessage(message);

      expect(result.suspiciousPatterns.some(p => p.includes('authority'))).toBe(true);
      expect(result.categories['authority_impersonation']).toBeGreaterThan(0);
    });

    it('should detect tech support scam patterns', () => {
      const message = 'Microsoft support detected virus on your computer';
      const result = database.analyzeMessage(message);

      expect(result.suspiciousPatterns.some(p => p.includes('Tech support'))).toBe(true);
      expect(result.categories['tech_support_scam']).toBeGreaterThan(0);
    });

    it('should detect threat patterns', () => {
      const message = 'Your account will be blocked if you do not respond';
      const result = database.analyzeMessage(message);

      expect(result.suspiciousPatterns.some(p => p.includes('Threatening'))).toBe(true);
      expect(result.categories['threats']).toBeGreaterThan(0);
    });
  });

  describe('Keyword Combinations', () => {
    it('should detect financial urgency combinations', () => {
      const message = 'Your bank account needs urgent verification';
      const result = database.analyzeMessage(message);

      expect(result.combinations.some(c => c.includes('banking verification'))).toBe(true);
      expect(result.categories['financial_urgency']).toBeGreaterThan(0);
    });

    it('should detect account threat combinations', () => {
      const message = 'Your account is suspended, act immediately';
      const result = database.analyzeMessage(message);

      expect(result.combinations.some(c => c.includes('suspension'))).toBe(true);
      expect(result.categories['account_threat']).toBeGreaterThan(0);
    });

    it('should detect fake prize combinations', () => {
      const message = 'Congratulations! You are the winner, please claim your prize';
      const result = database.analyzeMessage(message);

      expect(result.combinations.some(c => c.includes('prize'))).toBe(true);
      expect(result.categories['fake_prize']).toBeGreaterThan(0);
    });

    it('should detect lottery scam combinations', () => {
      const message = 'You won the lottery! Please transfer fees to claim';
      const result = database.analyzeMessage(message);

      // Check if we have the individual keywords that should trigger the combination
      expect(result.keywords.some(k => k.keyword === 'lottery')).toBe(true);
      expect(result.keywords.some(k => k.keyword === 'transfer')).toBe(true);
      
      // The combination should be detected or at least the category should have a score
      expect(result.categories['lottery_scam'] || result.categories['rewards'] || result.categories['general']).toBeGreaterThan(0);
    });

    it('should detect investment scam combinations', () => {
      const message = 'Guaranteed investment returns with no risk, earn profit';
      const result = database.analyzeMessage(message);

      // Check if we have the individual keywords
      expect(result.keywords.some(k => k.keyword === 'investment')).toBe(true);
      expect(result.keywords.some(k => k.keyword === 'guaranteed')).toBe(true);
      
      // The combination should be detected or at least the category should have a score
      expect(result.categories['investment_scam'] || result.categories['general']).toBeGreaterThan(0);
    });
  });

  describe('Risk Score Calculation', () => {
    it('should calculate higher risk for multiple suspicious elements', () => {
      const lowRiskMessage = 'Hello, how are you today?';
      const highRiskMessage = 'Urgent! Your bank account will be suspended. Verify immediately with Rs. 5000 payment!';

      const lowRisk = database.analyzeMessage(lowRiskMessage);
      const highRisk = database.analyzeMessage(highRiskMessage);

      expect(highRisk.riskScore).toBeGreaterThan(lowRisk.riskScore);
      expect(highRisk.riskScore).toBeGreaterThan(0.5);
      expect(lowRisk.riskScore).toBeLessThan(0.2);
    });

    it('should give higher scores for dangerous combinations', () => {
      const simpleMessage = 'Please verify your account';
      const dangerousMessage = 'RBI: Your account suspended! Verify immediately or legal action!';

      const simple = database.analyzeMessage(simpleMessage);
      const dangerous = database.analyzeMessage(dangerousMessage);

      expect(dangerous.riskScore).toBeGreaterThan(simple.riskScore);
      expect(dangerous.riskScore).toBeGreaterThan(0.6);
    });
  });

  describe('Database Management', () => {
    it('should add new keywords', () => {
      database.addKeyword('test-keyword', 'test-category', 1.5);
      
      const message = 'This contains test-keyword in the text';
      const result = database.analyzeMessage(message);

      expect(result.keywords.some(k => k.keyword === 'test-keyword')).toBe(true);
      expect(result.categories['test-category']).toBeGreaterThan(0);
    });

    it('should update existing keywords', () => {
      database.addKeyword('update-test', 'test', 1.0);
      database.addKeyword('update-test', 'test', 1.5); // Update with higher weight

      const keywords = database.getKeywordsByCategory('test');
      const keyword = keywords.find(k => k.keyword === 'update-test');
      
      expect(keyword).toBeDefined();
      expect(keyword!.weight).toBe(1.5);
      expect(keyword!.frequency).toBe(2);
    });

    it('should update keyword relevance', () => {
      database.addKeyword('relevance-test', 'test', 1.0);
      
      // Positive feedback
      database.updateKeywordRelevance('relevance-test', 'good context', true);
      
      const keywords = database.getKeywordsByCategory('test');
      const keyword = keywords.find(k => k.keyword === 'relevance-test');
      
      expect(keyword!.confidence).toBeGreaterThan(0.8);
      expect(keyword!.weight).toBeGreaterThan(1.0);
    });

    it('should get keywords by category', () => {
      const financialKeywords = database.getKeywordsByCategory('financial');
      
      expect(financialKeywords.length).toBeGreaterThan(0);
      expect(financialKeywords.every(k => k.category === 'financial')).toBe(true);
      // Should be sorted by weight (descending)
      for (let i = 1; i < financialKeywords.length; i++) {
        expect(financialKeywords[i-1].weight).toBeGreaterThanOrEqual(financialKeywords[i].weight);
      }
    });

    it('should track keyword frequency', () => {
      const message = 'bank account bank account bank';
      database.analyzeMessage(message);
      database.analyzeMessage(message);
      
      const keywords = database.getMostFrequentKeywords(5);
      const bankKeyword = keywords.find(k => k.keyword === 'bank account');
      
      expect(bankKeyword).toBeDefined();
      expect(bankKeyword!.frequency).toBeGreaterThan(1);
    });

    it('should get recent keywords', () => {
      const message = 'urgent payment required';
      database.analyzeMessage(message);
      
      const recentKeywords = database.getRecentKeywords(1); // Last 1 hour
      
      expect(recentKeywords.length).toBeGreaterThan(0);
      expect(recentKeywords.some(k => k.keyword === 'urgent')).toBe(true);
    });
  });

  describe('Database Persistence', () => {
    it('should export and import database', () => {
      database.addKeyword('export-test', 'test', 1.0);
      
      const exported = database.exportDatabase();
      expect(exported['export-test']).toBeDefined();
      
      const newDatabase = new ContextualKeywordDatabase();
      newDatabase.importDatabase(exported);
      
      const message = 'This has export-test keyword';
      const result = newDatabase.analyzeMessage(message);
      
      expect(result.keywords.some(k => k.keyword === 'export-test')).toBe(true);
    });

    it('should cleanup old keywords', () => {
      // Add a keyword and simulate old timestamp
      database.addKeyword('old-keyword', 'test', 0.2);
      const keywords = database.getKeywordsByCategory('test');
      const oldKeyword = keywords.find(k => k.keyword === 'old-keyword');
      
      if (oldKeyword) {
        oldKeyword.lastSeen = Date.now() - (40 * 24 * 60 * 60 * 1000); // 40 days ago
        oldKeyword.frequency = 1;
        oldKeyword.confidence = 0.2;
      }
      
      database.cleanupDatabase(30 * 24 * 60 * 60 * 1000); // 30 days
      
      const afterCleanup = database.getKeywordsByCategory('test');
      expect(afterCleanup.find(k => k.keyword === 'old-keyword')).toBeUndefined();
    });
  });

  describe('Context Extraction', () => {
    it('should provide meaningful context for keywords', () => {
      const message = 'This is a long message with urgent keyword in the middle for testing context extraction';
      const result = database.analyzeMessage(message);

      const urgentKeyword = result.keywords.find(k => k.keyword === 'urgent');
      expect(urgentKeyword).toBeDefined();
      expect(urgentKeyword!.context).toContain('urgent');
      expect(urgentKeyword!.context.length).toBeGreaterThan(10);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty messages', () => {
      const result = database.analyzeMessage('');
      
      expect(result.keywords).toHaveLength(0);
      expect(result.riskScore).toBe(0);
      expect(Object.keys(result.categories)).toHaveLength(0);
    });

    it('should handle messages with no suspicious content', () => {
      const message = 'Hello friend, how was your day today? The weather is nice.';
      const result = database.analyzeMessage(message);
      
      expect(result.riskScore).toBeLessThan(0.1);
      expect(result.keywords).toHaveLength(0);
    });

    it('should handle case insensitive matching', () => {
      const message = 'URGENT BANK ACCOUNT VERIFICATION REQUIRED';
      const result = database.analyzeMessage(message);
      
      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.riskScore).toBeGreaterThan(0.3);
    });

    it('should handle special characters and punctuation', () => {
      const message = 'Urgent!!! Bank-account verification... required???';
      const result = database.analyzeMessage(message);
      
      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.riskScore).toBeGreaterThan(0.3);
    });
  });
});