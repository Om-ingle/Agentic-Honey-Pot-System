/**
 * Fallback Manager for Component Failures
 * Provides graceful degradation strategies
 */

export interface FallbackStrategy<T> {
  name: string;
  execute: () => Promise<T>;
  priority: number;
}

export interface FallbackResult<T> {
  success: boolean;
  data?: T;
  strategyUsed?: string;
  error?: Error;
  fallbackLevel: number;
}

export class FallbackManager<T> {
  private strategies: FallbackStrategy<T>[] = [];
  private lastSuccessfulStrategy?: string;

  /**
   * Register a fallback strategy
   */
  registerStrategy(strategy: FallbackStrategy<T>): void {
    this.strategies.push(strategy);
    // Sort by priority (higher priority first)
    this.strategies.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Execute with fallback strategies
   */
  async executeWithFallback(
    primaryFn: () => Promise<T>,
    primaryName: string = 'primary'
  ): Promise<FallbackResult<T>> {
    // Try primary function first
    try {
      const data = await primaryFn();
      this.lastSuccessfulStrategy = primaryName;
      return {
        success: true,
        data,
        strategyUsed: primaryName,
        fallbackLevel: 0
      };
    } catch (primaryError) {
      console.warn(`Primary strategy '${primaryName}' failed:`, primaryError);

      // Try fallback strategies in order of priority
      for (let i = 0; i < this.strategies.length; i++) {
        const strategy = this.strategies[i];
        try {
          const data = await strategy.execute();
          this.lastSuccessfulStrategy = strategy.name;
          
          console.log(`Fallback strategy '${strategy.name}' succeeded`);
          
          return {
            success: true,
            data,
            strategyUsed: strategy.name,
            fallbackLevel: i + 1
          };
        } catch (fallbackError) {
          console.warn(`Fallback strategy '${strategy.name}' failed:`, fallbackError);
          continue;
        }
      }

      // All strategies failed
      return {
        success: false,
        error: primaryError as Error,
        fallbackLevel: this.strategies.length + 1
      };
    }
  }

  /**
   * Get last successful strategy name
   */
  getLastSuccessfulStrategy(): string | undefined {
    return this.lastSuccessfulStrategy;
  }

  /**
   * Get registered strategies
   */
  getStrategies(): FallbackStrategy<T>[] {
    return [...this.strategies];
  }

  /**
   * Clear all strategies
   */
  clearStrategies(): void {
    this.strategies = [];
  }
}

/**
 * Predefined fallback strategies for common scenarios
 */

/**
 * Create a cached response fallback strategy
 */
export function createCacheFallback<T>(
  cache: Map<string, T>,
  cacheKey: string,
  priority: number = 10
): FallbackStrategy<T> {
  return {
    name: 'cache',
    priority,
    execute: async () => {
      const cached = cache.get(cacheKey);
      if (!cached) {
        throw new Error('No cached data available');
      }
      return cached;
    }
  };
}

/**
 * Create a default value fallback strategy
 */
export function createDefaultFallback<T>(
  defaultValue: T,
  priority: number = 5
): FallbackStrategy<T> {
  return {
    name: 'default',
    priority,
    execute: async () => defaultValue
  };
}

/**
 * Create a template-based response fallback (for conversation engine)
 */
export function createTemplateFallback(
  templates: string[],
  priority: number = 8
): FallbackStrategy<string> {
  return {
    name: 'template',
    priority,
    execute: async () => {
      if (templates.length === 0) {
        throw new Error('No templates available');
      }
      // Return random template
      const index = Math.floor(Math.random() * templates.length);
      return templates[index];
    }
  };
}

/**
 * Create a retry with delay fallback strategy
 */
export function createRetryFallback<T>(
  fn: () => Promise<T>,
  retries: number = 3,
  delay: number = 1000,
  priority: number = 15
): FallbackStrategy<T> {
  return {
    name: 'retry',
    priority,
    execute: async () => {
      let lastError: Error | undefined;
      
      for (let i = 0; i < retries; i++) {
        try {
          return await fn();
        } catch (error) {
          lastError = error as Error;
          if (i < retries - 1) {
            await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
          }
        }
      }
      
      throw lastError || new Error('Retry failed');
    }
  };
}
