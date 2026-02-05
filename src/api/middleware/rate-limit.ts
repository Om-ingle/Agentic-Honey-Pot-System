/**
 * Rate limiting middleware for API requests
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../../logging';

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  enabled: boolean;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

/**
 * Create rate limiting middleware
 */
export function createRateLimitMiddleware(config: RateLimitConfig) {
  const requestCounts = new Map<string, RateLimitEntry>();

  // Cleanup expired entries periodically
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of requestCounts.entries()) {
      if (entry.resetTime < now) {
        requestCounts.delete(key);
      }
    }
  }, config.windowMs);

  return (req: Request, res: Response, next: NextFunction): void => {
    // Skip rate limiting if disabled
    if (!config.enabled) {
      next();
      return;
    }

    // Use API key or IP address as identifier
    const identifier = req.header('x-api-key') || req.ip || 'unknown';
    const requestId = (req as any).requestId || 'unknown';
    const now = Date.now();

    let entry = requestCounts.get(identifier);

    // Initialize or reset entry if window expired
    if (!entry || entry.resetTime < now) {
      entry = {
        count: 0,
        resetTime: now + config.windowMs,
      };
      requestCounts.set(identifier, entry);
    }

    // Increment request count
    entry.count++;

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', config.maxRequests.toString());
    res.setHeader('X-RateLimit-Remaining', Math.max(0, config.maxRequests - entry.count).toString());
    res.setHeader('X-RateLimit-Reset', entry.resetTime.toString());

    // Check if rate limit exceeded
    if (entry.count > config.maxRequests) {
      const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfter.toString());
      
      logger.logSecurityIncident({
        type: 'rate_limit_exceeded',
        severity: 'medium',
        details: 'Client exceeded rate limit',
        metadata: {
          requestId,
          identifier: identifier.substring(0, 8) + '...',
          requestCount: entry.count,
          maxRequests: config.maxRequests,
          windowMs: config.windowMs,
          path: req.path,
          method: req.method,
        },
      });
      
      res.status(429).json({
        status: 'error',
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter,
      });
      return;
    }

    next();
  };
}
