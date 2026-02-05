/**
 * Configuration validation functions
 */

import { SystemConfiguration, ValidationResult } from '../types/config';

/**
 * Validates SystemConfiguration object
 */
export function validateSystemConfiguration(config: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config || typeof config !== 'object') {
    errors.push('System configuration must be an object');
    return { isValid: false, errors, warnings };
  }

  const cfg = config as Record<string, unknown>;

  // Validate detection configuration
  if (cfg['detection'] !== undefined) {
    if (typeof cfg['detection'] !== 'object' || cfg['detection'] === null) {
      errors.push('Detection configuration must be an object');
    } else {
      const detectionValidation = validateDetectionConfig(cfg['detection']);
      errors.push(...detectionValidation.errors);
      warnings.push(...detectionValidation.warnings);
    }
  }

  // Validate conversation configuration
  if (cfg['conversation'] !== undefined) {
    if (typeof cfg['conversation'] !== 'object' || cfg['conversation'] === null) {
      errors.push('Conversation configuration must be an object');
    } else {
      const conversationValidation = validateConversationConfig(cfg['conversation']);
      errors.push(...conversationValidation.errors);
      warnings.push(...conversationValidation.warnings);
    }
  }

  // Validate intelligence configuration
  if (cfg['intelligence'] !== undefined) {
    if (typeof cfg['intelligence'] !== 'object' || cfg['intelligence'] === null) {
      errors.push('Intelligence configuration must be an object');
    } else {
      const intelligenceValidation = validateIntelligenceConfig(cfg['intelligence']);
      errors.push(...intelligenceValidation.errors);
      warnings.push(...intelligenceValidation.warnings);
    }
  }

  // Validate API configuration
  if (cfg['api'] !== undefined) {
    if (typeof cfg['api'] !== 'object' || cfg['api'] === null) {
      errors.push('API configuration must be an object');
    } else {
      const apiValidation = validateApiConfig(cfg['api']);
      errors.push(...apiValidation.errors);
      warnings.push(...apiValidation.warnings);
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates detection configuration
 */
function validateDetectionConfig(config: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const detection = config as Record<string, unknown>;

  // Validate scamThreshold
  if (detection['scamThreshold'] !== undefined) {
    if (typeof detection['scamThreshold'] !== 'number' || 
        (detection['scamThreshold'] as number) < 0 || 
        (detection['scamThreshold'] as number) > 1) {
      errors.push('Detection scamThreshold must be a number between 0 and 1');
    }
  }

  // Validate confidenceThreshold
  if (detection['confidenceThreshold'] !== undefined) {
    if (typeof detection['confidenceThreshold'] !== 'number' || 
        (detection['confidenceThreshold'] as number) < 0 || 
        (detection['confidenceThreshold'] as number) > 1) {
      errors.push('Detection confidenceThreshold must be a number between 0 and 1');
    }
  }

  // Validate supportedLanguages
  if (detection['supportedLanguages'] !== undefined) {
    if (!Array.isArray(detection['supportedLanguages'])) {
      errors.push('Detection supportedLanguages must be an array');
    } else {
      const languages = detection['supportedLanguages'] as unknown[];
      if (!languages.every(lang => typeof lang === 'string')) {
        errors.push('All supported languages must be strings');
      }
      if (languages.length === 0) {
        warnings.push('No supported languages specified');
      }
    }
  }

  // Validate modelVersions
  if (detection['modelVersions'] !== undefined) {
    if (typeof detection['modelVersions'] !== 'object' || detection['modelVersions'] === null) {
      errors.push('Detection modelVersions must be an object');
    } else {
      const versions = detection['modelVersions'] as Record<string, unknown>;
      for (const [key, value] of Object.entries(versions)) {
        if (typeof value !== 'string') {
          errors.push(`Model version for ${key} must be a string`);
        }
      }
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates conversation configuration
 */
function validateConversationConfig(config: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const conversation = config as Record<string, unknown>;

  // Validate maxTurns
  if (conversation['maxTurns'] !== undefined) {
    if (typeof conversation['maxTurns'] !== 'number' || 
        (conversation['maxTurns'] as number) <= 0 || 
        !Number.isInteger(conversation['maxTurns'] as number)) {
      errors.push('Conversation maxTurns must be a positive integer');
    }
  }

  // Validate maxDuration
  if (conversation['maxDuration'] !== undefined) {
    if (typeof conversation['maxDuration'] !== 'number' || 
        (conversation['maxDuration'] as number) <= 0 || 
        !Number.isInteger(conversation['maxDuration'] as number)) {
      errors.push('Conversation maxDuration must be a positive integer');
    }
  }

  // Validate disengagementTriggers
  if (conversation['disengagementTriggers'] !== undefined) {
    if (!Array.isArray(conversation['disengagementTriggers'])) {
      errors.push('Conversation disengagementTriggers must be an array');
    } else {
      const triggers = conversation['disengagementTriggers'] as unknown[];
      if (!triggers.every(trigger => typeof trigger === 'string')) {
        errors.push('All disengagement triggers must be strings');
      }
    }
  }

  // Validate personaProfiles
  if (conversation['personaProfiles'] !== undefined) {
    if (!Array.isArray(conversation['personaProfiles'])) {
      errors.push('Conversation personaProfiles must be an array');
    }
    // Note: Individual persona validation would be done by the persona validation function
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates intelligence configuration
 */
function validateIntelligenceConfig(config: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const intelligence = config as Record<string, unknown>;

  // Validate extractionPatterns
  if (intelligence['extractionPatterns'] !== undefined) {
    if (typeof intelligence['extractionPatterns'] !== 'object' || intelligence['extractionPatterns'] === null) {
      errors.push('Intelligence extractionPatterns must be an object');
    } else {
      const patterns = intelligence['extractionPatterns'] as Record<string, unknown>;
      for (const [key, value] of Object.entries(patterns)) {
        if (typeof value !== 'string') {
          errors.push(`Extraction pattern for ${key} must be a string`);
        } else {
          // Validate regex pattern
          try {
            new RegExp(value as string);
          } catch (error) {
            errors.push(`Invalid regex pattern for ${key}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
      }
    }
  }

  // Validate validationRules
  if (intelligence['validationRules'] !== undefined) {
    if (!Array.isArray(intelligence['validationRules'])) {
      errors.push('Intelligence validationRules must be an array');
    }
    // Note: Individual validation rule validation would be done by the validation rule validation function
  }

  // Validate reportingThresholds
  if (intelligence['reportingThresholds'] !== undefined) {
    if (typeof intelligence['reportingThresholds'] !== 'object' || intelligence['reportingThresholds'] === null) {
      errors.push('Intelligence reportingThresholds must be an object');
    } else {
      const thresholds = intelligence['reportingThresholds'] as Record<string, unknown>;
      for (const [key, value] of Object.entries(thresholds)) {
        if (typeof value !== 'number') {
          errors.push(`Reporting threshold for ${key} must be a number`);
        } else if ((value as number) < 0) {
          errors.push(`Reporting threshold for ${key} must be non-negative`);
        }
      }
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validates API configuration
 */
function validateApiConfig(config: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const api = config as Record<string, unknown>;

  // Validate rateLimits
  if (api['rateLimits'] !== undefined) {
    if (typeof api['rateLimits'] !== 'object' || api['rateLimits'] === null) {
      errors.push('API rateLimits must be an object');
    } else {
      const limits = api['rateLimits'] as Record<string, unknown>;
      for (const [key, value] of Object.entries(limits)) {
        if (typeof value !== 'number' || 
            (value as number) <= 0 || 
            !Number.isInteger(value as number)) {
          errors.push(`Rate limit for ${key} must be a positive integer`);
        }
      }
    }
  }

  // Validate timeouts
  if (api['timeouts'] !== undefined) {
    if (typeof api['timeouts'] !== 'object' || api['timeouts'] === null) {
      errors.push('API timeouts must be an object');
    } else {
      const timeouts = api['timeouts'] as Record<string, unknown>;
      for (const [key, value] of Object.entries(timeouts)) {
        if (typeof value !== 'number' || 
            (value as number) <= 0 || 
            !Number.isInteger(value as number)) {
          errors.push(`Timeout for ${key} must be a positive integer`);
        }
      }
    }
  }

  // Validate authenticationMethods
  if (api['authenticationMethods'] !== undefined) {
    if (!Array.isArray(api['authenticationMethods'])) {
      errors.push('API authenticationMethods must be an array');
    } else {
      const methods = api['authenticationMethods'] as unknown[];
      if (!methods.every(method => typeof method === 'string')) {
        errors.push('All authentication methods must be strings');
      }
      if (methods.length === 0) {
        warnings.push('No authentication methods specified');
      }
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}