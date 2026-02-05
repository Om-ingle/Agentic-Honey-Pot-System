/**
 * Safe URL analysis implementation
 * Analyzes URLs without accessing potentially malicious content
 */

import { URLInfo } from '../types/core';

export interface URLAnalysisResult {
  url: string;
  domain: string;
  isPhishing: boolean;
  riskScore: number;
  category: URLCategory;
  indicators: URLIndicator[];
  reputation: DomainReputation;
}

export interface URLIndicator {
  type: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
}

export interface DomainReputation {
  score: number; // 0-1, where 0 is very suspicious, 1 is trusted
  category: 'trusted' | 'neutral' | 'suspicious' | 'malicious';
  reasons: string[];
}

export enum URLCategory {
  LEGITIMATE = 'legitimate',
  SUSPICIOUS = 'suspicious',
  PHISHING = 'phishing',
  MALWARE = 'malware',
  SHORTENER = 'shortener',
  UNKNOWN = 'unknown'
}

export class SafeURLAnalyzer {
  private trustedDomains: Set<string> = new Set();
  private suspiciousDomains: Set<string> = new Set();
  private shortenerDomains: Set<string> = new Set();
  private phishingPatterns: RegExp[] = [];

  constructor() {
    this.initializeDomainLists();
    this.initializePhishingPatterns();
  }

  /**
   * Analyze URL without accessing the content
   */
  analyzeURL(url: string): URLAnalysisResult {
    const domain = this.extractDomain(url);
    const indicators: URLIndicator[] = [];
    
    // Domain reputation analysis
    const reputation = this.analyzeDomainReputation(domain);
    
    // Pattern-based analysis
    const patternIndicators = this.analyzeURLPatterns(url, domain);
    indicators.push(...patternIndicators);
    
    // Structure analysis
    const structureIndicators = this.analyzeURLStructure(url, domain);
    indicators.push(...structureIndicators);
    
    // Calculate overall risk score
    const riskScore = this.calculateRiskScore(indicators, reputation);
    
    // Determine category
    const category = this.categorizeURL(url, domain, riskScore, indicators);
    
    // Determine if phishing
    const isPhishing = this.isPhishingURL(category, indicators, riskScore);

    return {
      url,
      domain,
      isPhishing,
      riskScore,
      category,
      indicators,
      reputation
    };
  }

  /**
   * Batch analyze multiple URLs
   */
  analyzeURLs(urls: string[]): URLAnalysisResult[] {
    return urls.map(url => this.analyzeURL(url));
  }

  /**
   * Convert analysis result to URLInfo format
   */
  toURLInfo(result: URLAnalysisResult, context: string, timestamp: number): URLInfo {
    return {
      url: result.url,
      domain: result.domain,
      isPhishing: result.isPhishing,
      riskScore: result.riskScore,
      context,
      extractedAt: timestamp
    };
  }

  // Private methods

  private initializeDomainLists(): void {
    // Trusted domains (banks, government, major companies)
    this.trustedDomains = new Set([
      'sbi.co.in', 'hdfcbank.com', 'icicibank.com', 'axisbank.com',
      'pnb.co.in', 'bankofbaroda.in', 'canarabank.com',
      'google.com', 'microsoft.com', 'apple.com', 'amazon.com',
      'gov.in', 'nic.in', 'rbi.org.in', 'sebi.gov.in',
      'uidai.gov.in', 'incometax.gov.in', 'epfindia.gov.in'
    ]);

    // Known suspicious/malicious domains (would be updated from threat feeds)
    this.suspiciousDomains = new Set([
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'short.link', 'tiny.cc',
      'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly'
    ]);

    // URL shortener domains
    this.shortenerDomains = new Set([
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'short.link', 'tiny.cc',
      'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'rb.gy'
    ]);
  }

