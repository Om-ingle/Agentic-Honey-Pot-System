/**
 * Unified Resilience Manager
 * Integrates circuit breaker, queue management, and fallback strategies
 */

import { CircuitBreaker, CircuitState } from './circuit-breaker';
import { RequestQueue, QueueStats } from './request-queue';
import { FallbackManager, FallbackStrategy } from './fallback-manager';

export interface ResilienceConfig {
  enableCircuitBreaker: boolean;
  enableQueueing: boolean;
  enableFallback: boolean;
  circuitBreaker?: {
    failureThreshold?: number;
    successThreshold?: number;
    timeout?: number;
    monitoringPeriod?: number;
  };
  queue?: {
    maxSize?: number;
    maxConcurrent?: number;
    defaultTimeout?: number;
    defaultMaxRetries?: number;
  };
}

export interface ResilienceStats {
  circuitBreaker?: {
    state: CircuitState;
    failures: number;
    successes: number;
    totalCalls: number;
  };
  queue?: QueueStats;
  fallback?: {
    lastSuccessfulStrategy?: string;
    strategiesCount: number;
  };
}

export class ResilienceManager<T> {
  private circuitBreaker?: CircuitBreaker;
  private queue?: RequestQueue<() => Promise<T>>;
  private fallbackManager?: FallbackManager<T>;
  private config: ResilienceConfig;
  private serviceName: string;

  constructor(serviceName: string, config: ResilienceConfig) {
    this.serviceName = serviceName;
    this.config = config;

    // Initialize circuit breaker
    if (config.enableCircuitBreaker) {
      this.circuitBreaker = new CircuitBreaker(serviceName, config.circuitBreaker);
    }

    // Initialize queue
    if (config.enableQueueing) {
      this.queue = new RequestQueue(config.queue);
    }

    // Initialize fallback manager
    if (config.enableFallback) {
      this.fallbackManager = new FallbackManager<T>();
    }
  }

  /**
   * Execute function with full resilience protection
   */
  async execute(
    fn: () => Promise<T>,
    options: {
      priority?: number;
      timeout?: number;
      maxRetries?: number;
      fallbackStrategies?: FallbackStrategy<T>[];
    } = {}
  ): Promise<T> {
    // Register fallback strategies if provided
    if (this.fallbackManager && options.fallbackStrategies) {
      options.fallbackStrategies.forEach(strategy => {
        this.fallbackManager!.registerStrategy(strategy);
      });
    }

    // Create execution function with circuit breaker
    const executeWithCircuitBreaker = async (): Promise<T> => {
      if (this.circuitBreaker) {
        return this.circuitBreaker.execute(fn);
      }
      return fn();
    };

    // Execute with queue if enabled
    const executeWithQueue = async (): Promise<T> => {
      if (this.queue) {
        return this.queue.enqueue(
          executeWithCircuitBreaker,
          async (execFn) => execFn(),
          {
            priority: options.priority,
            timeout: options.timeout,
            maxRetries: options.maxRetries
          }
        );
      }
      return executeWithCircuitBreaker();
    };

    // Execute with fallback if enabled
    if (this.fallbackManager) {
      const result = await this.fallbackManager.executeWithFallback(
        executeWithQueue,
        this.serviceName
      );

      if (!result.success) {
        throw result.error || new Error('All resilience strategies failed');
      }

      return result.data!;
    }

    // Execute without fallback
    return executeWithQueue();
  }

  /**
   * Get resilience statistics
   */
  getStats(): ResilienceStats {
    const stats: ResilienceStats = {};

    if (this.circuitBreaker) {
      const cbStats = this.circuitBreaker.getStats();
      stats.circuitBreaker = {
        state: cbStats.state,
        failures: cbStats.failures,
        successes: cbStats.successes,
        totalCalls: cbStats.totalCalls
      };
    }

    if (this.queue) {
      stats.queue = this.queue.getStats();
    }

    if (this.fallbackManager) {
      stats.fallback = {
        lastSuccessfulStrategy: this.fallbackManager.getLastSuccessfulStrategy(),
        strategiesCount: this.fallbackManager.getStrategies().length
      };
    }

    return stats;
  }

  /**
   * Get circuit breaker instance
   */
  getCircuitBreaker(): CircuitBreaker | undefined {
    return this.circuitBreaker;
  }

  /**
   * Get queue instance
   */
  getQueue(): RequestQueue<() => Promise<T>> | undefined {
    return this.queue;
  }

  /**
   * Get fallback manager instance
   */
  getFallbackManager(): FallbackManager<T> | undefined {
    return this.fallbackManager;
  }

  /**
   * Check if service is healthy
   */
  isHealthy(): boolean {
    if (this.circuitBreaker) {
      const state = this.circuitBreaker.getState();
      if (state === CircuitState.OPEN) {
        return false;
      }
    }

    if (this.queue) {
      if (this.queue.isFull()) {
        return false;
      }
    }

    return true;
  }

  /**
   * Graceful shutdown
   */
  async shutdown(timeout: number = 30000): Promise<void> {
    if (this.queue) {
      await this.queue.shutdown(timeout);
    }

    if (this.fallbackManager) {
      this.fallbackManager.clearStrategies();
    }
  }
}
