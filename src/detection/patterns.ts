/**
 * Pattern definitions for scam detection across multiple languages
 */

export interface DetectionPattern {
  pattern: RegExp;
  type: string;
  confidence: number;
  language?: string;
}

/**
 * Bank account patterns for Indian banks
 */
export const BANK_ACCOUNT_PATTERNS: DetectionPattern[] = [
  {
    pattern: /\b\d{9,18}\b/g,
    type: 'bank_account',
    confidence: 0.8,
  },
  {
    pattern: /account\s*(?:number|no\.?|#)?\s*:?\s*(\d{9,18})/gi,
    type: 'bank_account',
    confidence: 0.85,
  },
  {
    pattern: /खाता\s*(?:संख्या|नंबर)?\s*:?\s*(\d{9,18})/gi,
    type: 'bank_account',
    confidence: 0.85,
    language: 'hindi',
  },
];

/**
 * IFSC code patterns
 */
export const IFSC_PATTERNS: DetectionPattern[] = [
  {
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    type: 'ifsc_code',
    confidence: 0.9,
  },
  {
    pattern: /IFSC\s*(?:code)?\s*:?\s*([A-Z]{4}0[A-Z0-9]{6})/gi,
    type: 'ifsc_code',
    confidence: 0.95,
  },
];

/**
 * UPI ID patterns
 */
export const UPI_PATTERNS: DetectionPattern[] = [
  {
    pattern: /\b[\w.-]+@[\w.-]+\b/g,
    type: 'upi_id',
    confidence: 0.75,
  },
  {
    pattern: /\b[\w.-]+@(?:paytm|phonepe|googlepay|amazonpay|bhim|ybl|okaxis|oksbi|okhdfcbank|okicici)\b/gi,
    type: 'upi_id',
    confidence: 0.95,
  },
  {
    pattern: /UPI\s*(?:ID|आईडी)?\s*:?\s*([\w.-]+@[\w.-]+)/gi,
    type: 'upi_id',
    confidence: 0.9,
  },
];

/**
 * Phone number patterns (Indian format)
 */
export const PHONE_PATTERNS: DetectionPattern[] = [
  {
    pattern: /\b(?:\+91|91)?[6-9]\d{9}\b/g,
    type: 'phone_number',
    confidence: 0.8,
  },
  {
    pattern: /(?:call|contact|phone|mobile|whatsapp)\s*(?:me|at|on)?\s*:?\s*(?:\+91|91)?([6-9]\d{9})/gi,
    type: 'phone_number',
    confidence: 0.9,
  },
  {
    pattern: /(?:कॉल|संपर्क|फोन|मोबाइल)\s*(?:करें)?\s*:?\s*(?:\+91|91)?([6-9]\d{9})/gi,
    type: 'phone_number',
    confidence: 0.9,
    language: 'hindi',
  },
];

/**
 * Suspicious URL patterns
 */
export const URL_PATTERNS: DetectionPattern[] = [
  {
    pattern: /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&\/=]*)/gi,
    type: 'url',
    confidence: 0.7,
  },
  {
    pattern: /(?:click|visit|open|download)\s*(?:here|link|this)?\s*:?\s*(https?:\/\/[^\s]+)/gi,
    type: 'suspicious_url',
    confidence: 0.85,
  },
  {
    pattern: /bit\.ly|tinyurl|goo\.gl|ow\.ly|short\.link/gi,
    type: 'shortened_url',
    confidence: 0.8,
  },
];

/**
 * Scam keyword patterns by language
 */
export const SCAM_KEYWORDS: Record<string, DetectionPattern[]> = {
  english: [
    {
      pattern: /\b(?:urgent|immediately|act now|limited time|expire|verify|confirm|suspend|block|freeze)\b/gi,
      type: 'urgency_keyword',
      confidence: 0.8,
    },
    {
      pattern: /\b(?:prize|winner|lottery|reward|cashback|refund|claim|congratulations)\b/gi,
      type: 'fake_offer_keyword',
      confidence: 0.65,
    },
    {
      pattern: /\b(?:bank|account|card|credit|debit|ATM|PIN|OTP|password|CVV)\b/gi,
      type: 'financial_keyword',
      confidence: 0.85,
    },
    {
      pattern: /\b(?:transfer|send|pay|payment|deposit|withdraw)\b/gi,
      type: 'transaction_keyword',
      confidence: 0.65,
    },
  ],
  hindi: [
    {
      pattern: /\b(?:तुरंत|जल्दी|अभी|समाप्त|सत्यापित|पुष्टि|निलंबित|ब्लॉक)\b/gi,
      type: 'urgency_keyword',
      confidence: 0.6,
      language: 'hindi',
    },
    {
      pattern: /\b(?:इनाम|विजेता|लॉटरी|पुरस्कार|कैशबैक|रिफंड|दावा|बधाई)\b/gi,
      type: 'fake_offer_keyword',
      confidence: 0.65,
      language: 'hindi',
    },
    {
      pattern: /\b(?:बैंक|खाता|कार्ड|क्रेडिट|डेबिट|एटीएम|पिन|ओटीपी|पासवर्ड)\b/gi,
      type: 'financial_keyword',
      confidence: 0.7,
      language: 'hindi',
    },
  ],
};

/**
 * Scam type classification patterns
 */
export const SCAM_TYPE_PATTERNS: Record<string, DetectionPattern[]> = {
  bank_fraud: [
    {
      pattern: /\b(?:bank|account|card|ATM|PIN|OTP|CVV|IFSC|branch)\b.*\b(?:verify|confirm|update|suspend|block|expire)\b/gi,
      type: 'bank_fraud_indicator',
      confidence: 0.9,
    },
    {
      pattern: /\b(?:KYC|know your customer|update.*details|verify.*account)\b/gi,
      type: 'bank_fraud_indicator',
      confidence: 0.85,
    },
  ],
  upi_fraud: [
    {
      pattern: /\b(?:UPI|paytm|phonepe|googlepay|bhim).*\b(?:refund|cashback|reward|payment|failed|pending)\b/gi,
      type: 'upi_fraud_indicator',
      confidence: 0.8,
    },
    {
      pattern: /\b(?:send|transfer).*(?:money|amount|payment).*(?:UPI|paytm|phonepe)/gi,
      type: 'upi_fraud_indicator',
      confidence: 0.75,
    },
  ],
  phishing: [
    {
      pattern: /\b(?:click|visit|open).*(?:link|url|website).*\b(?:verify|confirm|claim|login)\b/gi,
      type: 'phishing_indicator',
      confidence: 0.8,
    },
    {
      pattern: /\b(?:reset|change|update).*(?:password|credentials|login)\b/gi,
      type: 'phishing_indicator',
      confidence: 0.75,
    },
  ],
  fake_offer: [
    {
      pattern: /\b(?:congratulations|winner|won|prize|lottery|reward).*\b(?:claim|collect|receive)\b/gi,
      type: 'fake_offer_indicator',
      confidence: 0.85,
    },
    {
      pattern: /\b(?:free|discount|offer|deal).*\b(?:limited|expire|today|now)\b/gi,
      type: 'fake_offer_indicator',
      confidence: 0.7,
    },
  ],
};
