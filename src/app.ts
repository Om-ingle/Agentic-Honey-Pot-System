/**
 * Main Application Integration
 * Wires all components together and manages application lifecycle
 */

import { SystemConfiguration } from './types';
import { ConfigurationManager } from './config';
import { EnsembleDetector } from './detection';
import { createConversationEngine, DEFAULT_LLM_CONFIG, DEFAULT_ENGINE_CONFIG, DEFAULT_STRATEGY_CONFIG, LLMProvider } from './conversation';
import { InMemorySessionManager } from './session';
import { IntelligenceExtractionEngine } from './intelligence';
import { GUVIEvaluationReporter } from './reporting';
import { APIServer } from './api/server';
import { logger, LogCategory } from './logging';
import { ConversationEngineImpl } from './conversation/conversation-engine';
import { ConversationOrchestrator } from './workflow';

export interface ApplicationComponents {
  scamDetector: EnsembleDetector;
  conversationEngine: ConversationEngineImpl;
  sessionManager: InMemorySessionManager;
  intelligenceExtractor: IntelligenceExtractionEngine;
  evaluationReporter: GUVIEvaluationReporter;
  apiServer: APIServer;
  workflowOrchestrator: ConversationOrchestrator;
}

export interface ApplicationConfig {
  systemConfig?: SystemConfiguration;
  port?: number;
  apiKeys?: string[];
  enableAuth?: boolean;
  enableRateLimit?: boolean;
  geminiApiKey?: string;
  evaluationEndpoint?: string;
}

/**
 * Main application class that manages component lifecycle
 */
export class HoneypotApplication {
  private components: ApplicationComponents | null = null;
  private config: SystemConfiguration;
  private isRunning = false;
  private shutdownHandlers: Array<() => Promise<void>> = [];

  constructor(appConfig: ApplicationConfig = {}) {
    // Initialize configuration
    const configManager = new ConfigurationManager(appConfig.systemConfig);

    // Load from environment if available
    const envResult = configManager.loadFromEnvironment();
    if (!envResult.isValid) {
      logger.warn('Environment configuration has errors', {
        category: LogCategory.SYSTEM,
        errors: envResult.errors
      });
    }

    this.config = configManager.getConfiguration();

    // Override with explicit config values
    if (appConfig.geminiApiKey) {
      process.env['GEMINI_API_KEY'] = appConfig.geminiApiKey;
    }
    if (appConfig.evaluationEndpoint) {
      process.env['EVALUATION_ENDPOINT'] = appConfig.evaluationEndpoint;
    }

    logger.info('Honeypot application initialized', {
      category: LogCategory.SYSTEM,
      config: {
        detectionThreshold: this.config.detection.scamThreshold,
        maxConversationTurns: this.config.conversation.maxTurns,
        supportedLanguages: this.config.detection.supportedLanguages
      }
    });
  }

