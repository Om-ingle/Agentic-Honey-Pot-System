/**
 * Authentication middleware for API requests
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../../logging';

export interface AuthConfig {
  apiKeys: string[];
  enabled: boolean;
}

/**
 * Create authentication middleware
 */
export function createAuthMiddleware(config: AuthConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Skip authentication if disabled (for testing)
    if (!config.enabled) {
      next();
      return;
    }

    const apiKey = req.header('x-api-key');
    const requestId = (req as any).requestId || 'unknown';

    if (!apiKey) {
      logger.logSecurityIncident({
        type: 'authentication_failure',
        severity: 'medium',
        details: 'Missing x-api-key header',
        metadata: {
          requestId,
          ipAddress: req.ip,
          path: req.path,
          method: req.method,
        },
      });

      res.status(401).json({
        status: 'error',
        error: 'Unauthorized',
        message: 'Missing x-api-key header',
      });
      return;
    }

    if (!config.apiKeys.includes(apiKey)) {
      logger.logSecurityIncident({
        type: 'authentication_failure',
        severity: 'high',
        details: 'Invalid API key provided',
        metadata: {
          requestId,
          ipAddress: req.ip,
          path: req.path,
          method: req.method,
          attemptedKey: apiKey.substring(0, 8) + '...',
        },
      });

      res.status(401).json({
        status: 'error',
        error: 'Unauthorized',
        message: 'Invalid API key',
      });
      return;
    }

    // Authentication successful - log audit trail
    logger.logAudit({
      action: 'api_authentication',
      actor: apiKey.substring(0, 8) + '...',
      resource: req.path,
      result: 'success',
      metadata: {
        requestId,
        method: req.method,
      },
    });

    next();
  };
}
