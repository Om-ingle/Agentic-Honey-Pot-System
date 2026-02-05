/**
 * Configuration module exports
 */

export { ConfigurationManager } from './manager';
export { validateSystemConfiguration } from './validation';

// Re-export configuration types
export type {
  SystemConfiguration,
  PartialSystemConfiguration,
  EnvironmentConfig,
  ValidationResult,
  ValidationRule,
  DetectionFeedback,
  DetectionThresholds,
} from '../types/config';