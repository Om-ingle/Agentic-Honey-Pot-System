/**
 * Fast-check generators for property-based testing
 * Custom generators for domain-specific data types
 */

import * as fc from 'fast-check';
import {
  Message,
  ScamType,
  PersonaProfile,
  ExtractedIntelligence,
  BankAccountInfo,
  UPIInfo,
  URLInfo,
  PhoneInfo,
} from '../types';

// Message generators
export const messageGenerator = fc.record({
  id: fc.uuid(),
  sessionId: fc.uuid(),
  sender: fc.constantFrom('user', 'agent'),
  text: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1600000000000, max: Date.now() }),
  metadata: fc.record({
    channel: fc.constantFrom('sms', 'whatsapp', 'email', 'chat'),
    language: fc.constantFrom('en', 'hi', 'ta', 'te'),
    processed: fc.boolean(),
    scamIndicators: fc.option(fc.array(fc.string(), { maxLength: 5 })),
  }),
}) as fc.Arbitrary<Message>;

// Scam type generator
export const scamTypeGenerator = fc.constantFrom(
  ...Object.values(ScamType)
) as fc.Arbitrary<ScamType>;

// Bank account generator
export const bankAccountGenerator = fc.record({
  accountNumber: fc
    .string({ minLength: 10, maxLength: 18 })
    .map(s => s.replace(/\D/g, '')),
  ifscCode: fc.option(fc.string({ minLength: 11, maxLength: 11 })),
  bankName: fc.option(fc.constantFrom('SBI', 'HDFC', 'ICICI', 'Axis', 'PNB')),
  confidence: fc.float({ min: 0, max: 1 }),
  context: fc.string({ minLength: 10, maxLength: 100 }),
  extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
}) as fc.Arbitrary<BankAccountInfo>;

// UPI ID generator
export const upiIdGenerator = fc.record({
  upiId: fc.string({ minLength: 5, maxLength: 50 }).map(s => `${s}@paytm`),
  provider: fc.option(fc.constantFrom('paytm', 'phonepe', 'googlepay', 'bhim')),
  confidence: fc.float({ min: 0, max: 1 }),
  context: fc.string({ minLength: 10, maxLength: 100 }),
  extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
}) as fc.Arbitrary<UPIInfo>;

// URL generator
export const urlGenerator = fc.record({
  url: fc.webUrl(),
  domain: fc.domain(),
  isPhishing: fc.boolean(),
  riskScore: fc.float({ min: 0, max: 1 }),
  context: fc.string({ minLength: 10, maxLength: 100 }),
  extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
}) as fc.Arbitrary<URLInfo>;

// Phone number generator
export const phoneGenerator = fc.record({
  number: fc
    .string({ minLength: 10, maxLength: 15 })
    .map(s => s.replace(/\D/g, '')),
  country: fc.constantFrom('IN', 'US', 'UK', 'AU'),
  isValid: fc.boolean(),
  confidence: fc.float({ min: 0, max: 1 }),
  context: fc.string({ minLength: 10, maxLength: 100 }),
  extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
}) as fc.Arbitrary<PhoneInfo>;

// Persona profile generator
export const personaGenerator = fc.record({
  name: fc.string({ minLength: 3, maxLength: 30 }),
  age: fc.integer({ min: 18, max: 80 }),
  background: fc.string({ minLength: 20, maxLength: 200 }),
  personality: fc.array(fc.string({ minLength: 5, maxLength: 20 }), {
    minLength: 1,
    maxLength: 5,
  }),
  vulnerabilities: fc.array(fc.string({ minLength: 5, maxLength: 30 }), {
    minLength: 1,
    maxLength: 3,
  }),
  responseStyle: fc.record({
    tone: fc.constantFrom('friendly', 'cautious', 'curious', 'trusting'),
    formality: fc.constantFrom('casual', 'formal', 'mixed'),
    verbosity: fc.constantFrom('concise', 'moderate', 'verbose'),
    emotionalRange: fc.array(fc.string({ minLength: 5, maxLength: 15 }), {
      maxLength: 3,
    }),
  }),
}) as fc.Arbitrary<PersonaProfile>;

// Intelligence data generator
export const intelligenceGenerator = fc.record({
  bankAccounts: fc.array(bankAccountGenerator, { maxLength: 5 }),
  upiIds: fc.array(upiIdGenerator, { maxLength: 5 }),
  phoneNumbers: fc.array(phoneGenerator, { maxLength: 5 }),
  urls: fc.array(urlGenerator, { maxLength: 5 }),
  keywords: fc.array(
    fc.record({
      keyword: fc.string({ minLength: 3, maxLength: 20 }),
      category: fc.constantFrom('financial', 'personal', 'threat', 'urgency'),
      confidence: fc.float({ min: 0, max: 1 }),
      context: fc.string({ minLength: 10, maxLength: 100 }),
      extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
    }),
    { maxLength: 10 }
  ),
  entities: fc.array(
    fc.record({
      entity: fc.string({ minLength: 3, maxLength: 30 }),
      type: fc.constantFrom('person', 'organization', 'location', 'financial'),
      confidence: fc.float({ min: 0, max: 1 }),
      context: fc.string({ minLength: 10, maxLength: 100 }),
      extractedAt: fc.integer({ min: 1600000000000, max: Date.now() }),
    }),
    { maxLength: 10 }
  ),
}) as fc.Arbitrary<ExtractedIntelligence>;

// Scam message generator (for testing detection)
export const scamMessageGenerator = fc.oneof(
  fc.constant(
    'Congratulations! You have won 1 lakh rupees. Send your bank details to claim.'
  ),
  fc.constant(
    'Your account will be blocked. Click this link immediately: http://fake-bank.com'
  ),
  fc.constant(
    'Send money to 9876543210@paytm urgently. Your family member is in trouble.'
  ),
  fc.constant(
    'Investment opportunity! Double your money in 30 days. Call 9876543210 now.'
  ),
  fc.constant(
    'KYC update required. Share your Aadhaar and PAN details immediately.'
  )
);

// Legitimate message generator
export const legitimateMessageGenerator = fc.oneof(
  fc.constant('Hello, how are you doing today?'),
  fc.constant('Can we schedule a meeting for next week?'),
  fc.constant('Thank you for your help with the project.'),
  fc.constant("The weather is nice today, isn't it?"),
  fc.constant('I hope you have a great weekend!')
);
