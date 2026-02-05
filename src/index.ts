/**
 * Main entry point for the Agentic Honey-Pot System
 */

// Load environment variables from .env file
import * as dotenv from 'dotenv';
dotenv.config();

import { SystemConfiguration, PartialSystemConfiguration } from './types';
import { ConfigurationManager } from './config';
import { HoneypotApplication, createApplication, setupGracefulShutdown } from './app';

/**
 * Initialize the system with configuration
 */
export function initializeSystem(
  config: PartialSystemConfiguration = {}
): SystemConfiguration {
  const configManager = new ConfigurationManager(config);
  
  // Load configuration from environment variables
  const envResult = configManager.loadFromEnvironment();
  if (!envResult.isValid) {
    console.warn('Environment configuration errors:', envResult.errors);
  }
  if (envResult.warnings.length > 0) {
    console.info('Environment configuration warnings:', envResult.warnings);
  }

  const finalConfig = configManager.getConfiguration();

  console.log('Agentic Honey-Pot System initialized with configuration:', {
    detectionThreshold: finalConfig.detection.scamThreshold,
    supportedLanguages: finalConfig.detection.supportedLanguages,
    maxConversationTurns: finalConfig.conversation.maxTurns,
  });

  return finalConfig;
}

/**
 * Create a configuration manager instance
 */
export function createConfigurationManager(
  initialConfig?: PartialSystemConfiguration
): ConfigurationManager {
  return new ConfigurationManager(initialConfig);
}

// Export application integration
export { HoneypotApplication, createApplication, setupGracefulShutdown };
export type { ApplicationConfig, ApplicationComponents } from './app';

// Export types and configuration utilities
export * from './types';
export * from './config';
export { SessionManager, InMemorySessionManager, ConversationHistoryManager } from './session';
export * from './detection';
export * from './validation';

// Main function for CLI usage
if (require.main === module) {
  (async () => {
    try {
      // Create and start application
      const app = await createApplication({
        port: parseInt(process.env['PORT'] || '3000', 10),
        geminiApiKey: process.env['GEMINI_API_KEY'] || '',
        evaluationEndpoint: process.env['EVALUATION_ENDPOINT'] || '',
        enableAuth: process.env['ENABLE_AUTH'] !== 'false',
        enableRateLimit: process.env['ENABLE_RATE_LIMIT'] !== 'false'
      });

      // Setup graceful shutdown
      setupGracefulShutdown(app);

      // Start the application
      await app.start();

      console.log('Agentic Honey-Pot System is running');
      console.log('Press Ctrl+C to stop');
    } catch (error) {
      console.error('Failed to start application:', error);
      process.exit(1);
    }
  })();
}
