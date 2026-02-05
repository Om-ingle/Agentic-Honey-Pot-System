/**
 * Main types export file
 */

// Core types
export * from './core';
export * from './interfaces';
export * from './config';

// Validation functions
export * from '../validation';

// Re-export commonly used types for convenience
export type {
  Message,
  APIRequest,
  APIResponse,
  ScamDetectionResult,
  ExtractedIntelligence,
  IntelligenceReport,
  Session,
  PersonaProfile,
  ConversationContext,
  AgentResponse,
} from './core';

export type { SystemConfiguration } from './config';

export type {
  DetectionEngine,
  IntelligenceExtractor,
  ConversationEngine,
  SessionManager,
  ChannelHandler,
  EvaluationReporter,
} from './interfaces';

export type {
  ValidationResult,
  DetectionFeedback,
  DetectionThresholds,
  EnvironmentConfig,
} from './config';
