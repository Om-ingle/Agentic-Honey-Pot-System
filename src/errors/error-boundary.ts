/**
 * Error Boundary for Component-Level Error Handling
 * Provides isolation and graceful degradation
 */

import { ApplicationError, ErrorSeverity } from './error-types';
import { globalErrorHandler } from './error-handler';

export interface ErrorBoundaryConfig {
  componentName: string;
  fallbackValue?: any;
  onError?: (error: Error) => void;
  rethrowCritical?: boolean;
}

export class ErrorBoundary {
  private config: ErrorBoundaryConfig;
  private errorCount: number = 0;
  private lastError?: Error;
  private lastErrorTime?: number;

  constructor(config: ErrorBoundaryConfig) {
    this.config = {
      rethrowCritical: true,
      ...config
    };
  }

  /**
   * Execute function within error boundary
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const result = await fn();
      this.resetErrorCount();
      return result;
    } catch (error) {
      return this.handleError(error as Error);
    }
  }

  /**
   * Execute sync function within error boundary
   */
  executeSync<T>(fn: () => T): T {
    try {
      const result = fn();
      this.resetErrorCount();
      return result;
    } catch (error) {
      return this.handleErrorSync(error as Error);
    }
  }

  /**
   * Handle error within boundary
   */
  private async handleError<T>(error: Error): Promise<T> {
    this.errorCount++;
    this.lastError = error;
    this.lastErrorTime = Date.now();

    // Log error with component context
    await globalErrorHandler.handle(error, {
      component: this.config.componentName,
      errorCount: this.errorCount
    });

    // Call custom error handler if provided
    if (this.config.onError) {
      try {
        this.config.onError(error);
      } catch (handlerError) {
        console.error('Error in custom error handler:', handlerError);
      }
    }

    // Rethrow critical errors if configured
    if (this.config.rethrowCritical && this.isCritical(error)) {
      throw error;
    }

    // Return fallback value if available
    if (this.config.fallbackValue !== undefined) {
      return this.config.fallbackValue;
    }

    // Rethrow if no fallback
    throw error;
  }

  /**
   * Handle error synchronously
   */
  private handleErrorSync<T>(error: Error): T {
    this.errorCount++;
    this.lastError = error;
    this.lastErrorTime = Date.now();

    // Log error asynchronously
    globalErrorHandler.handle(error, {
      component: this.config.componentName,
      errorCount: this.errorCount
    }).catch(console.error);

    // Call custom error handler if provided
    if (this.config.onError) {
      try {
        this.config.onError(error);
      } catch (handlerError) {
        console.error('Error in custom error handler:', handlerError);
      }
    }

    // Rethrow critical errors if configured
    if (this.config.rethrowCritical && this.isCritical(error)) {
      throw error;
    }

    // Return fallback value if available
    if (this.config.fallbackValue !== undefined) {
      return this.config.fallbackValue;
    }

    // Rethrow if no fallback
    throw error;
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
   * Reset error count after successful execution
   */
  private resetErrorCount(): void {
    if (this.errorCount > 0) {
      this.errorCount = 0;
      this.lastError = undefined;
      this.lastErrorTime = undefined;
    }
  }

  /**
   * Get error statistics
   */
  getStats(): {
    errorCount: number;
    lastError?: string;
    lastErrorTime?: number;
  } {
    return {
      errorCount: this.errorCount,
      lastError: this.lastError?.message,
      lastErrorTime: this.lastErrorTime
    };
  }

  /**
   * Check if component is in error state
   */
  isInErrorState(): boolean {
    return this.errorCount > 0;
  }

  /**
   * Get component name
   */
  getComponentName(): string {
    return this.config.componentName;
  }
}
