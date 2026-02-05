/**
 * Pattern definitions for intelligence extraction
 */

export interface ExtractionPattern {
  name: string;
  pattern: RegExp;
  validator?: (match: string) => boolean;
  confidence: number;
  category: string;
}

// Indian bank account patterns
export const BANK_ACCOUNT_PATTERNS: ExtractionPattern[] = [
  {
    name: 'bank_account_with_spaces',
    pattern: /\b\d{4}\s?\d{4}\s?\d{4,10}\b/g,
    validator: (match: string) => {
      const cleaned = match.replace(/\s/g, '');
      return cleaned.length >= 9 && cleaned.length <= 18;
    },
    confidence: 0.85,
    category: 'bank_account'
  },
  {
    name: 'indian_bank_account',
    pattern: /\b\d{9,18}\b/g,
    validator: (match: string) => match.length >= 9 && match.length <= 18,
    confidence: 0.8,
    category: 'bank_account'
  }
];

// IFSC code patterns
export const IFSC_PATTERNS: ExtractionPattern[] = [
  {
    name: 'ifsc_code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    validator: (match: string) => match.length === 11,
    confidence: 0.95,
    category: 'ifsc_code'
  }
];

// UPI ID patterns
export const UPI_PATTERNS: ExtractionPattern[] = [
  {
    name: 'upi_id',
    pattern: /\b[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\b/g,
    validator: (match: string) => {
      const upiProviders = ['paytm', 'phonepe', 'gpay', 'googlepay', 'amazonpay', 'bhim', 'ybl', 'okhdfcbank', 'okicici', 'oksbi', 'okaxis'];
      const domain = match.split('@')[1]?.toLowerCase();
      return upiProviders.some(provider => domain?.includes(provider));
    },
    confidence: 0.9,
    category: 'upi_id'
  }
];

// Phone number patterns (Indian)
export const PHONE_PATTERNS: ExtractionPattern[] = [
  {
    name: 'indian_mobile',
    pattern: /\b(?:\+91[-.\s]?)?[6-9]\d{9}\b/g,
    validator: (match: string) => {
      const cleaned = match.replace(/[\s\-\+\.]/g, '');
      const number = cleaned.startsWith('91') ? cleaned.slice(2) : cleaned;
      return number.length === 10 && /^[6-9]/.test(number);
    },
    confidence: 0.85,
    category: 'phone_number'
  },
  {
    name: 'formatted_indian_mobile',
    pattern: /\b(?:\+91[-.\s]?)?(?:\d{5}[-.\s]?\d{5}|\d{3}[-.\s]?\d{3}[-.\s]?\d{4})\b/g,
    validator: (match: string) => {
      const cleaned = match.replace(/[\s\-\+\.]/g, '');
      const number = cleaned.startsWith('91') ? cleaned.slice(2) : cleaned;
      return number.length === 10 && /^[6-9]/.test(number);
    },
    confidence: 0.8,
    category: 'phone_number'
  }
];

// URL patterns
export const URL_PATTERNS: ExtractionPattern[] = [
  {
    name: 'suspicious_short_url',
    pattern: /\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|short\.link|tiny\.cc)\/[a-zA-Z0-9]+/g,
    confidence: 0.95,
    category: 'suspicious_url'
  },
  {
    name: 'http_url',
    pattern: /https?:\/\/(?:[-\w.])+(?:\:[0-9]+)?(?:\/(?:[\w\/_.])*(?:\?(?:[\w&=%.])*)?(?:\#(?:[\w.])*)?)?/g,
    confidence: 0.9,
    category: 'url'
  },
  {
    name: 'domain_only',
    pattern: /\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b/g,
    validator: (match: string) => {
      // Exclude common words that might match domain pattern
      const excludeWords = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'];
      return !excludeWords.includes(match.toLowerCase()) && match.includes('.') && !match.startsWith('http');
    },
    confidence: 0.6,
    category: 'domain'
  }
];

// Suspicious keywords for contextual analysis
export const SUSPICIOUS_KEYWORDS = [
  // Financial terms
  'bank account', 'account number', 'ifsc code', 'upi id', 'payment', 'transfer money',
  'send money', 'urgent payment', 'immediate transfer', 'verify account',
  
  // Scam indicators
  'congratulations', 'winner', 'lottery', 'prize', 'reward', 'cashback',
  'limited time', 'act now', 'urgent', 'immediately',
  'verify now', 'update details', 'confirm identity', 'security alert',
  
  // Social engineering
  'help me', 'emergency', 'stuck', 'need money', 'loan', 'advance',
  'investment opportunity', 'guaranteed returns', 'risk free',
  
  // Technical support scams
  'technical support', 'computer problem', 'virus detected', 'security breach',
  'microsoft support', 'apple support', 'google support',
  
  // Romance/relationship scams
  'love', 'relationship', 'marriage', 'meet', 'photos', 'video call',
  'travel money', 'visa fee', 'emergency funds'
];

// Keyword categories for contextual analysis
export const KEYWORD_CATEGORIES = {
  financial: ['bank', 'account', 'money', 'payment', 'transfer', 'upi', 'ifsc'],
  urgency: ['urgent', 'immediate', 'now', 'quickly', 'asap', 'emergency'],
  verification: ['verify', 'confirm', 'update', 'check', 'validate', 'required'],
  rewards: ['prize', 'winner', 'lottery', 'reward', 'cashback', 'bonus'],
  investment: ['investment', 'returns', 'profit', 'earn', 'income'],
  technical: ['support', 'virus', 'security', 'computer', 'system'],
  social: ['help', 'emergency', 'stuck', 'need', 'please', 'family']
};

export const ALL_PATTERNS = [
  ...BANK_ACCOUNT_PATTERNS,
  ...IFSC_PATTERNS,
  ...UPI_PATTERNS,
  ...PHONE_PATTERNS,
  ...URL_PATTERNS
];