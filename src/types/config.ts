/**
 * Configuration types for the system
 */

import { PersonaProfile } from './core';

// Validation and Feedback Types
export interface ValidationRule {
  field: string;
  type: 'required' | 'format' | 'range' | 'custom';
  rule: string | RegExp | ((value: unknown) => boolean);
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface DetectionFeedback {
  messageId: string;
  actualScamType: string | null;
  confidence: number;
  feedback: 'correct' | 'incorrect' | 'partial';
}

export interface DetectionThresholds {
  scamThreshold: number;
  confidenceThreshold: number;
  riskScoreThreshold: number;
}

// System Configuration
export interface SystemConfiguration {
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

// Deep partial type for configuration updates
export type PartialSystemConfiguration = {
  detection?: Partial<SystemConfiguration['detection']>;
  conversation?: Partial<SystemConfiguration['conversation']>;
  intelligence?: Partial<SystemConfiguration['intelligence']>;
  api?: {
    rateLimits?: Record<string, number>;
    timeouts?: Record<string, number>;
    authenticationMethods?: string[];
  };
};

// Environment Configuration
export interface EnvironmentConfig {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  API_KEY: string;
  LOG_LEVEL: 'error' | 'warn' | 'info' | 'debug';
  GUVI_ENDPOINT_URL?: string;
  LLM_API_KEY?: string;
  LLM_MODEL?: string;
}
