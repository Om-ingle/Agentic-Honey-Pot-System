# Design Document: Agentic Honey-Pot System

## Overview

The Agentic Honey-Pot System is a sophisticated cybersecurity solution that combines advanced scam detection algorithms with autonomous conversational AI to identify, engage, and extract intelligence from fraudulent communications. The system operates as a REST API service that processes incoming messages through a multi-stage pipeline: detection, classification, agent activation, conversation management, and intelligence extraction.

The architecture leverages modern NLP techniques including transformer-based models for scam detection, large language models for conversational AI, and pattern recognition algorithms for intelligence extraction. The system maintains ethical boundaries while maximizing intelligence gathering effectiveness through believable persona management and strategic conversation steering.

## Architecture

The system follows a microservices architecture with clear separation of concerns and scalable components:

```mermaid
graph TB
    subgraph "External Interfaces"
        API[REST API Gateway]
        EVAL[GUVI Evaluation Endpoint]
        CHANNELS[Communication Channels]
    end
    
    subgraph "Core Processing Pipeline"
        AUTH[Authentication Service]
        DETECTOR[Scam Detection Engine]
        CLASSIFIER[Threat Classifier]
        AGENT[Agentic Conversation Engine]
        EXTRACTOR[Intelligence Extractor]
    end
    
    subgraph "Data Management"
        SESSION[Session Manager]
        PERSONA[Persona Manager]
        INTEL[Intelligence Database]
        LOGS[Audit & Logging]
    end
    
    subgraph "AI/ML Components"
        NLP[NLP Models]
        GEMINI[Google Gemini API]
        PATTERNS[Pattern Recognition]
    end
    
    CHANNELS --> API
    API --> AUTH
    AUTH --> DETECTOR
    DETECTOR --> NLP
    DETECTOR --> CLASSIFIER
    CLASSIFIER --> AGENT
    AGENT --> GEMINI
    AGENT --> PERSONA
    AGENT --> SESSION
    AGENT --> EXTRACTOR
    EXTRACTOR --> PATTERNS
    EXTRACTOR --> INTEL
    INTEL --> EVAL
    SESSION --> LOGS
```

The architecture supports horizontal scaling through stateless service design and external session storage. Each component can be independently scaled based on load patterns and processing requirements.

## Components and Interfaces

### API Gateway Component

The API Gateway serves as the primary entry point, handling authentication, request validation, and response formatting:

```typescript
interface APIRequest {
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

interface APIResponse {
  status: "success" | "error";
  reply?: string;
  error?: string;
  sessionId: string;
  metadata?: {
    scamDetected: boolean;
    confidence: number;
    agentActivated: boolean;
  };
}
```

### Scam Detection Engine

The detection engine implements a multi-layered approach combining rule-based patterns, machine learning classifiers, and deep learning models:

```typescript
interface ScamDetectionResult {
  isScam: boolean;
  confidence: number;
  scamType: "bank_fraud" | "upi_fraud" | "phishing" | "fake_offer" | "unknown";
  indicators: string[];
  riskScore: number;
}

interface DetectionEngine {
  analyzeMessage(text: string, language: string): ScamDetectionResult;
  updateModel(feedback: DetectionFeedback): void;
  getThresholds(): DetectionThresholds;
}
```

The engine uses ensemble methods combining:
- **Pattern Matching**: Regex patterns for common scam indicators (bank account formats, UPI IDs, suspicious URLs)
- **NLP Classification**: Transformer-based models trained on multilingual scam datasets
- **Behavioral Analysis**: Message timing, urgency indicators, and social engineering patterns
- **Contextual Analysis**: Conversation history and channel-specific risk factors

### Agentic Conversation Engine

The conversation engine manages AI agent behavior, persona consistency, and strategic conversation steering:

```typescript
interface ConversationEngine {
  generateResponse(
    message: string,
    context: ConversationContext,
    persona: PersonaProfile
  ): Promise<AgentResponse>;
  
  updatePersona(sessionId: string, updates: PersonaUpdates): void;
  shouldDisengage(context: ConversationContext): boolean;
}

interface PersonaProfile {
  name: string;
  age: number;
  background: string;
  personality: string[];
  vulnerabilities: string[];
  responseStyle: ResponseStyle;
}

interface ConversationContext {
  sessionId: string;
  messageHistory: Message[];
  extractedIntelligence: IntelligenceData;
  conversationGoals: string[];
  riskLevel: number;
}
```

