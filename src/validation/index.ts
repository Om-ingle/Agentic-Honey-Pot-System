/**
 * Validation functions for all data models
 */

import {
  Message,
  APIRequest,
  APIResponse,
  ScamClassification,
  ScamIndicator,
  ExtractedIntelligence,
  BankAccountInfo,
  UPIInfo,
  URLInfo,
  PhoneInfo,
  KeywordInfo,
  EntityInfo,
  IntelligenceReport,
  Session,
  SessionInitData,
  SessionUpdates,
  PersonaProfile,
  ResponseStyle,
  ConversationContext,
  AgentResponse,
  ScamType,
} from '../types/core';

import { ValidationResult } from '../types/config';

/**
 * Validates a Message object
 */
export function validateMessage(message: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!message || typeof message !== 'object') {
    errors.push('Message must be an object');
    return { isValid: false, errors, warnings };
  }

  const msg = message as Record<string, unknown>;

  // Required fields
  if (!msg['id'] || typeof msg['id'] !== 'string') {
    errors.push('Message id is required and must be a string');
  }
  if (!msg['sessionId'] || typeof msg['sessionId'] !== 'string') {
    errors.push('Message sessionId is required and must be a string');
  }
  if (!msg['sender'] || !['user', 'agent'].includes(msg['sender'] as string)) {
    errors.push('Message sender is required and must be "user" or "agent"');
  }
  if (!msg['text'] || typeof msg['text'] !== 'string') {
    errors.push('Message text is required and must be a string');
  }
  if (typeof msg['timestamp'] !== 'number' || (msg['timestamp'] as number) <= 0) {
    errors.push('Message timestamp is required and must be a positive number');
  }

  // Metadata validation
  if (!msg['metadata'] || typeof msg['metadata'] !== 'object') {
    errors.push('Message metadata is required and must be an object');
  } else {
    const metadata = msg['metadata'] as Record<string, unknown>;
    if (!metadata['channel'] || typeof metadata['channel'] !== 'string') {
      errors.push('Message metadata.channel is required and must be a string');
    }
    if (!metadata['language'] || typeof metadata['language'] !== 'string') {
      errors.push('Message metadata.language is required and must be a string');
    }
    if (typeof metadata['processed'] !== 'boolean') {
      errors.push('Message metadata.processed is required and must be a boolean');
    }
    if (metadata['scamIndicators'] && !Array.isArray(metadata['scamIndicators'])) {
      errors.push('Message metadata.scamIndicators must be an array if provided');
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates an APIRequest object
 */
export function validateAPIRequest(request: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!request || typeof request !== 'object') {
    errors.push('API request must be an object');
    return { isValid: false, errors, warnings };
  }

  const req = request as Record<string, unknown>;

  // Required fields
  if (!req['sessionId'] || typeof req['sessionId'] !== 'string') {
    errors.push('API request sessionId is required and must be a string');
  }

  // Message validation
  if (!req['message'] || typeof req['message'] !== 'object') {
    errors.push('API request message is required and must be an object');
  } else {
    const message = req['message'] as Record<string, unknown>;
    if (!message['sender'] || typeof message['sender'] !== 'string') {
      errors.push('API request message.sender is required and must be a string');
    }
    if (!message['text'] || typeof message['text'] !== 'string') {
      errors.push('API request message.text is required and must be a string');
    }
    if (typeof message['timestamp'] !== 'number' || (message['timestamp'] as number) <= 0) {
      errors.push('API request message.timestamp is required and must be a positive number');
    }
  }

  // Conversation history validation
  if (!Array.isArray(req['conversationHistory'])) {
    errors.push('API request conversationHistory is required and must be an array');
  } else {
    (req['conversationHistory'] as unknown[]).forEach((msg, index) => {
      const msgValidation = validateMessage(msg);
      if (!msgValidation.isValid) {
        errors.push(`Invalid message at conversationHistory[${index}]: ${msgValidation.errors.join(', ')}`);
      }
    });
  }

  // Metadata validation
  if (!req['metadata'] || typeof req['metadata'] !== 'object') {
    errors.push('API request metadata is required and must be an object');
  } else {
    const metadata = req['metadata'] as Record<string, unknown>;
    if (!metadata['channel'] || typeof metadata['channel'] !== 'string') {
      errors.push('API request metadata.channel is required and must be a string');
    }
    if (!metadata['language'] || typeof metadata['language'] !== 'string') {
      errors.push('API request metadata.language is required and must be a string');
    }
    if (!metadata['locale'] || typeof metadata['locale'] !== 'string') {
      errors.push('API request metadata.locale is required and must be a string');
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates an APIResponse object
 */
export function validateAPIResponse(response: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!response || typeof response !== 'object') {
    errors.push('API response must be an object');
    return { isValid: false, errors, warnings };
  }

  const res = response as Record<string, unknown>;

  // Required fields
  if (!res['status'] || !['success', 'error'].includes(res['status'] as string)) {
    errors.push('API response status is required and must be "success" or "error"');
  }
  if (!res['sessionId'] || typeof res['sessionId'] !== 'string') {
    errors.push('API response sessionId is required and must be a string');
  }

  // Conditional fields
  if (res['status'] === 'success' && (!res['reply'] || typeof res['reply'] !== 'string')) {
    warnings.push('API response reply should be provided for success responses');
  }
  if (res['status'] === 'error' && (!res['error'] || typeof res['error'] !== 'string')) {
    errors.push('API response error is required for error responses');
  }

  // Metadata validation
  if (res['metadata'] && typeof res['metadata'] === 'object') {
    const metadata = res['metadata'] as Record<string, unknown>;
    if (metadata['scamDetected'] !== undefined && typeof metadata['scamDetected'] !== 'boolean') {
      errors.push('API response metadata.scamDetected must be a boolean if provided');
    }
    if (metadata['confidence'] !== undefined && (typeof metadata['confidence'] !== 'number' || (metadata['confidence'] as number) < 0 || (metadata['confidence'] as number) > 1)) {
      errors.push('API response metadata.confidence must be a number between 0 and 1 if provided');
    }
    if (metadata['agentActivated'] !== undefined && typeof metadata['agentActivated'] !== 'boolean') {
      errors.push('API response metadata.agentActivated must be a boolean if provided');
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates a ScamClassification object
 */
export function validateScamClassification(classification: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!classification || typeof classification !== 'object') {
    errors.push('Scam classification must be an object');
    return { isValid: false, errors, warnings };
  }

  const cls = classification as Record<string, unknown>;

  // Required fields
  if (!cls['type'] || !Object.values(ScamType).includes(cls['type'] as ScamType)) {
    errors.push('Scam classification type is required and must be a valid ScamType');
  }
  if (typeof cls['confidence'] !== 'number' || (cls['confidence'] as number) < 0 || (cls['confidence'] as number) > 1) {
    errors.push('Scam classification confidence is required and must be a number between 0 and 1');
  }
  if (!Array.isArray(cls['indicators'])) {
    errors.push('Scam classification indicators is required and must be an array');
  } else {
    (cls['indicators'] as unknown[]).forEach((indicator, index) => {
      const indicatorValidation = validateScamIndicator(indicator);
      if (!indicatorValidation.isValid) {
        errors.push(`Invalid indicator at indicators[${index}]: ${indicatorValidation.errors.join(', ')}`);
      }
    });
  }
  if (!cls['riskLevel'] || !['low', 'medium', 'high', 'critical'].includes(cls['riskLevel'] as string)) {
    errors.push('Scam classification riskLevel is required and must be "low", "medium", "high", or "critical"');
  }

  // Optional fields
  if (cls['subtype'] !== undefined && typeof cls['subtype'] !== 'string') {
    errors.push('Scam classification subtype must be a string if provided');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates a ScamIndicator object
 */
export function validateScamIndicator(indicator: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!indicator || typeof indicator !== 'object') {
    errors.push('Scam indicator must be an object');
    return { isValid: false, errors, warnings };
  }

  const ind = indicator as Record<string, unknown>;

  // Required fields
  if (!ind['type'] || typeof ind['type'] !== 'string') {
    errors.push('Scam indicator type is required and must be a string');
  }
  if (!ind['value'] || typeof ind['value'] !== 'string') {
    errors.push('Scam indicator value is required and must be a string');
  }
  if (typeof ind['confidence'] !== 'number' || (ind['confidence'] as number) < 0 || (ind['confidence'] as number) > 1) {
    errors.push('Scam indicator confidence is required and must be a number between 0 and 1');
  }
  if (!ind['context'] || typeof ind['context'] !== 'string') {
    errors.push('Scam indicator context is required and must be a string');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates ExtractedIntelligence object
 */
export function validateExtractedIntelligence(intelligence: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!intelligence || typeof intelligence !== 'object') {
    errors.push('Extracted intelligence must be an object');
    return { isValid: false, errors, warnings };
  }

  const intel = intelligence as Record<string, unknown>;

  // All fields are arrays
  const arrayFields = ['bankAccounts', 'upiIds', 'phoneNumbers', 'urls', 'keywords', 'entities'];
  
  for (const field of arrayFields) {
    if (!Array.isArray(intel[field])) {
      errors.push(`Extracted intelligence ${field} is required and must be an array`);
    }
  }

  // Validate individual items
  if (Array.isArray(intel['bankAccounts'])) {
    (intel['bankAccounts'] as unknown[]).forEach((account, index) => {
      const validation = validateBankAccountInfo(account);
      if (!validation.isValid) {
        errors.push(`Invalid bank account at bankAccounts[${index}]: ${validation.errors.join(', ')}`);
      }
    });
  }

  if (Array.isArray(intel['upiIds'])) {
    (intel['upiIds'] as unknown[]).forEach((upi, index) => {
      const validation = validateUPIInfo(upi);
      if (!validation.isValid) {
        errors.push(`Invalid UPI info at upiIds[${index}]: ${validation.errors.join(', ')}`);
      }
    });
  }

  if (Array.isArray(intel['phoneNumbers'])) {
    (intel['phoneNumbers'] as unknown[]).forEach((phone, index) => {
      const validation = validatePhoneInfo(phone);
      if (!validation.isValid) {
        errors.push(`Invalid phone info at phoneNumbers[${index}]: ${validation.errors.join(', ')}`);
      }
    });
  }

  if (Array.isArray(intel['urls'])) {
    (intel['urls'] as unknown[]).forEach((url, index) => {
      const validation = validateURLInfo(url);
      if (!validation.isValid) {
        errors.push(`Invalid URL info at urls[${index}]: ${validation.errors.join(', ')}`);
      }
    });
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates BankAccountInfo object
 */
export function validateBankAccountInfo(account: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!account || typeof account !== 'object') {
    errors.push('Bank account info must be an object');
    return { isValid: false, errors, warnings };
  }

  const acc = account as Record<string, unknown>;

  // Required fields
  if (!acc['accountNumber'] || typeof acc['accountNumber'] !== 'string') {
    errors.push('Bank account accountNumber is required and must be a string');
  }
  if (typeof acc['confidence'] !== 'number' || (acc['confidence'] as number) < 0 || (acc['confidence'] as number) > 1) {
    errors.push('Bank account confidence is required and must be a number between 0 and 1');
  }
  if (!acc['context'] || typeof acc['context'] !== 'string') {
    errors.push('Bank account context is required and must be a string');
  }
  if (typeof acc['extractedAt'] !== 'number' || (acc['extractedAt'] as number) <= 0) {
    errors.push('Bank account extractedAt is required and must be a positive number');
  }

  // Optional fields
  if (acc['ifscCode'] !== undefined && typeof acc['ifscCode'] !== 'string') {
    errors.push('Bank account ifscCode must be a string if provided');
  }
  if (acc['bankName'] !== undefined && typeof acc['bankName'] !== 'string') {
    errors.push('Bank account bankName must be a string if provided');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates UPIInfo object
 */
export function validateUPIInfo(upi: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!upi || typeof upi !== 'object') {
    errors.push('UPI info must be an object');
    return { isValid: false, errors, warnings };
  }

  const upiData = upi as Record<string, unknown>;

  // Required fields
  if (!upiData['upiId'] || typeof upiData['upiId'] !== 'string') {
    errors.push('UPI upiId is required and must be a string');
  }
  if (typeof upiData['confidence'] !== 'number' || (upiData['confidence'] as number) < 0 || (upiData['confidence'] as number) > 1) {
    errors.push('UPI confidence is required and must be a number between 0 and 1');
  }
  if (!upiData['context'] || typeof upiData['context'] !== 'string') {
    errors.push('UPI context is required and must be a string');
  }
  if (typeof upiData['extractedAt'] !== 'number' || (upiData['extractedAt'] as number) <= 0) {
    errors.push('UPI extractedAt is required and must be a positive number');
  }

  // Optional fields
  if (upiData['provider'] !== undefined && typeof upiData['provider'] !== 'string') {
    errors.push('UPI provider must be a string if provided');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates URLInfo object
 */
export function validateURLInfo(url: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!url || typeof url !== 'object') {
    errors.push('URL info must be an object');
    return { isValid: false, errors, warnings };
  }

  const urlData = url as Record<string, unknown>;

  // Required fields
  if (!urlData['url'] || typeof urlData['url'] !== 'string') {
    errors.push('URL url is required and must be a string');
  }
  if (!urlData['domain'] || typeof urlData['domain'] !== 'string') {
    errors.push('URL domain is required and must be a string');
  }
  if (typeof urlData['isPhishing'] !== 'boolean') {
    errors.push('URL isPhishing is required and must be a boolean');
  }
  if (typeof urlData['riskScore'] !== 'number' || (urlData['riskScore'] as number) < 0 || (urlData['riskScore'] as number) > 1) {
    errors.push('URL riskScore is required and must be a number between 0 and 1');
  }
  if (!urlData['context'] || typeof urlData['context'] !== 'string') {
    errors.push('URL context is required and must be a string');
  }
  if (typeof urlData['extractedAt'] !== 'number' || (urlData['extractedAt'] as number) <= 0) {
    errors.push('URL extractedAt is required and must be a positive number');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates PhoneInfo object
 */
export function validatePhoneInfo(phone: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!phone || typeof phone !== 'object') {
    errors.push('Phone info must be an object');
    return { isValid: false, errors, warnings };
  }

  const phoneData = phone as Record<string, unknown>;

  // Required fields
  if (!phoneData['number'] || typeof phoneData['number'] !== 'string') {
    errors.push('Phone number is required and must be a string');
  }
  if (!phoneData['country'] || typeof phoneData['country'] !== 'string') {
    errors.push('Phone country is required and must be a string');
  }
  if (typeof phoneData['isValid'] !== 'boolean') {
    errors.push('Phone isValid is required and must be a boolean');
  }
  if (typeof phoneData['confidence'] !== 'number' || (phoneData['confidence'] as number) < 0 || (phoneData['confidence'] as number) > 1) {
    errors.push('Phone confidence is required and must be a number between 0 and 1');
  }
  if (!phoneData['context'] || typeof phoneData['context'] !== 'string') {
    errors.push('Phone context is required and must be a string');
  }
  if (typeof phoneData['extractedAt'] !== 'number' || (phoneData['extractedAt'] as number) <= 0) {
    errors.push('Phone extractedAt is required and must be a positive number');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates Session object
 */
export function validateSession(session: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!session || typeof session !== 'object') {
    errors.push('Session must be an object');
    return { isValid: false, errors, warnings };
  }

  const sess = session as Record<string, unknown>;

  // Required fields
  if (!sess['sessionId'] || typeof sess['sessionId'] !== 'string') {
    errors.push('Session sessionId is required and must be a string');
  }
  if (typeof sess['startTime'] !== 'number' || (sess['startTime'] as number) <= 0) {
    errors.push('Session startTime is required and must be a positive number');
  }
  if (typeof sess['lastActivity'] !== 'number' || (sess['lastActivity'] as number) <= 0) {
    errors.push('Session lastActivity is required and must be a positive number');
  }
  if (typeof sess['messageCount'] !== 'number' || (sess['messageCount'] as number) < 0) {
    errors.push('Session messageCount is required and must be a non-negative number');
  }
  if (!Array.isArray(sess['conversationHistory'])) {
    errors.push('Session conversationHistory is required and must be an array');
  }
  if (!sess['persona'] || typeof sess['persona'] !== 'object') {
    errors.push('Session persona is required and must be an object');
  } else {
    const personaValidation = validatePersonaProfile(sess['persona']);
    if (!personaValidation.isValid) {
      errors.push(`Invalid persona: ${personaValidation.errors.join(', ')}`);
    }
  }
  if (!sess['extractedIntelligence'] || typeof sess['extractedIntelligence'] !== 'object') {
    errors.push('Session extractedIntelligence is required and must be an object');
  } else {
    const intelValidation = validateExtractedIntelligence(sess['extractedIntelligence']);
    if (!intelValidation.isValid) {
      errors.push(`Invalid extracted intelligence: ${intelValidation.errors.join(', ')}`);
    }
  }
  if (!sess['status'] || !['active', 'archived', 'terminated'].includes(sess['status'] as string)) {
    errors.push('Session status is required and must be "active", "archived", or "terminated"');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates PersonaProfile object
 */
export function validatePersonaProfile(persona: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!persona || typeof persona !== 'object') {
    errors.push('Persona profile must be an object');
    return { isValid: false, errors, warnings };
  }

  const prof = persona as Record<string, unknown>;

  // Required fields
  if (!prof['name'] || typeof prof['name'] !== 'string') {
    errors.push('Persona name is required and must be a string');
  }
  if (typeof prof['age'] !== 'number' || (prof['age'] as number) <= 0 || (prof['age'] as number) > 150) {
    errors.push('Persona age is required and must be a number between 1 and 150');
  }
  if (!prof['background'] || typeof prof['background'] !== 'string') {
    errors.push('Persona background is required and must be a string');
  }
  if (!Array.isArray(prof['personality'])) {
    errors.push('Persona personality is required and must be an array');
  }
  if (!Array.isArray(prof['vulnerabilities'])) {
    errors.push('Persona vulnerabilities is required and must be an array');
  }
  if (!prof['responseStyle'] || typeof prof['responseStyle'] !== 'object') {
    errors.push('Persona responseStyle is required and must be an object');
  } else {
    const styleValidation = validateResponseStyle(prof['responseStyle']);
    if (!styleValidation.isValid) {
      errors.push(`Invalid response style: ${styleValidation.errors.join(', ')}`);
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates ResponseStyle object
 */
export function validateResponseStyle(style: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!style || typeof style !== 'object') {
    errors.push('Response style must be an object');
    return { isValid: false, errors, warnings };
  }

  const st = style as Record<string, unknown>;

  // Required fields
  if (!st['tone'] || typeof st['tone'] !== 'string') {
    errors.push('Response style tone is required and must be a string');
  }
  if (!st['formality'] || !['casual', 'formal', 'mixed'].includes(st['formality'] as string)) {
    errors.push('Response style formality is required and must be "casual", "formal", or "mixed"');
  }
  if (!st['verbosity'] || !['concise', 'moderate', 'verbose'].includes(st['verbosity'] as string)) {
    errors.push('Response style verbosity is required and must be "concise", "moderate", or "verbose"');
  }
  if (!Array.isArray(st['emotionalRange'])) {
    errors.push('Response style emotionalRange is required and must be an array');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates IntelligenceReport object
 */
export function validateIntelligenceReport(report: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!report || typeof report !== 'object') {
    errors.push('Intelligence report must be an object');
    return { isValid: false, errors, warnings };
  }

  const rep = report as Record<string, unknown>;

  // Required fields
  if (!rep['sessionId'] || typeof rep['sessionId'] !== 'string') {
    errors.push('Intelligence report sessionId is required and must be a string');
  }
  if (typeof rep['totalMessages'] !== 'number' || (rep['totalMessages'] as number) < 0) {
    errors.push('Intelligence report totalMessages is required and must be a non-negative number');
  }
  if (!rep['extractedData'] || typeof rep['extractedData'] !== 'object') {
    errors.push('Intelligence report extractedData is required and must be an object');
  } else {
    const dataValidation = validateExtractedIntelligence(rep['extractedData']);
    if (!dataValidation.isValid) {
      errors.push(`Invalid extracted data: ${dataValidation.errors.join(', ')}`);
    }
  }
  if (!rep['confidenceScores'] || typeof rep['confidenceScores'] !== 'object') {
    errors.push('Intelligence report confidenceScores is required and must be an object');
  }
  if (!rep['agentNotes'] || typeof rep['agentNotes'] !== 'string') {
    errors.push('Intelligence report agentNotes is required and must be a string');
  }
  if (typeof rep['timestamp'] !== 'number' || (rep['timestamp'] as number) <= 0) {
    errors.push('Intelligence report timestamp is required and must be a positive number');
  }

  return { isValid: errors.length === 0, errors, warnings };
}