  /**
   * Initialize all application components
   */
  async initialize(): Promise<ApplicationComponents> {
    logger.info('Initializing application components', {
      category: LogCategory.SYSTEM
    });

    try {
      // Initialize LLM Provider first (shared across components)
      const geminiApiKey = process.env['GEMINI_API_KEY'];
      if (!geminiApiKey) {
        logger.warn('GEMINI_API_KEY not set, AI features may not function properly', {
          category: LogCategory.SYSTEM
        });
      }

      const llmProvider = new LLMProvider({
        apiKey: geminiApiKey || 'dummy-key',
        model: 'gemini-2.5-flash-lite',
        baseUrl: 'https://generativelanguage.googleapis.com',
        rateLimit: {
          requestsPerMinute: 14,
          requestsPerDay: 1400,
          maxConcurrentRequests: 5
        },
        timeout: 45000,
        retryAttempts: 3,
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' }
        ]
      });

      // Initialize scam detection engine with LLM provider
      const scamDetector = new EnsembleDetector(
        llmProvider,
        { patternBased: 0.7, mlBased: 0.3 },
        {
          scamThreshold: this.config.detection.scamThreshold,
          confidenceThreshold: this.config.detection.confidenceThreshold,
          riskScoreThreshold: 0.5
        }
      );

      logger.info('Scam detector initialized', {
        category: LogCategory.DETECTION
      });

      // Initialize session manager
      const sessionManager = new InMemorySessionManager({
        maxSessions: 1000,
        sessionTimeout: this.config.conversation.maxDuration,
        maxMessagesPerSession: this.config.conversation.maxTurns * 2,
        cleanupInterval: 5 * 60 * 1000 // 5 minutes
      });

      logger.info('Session manager initialized', {
        category: LogCategory.SYSTEM
      });

      // Initialize intelligence extractor with LLM provider
      const intelligenceExtractor = new IntelligenceExtractionEngine(llmProvider);

      logger.info('Intelligence extractor initialized', {
        category: LogCategory.INTELLIGENCE
      });

      // Initialize conversation engine (using shared LLM provider)
      const conversationEngine = createConversationEngine({
        llmConfig: {} as any, // Config is already used in provider
        engineConfig: {
          ...DEFAULT_ENGINE_CONFIG,
          maxTurns: this.config.conversation.maxTurns,
          maxDuration: this.config.conversation.maxDuration,
          disengagementTriggers: this.config.conversation.disengagementTriggers
        },
        strategyConfig: DEFAULT_STRATEGY_CONFIG
      }, llmProvider);

      logger.info('Conversation engine initialized', {
        category: LogCategory.CONVERSATION
      });

      // Initialize evaluation reporter
      const evaluationEndpoint = process.env['EVALUATION_ENDPOINT'] || 'https://api.guvi.in/evaluation';
      const evaluationApiKey = process.env['EVALUATION_API_KEY'];
      const evaluationReporter = new GUVIEvaluationReporter({
        url: evaluationEndpoint,
        ...(evaluationApiKey && { apiKey: evaluationApiKey }),
        timeout: 30000,
        maxRetries: 3,
        retryDelay: 1000
      });

      logger.info('Evaluation reporter initialized', {
        category: LogCategory.SYSTEM,
        endpoint: evaluationEndpoint
      });

      // Initialize workflow orchestrator
      const workflowOrchestrator = new ConversationOrchestrator({
        scamDetector,
        conversationEngine,
        sessionManager,
        intelligenceExtractor,
        evaluationReporter
      });

      logger.info('Workflow orchestrator initialized', {
        category: LogCategory.SYSTEM
      });

      // Initialize API server
      const apiServer = new APIServer({
        port: 3000,
        config: this.config,
        apiKeys: [],
        enableAuth: false,
        enableRateLimit: true,
        scamDetector,
        conversationEngine,
        sessionManager,
        intelligenceExtractor
      });

      logger.info('API server initialized', {
        category: LogCategory.API
      });

      this.components = {
        scamDetector,
        conversationEngine,
        sessionManager,
        intelligenceExtractor,
        evaluationReporter,
        apiServer,
        workflowOrchestrator
      };

      // Register cleanup handlers
      this.registerCleanupHandlers();

      logger.info('All components initialized successfully', {
        category: LogCategory.SYSTEM
      });

      return this.components;
    } catch (error) {
      logger.error('Failed to initialize application components', {
        category: LogCategory.SYSTEM,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  /**
   * Start the application
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Application is already running', {
        category: LogCategory.SYSTEM
      });
      return;
    }

    if (!this.components) {
      await this.initialize();
    }

    logger.info('Starting application', {
      category: LogCategory.SYSTEM
    });

    try {
      // Start API server
      await this.components!.apiServer.start();

      // Start session cleanup interval
      this.startSessionCleanup();

      this.isRunning = true;

      logger.info('Application started successfully', {
        category: LogCategory.SYSTEM
      });
    } catch (error) {
      logger.error('Failed to start application', {
        category: LogCategory.SYSTEM,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Stop the application gracefully
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    logger.info('Stopping application', {
      category: LogCategory.SYSTEM
    });

    this.isRunning = false;

    // Execute all shutdown handlers
    for (const handler of this.shutdownHandlers) {
      try {
        await handler();
      } catch (error) {
        logger.error('Error during shutdown', {
          category: LogCategory.SYSTEM,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Application stopped', {
      category: LogCategory.SYSTEM
    });
  }

  /**
   * Get application components
   */
  getComponents(): ApplicationComponents {
    if (!this.components) {
      throw new Error('Application not initialized. Call initialize() first.');
    }
    return this.components;
  }

  /**
   * Get system configuration
   */
  getConfiguration(): SystemConfiguration {
    return this.config;
  }

  /**
   * Check if application is running
   */
  isApplicationRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Register cleanup handlers for graceful shutdown
   */
  private registerCleanupHandlers(): void {
    // Cleanup expired sessions
    this.shutdownHandlers.push(async () => {
      logger.info('Cleaning up sessions', {
        category: LogCategory.SYSTEM
      });
      this.components?.sessionManager.cleanupExpiredSessions();
    });

    // Cleanup intelligence database
    this.shutdownHandlers.push(async () => {
      logger.info('Cleaning up intelligence database', {
        category: LogCategory.INTELLIGENCE
      });
      this.components?.intelligenceExtractor.cleanupKeywordDatabase();
    });

    // Archive all active sessions
    this.shutdownHandlers.push(async () => {
      logger.info('Archiving active sessions', {
        category: LogCategory.SYSTEM
      });
      const activeSessionIds = this.components?.sessionManager.getActiveSessionIds() || [];
      for (const sessionId of activeSessionIds) {
        this.components?.sessionManager.archiveSession(sessionId);
      }
    });
  }

  /**
   * Start periodic session cleanup
   */
  private startSessionCleanup(): void {
    const cleanupInterval = 5 * 60 * 1000; // 5 minutes

    const cleanup = () => {
      if (!this.isRunning) return;

      try {
        this.components?.sessionManager.cleanupExpiredSessions();
        logger.debug('Session cleanup completed', {
          category: LogCategory.SYSTEM
        });
      } catch (error) {
        logger.error('Session cleanup failed', {
          category: LogCategory.SYSTEM,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }

      if (this.isRunning) {
        setTimeout(cleanup, cleanupInterval);
      }
    };

    setTimeout(cleanup, cleanupInterval);
  }
}

/**
 * Create and initialize application
 */
export async function createApplication(config: ApplicationConfig = {}): Promise<HoneypotApplication> {
  const app = new HoneypotApplication(config);
  await app.initialize();
  return app;
}

/**
 * Setup graceful shutdown handlers
 */
export function setupGracefulShutdown(app: HoneypotApplication): void {
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`, {
      category: LogCategory.SYSTEM
    });

    try {
      await app.stop();
      process.exit(0);
    } catch (error) {
      logger.error('Error during graceful shutdown', {
        category: LogCategory.SYSTEM,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Handle uncaught errors
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', {
      category: LogCategory.SYSTEM,
      error: error.message,
      stack: error.stack
    });
    shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', {
      category: LogCategory.SYSTEM,
      error: reason instanceof Error ? reason.message : String(reason)
    });
    shutdown('unhandledRejection');
  });
}