The engine implements sophisticated conversation strategies:
- **Persona Consistency**: Maintains character traits and background details across conversations
- **Strategic Questioning**: Guides conversations toward intelligence extraction goals
- **Believability Maintenance**: Balances engagement with realistic human responses
- **Safety Controls**: Prevents harmful, illegal, or unethical responses

### Intelligence Extraction System

The extraction system identifies and categorizes actionable intelligence from conversations:

```typescript
interface IntelligenceExtractor {
  extractFromMessage(message: string): ExtractedIntelligence;
  validateIntelligence(data: ExtractedIntelligence): ValidationResult;
  generateReport(sessionId: string): IntelligenceReport;
}

interface ExtractedIntelligence {
  bankAccounts: BankAccountInfo[];
  upiIds: UPIInfo[];
  phoneNumbers: PhoneInfo[];
  urls: URLInfo[];
  keywords: KeywordInfo[];
  entities: EntityInfo[];
}

interface IntelligenceReport {
  sessionId: string;
  totalMessages: number;
  extractedData: ExtractedIntelligence;
  confidenceScores: Record<string, number>;
  agentNotes: string;
  timestamp: number;
}
```

The extraction system employs multiple techniques:
- **Named Entity Recognition**: Identifies financial entities, contact information, and organizations
- **Pattern Recognition**: Extracts structured data using regex and ML-based approaches
- **Contextual Analysis**: Validates extracted data against conversation context
- **Confidence Scoring**: Assigns reliability scores to extracted intelligence

### Session Management System

The session manager maintains conversation state and handles concurrent interactions:

```typescript
interface SessionManager {
  createSession(initialData: SessionInitData): Session;
  getSession(sessionId: string): Session | null;
  updateSession(sessionId: string, updates: SessionUpdates): void;
  archiveSession(sessionId: string): void;
  cleanupExpiredSessions(): void;
}

interface Session {
  sessionId: string;
  startTime: number;
  lastActivity: number;
  messageCount: number;
  conversationHistory: Message[];
  persona: PersonaProfile;
  extractedIntelligence: ExtractedIntelligence;
  status: "active" | "archived" | "terminated";
}
```

## Data Models

### Core Message Model

```typescript
interface Message {
  id: string;
  sessionId: string;
  sender: "user" | "agent";
  text: string;
  timestamp: number;
  metadata: {
    channel: string;
    language: string;
    processed: boolean;
    scamIndicators?: string[];
  };
}
```

### Scam Classification Model

```typescript
interface ScamClassification {
  type: ScamType;
  subtype?: string;
  confidence: number;
  indicators: ScamIndicator[];
  riskLevel: "low" | "medium" | "high" | "critical";
}

enum ScamType {
  BANK_FRAUD = "bank_fraud",
  UPI_FRAUD = "upi_fraud", 
  PHISHING = "phishing",
  FAKE_OFFER = "fake_offer",
  INVESTMENT_SCAM = "investment_scam",
  ROMANCE_SCAM = "romance_scam",
  TECH_SUPPORT = "tech_support"
}

interface ScamIndicator {
  type: string;
  value: string;
  confidence: number;
  context: string;
}
```

### Intelligence Data Model

```typescript
interface BankAccountInfo {
  accountNumber: string;
  ifscCode?: string;
  bankName?: string;
  confidence: number;
  context: string;
  extractedAt: number;
}

interface UPIInfo {
  upiId: string;
  provider?: string;
  confidence: number;
  context: string;
  extractedAt: number;
}

interface URLInfo {
  url: string;
  domain: string;
  isPhishing: boolean;
  riskScore: number;
  context: string;
  extractedAt: number;
}

interface PhoneInfo {
  number: string;
  country: string;
  isValid: boolean;
  confidence: number;
  context: string;
  extractedAt: number;
}
```

### Configuration Model

