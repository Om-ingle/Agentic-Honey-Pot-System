/**
 * Resilience Module Exports
 * Provides circuit breaker, queue management, and fallback mechanisms
 */

export { CircuitBreaker, CircuitState } from './circuit-breaker';
export type { CircuitBreakerConfig, CircuitBreakerStats } from './circuit-breaker';

export { RequestQueue } from './request-queue';
export type { QueuedRequest, QueueConfig, QueueStats } from './request-queue';

export {
  FallbackManager,
  createCacheFallback,
  createDefaultFallback,
  createTemplateFallback,
  createRetryFallback
} from './fallback-manager';
export type { FallbackStrategy, FallbackResult } from './fallback-manager';

export { ResilienceManager } from './resilience-manager';
export type { ResilienceConfig, ResilienceStats } from './resilience-manager';
