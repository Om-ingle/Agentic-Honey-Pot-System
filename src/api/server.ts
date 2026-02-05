/**
 * Express.js API Server for Agentic Honey-Pot System
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import { SystemConfiguration } from '../types';
import { createAuthMiddleware, createRateLimitMiddleware } from './middleware';
import { createConversationRouter } from './routes/conversation';
import { logger, LogCategory } from '../logging';
import { HealthMonitor } from '../monitoring';

export interface ServerOptions {
  port: number;
  config: SystemConfiguration;
  apiKeys?: string[];
  enableAuth?: boolean;
  enableRateLimit?: boolean;
  scamDetector?: any;
  conversationEngine?: any;
  sessionManager?: any;
  intelligenceExtractor?: any;
}

export class APIServer {
  private app: Express;
  private config: SystemConfiguration;
  private port: number;
  private apiKeys: string[];
  private enableAuth: boolean;
  private enableRateLimit: boolean;
  private healthMonitor: HealthMonitor;
  private scamDetector: any;
  private conversationEngine: any;
  private sessionManager: any;
  private intelligenceExtractor: any;

  constructor(options: ServerOptions) {
    this.app = express();
    this.config = options.config;
    this.port = options.port;
    this.apiKeys = options.apiKeys || [];
    this.enableAuth = options.enableAuth !== false; // Default to true
    this.enableRateLimit = options.enableRateLimit !== false; // Default to true
    this.healthMonitor = new HealthMonitor();
    this.scamDetector = options.scamDetector;
    this.conversationEngine = options.conversationEngine;
    this.sessionManager = options.sessionManager;
    this.intelligenceExtractor = options.intelligenceExtractor;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * Set up Express middleware
   */
  private setupMiddleware(): void {
    // Parse JSON request bodies
    this.app.use(express.json({ limit: '10mb' }));
    
    // Parse URL-encoded bodies
    this.app.use(express.urlencoded({ extended: true }));

    // CORS middleware
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, x-api-key');
      
      // Handle preflight requests
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
        return;
      }
      
      next();
    });

    // Security headers
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      res.header('X-Content-Type-Options', 'nosniff');
      res.header('X-Frame-Options', 'DENY');
      res.header('X-XSS-Protection', '1; mode=block');
      res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      next();
    });

    // Request logging middleware
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      const start = Date.now();
      const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      // Attach request ID to request object
      (req as any).requestId = requestId;
      
      res.on('finish', () => {
        const duration = Date.now() - start;
        const success = res.statusCode < 400;
        
        // Record metrics
        this.healthMonitor.recordRequest(duration, success, {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
        });
        this.healthMonitor.recordPerformance('api_request', duration);
        
        logger.logAPIRequest(req.method, req.path, res.statusCode, duration, {
          requestId,
          userAgent: req.get('user-agent'),
          contentLength: req.get('content-length'),
        });
      });
      next();
    });
  }

  /**
   * Set up API routes
   */
  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', async (req: Request, res: Response) => {
      try {
        const healthStatus = await this.healthMonitor.getHealthStatus();
        const statusCode = healthStatus.status === 'healthy' ? 200 : 
                          healthStatus.status === 'degraded' ? 200 : 503;
        
        res.status(statusCode).json(healthStatus);
      } catch (error) {
        logger.error('Health check failed', {
          category: LogCategory.SYSTEM,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        
        res.status(503).json({
          status: 'unhealthy',
          timestamp: Date.now(),
          error: 'Health check failed',
        });
      }
    });

    // Metrics endpoint
    this.app.get('/metrics', async (req: Request, res: Response) => {
      try {
        const metrics = this.healthMonitor.getSystemMetrics();
        res.json({
          timestamp: Date.now(),
          uptime: this.healthMonitor.getUptime(),
          metrics,
        });
      } catch (error) {
        logger.error('Metrics retrieval failed', {
          category: LogCategory.SYSTEM,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        
        res.status(500).json({
          error: 'Failed to retrieve metrics',
        });
      }
    });

    // API info endpoint
    this.app.get('/api/info', (req: Request, res: Response) => {
      res.json({
        name: 'Agentic Honey-Pot System',
        version: '1.0.0',
        endpoints: ['/api/conversation', '/health', '/metrics'],
      });
    });

    // Authentication middleware for protected routes
    const authMiddleware = createAuthMiddleware({
      apiKeys: this.apiKeys,
      enabled: this.enableAuth,
    });

    // Rate limiting middleware
    const rateLimitMiddleware = createRateLimitMiddleware({
      windowMs: this.config.api.rateLimits['windowMs'] || 60000, // 1 minute default
      maxRequests: this.config.api.rateLimits['maxRequests'] || 100,
      enabled: this.enableRateLimit,
    });

    // Conversation endpoint with authentication and rate limiting
    const conversationRouter = createConversationRouter({
      scamDetector: this.scamDetector,
      conversationEngine: this.conversationEngine,
      sessionManager: this.sessionManager,
      intelligenceExtractor: this.intelligenceExtractor,
    });

    this.app.use('/api/conversation', authMiddleware, rateLimitMiddleware, conversationRouter);
  }

  /**
   * Update components after initialization
   */
  public setComponents(components: {
    scamDetector?: any;
    conversationEngine?: any;
    sessionManager?: any;
    intelligenceExtractor?: any;
  }): void {
    if (components.scamDetector) this.scamDetector = components.scamDetector;
    if (components.conversationEngine) this.conversationEngine = components.conversationEngine;
    if (components.sessionManager) this.sessionManager = components.sessionManager;
    if (components.intelligenceExtractor) this.intelligenceExtractor = components.intelligenceExtractor;
  }

  /**
   * Set up error handling middleware
   */
  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({
        status: 'error',
        error: 'Not Found',
        message: `Cannot ${req.method} ${req.path}`,
      });
    });

    // Global error handler
    this.app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      const requestId = (req as any).requestId || 'unknown';
      
      logger.error('Server error', {
        category: LogCategory.API,
        requestId,
        error: err.message,
        stack: err.stack,
        method: req.method,
        path: req.path,
      });
      
      res.status(500).json({
        status: 'error',
        error: 'Internal Server Error',
        message: process.env['NODE_ENV'] === 'development' ? err.message : 'An unexpected error occurred',
        requestId,
      });
    });
  }

  /**
   * Get the health monitor instance
   */
  public getHealthMonitor(): HealthMonitor {
    return this.healthMonitor;
  }

  /**
   * Get the Express app instance
   */
  public getApp(): Express {
    return this.app;
  }

  /**
   * Start the server
   */
  public start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.port, () => {
        logger.info('API Server started', {
          category: LogCategory.SYSTEM,
          port: this.port,
          authEnabled: this.enableAuth,
          rateLimitEnabled: this.enableRateLimit,
        });
        resolve();
      });
    });
  }
}
