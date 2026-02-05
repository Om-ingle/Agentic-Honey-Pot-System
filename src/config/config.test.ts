/**
 * Unit tests for configuration management system
 */

import * as fs from 'fs';
import * as path from 'path';
import { ConfigurationManager, validateSystemConfiguration, PartialSystemConfiguration } from './index';
import { SystemConfiguration } from '../types/config';

// Mock fs for testing
jest.mock('fs');
const mockFs = fs as jest.Mocked<typeof fs>;

describe('Configuration Management System', () => {
  let configManager: ConfigurationManager;
  const testConfigPath = './test-config.json';

  beforeEach(() => {
    configManager = new ConfigurationManager();
    jest.clearAllMocks();
  });

  afterEach(() => {
    configManager.dispose();
  });

  describe('ConfigurationManager', () => {
    test('should initialize with default configuration', () => {
      const config = configManager.getConfiguration();
      
      expect(config.detection.scamThreshold).toBe(0.7);
      expect(config.detection.supportedLanguages).toContain('en');
      expect(config.conversation.maxTurns).toBe(50);
      expect(config.api.rateLimits['requestsPerMinute']).toBe(60);
    });

    test('should merge initial configuration with defaults', () => {
      const customConfig: PartialSystemConfiguration = {
        detection: {
          scamThreshold: 0.9,
          confidenceThreshold: 0.85,
          supportedLanguages: ['en', 'hi'],
          modelVersions: { scamDetector: '2.0.0' },
        },
      };

      const manager = new ConfigurationManager(customConfig);
      const config = manager.getConfiguration();

      expect(config.detection.scamThreshold).toBe(0.9);
      expect(config.detection.confidenceThreshold).toBe(0.85);
      expect(config.detection.supportedLanguages).toEqual(['en', 'hi']);
      expect(config.detection.modelVersions['scamDetector']).toBe('2.0.0');

      // Should preserve other defaults
      expect(config.conversation.maxTurns).toBe(50);
      expect(config.api.rateLimits['requestsPerMinute']).toBe(60);
    });

    test('should load configuration from environment variables', () => {
      // Set environment variables
      process.env['SCAM_THRESHOLD'] = '0.8';
      process.env['CONFIDENCE_THRESHOLD'] = '0.9';
      process.env['SUPPORTED_LANGUAGES'] = 'en,hi,ta';
      process.env['MAX_CONVERSATION_TURNS'] = '100';
      process.env['RATE_LIMIT_PER_MINUTE'] = '120';

      const result = configManager.loadFromEnvironment();
      const config = configManager.getConfiguration();

      expect(result.isValid).toBe(true);
      expect(config.detection.scamThreshold).toBe(0.8);
      expect(config.detection.confidenceThreshold).toBe(0.9);
      expect(config.detection.supportedLanguages).toEqual(['en', 'hi', 'ta']);
      expect(config.conversation.maxTurns).toBe(100);
      expect(config.api.rateLimits['requestsPerMinute']).toBe(120);

      // Clean up
      delete process.env['SCAM_THRESHOLD'];
      delete process.env['CONFIDENCE_THRESHOLD'];
      delete process.env['SUPPORTED_LANGUAGES'];
      delete process.env['MAX_CONVERSATION_TURNS'];
      delete process.env['RATE_LIMIT_PER_MINUTE'];
    });

    test('should handle invalid environment variables', () => {
      process.env['SCAM_THRESHOLD'] = 'invalid';
      process.env['MAX_CONVERSATION_TURNS'] = '-1';

      const result = configManager.loadFromEnvironment();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('SCAM_THRESHOLD must be a number between 0 and 1');
      expect(result.errors).toContain('MAX_CONVERSATION_TURNS must be a positive integer');

      // Clean up
      delete process.env['SCAM_THRESHOLD'];
      delete process.env['MAX_CONVERSATION_TURNS'];
    });

    test('should load configuration from file', async () => {
      const testConfig = {
        detection: {
          scamThreshold: 0.85,
          supportedLanguages: ['en', 'hi'],
        },
        conversation: {
          maxTurns: 75,
        },
      };

      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(JSON.stringify(testConfig));

      const result = await configManager.loadFromFile(testConfigPath);
      const config = configManager.getConfiguration();

      expect(result.isValid).toBe(true);
      expect(config.detection.scamThreshold).toBe(0.85);
      expect(config.detection.supportedLanguages).toEqual(['en', 'hi']);
      expect(config.conversation.maxTurns).toBe(75);
    });

    test('should handle missing configuration file', async () => {
      mockFs.existsSync.mockReturnValue(false);

      const result = await configManager.loadFromFile(testConfigPath);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(`Configuration file not found: ${testConfigPath}`);
    });

    test('should save configuration to file', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.writeFileSync.mockImplementation(() => {});

      const result = await configManager.saveToFile(testConfigPath);

      expect(result.isValid).toBe(true);
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        testConfigPath,
        expect.stringContaining('"detection"'),
        'utf8'
      );
    });

    test('should update configuration', () => {
      const updates = {
        detection: {
          scamThreshold: 0.95,
        },
        api: {
          rateLimits: {
            requestsPerMinute: 200,
            requestsPerHour: 5000,
          },
        },
      };

      const result = configManager.updateConfiguration(updates);
      const config = configManager.getConfiguration();

      expect(result.isValid).toBe(true);
      expect(config.detection.scamThreshold).toBe(0.95);
      expect(config.api.rateLimits['requestsPerMinute']).toBe(200);
      expect(config.api.rateLimits['requestsPerHour']).toBe(5000);
    });

    test('should get configuration section', () => {
      const detectionConfig = configManager.getConfigurationSection('detection');
      
      expect(detectionConfig.scamThreshold).toBe(0.7);
      expect(detectionConfig.supportedLanguages).toContain('en');
      
      // Should return a copy, not reference
      detectionConfig.scamThreshold = 0.9;
      const originalConfig = configManager.getConfiguration();
      expect(originalConfig.detection.scamThreshold).toBe(0.7);
    });

    test('should reset to defaults', () => {
      // First modify configuration
      configManager.updateConfiguration({
        detection: { scamThreshold: 0.95 },
      });

      let config = configManager.getConfiguration();
      expect(config.detection.scamThreshold).toBe(0.95);

      // Reset to defaults
      configManager.resetToDefaults();
      config = configManager.getConfiguration();
      expect(config.detection.scamThreshold).toBe(0.7);
    });

    test('should handle configuration update callbacks', () => {
      const callback = jest.fn();
      configManager.onConfigurationUpdate(callback);

      const updates = {
        detection: { scamThreshold: 0.85 },
      };

      configManager.updateConfiguration(updates);

      expect(callback).toHaveBeenCalledWith(expect.objectContaining({
        detection: expect.objectContaining({
          scamThreshold: 0.85,
        }),
      }));

      // Remove callback
      configManager.removeConfigurationUpdateCallback(callback);
      configManager.updateConfiguration({ detection: { scamThreshold: 0.9 } });

      // Should not be called again
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  describe('Configuration Validation', () => {
    test('should validate correct system configuration', () => {
      const validConfig = {
        detection: {
          scamThreshold: 0.8,
          confidenceThreshold: 0.9,
          supportedLanguages: ['en', 'hi'],
          modelVersions: { scamDetector: '1.0.0' },
        },
        conversation: {
          maxTurns: 50,
          maxDuration: 3600000,
          disengagementTriggers: ['goodbye', 'stop'],
          personaProfiles: [],
        },
      };

      const result = validateSystemConfiguration(validConfig);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject invalid detection configuration', () => {
      const invalidConfig = {
        detection: {
          scamThreshold: 1.5, // Invalid: > 1
          confidenceThreshold: -0.1, // Invalid: < 0
          supportedLanguages: 'en,hi', // Invalid: not array
          modelVersions: {
            scamDetector: 123, // Invalid: not string
          },
        },
      };

      const result = validateSystemConfiguration(invalidConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Detection scamThreshold must be a number between 0 and 1');
      expect(result.errors).toContain('Detection confidenceThreshold must be a number between 0 and 1');
      expect(result.errors).toContain('Detection supportedLanguages must be an array');
      expect(result.errors).toContain('Model version for scamDetector must be a string');
    });

    test('should reject invalid conversation configuration', () => {
      const invalidConfig = {
        conversation: {
          maxTurns: -1, // Invalid: negative
          maxDuration: 0, // Invalid: zero
          disengagementTriggers: 'goodbye,stop', // Invalid: not array
        },
      };

      const result = validateSystemConfiguration(invalidConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Conversation maxTurns must be a positive integer');
      expect(result.errors).toContain('Conversation maxDuration must be a positive integer');
      expect(result.errors).toContain('Conversation disengagementTriggers must be an array');
    });

    test('should reject invalid intelligence configuration', () => {
      const invalidConfig = {
        intelligence: {
          extractionPatterns: {
            bankAccount: '[invalid regex', // Invalid regex
          },
          validationRules: 'not an array', // Invalid: not array
          reportingThresholds: {
            minConfidence: -0.1, // Invalid: negative
          },
        },
      };

      const result = validateSystemConfiguration(invalidConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('Invalid regex pattern for bankAccount'))).toBe(true);
      expect(result.errors).toContain('Intelligence validationRules must be an array');
      expect(result.errors).toContain('Reporting threshold for minConfidence must be non-negative');
    });

    test('should reject invalid API configuration', () => {
      const invalidConfig = {
        api: {
          rateLimits: {
            requestsPerMinute: -1, // Invalid: negative
            requestsPerHour: 0, // Invalid: zero
          },
          timeouts: {
            requestTimeout: 'invalid', // Invalid: not number
          },
          authenticationMethods: 'api-key', // Invalid: not array
        },
      };

      const result = validateSystemConfiguration(invalidConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Rate limit for requestsPerMinute must be a positive integer');
      expect(result.errors).toContain('Rate limit for requestsPerHour must be a positive integer');
      expect(result.errors).toContain('Timeout for requestTimeout must be a positive integer');
      expect(result.errors).toContain('API authenticationMethods must be an array');
    });
  });
});