  private initializePhishingPatterns(): void {
    this.phishingPatterns = [
      // Homograph attacks (similar looking characters)
      /[а-я]/i, // Cyrillic characters mixed with Latin
      /[αβγδεζηθικλμνξοπρστυφχψω]/i, // Greek characters
      
      // Suspicious patterns - but not too broad
      /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/, // IP addresses
      /[0-9]{6,}/, // Very long numbers in domain (not just 4+)
      /-{3,}/, // Multiple consecutive dashes (3 or more)
      /[a-z]{25,}/, // Very long subdomains (not just 20+)
      
      // Banking/financial impersonation - more specific
      /(?:fake|phish|scam).*(?:bank|payment)/i,
      /(?:sbi|hdfc|icici|axis|pnb).*(?:fake|phish|scam)/i,
      
      // Common phishing terms - more specific combinations
      /(?:urgent.*suspend|immediate.*verify|confirm.*security).*(?:account|payment)/i
    ];
  }

  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);
      return urlObj.hostname.toLowerCase();
    } catch {
      // Fallback for domain-only matches
      const domainMatch = url.match(/^(?:https?:\/\/)?([^\/\s]+)/);
      return domainMatch ? domainMatch[1].toLowerCase() : url.toLowerCase();
    }
  }

  private analyzeDomainReputation(domain: string): DomainReputation {
    const reasons: string[] = [];
    let score = 0.5; // Neutral starting point
    let category: DomainReputation['category'] = 'neutral';

    // Check trusted domains
    if (this.trustedDomains.has(domain)) {
      score = 0.9;
      category = 'trusted';
      reasons.push('Domain is in trusted list');
    }
    // Check for exact matches in suspicious domains
    else if (this.suspiciousDomains.has(domain)) {
      score = 0.1;
      category = 'suspicious';
      reasons.push('Domain is in suspicious list');
    }
    // Check for subdomain of trusted domain
    else if (this.isSubdomainOfTrusted(domain)) {
      score = 0.7;
      category = 'trusted';
      reasons.push('Subdomain of trusted domain');
    }
    // Check domain characteristics
    else {
      const characteristics = this.analyzeDomainCharacteristics(domain);
      score = characteristics.score;
      category = characteristics.category;
      reasons.push(...characteristics.reasons);
    }

    return { score, category, reasons };
  }

  private isSubdomainOfTrusted(domain: string): boolean {
    for (const trustedDomain of this.trustedDomains) {
      if (domain.endsWith('.' + trustedDomain)) {
        return true;
      }
    }
    return false;
  }

  private analyzeDomainCharacteristics(domain: string): DomainReputation {
    const reasons: string[] = [];
    let score = 0.5;
    let category: DomainReputation['category'] = 'neutral';

    // Domain length analysis
    if (domain.length > 50) {
      score -= 0.2;
      reasons.push('Unusually long domain name');
    }

    // Subdomain analysis
    const parts = domain.split('.');
    if (parts.length > 4) {
      score -= 0.15;
      reasons.push('Multiple subdomains detected');
    }

    // Character analysis
    const hasNumbers = /\d/.test(domain);
    const hasDashes = /-/.test(domain);
    const hasMultipleDashes = /-{2,}/.test(domain);

    if (hasMultipleDashes) {
      score -= 0.3;
      reasons.push('Multiple consecutive dashes');
    } else if (hasDashes && hasNumbers) {
      score -= 0.1;
      reasons.push('Mixed dashes and numbers');
    }

    // TLD analysis
    const tld = parts[parts.length - 1];
    const suspiciousTlds = ['tk', 'ml', 'ga', 'cf', 'pw', 'top'];
    if (suspiciousTlds.includes(tld)) {
      score -= 0.4;
      reasons.push('Suspicious top-level domain');
    }

    // Homograph detection
    if (this.hasHomographs(domain)) {
      score -= 0.5;
      reasons.push('Potential homograph attack detected');
    }

    // Set category based on score
    if (score >= 0.7) category = 'trusted';
    else if (score >= 0.4) category = 'neutral';
    else if (score >= 0.2) category = 'suspicious';
    else category = 'malicious';

    return { score: Math.max(0, Math.min(1, score)), category, reasons };
  }

  private hasHomographs(domain: string): boolean {
    // Check for mixed scripts (Latin + Cyrillic/Greek)
    const hasLatin = /[a-zA-Z]/.test(domain);
    const hasCyrillic = /[а-я]/i.test(domain);
    const hasGreek = /[αβγδεζηθικλμνξοπρστυφχψω]/i.test(domain);
    
    return hasLatin && (hasCyrillic || hasGreek);
  }

  private analyzeURLPatterns(url: string, domain: string): URLIndicator[] {
    const indicators: URLIndicator[] = [];

    // Check against phishing patterns
    for (const pattern of this.phishingPatterns) {
      if (pattern.test(url) || pattern.test(domain)) {
        indicators.push({
          type: 'phishing_pattern',
          description: `Matches phishing pattern: ${pattern.source}`,
          severity: 'high',
          confidence: 0.8
        });
      }
    }

    // URL shortener detection
    if (this.shortenerDomains.has(domain)) {
      indicators.push({
        type: 'url_shortener',
        description: 'URL shortener service detected',
        severity: 'medium',
        confidence: 0.9
      });
    }

    // IP address detection
    if (/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(domain)) {
      indicators.push({
        type: 'ip_address',
        description: 'Domain is an IP address',
        severity: 'high',
        confidence: 0.95
      });
    }

    return indicators;
  }

  private analyzeURLStructure(url: string, domain: string): URLIndicator[] {
    const indicators: URLIndicator[] = [];

    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);

      // Protocol analysis
      if (urlObj.protocol === 'http:') {
        indicators.push({
          type: 'insecure_protocol',
          description: 'Uses insecure HTTP protocol',
          severity: 'medium',
          confidence: 0.7
        });
      }

      // Port analysis
      if (urlObj.port && !['80', '443', '8080', '8443'].includes(urlObj.port)) {
        indicators.push({
          type: 'unusual_port',
          description: `Uses unusual port: ${urlObj.port}`,
          severity: 'medium',
          confidence: 0.6
        });
      }

      // Path analysis
      if (urlObj.pathname.length > 100) {
        indicators.push({
          type: 'long_path',
          description: 'Unusually long URL path',
          severity: 'low',
          confidence: 0.5
        });
      }

      // Query parameter analysis
      if (urlObj.search.length > 200) {
        indicators.push({
          type: 'long_query',
          description: 'Unusually long query parameters',
          severity: 'low',
          confidence: 0.5
        });
      }

      // Suspicious path patterns
      const suspiciousPathPatterns = [
        /\/(?:login|signin|verify|update|confirm|secure)/i,
        /\/(?:account|banking|payment|wallet)/i,
        /\.(php|asp|jsp|cgi)$/i
      ];

      for (const pattern of suspiciousPathPatterns) {
        if (pattern.test(urlObj.pathname)) {
          indicators.push({
            type: 'suspicious_path',
            description: `Suspicious path pattern: ${pattern.source}`,
            severity: 'medium',
            confidence: 0.6
          });
        }
      }

    } catch (error) {
      indicators.push({
        type: 'malformed_url',
        description: 'URL structure is malformed',
        severity: 'high',
        confidence: 0.8
      });
    }

    return indicators;
  }

  private calculateRiskScore(indicators: URLIndicator[], reputation: DomainReputation): number {
    let riskScore = 1 - reputation.score; // Invert reputation score to get risk

    // Add risk from indicators, but cap the total contribution
    let indicatorRisk = 0;
    for (const indicator of indicators) {
      const severityMultiplier = {
        'low': 0.05,
        'medium': 0.1,
        'high': 0.2,
        'critical': 0.3
      };

      indicatorRisk += severityMultiplier[indicator.severity] * indicator.confidence;
    }

    // Cap indicator risk contribution to avoid excessive scores
    indicatorRisk = Math.min(indicatorRisk, 0.5);
    riskScore += indicatorRisk;

    return Math.max(0, Math.min(1, riskScore));
  }

  private categorizeURL(url: string, domain: string, riskScore: number, indicators: URLIndicator[]): URLCategory {
    // Check for specific indicators first
    const hasPhishingPattern = indicators.some(i => i.type === 'phishing_pattern');
    const isShortener = indicators.some(i => i.type === 'url_shortener');
    const hasIPAddress = indicators.some(i => i.type === 'ip_address');
    const hasMalformedStructure = indicators.some(i => i.type === 'malformed_url');

    // Shorteners should be categorized as shorteners, not phishing
    if (isShortener && !hasPhishingPattern) {
      return URLCategory.SHORTENER;
    }

    if (hasMalformedStructure || hasIPAddress) {
      return URLCategory.MALWARE;
    }

    if (hasPhishingPattern || riskScore > 0.8) {
      return URLCategory.PHISHING;
    }

    if (riskScore > 0.6) {
      return URLCategory.SUSPICIOUS;
    }

    if (riskScore < 0.3) {
      return URLCategory.LEGITIMATE;
    }

    return URLCategory.UNKNOWN;
  }

  private isPhishingURL(category: URLCategory, indicators: URLIndicator[], riskScore: number): boolean {
    return category === URLCategory.PHISHING || 
           category === URLCategory.MALWARE ||
           (indicators.some(i => i.type === 'phishing_pattern' && i.severity === 'high') && riskScore > 0.7);
  }
}