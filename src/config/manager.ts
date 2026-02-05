/**
 * Configuration Management System
 * Handles loading configuration from environment variables, files, and hot updates
 */

import * as fs from 'fs';
import * as path from 'path';
import { SystemConfiguration, ValidationResult, PartialSystemConfiguration } from '../types/config';
import { validateSystemConfiguration } from './validation';

export class ConfigurationManager {
  private config: SystemConfiguration;
  private configFilePath?: string;
  private watchers: Map<string, boolean> = new Map();
  private updateCallbacks: Array<(config: SystemConfiguration) => void> = [];

  constructor(initialConfig?: PartialSystemConfiguration) {
    this.config = this.getDefaultConfiguration();
    
    if (initialConfig) {
      this.mergeConfiguration(initialConfig);
    }
  }

  /**
   * Get the default system configuration
   */
  private getDefaultConfiguration(): SystemConfiguration {
    return {
      detection: {
        scamThreshold: 0.5,
        confidenceThreshold: 0.5,
        supportedLanguages: ['en', 'hi', 'ta', 'te'],
        modelVersions: {
          scamDetector: '1.0.0',
          nlpProcessor: '1.0.0',
        },
      },
      conversation: {
        maxTurns: 50,
        maxDuration: 3600000, // 1 hour in milliseconds
        disengagementTriggers: ['goodbye', 'stop', 'end'],
        personaProfiles: [],
      },
      intelligence: {
        extractionPatterns: {
          bankAccount: '\\b\\d{9,18}\\b',
          upiId: '\\b[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\\b',
          phoneNumber: '\\b[6-9]\\d{9}\\b',
          url: 'https?:\\/\\/(www\\.)?[-a-zA-Z0-9@:%._\\+~#=]{1,256}\\.[a-zA-Z0-9()]{1,6}\\b([-a-zA-Z0-9()@:%_\\+.~#?&//=]*)',
        },
        validationRules: [],
        reportingThresholds: {
          minConfidence: 0.6,
          minDataPoints: 3,
        },
      },
      api: {
        rateLimits: {
          requestsPerMinute: 60,
          requestsPerHour: 1000,
        },
        timeouts: {
          requestTimeout: 30000,
          responseTimeout: 5000,
        },
        authenticationMethods: ['api-key'],
      },
    };
  }

  /**
   * Load configuration from environment variables
   */
  public loadFromEnvironment(): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const envConfig: PartialSystemConfiguration = {};

      // Detection configuration
      if (process.env['SCAM_THRESHOLD']) {
        const threshold = parseFloat(process.env['SCAM_THRESHOLD']);
        if (!isNaN(threshold) && threshold >= 0 && threshold <= 1) {
          if (!envConfig.detection) envConfig.detection = {};
          envConfig.detection.scamThreshold = threshold;
        } else {
          errors.push('SCAM_THRESHOLD must be a number between 0 and 1');
        }
      }

      if (process.env['CONFIDENCE_THRESHOLD']) {
        const threshold = parseFloat(process.env['CONFIDENCE_THRESHOLD']);
        if (!isNaN(threshold) && threshold >= 0 && threshold <= 1) {
          if (!envConfig.detection) envConfig.detection = {};
          envConfig.detection.confidenceThreshold = threshold;
        } else {
          errors.push('CONFIDENCE_THRESHOLD must be a number between 0 and 1');
        }
      }

      if (process.env['SUPPORTED_LANGUAGES']) {
        const languages = process.env['SUPPORTED_LANGUAGES'].split(',').map(lang => lang.trim());
        if (!envConfig.detection) envConfig.detection = {};
        envConfig.detection.supportedLanguages = languages;
      }

      // Conversation configuration
      if (process.env['MAX_CONVERSATION_TURNS']) {
        const maxTurns = parseInt(process.env['MAX_CONVERSATION_TURNS'], 10);
        if (!isNaN(maxTurns) && maxTurns > 0) {
          if (!envConfig.conversation) envConfig.conversation = {};
          envConfig.conversation.maxTurns = maxTurns;
        } else {
          errors.push('MAX_CONVERSATION_TURNS must be a positive integer');
        }
      }

      if (process.env['MAX_CONVERSATION_DURATION']) {
        const maxDuration = parseInt(process.env['MAX_CONVERSATION_DURATION'], 10);
        if (!isNaN(maxDuration) && maxDuration > 0) {
          if (!envConfig.conversation) envConfig.conversation = {};
          envConfig.conversation.maxDuration = maxDuration;
        } else {
          errors.push('MAX_CONVERSATION_DURATION must be a positive integer');
        }
      }

      // API configuration
      if (process.env['RATE_LIMIT_PER_MINUTE']) {
        const rateLimit = parseInt(process.env['RATE_LIMIT_PER_MINUTE'], 10);
        if (!isNaN(rateLimit) && rateLimit > 0) {
          if (!envConfig.api) envConfig.api = {};
          if (!envConfig.api.rateLimits) envConfig.api.rateLimits = {};
          envConfig.api.rateLimits['requestsPerMinute'] = rateLimit;
        } else {
          errors.push('RATE_LIMIT_PER_MINUTE must be a positive integer');
        }
      }

      if (process.env['REQUEST_TIMEOUT']) {
        const timeout = parseInt(process.env['REQUEST_TIMEOUT'], 10);
        if (!isNaN(timeout) && timeout > 0) {
          if (!envConfig.api) envConfig.api = {};
          if (!envConfig.api.timeouts) envConfig.api.timeouts = {};
          envConfig.api.timeouts['requestTimeout'] = timeout;
        } else {
          errors.push('REQUEST_TIMEOUT must be a positive integer');
        }
      }

