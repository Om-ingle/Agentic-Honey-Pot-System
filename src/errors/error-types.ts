/**
 * Custom Error Types for Agentic Honey-Pot System
 * Provides structured error handling across all components
 */

export enum ErrorCategory {
  DETECTION = 'detection',
  CONVERSATION = 'conversation',
  INTELLIGENCE = 'intelligence',
  SESSION = 'session',
  API = 'api',
  CONFIGURATION = 'configuration',
  EXTERNAL_SERVICE = 'external_service',
  VALIDATION = 'validation',
  AUTHENTICATION = 'authentication',
  RATE_LIMIT = 'rate_limit',
  SYSTEM = 'system'
}

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface ErrorContext {
  category: ErrorCategory;
  severity: ErrorSeverity;
  timestamp: number;
  requestId?: string;
  sessionId?: string;
  userId?: string;
  metadata?: Record<string, any>;
  stack?: string;
}

/**
 * Base application error
 */
export class ApplicationError extends Error {
  public readonly category: ErrorCategory;
  public readonly severity: ErrorSeverity;
  public readonly timestamp: number;
  public readonly requestId?: string;
  public readonly sessionId?: string;
  public readonly metadata?: Record<string, any>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    context: Partial<ErrorContext> & { category: ErrorCategory },
    isOperational: boolean = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.category = context.category;
    this.severity = context.severity || ErrorSeverity.MEDIUM;
    this.timestamp = context.timestamp || Date.now();
    if (context.requestId) this.requestId = context.requestId;
    if (context.sessionId) this.sessionId = context.sessionId;
    if (context.metadata) this.metadata = context.metadata;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }

  toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      category: this.category,
      severity: this.severity,
      timestamp: this.timestamp,
      requestId: this.requestId,
      sessionId: this.sessionId,
      metadata: this.metadata,
      stack: this.stack
    };
  }
}

/**
 * Detection Engine Errors
 */
export class DetectionError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(message, { ...context, category: ErrorCategory.DETECTION });
  }
}

export class ModelLoadError extends DetectionError {
  constructor(modelName: string, reason: string) {
    super(`Failed to load model '${modelName}': ${reason}`, {
      severity: ErrorSeverity.HIGH,
      metadata: { modelName, reason }
    });
  }
}

export class ClassificationError extends DetectionError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Classification failed: ${message}`, {
      ...context,
      severity: ErrorSeverity.MEDIUM
    });
  }
}

/**
 * Conversation Engine Errors
 */
export class ConversationError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(message, { ...context, category: ErrorCategory.CONVERSATION });
  }
}

export class LLMProviderError extends ConversationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`LLM Provider error: ${message}`, {
      ...context,
      severity: ErrorSeverity.HIGH
    });
  }
}

export class PersonaError extends ConversationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Persona error: ${message}`, {
      ...context,
      severity: ErrorSeverity.MEDIUM
    });
  }
}

export class ContentSafetyError extends ConversationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Content safety violation: ${message}`, {
      ...context,
      severity: ErrorSeverity.CRITICAL
    });
  }
}

/**
 * Intelligence Extraction Errors
 */
export class IntelligenceError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(message, { ...context, category: ErrorCategory.INTELLIGENCE });
  }
}

export class ExtractionError extends IntelligenceError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Extraction failed: ${message}`, {
      ...context,
      severity: ErrorSeverity.MEDIUM
    });
  }
}

export class ValidationError extends IntelligenceError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Validation failed: ${message}`, {
      ...context,
      severity: ErrorSeverity.LOW
    });
  }
}

/**
 * Session Management Errors
 */
export class SessionError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(message, { ...context, category: ErrorCategory.SESSION });
  }
}

export class SessionNotFoundError extends SessionError {
  constructor(sessionId: string) {
    super(`Session not found: ${sessionId}`, {
      severity: ErrorSeverity.MEDIUM,
      sessionId,
      metadata: { sessionId }
    });
  }
}

export class SessionExpiredError extends SessionError {
  constructor(sessionId: string) {
    super(`Session expired: ${sessionId}`, {
      severity: ErrorSeverity.LOW,
      sessionId,
      metadata: { sessionId }
    });
  }
}

/**
 * API Errors
 */
export class APIError extends ApplicationError {
  public readonly statusCode: number;

  constructor(
    message: string,
    statusCode: number,
    context: Partial<ErrorContext> = {}
  ) {
    super(message, { ...context, category: ErrorCategory.API });
    this.statusCode = statusCode;
  }
}

export class AuthenticationError extends APIError {
  constructor(message: string = 'Authentication failed', context: Partial<ErrorContext> = {}) {
    super(message, 401, {
      ...context,
      severity: ErrorSeverity.HIGH
    });
  }
}

export class RateLimitError extends APIError {
  constructor(message: string = 'Rate limit exceeded', context: Partial<ErrorContext> = {}) {
    super(message, 429, {
      ...context,
      severity: ErrorSeverity.MEDIUM
    });
  }
}

export class RequestValidationError extends APIError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Request validation failed: ${message}`, 400, {
      ...context,
      severity: ErrorSeverity.LOW
    });
  }
}

/**
 * External Service Errors
 */
export class ExternalServiceError extends ApplicationError {
  public readonly serviceName: string;
  public readonly statusCode?: number;

  constructor(
    serviceName: string,
    message: string,
    statusCode?: number,
    context: Partial<ErrorContext> = {}
  ) {
    super(`External service '${serviceName}' error: ${message}`, {
      ...context,
      category: ErrorCategory.EXTERNAL_SERVICE,
      metadata: { ...context.metadata, serviceName, statusCode }
    });
    this.serviceName = serviceName;
    if (statusCode !== undefined) this.statusCode = statusCode;
  }
}

export class ServiceTimeoutError extends ExternalServiceError {
  constructor(serviceName: string, timeout: number) {
    super(serviceName, `Request timeout after ${timeout}ms`, undefined, {
      severity: ErrorSeverity.HIGH,
      metadata: { timeout }
    });
  }
}

export class ServiceUnavailableError extends ExternalServiceError {
  constructor(serviceName: string, reason: string) {
    super(serviceName, `Service unavailable: ${reason}`, 503, {
      severity: ErrorSeverity.CRITICAL
    });
  }
}

/**
 * Configuration Errors
 */
export class ConfigurationError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`Configuration error: ${message}`, {
      ...context,
      category: ErrorCategory.CONFIGURATION,
      severity: ErrorSeverity.CRITICAL
    }, false); // Not operational - requires manual intervention
  }
}

/**
 * System Errors
 */
export class SystemError extends ApplicationError {
  constructor(message: string, context: Partial<ErrorContext> = {}) {
    super(`System error: ${message}`, {
      ...context,
      category: ErrorCategory.SYSTEM,
      severity: ErrorSeverity.CRITICAL
    }, false); // Not operational
  }
}
