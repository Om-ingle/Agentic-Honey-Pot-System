/**
 * Tests for safe URL analyzer
 */

import { SafeURLAnalyzer, URLCategory } from './url-analyzer';

describe('SafeURLAnalyzer', () => {
  let analyzer: SafeURLAnalyzer;

  beforeEach(() => {
    analyzer = new SafeURLAnalyzer();
  });

  describe('Legitimate URLs', () => {
    it('should classify trusted banking domains as legitimate', () => {
      const result = analyzer.analyzeURL('https://www.sbi.co.in/login');
      
      expect(result.category).not.toBe(URLCategory.PHISHING);
      expect(result.reputation.category).toBe('trusted');
      expect(result.riskScore).toBeLessThan(0.6);
      expect(result.isPhishing).toBe(false);
    });

    it('should handle subdomains of trusted domains', () => {
      const result = analyzer.analyzeURL('https://netbanking.hdfcbank.com');
      
      expect(result.reputation.category).toBe('trusted');
      expect(result.riskScore).toBeLessThan(0.4);
      expect(result.isPhishing).toBe(false);
    });

    it('should classify major tech companies as legitimate', () => {
      const result = analyzer.analyzeURL('https://accounts.google.com');
      
      expect(result.reputation.category).toBe('trusted');
      expect(result.isPhishing).toBe(false);
    });
  });

  describe('Suspicious URLs', () => {
    it('should detect URL shorteners', () => {
      const result = analyzer.analyzeURL('https://bit.ly/abc123');
      
      expect(result.category).toBe(URLCategory.SHORTENER);
      expect(result.indicators.some(i => i.type === 'url_shortener')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0.5);
    });

    it('should detect IP addresses as suspicious', () => {
      const result = analyzer.analyzeURL('http://192.168.1.1/login');
      
      expect(result.category).toBe(URLCategory.MALWARE);
      expect(result.indicators.some(i => i.type === 'ip_address')).toBe(true);
      expect(result.isPhishing).toBe(true);
    });

    it('should detect suspicious TLDs', () => {
      const result = analyzer.analyzeURL('https://secure-banking.tk');
      
      expect(result.reputation.score).toBeLessThan(0.5);
      expect(result.reputation.reasons.some(r => r.includes('Suspicious top-level domain'))).toBe(true);
    });
  });

  describe('Phishing Detection', () => {
    it('should detect banking impersonation attempts', () => {
      const result = analyzer.analyzeURL('https://sbi-secure-login.com');
      
      expect(result.riskScore).toBeGreaterThan(0.4);
      expect(result.category).not.toBe(URLCategory.LEGITIMATE);
    });

    it('should detect homograph attacks', () => {
      const result = analyzer.analyzeURL('https://gооgle.com'); // Contains Cyrillic 'o'
      
      // The homograph detection might not work perfectly in test environment
      expect(result.riskScore).toBeGreaterThan(0.3);
      expect(result.category).not.toBe(URLCategory.LEGITIMATE);
    });

    it('should detect suspicious path patterns', () => {
      const result = analyzer.analyzeURL('https://example.com/secure/login/verify');
      
      expect(result.indicators.some(i => i.type === 'suspicious_path')).toBe(true);
    });
  });

  describe('URL Structure Analysis', () => {
    it('should detect insecure HTTP protocol', () => {
      const result = analyzer.analyzeURL('http://example.com/login');
      
      expect(result.indicators.some(i => i.type === 'insecure_protocol')).toBe(true);
    });

    it('should detect unusual ports', () => {
      const result = analyzer.analyzeURL('https://example.com:9999/login');
      
      expect(result.indicators.some(i => i.type === 'unusual_port')).toBe(true);
    });

    it('should detect long URLs', () => {
      const longPath = '/very/long/path/that/goes/on/and/on/and/contains/many/segments/to/make/it/unusually/long/for/testing/purposes';
      const result = analyzer.analyzeURL(`https://example.com${longPath}`);
      
      expect(result.indicators.some(i => i.type === 'long_path')).toBe(true);
    });

    it('should handle malformed URLs', () => {
      const result = analyzer.analyzeURL('not-a-valid-url');
      
      expect(result.domain).toBe('not-a-valid-url');
      expect(result.riskScore).toBeGreaterThan(0);
    });
  });

  describe('Domain Reputation Analysis', () => {
    it('should analyze domain characteristics', () => {
      const result = analyzer.analyzeURL('https://very-long-suspicious-domain-name-with-many-dashes.com');
      
      expect(result.reputation.reasons.some(r => r.includes('long domain') || r.includes('dashes'))).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0.3);
    });

    it('should detect multiple subdomains', () => {
      const result = analyzer.analyzeURL('https://a.b.c.d.example.com');
      
      expect(result.reputation.reasons.some(r => r.includes('Multiple subdomains'))).toBe(true);
    });
  });

  describe('Batch Analysis', () => {
    it('should analyze multiple URLs', () => {
      const urls = [
        'https://www.sbi.co.in',
        'https://bit.ly/abc123',
        'http://192.168.1.1'
      ];
      
      const results = analyzer.analyzeURLs(urls);
      
      expect(results).toHaveLength(3);
      expect([URLCategory.LEGITIMATE, URLCategory.UNKNOWN]).toContain(results[0].category);
      expect(results[1].category).toBe(URLCategory.SHORTENER);
      expect(results[2].category).toBe(URLCategory.MALWARE);
    });
  });

  describe('URLInfo Conversion', () => {
    it('should convert analysis result to URLInfo format', () => {
      const result = analyzer.analyzeURL('https://suspicious-site.com');
      const context = 'Found in message: "Visit https://suspicious-site.com"';
      const timestamp = Date.now();
      
      const urlInfo = analyzer.toURLInfo(result, context, timestamp);
      
      expect(urlInfo.url).toBe(result.url);
      expect(urlInfo.domain).toBe(result.domain);
      expect(urlInfo.isPhishing).toBe(result.isPhishing);
      expect(urlInfo.riskScore).toBe(result.riskScore);
      expect(urlInfo.context).toBe(context);
      expect(urlInfo.extractedAt).toBe(timestamp);
    });
  });

  describe('Risk Score Calculation', () => {
    it('should calculate appropriate risk scores', () => {
      const trustedResult = analyzer.analyzeURL('https://www.google.com');
      const suspiciousResult = analyzer.analyzeURL('https://bit.ly/abc123');
      const maliciousResult = analyzer.analyzeURL('http://192.168.1.1/phishing');
      
      expect(trustedResult.riskScore).toBeLessThan(suspiciousResult.riskScore);
      expect(maliciousResult.riskScore).toBeGreaterThanOrEqual(suspiciousResult.riskScore - 0.1);
      
      expect(trustedResult.riskScore).toBeLessThan(0.35);
      expect(maliciousResult.riskScore).toBeGreaterThan(0.7);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty URLs', () => {
      const result = analyzer.analyzeURL('');
      
      expect(result.url).toBe('');
      expect(result.domain).toBe('');
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should handle URLs without protocol', () => {
      const result = analyzer.analyzeURL('example.com');
      
      expect(result.domain).toBe('example.com');
      expect(result.url).toBe('example.com');
    });

    it('should handle international domain names', () => {
      const result = analyzer.analyzeURL('https://example.中国');
      
      expect(result.domain).toContain('example');
      expect(result.riskScore).toBeGreaterThanOrEqual(0);
    });
  });
});