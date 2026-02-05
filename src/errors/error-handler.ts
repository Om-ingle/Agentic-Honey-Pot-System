/**
 * Centralized Error Handler
 * Provides error logging, recovery, and response formatting
 */

import { ApplicationError, ErrorCategory, ErrorSeverity } from './error-types';
import { logger, LogCategory } from '../logging';

export interface ErrorHandlerConfig {
  enableLogging: boolean;
  enableRecovery: boolean;
  logStackTrace: boolean;
  notifyOnCritical: boolean;
}

export interface ErrorResponse {
  error: string;
  message: string;
  category?: string;
  severity?: string;
  requestId?: string;
  timestamp: number;
  details?: Record<string, any>;
}

export interface RecoveryStrategy {
  canRecover: (error: Error) => boolean;
  recover: (error: Error) => Promise<any>;
}

export class ErrorHandler {
  private config: ErrorHandlerConfig;
  private recoveryStrategies: RecoveryStrategy[] = [];

  constructor(config: Partial<ErrorHandlerConfig> = {}) {
    this.config = {
      enableLogging: config.enableLogging !== false,
      enableRecovery: config.enableRecovery !== false,
      logStackTrace: config.logStackTrace !== false,
      notifyOnCritical: config.notifyOnCritical !== false
    };
  }

  /**
   * Handle error with logging and recovery
   */
  async handle(error: Error, context?: Record<string, any>): Promise<void> {
    // Log error
    if (this.config.enableLogging) {
      this.logError(error, context);
    }

    // Notify on critical errors
    if (this.config.notifyOnCritical && this.isCritical(error)) {
      await this.notifyCriticalError(error, context);
    }

    // Attempt recovery
    if (this.config.enableRecovery) {
      await this.attemptRecovery(error);
    }
  }

  /**
   * Log error with appropriate severity
   */
  private logError(error: Error, context?: Record<string, any>): void {
    const isAppError = error instanceof ApplicationError;
    const category = isAppError ? this.mapErrorCategory(error.category) : LogCategory.SYSTEM;
    const severity = isAppError ? error.severity : ErrorSeverity.HIGH;

    const logData: any = {
      category,
      error: error.message,
      errorType: error.name,
      ...context
    };

    if (isAppError) {
      logData['errorCategory'] = error.category;
      logData['severity'] = error.severity;
      logData['requestId'] = error.requestId;
      logData['sessionId'] = error.sessionId;
      logData['metadata'] = error.metadata;
    }

    if (this.config.logStackTrace && error.stack) {
      logData['stack'] = error.stack;
    }

    // Log based on severity
    switch (severity) {
      case ErrorSeverity.CRITICAL:
        logger.error(`Critical error: ${error.message}`, logData);
        break;
      case ErrorSeverity.HIGH:
        logger.error(error.message, logData);
        break;
      case ErrorSeverity.MEDIUM:
        logger.warn(error.message, logData);
        break;
      case ErrorSeverity.LOW:
        logger.info(error.message, logData);
        break;
    }
  }

  /**
   * Map error category to log category
   */
  private mapErrorCategory(errorCategory: ErrorCategory): LogCategory {
    const mapping: Record<ErrorCategory, LogCategory> = {
      [ErrorCategory.DETECTION]: LogCategory.DETECTION,
      [ErrorCategory.CONVERSATION]: LogCategory.CONVERSATION,
      [ErrorCategory.INTELLIGENCE]: LogCategory.INTELLIGENCE,
      [ErrorCategory.SESSION]: LogCategory.SYSTEM,
      [ErrorCategory.API]: LogCategory.API,
      [ErrorCategory.CONFIGURATION]: LogCategory.SYSTEM,
      [ErrorCategory.EXTERNAL_SERVICE]: LogCategory.SYSTEM,
      [ErrorCategory.VALIDATION]: LogCategory.API,
      [ErrorCategory.AUTHENTICATION]: LogCategory.SECURITY,
      [ErrorCategory.RATE_LIMIT]: LogCategory.API,
      [ErrorCategory.SYSTEM]: LogCategory.SYSTEM
    };

    return mapping[errorCategory] || LogCategory.SYSTEM;
  }