      // Merge environment configuration
      if (Object.keys(envConfig).length > 0) {
        this.mergeConfiguration(envConfig);
        warnings.push(`Loaded ${Object.keys(envConfig).length} configuration sections from environment variables`);
      }

    } catch (error) {
      errors.push(`Failed to load environment configuration: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Load configuration from a JSON file
   */
  public async loadFromFile(filePath: string): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      if (!fs.existsSync(filePath)) {
        errors.push(`Configuration file not found: ${filePath}`);
        return { isValid: false, errors, warnings };
      }

      const fileContent = fs.readFileSync(filePath, 'utf8');
      const fileConfig = JSON.parse(fileContent) as Partial<SystemConfiguration>;

      // Validate the loaded configuration
      const validation = validateSystemConfiguration(fileConfig);
      if (!validation.isValid) {
        errors.push(...validation.errors);
        warnings.push(...validation.warnings);
      }

      if (errors.length === 0) {
        this.mergeConfiguration(fileConfig);
        this.configFilePath = filePath;
        warnings.push(`Configuration loaded from file: ${filePath}`);
      }

    } catch (error) {
      errors.push(`Failed to load configuration file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Save current configuration to a file
   */
  public async saveToFile(filePath: string): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const configJson = JSON.stringify(this.config, null, 2);
      
      // Ensure directory exists
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(filePath, configJson, 'utf8');
      warnings.push(`Configuration saved to file: ${filePath}`);

    } catch (error) {
      errors.push(`Failed to save configuration file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Enable hot configuration updates for non-critical parameters
   */
  public enableHotUpdates(filePath?: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const targetPath = filePath || this.configFilePath;
    if (!targetPath) {
      errors.push('No configuration file path specified for hot updates');
      return { isValid: false, errors, warnings };
    }

    try {
      // Stop existing watcher if any
      if (this.watchers.has(targetPath)) {
        fs.unwatchFile(targetPath);
        this.watchers.delete(targetPath);
      }

      // Create new file watcher
      fs.watchFile(targetPath, { interval: 1000 }, async (curr, prev) => {
        if (curr.mtime > prev.mtime) {
          warnings.push(`Configuration file changed, reloading: ${targetPath}`);
          const result = await this.loadFromFile(targetPath);
          
          if (result.isValid) {
            // Notify callbacks about configuration update
            this.updateCallbacks.forEach(callback => {
              try {
                callback(this.config);
              } catch (error) {
                console.error('Error in configuration update callback:', error);
              }
            });
            warnings.push('Hot configuration update applied successfully');
          } else {
            console.error('Failed to apply hot configuration update:', result.errors);
          }
        }
      });

      this.watchers.set(targetPath, true);
      warnings.push(`Hot configuration updates enabled for: ${targetPath}`);

    } catch (error) {
      errors.push(`Failed to enable hot updates: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Disable hot configuration updates
   */
  public disableHotUpdates(filePath?: string): void {
    if (filePath) {
      const isWatching = this.watchers.get(filePath);
      if (isWatching) {
        fs.unwatchFile(filePath);
        this.watchers.delete(filePath);
      }
    } else {
      // Close all watchers
      this.watchers.forEach((_, path) => fs.unwatchFile(path));
      this.watchers.clear();
    }
  }

  /**
   * Register a callback for configuration updates
   */
  public onConfigurationUpdate(callback: (config: SystemConfiguration) => void): void {
    this.updateCallbacks.push(callback);
  }

  /**
   * Remove a configuration update callback
   */
  public removeConfigurationUpdateCallback(callback: (config: SystemConfiguration) => void): void {
    const index = this.updateCallbacks.indexOf(callback);
    if (index > -1) {
      this.updateCallbacks.splice(index, 1);
    }
  }

  /**
   * Update specific configuration parameters
   */
  public updateConfiguration(updates: PartialSystemConfiguration): ValidationResult {
    const validation = validateSystemConfiguration(updates);
    
    if (validation.isValid) {
      this.mergeConfiguration(updates);
      
      // Notify callbacks
      this.updateCallbacks.forEach(callback => {
        try {
          callback(this.config);
        } catch (error) {
          console.error('Error in configuration update callback:', error);
        }
      });
    }

    return validation;
  }

  /**
   * Get current configuration
   */
  public getConfiguration(): SystemConfiguration {
    return { ...this.config }; // Return a copy to prevent external modifications
  }

  /**
   * Get a specific configuration section
   */
  public getConfigurationSection<K extends keyof SystemConfiguration>(section: K): SystemConfiguration[K] {
    return { ...this.config[section] }; // Return a copy
  }

  /**
   * Validate current configuration
   */
  public validateConfiguration(): ValidationResult {
    return validateSystemConfiguration(this.config);
  }

  /**
   * Reset configuration to defaults
   */
  public resetToDefaults(): void {
    this.config = this.getDefaultConfiguration();
    
    // Notify callbacks
    this.updateCallbacks.forEach(callback => {
      try {
        callback(this.config);
      } catch (error) {
        console.error('Error in configuration update callback:', error);
      }
    });
  }

  /**
   * Merge partial configuration with current configuration
   */
  private mergeConfiguration(updates: PartialSystemConfiguration): void {
    this.config = {
      ...this.config,
      ...updates,
      detection: { ...this.config.detection, ...updates.detection },
      conversation: { ...this.config.conversation, ...updates.conversation },
      intelligence: { ...this.config.intelligence, ...updates.intelligence },
      api: { ...this.config.api, ...updates.api },
    };
  }

  /**
   * Cleanup resources
   */
  public dispose(): void {
    this.disableHotUpdates();
    this.updateCallbacks.length = 0;
  }
}