/**
 * Core data types for the Agentic Honey-Pot System
 */

// Message and Communication Types
export interface Message {
  id: string;
  sessionId: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: number;
  metadata: {
    channel: string;
    language: string;
    processed: boolean;
    scamIndicators?: string[];
  };
}

// API Request/Response Types
export interface APIRequest {
  sessionId: string;
  message: {
    sender: string;
    text: string;
    timestamp: number;
  };
  conversationHistory: Message[];
  metadata: {
    channel: string;
    language: string;
    locale: string;
  };
}

export interface APIResponse {
  status: 'success' | 'error';
  reply?: string;
  error?: string;
  sessionId: string;
  metadata?: {
    scamDetected: boolean;
    confidence: number;
    agentActivated: boolean;
  };
  metrics?: {
    probDuration: number; // Duration in ms
    turnCount: number;
  };
  intelligence?: ExtractedIntelligence;
}

// Scam Detection Types
export enum ScamType {
  BANK_FRAUD = 'bank_fraud',
  UPI_FRAUD = 'upi_fraud',
  PHISHING = 'phishing',
  FAKE_OFFER = 'fake_offer',
  INVESTMENT_SCAM = 'investment_scam',
  ROMANCE_SCAM = 'romance_scam',
  TECH_SUPPORT = 'tech_support',
}

export interface ScamIndicator {
  type: string;
  value: string;
  confidence: number;
  context: string;
}

export interface ScamClassification {
  type: ScamType;
  subtype?: string;
  confidence: number;
  indicators: ScamIndicator[];
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface ScamDetectionResult {
  isScam: boolean;
  confidence: number;
  scamType: ScamType | 'unknown';
  indicators: string[];
  riskScore: number;
}

// Intelligence Data Types
export interface BankAccountInfo {
  accountNumber: string;
  ifscCode?: string | undefined;
  bankName?: string | undefined;
  confidence: number;
  context: string;
  extractedAt: number;
}

export interface UPIInfo {
  upiId: string;
  provider?: string | undefined;
  confidence: number;
  context: string;
  extractedAt: number;
}

export interface URLInfo {
  url: string;
  domain: string;
  isPhishing: boolean;
  riskScore: number;
  context: string;
  extractedAt: number;
}

export interface PhoneInfo {
  number: string;
  country: string;
  isValid: boolean;
  confidence: number;
  context: string;
  extractedAt: number;
}

export interface KeywordInfo {
  keyword: string;
  category: string;
  confidence: number;
  context: string;
  extractedAt: number;
}

export interface EntityInfo {
  entity: string;
  type: string;
  confidence: number;
  context: string;
  extractedAt: number;
}

export interface ExtractedIntelligence {
  bankAccounts: BankAccountInfo[];
  upiIds: UPIInfo[];
  phoneNumbers: PhoneInfo[];
  urls: URLInfo[];
  keywords: KeywordInfo[];
  entities: EntityInfo[];
}

export interface IntelligenceReport {
  sessionId: string;
  totalMessages: number;
  extractedData: ExtractedIntelligence;
  confidenceScores: Record<string, number>;
  agentNotes: string;
  timestamp: number;
}

// Session Management Types
export interface Session {
  sessionId: string;
  startTime: number;
  lastActivity: number;
  messageCount: number;
  conversationHistory: Message[];
  persona: PersonaProfile;
  extractedIntelligence: ExtractedIntelligence;
  status: 'active' | 'archived' | 'terminated';
}

export interface SessionInitData {
  sessionId: string;
  initialMessage: Message;
  persona: PersonaProfile;
}

export interface SessionUpdates {
  lastActivity?: number;
  messageCount?: number;
  conversationHistory?: Message[];
  extractedIntelligence?: Partial<ExtractedIntelligence>;
  status?: Session['status'];
}

// Persona and Conversation Types
export interface ResponseStyle {
  tone: string;
  formality: 'casual' | 'formal' | 'mixed';
  verbosity: 'concise' | 'moderate' | 'verbose';
  emotionalRange: string[];
}

export interface PersonaProfile {
  name: string;
  age: number;
  background: string;
  personality: string[];
  vulnerabilities: string[];
  responseStyle: ResponseStyle;
}

export interface PersonaUpdates {
  background?: string;
  personality?: string[];
  vulnerabilities?: string[];
  responseStyle?: Partial<ResponseStyle>;
}

export interface ConversationContext {
  sessionId: string;
  messageHistory: Message[];
  extractedIntelligence: ExtractedIntelligence;
  conversationGoals: string[];
  riskLevel: number;
}

export interface AgentResponse {
  text: string;
  confidence: number;
  shouldContinue: boolean;
  extractedData?: Partial<ExtractedIntelligence>;
}