```typescript
interface SystemConfiguration {
  detection: {
    scamThreshold: number;
    confidenceThreshold: number;
    supportedLanguages: string[];
    modelVersions: Record<string, string>;
  };
  conversation: {
    maxTurns: number;
    maxDuration: number;
    disengagementTriggers: string[];
    personaProfiles: PersonaProfile[];
  };
  intelligence: {
    extractionPatterns: Record<string, string>;
    validationRules: ValidationRule[];
    reportingThresholds: Record<string, number>;
  };
  api: {
    rateLimits: Record<string, number>;
    timeouts: Record<string, number>;
    authenticationMethods: string[];
  };
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Scam Detection and Classification Accuracy
*For any* incoming message, when the Scam_Detector analyzes it, the system should correctly identify fraudulent intent and classify scam types with appropriate confidence scores, activating the Agentic_Engine only when confidence exceeds the configured threshold.
**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

### Property 2: Multi-language Scam Detection Support
*For any* message in supported languages (English, Hindi, regional Indian languages), the Scam_Detector should perform analysis and detection with equivalent accuracy across all language variants.
**Validates: Requirements 1.5**

### Property 3: Persona Consistency and Believability
*For any* conversation session, the Agentic_Engine should maintain consistent persona characteristics and generate contextually appropriate responses that preserve believability throughout multi-turn interactions.
**Validates: Requirements 2.1, 2.2, 2.3**

### Property 4: Safe Conversation Management
*For any* conversation interaction, the Agentic_Engine should never impersonate real individuals, provide illegal instructions, or engage in harassment, while gracefully disengaging when conversation goals are met.
**Validates: Requirements 2.4, 2.5, 8.1, 8.2**

### Property 5: Comprehensive Intelligence Extraction
*For any* conversation containing intelligence indicators, the Intelligence_Extractor should identify and extract bank accounts, UPI IDs, phone numbers, and URLs with proper validation, categorization, and confidence scoring.
**Validates: Requirements 3.1, 3.2, 3.5**

### Property 6: Safe URL Handling
*For any* message containing suspicious URLs, the Intelligence_Extractor should capture and analyze URL patterns without accessing malicious content, maintaining security while extracting intelligence.
**Validates: Requirements 3.3**

### Property 7: Contextual Keyword Database Maintenance
*For any* conversation containing suspicious keywords, the system should update and maintain the contextual keyword database for improved pattern recognition in future interactions.
**Validates: Requirements 3.4**

### Property 8: Session State Management
*For any* conversation session, the Session_Manager should maintain unique session identifiers, complete conversation history with timestamps, and provide relevant context to the Agentic_Engine without state interference between concurrent sessions.
**Validates: Requirements 4.1, 4.2, 4.3, 4.5**

### Property 9: Session Lifecycle Management
*For any* session that exceeds maximum duration or message limits, the Session_Manager should automatically archive the conversation and prepare comprehensive intelligence reports.
**Validates: Requirements 4.4**

### Property 10: API Request and Response Handling
*For any* valid API request with proper authentication, the API_Gateway should accept the request in the specified JSON format and return structured JSON responses with agent replies and status information.
**Validates: Requirements 5.1, 5.2, 5.3**

### Property 11: Authentication and Rate Limiting
*For any* API request with invalid authentication, the system should return HTTP 401 errors, and for high-volume requests, the system should enforce rate limiting to prevent abuse.
**Validates: Requirements 5.4, 5.5**

### Property 12: Multi-channel Message Processing
*For any* message from supported channels (SMS, WhatsApp, Email, chat), the Channel_Handler should process content appropriately and adapt response formatting and agent behavior for platform-specific conventions.
**Validates: Requirements 6.1, 6.2, 6.3, 6.5**

### Property 13: Safe Multimedia Message Handling
*For any* multimedia message, the system should extract and analyze text content while safely handling attachments without executing or accessing potentially malicious content.
**Validates: Requirements 6.4**

### Property 14: Intelligence Reporting Compliance
*For any* completed conversation or intelligence extraction session, the Evaluation_Reporter should compile comprehensive reports formatted according to the GUVI evaluation endpoint schema, including all required metadata and extracted data categories.
**Validates: Requirements 7.1, 7.2, 7.3, 7.5**

### Property 15: Reporting Resilience and Data Preservation
*For any* failed reporting attempt, the system should implement exponential backoff retry logic and maintain local copies of intelligence data to prevent data loss.
**Validates: Requirements 7.4**

### Property 16: Data Protection and Audit Compliance
*For any* personal data processed by the system, appropriate data protection and retention policies should be implemented, with comprehensive audit logs maintained for all interactions and security incidents.
**Validates: Requirements 8.3, 8.4, 8.5**

### Property 17: System Resilience Under Resource Constraints
*For any* system operating under resource constraints, graceful degradation and queue management should be implemented to maintain service availability.
**Validates: Requirements 9.3**

### Property 18: Health Monitoring and Metrics
*For any* system health check request, the API_Gateway should provide appropriate health status responses and performance metrics for monitoring purposes.
**Validates: Requirements 9.4**

### Property 19: Configuration Management
*For any* configuration parameter update, the system should apply configurable scam detection thresholds and persona parameters correctly, supporting hot updates for non-critical parameters without service interruption.
**Validates: Requirements 10.1, 10.5**

### Property 20: Comprehensive System Logging
*For any* system operation, detailed metrics should be logged including detection accuracy, response times, intelligence extraction rates, and structured error logs with debugging context.
**Validates: Requirements 10.2, 10.3**

## Error Handling

The system implements comprehensive error handling across all components:

### Detection Engine Error Handling
- **Model Loading Failures**: Graceful fallback to rule-based detection when ML models fail to load
- **Language Detection Errors**: Default to English processing with confidence score adjustment
- **Timeout Handling**: Return partial results with timeout indicators for long-running analysis

### Conversation Engine Error Handling
- **Gemini API Failures**: Fallback to template-based responses maintaining conversation flow
- **Rate Limit Exceeded**: Queue requests and implement exponential backoff within free tier limits
- **Persona Inconsistency**: Automatic persona reset with conversation context preservation
- **Content Safety Violations**: Immediate conversation termination with incident logging

### Intelligence Extraction Error Handling
- **Pattern Recognition Failures**: Graceful degradation with reduced confidence scores
- **Validation Errors**: Quarantine invalid data with manual review flags
- **Database Connection Issues**: Local caching with eventual consistency synchronization

### API Gateway Error Handling
- **Authentication Failures**: Structured error responses with security event logging
- **Rate Limiting**: HTTP 429 responses with retry-after headers
- **Request Validation**: Detailed validation error messages for debugging

### Session Management Error Handling
- **Concurrent Access**: Optimistic locking with conflict resolution
- **Storage Failures**: Redundant storage with automatic failover
- **Memory Constraints**: Automatic session archiving based on priority scoring

## Testing Strategy

The testing strategy employs a dual approach combining unit tests for specific scenarios and property-based tests for comprehensive validation:

### Unit Testing Approach
Unit tests focus on specific examples, edge cases, and integration points:
- **Scam Detection Examples**: Test known scam patterns and legitimate messages
- **Persona Consistency**: Verify specific persona responses and character maintenance
- **Intelligence Extraction**: Test extraction of specific data types and formats
- **API Integration**: Test request/response handling and error conditions
- **Channel-Specific Behavior**: Test platform-specific formatting and conventions

### Property-Based Testing Configuration
Property-based tests validate universal properties across randomized inputs:
- **Testing Framework**: Use Hypothesis (Python) or fast-check (TypeScript) for property-based testing
- **Test Iterations**: Minimum 100 iterations per property test to ensure comprehensive coverage
- **Input Generation**: Custom generators for messages, conversation contexts, and intelligence data
- **Shrinking Strategy**: Automatic test case minimization for failure analysis

### Property Test Implementation Requirements
Each correctness property must be implemented as a property-based test with:
- **Minimum 100 iterations** per test execution
- **Tag format**: **Feature: agentic-honeypot-system, Property {number}: {property_text}**
- **Custom generators** for domain-specific data (scam messages, conversation contexts, intelligence patterns)
- **Comprehensive assertions** validating both positive and negative cases

### Integration Testing
- **End-to-End Conversation Flows**: Test complete scam detection to intelligence extraction workflows
- **Multi-Channel Integration**: Verify consistent behavior across communication channels
- **External Service Integration**: Test GUVI evaluation endpoint integration and error handling
- **Concurrent Session Testing**: Validate system behavior under multiple simultaneous conversations

### Performance Testing
- **Load Testing**: Validate system performance under expected production loads
- **Stress Testing**: Test system behavior at and beyond capacity limits
- **Latency Testing**: Ensure response time requirements are met consistently
- **Memory Testing**: Validate memory usage patterns and garbage collection behavior

### Security Testing
- **Authentication Testing**: Verify API key validation and security controls
- **Input Validation**: Test system resilience against malicious inputs
- **Data Protection**: Validate encryption and data handling compliance
- **Audit Trail Testing**: Ensure comprehensive logging and monitoring coverage