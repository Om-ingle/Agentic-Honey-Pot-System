/**
 * Core interfaces for system components
 */

import {
  ScamDetectionResult,
  ExtractedIntelligence,
  IntelligenceReport,
  ConversationContext,
  PersonaProfile,
  AgentResponse,
  Session,
  SessionInitData,
  SessionUpdates,
  PersonaUpdates,
} from './core';

import {
  ValidationResult,
  DetectionFeedback,
  DetectionThresholds,
} from './config';

// Detection Engine Interface
export interface DetectionEngine {
  analyzeMessage(text: string, language: string): Promise<ScamDetectionResult>;
  updateModel(feedback: DetectionFeedback): void;
  getThresholds(): DetectionThresholds;
}

// Intelligence Extraction Interface
export interface IntelligenceExtractor {
  extractFromMessage(message: string): Promise<ExtractedIntelligence>;
  validateIntelligence(data: ExtractedIntelligence): ValidationResult;
  generateReport(sessionId: string): IntelligenceReport;
}

// Conversation Engine Interface
export interface ConversationEngine {
  generateResponse(
    message: string,
    context: ConversationContext,
    persona: PersonaProfile
  ): Promise<AgentResponse>;
  updatePersona(sessionId: string, updates: PersonaUpdates): void;
  shouldDisengage(context: ConversationContext): boolean;
}

// Session Manager Interface
export interface SessionManager {
  createSession(initialData: SessionInitData): Session;
  getSession(sessionId: string): Session | null;
  updateSession(sessionId: string, updates: SessionUpdates): void;
  archiveSession(sessionId: string): void;
  cleanupExpiredSessions(): void;
}

// Channel Handler Interface
export interface ChannelHandler {
  processMessage(message: string, channel: string): Promise<string>;
  formatResponse(response: string, channel: string): string;
  validateChannel(channel: string): boolean;
  extractMetadata(message: string, channel: string): Record<string, unknown>;
}

// Evaluation Reporter Interface
export interface EvaluationReporter {
  submitReport(report: IntelligenceReport): Promise<boolean>;
  formatForEvaluation(report: IntelligenceReport): Record<string, unknown>;
  retryFailedReports(): Promise<void>;
  getReportStatus(sessionId: string): string;
}