  /**
   * Check if error is critical
   */
  private isCritical(error: Error): boolean {
    if (error instanceof ApplicationError) {
      return error.severity === ErrorSeverity.CRITICAL;
    }
    return false;
  }

  /**
   * Notify about critical errors
   */
  private async notifyCriticalError(error: Error, context?: Record<string, any>): Promise<void> {
    // In production, this would send alerts to monitoring systems
    // For now, just log with special marker
    logger.error('CRITICAL ERROR ALERT', {
      category: LogCategory.SYSTEM,
      error: error.message,
      errorType: error.name,
      context,
      stack: error.stack
    });
  }

  /**
   * Attempt error recovery
   */
  private async attemptRecovery(error: Error): Promise<void> {
    for (const strategy of this.recoveryStrategies) {
      if (strategy.canRecover(error)) {
        try {
          await strategy.recover(error);
          logger.info('Error recovery successful', {
            category: LogCategory.SYSTEM,
            error: error.message
          });
          return;
        } catch (recoveryError) {
          logger.warn('Error recovery failed', {
            category: LogCategory.SYSTEM,
            originalError: error.message,
            recoveryError: recoveryError instanceof Error ? recoveryError.message : 'Unknown'
          });
        }
      }
    }
  }

  /**
   * Register recovery strategy
   */
  registerRecoveryStrategy(strategy: RecoveryStrategy): void {
    this.recoveryStrategies.push(strategy);
  }

  /**
   * Format error for API response
   */
  formatErrorResponse(error: Error, includeDetails: boolean = false): ErrorResponse {
    const isAppError = error instanceof ApplicationError;

    const response: ErrorResponse = {
      error: error.name,
      message: error.message,
      timestamp: Date.now()
    };

    if (isAppError) {
      response.category = error.category;
      response.severity = error.severity;
      if (error.requestId) {
        response.requestId = error.requestId;
      }

      if (includeDetails && error.metadata) {
        response.details = error.metadata;
      }
    }

    return response;
  }

  /**
   * Wrap async function with error handling
   */
  wrapAsync<T>(
    fn: (...args: any[]) => Promise<T>,
    context?: Record<string, any>
  ): (...args: any[]) => Promise<T> {
    return async (...args: any[]): Promise<T> => {
      try {
        return await fn(...args);
      } catch (error) {
        await this.handle(error as Error, context);
        throw error;
      }
    };
  }

  /**
   * Wrap sync function with error handling
   */
  wrapSync<T>(
    fn: (...args: any[]) => T,
    context?: Record<string, any>
  ): (...args: any[]) => T {
    return (...args: any[]): T => {
      try {
        return fn(...args);
      } catch (error) {
        // Handle synchronously for sync functions
        this.handle(error as Error, context).catch(console.error);
        throw error;
      }
    };
  }
}

/**
 * Global error handler instance
 */
export const globalErrorHandler = new ErrorHandler({
  enableLogging: true,
  enableRecovery: true,
  logStackTrace: true,
  notifyOnCritical: true
});

/**
 * Predefined recovery strategies
 */

/**
 * Session recovery strategy - recreate expired sessions
 */
export const sessionRecoveryStrategy: RecoveryStrategy = {
  canRecover: (error: Error) => {
    return error.name === 'SessionExpiredError' || error.name === 'SessionNotFoundError';
  },
  recover: async (error: Error) => {
    // In production, this would recreate the session
    logger.info('Attempting session recovery', {
      category: LogCategory.SYSTEM,
      error: error.message
    });
  }
};

/**
 * External service recovery strategy - retry with backoff
 */
export const externalServiceRecoveryStrategy: RecoveryStrategy = {
  canRecover: (error: Error) => {
    return error.name === 'ServiceTimeoutError' || error.name === 'ExternalServiceError';
  },
  recover: async (error: Error) => {
    // Wait before allowing retry
    await new Promise(resolve => setTimeout(resolve, 1000));
    logger.info('External service recovery attempted', {
      category: LogCategory.SYSTEM,
      error: error.message
    });
  }
};

// Register default recovery strategies
globalErrorHandler.registerRecoveryStrategy(sessionRecoveryStrategy);
globalErrorHandler.registerRecoveryStrategy(externalServiceRecoveryStrategy);
