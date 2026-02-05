/**
 * Comprehensive logging system using Winston
 */

import winston from 'winston';

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
}

export enum LogCategory {
  SYSTEM = 'system',
  API = 'api',
  DETECTION = 'detection',
  CONVERSATION = 'conversation',
  INTELLIGENCE = 'intelligence',
  SECURITY = 'security',
  AUDIT = 'audit',
  PERFORMANCE = 'performance',
}

export interface LogMetadata {
  category: LogCategory;
  sessionId?: string;
  userId?: string;
  requestId?: string;
  duration?: number;
  [key: string]: any;
}

export interface SecurityIncident {
  type: 'authentication_failure' | 'rate_limit_exceeded' | 'invalid_input' | 'suspicious_activity' | 'unauthorized_access';
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: string;
  metadata?: Record<string, any>;
}

export interface AuditLogEntry {
  action: string;
  actor: string;
  resource: string;
  result: 'success' | 'failure';
  details?: string;
  metadata?: Record<string, any>;
}

/**
 * Logger class providing structured logging capabilities
 */
export class Logger {
  private logger: winston.Logger;
  private static instance: Logger;

  constructor(options?: {
    level?: LogLevel;
    enableConsole?: boolean;
    enableFile?: boolean;
    logDirectory?: string;
  }) {
    const level = options?.level || LogLevel.INFO;
    const enableConsole = options?.enableConsole !== false;
    const enableFile = options?.enableFile !== false;
    const logDirectory = options?.logDirectory || 'logs';

    const transports: winston.transport[] = [];

    // Console transport with colorized output
    if (enableConsole) {
      transports.push(
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            winston.format.printf(({ timestamp, level, message, ...meta }) => {
              const metaStr = Object.keys(meta).length > 0 ? JSON.stringify(meta) : '';
              return `${timestamp} [${level}]: ${message} ${metaStr}`;
            })
          ),
        })
      );
    }

    // File transports for different log levels
    if (enableFile) {
      // Combined log file
      transports.push(
        new winston.transports.File({
          filename: `${logDirectory}/combined.log`,
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        })
      );

      // Error log file
      transports.push(
        new winston.transports.File({
          filename: `${logDirectory}/error.log`,
          level: 'error',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        })
      );

      // Audit log file
      transports.push(
        new winston.transports.File({
          filename: `${logDirectory}/audit.log`,
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        })
      );

      // Security incident log file
      transports.push(
        new winston.transports.File({
          filename: `${logDirectory}/security.log`,
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        })
      );
    }

    this.logger = winston.createLogger({
      level,
      transports,
      exitOnError: false,
    });
  }

  /**
   * Get singleton instance of Logger
   */
  public static getInstance(options?: {
    level?: LogLevel;
    enableConsole?: boolean;
    enableFile?: boolean;
    logDirectory?: string;
  }): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger(options);
    }
    return Logger.instance;
  }

  /**
   * Log an error message
   */
  public error(message: string, metadata?: LogMetadata): void {
    this.logger.error(message, metadata);
  }

  /**
   * Log a warning message
   */
  public warn(message: string, metadata?: LogMetadata): void {
    this.logger.warn(message, metadata);
  }

  /**
   * Log an info message
   */
  public info(message: string, metadata?: LogMetadata): void {
    this.logger.info(message, metadata);
  }

  /**
   * Log a debug message
   */
  public debug(message: string, metadata?: LogMetadata): void {
    this.logger.debug(message, metadata);
  }

  /**
   * Log a security incident
   */
  public logSecurityIncident(incident: SecurityIncident): void {
    this.logger.error('Security Incident', {
      category: LogCategory.SECURITY,
      incidentType: incident.type,
      severity: incident.severity,
      details: incident.details,
      timestamp: new Date().toISOString(),
      ...incident.metadata,
    });
  }

  /**
   * Log an audit trail entry
   */
  public logAudit(entry: AuditLogEntry): void {
    this.logger.info('Audit Log', {
      category: LogCategory.AUDIT,
      action: entry.action,
      actor: entry.actor,
      resource: entry.resource,
      result: entry.result,
      details: entry.details,
      timestamp: new Date().toISOString(),
      ...entry.metadata,
    });
  }

  /**
   * Log API request
   */
  public logAPIRequest(
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    metadata?: Record<string, any>
  ): void {
    this.logger.info('API Request', {
      category: LogCategory.API,
      method,
      path,
      statusCode,
      duration,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
  }

  /**
   * Log scam detection event
   */
  public logDetection(
    isScam: boolean,
    confidence: number,
    scamType?: string,
    metadata?: Record<string, any>
  ): void {
    this.logger.info('Scam Detection', {
      category: LogCategory.DETECTION,
      isScam,
      confidence,
      scamType,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
  }

  /**
   * Log conversation event
   */
  public logConversation(
    sessionId: string,
    event: string,
    metadata?: Record<string, any>
  ): void {
    this.logger.info('Conversation Event', {
      category: LogCategory.CONVERSATION,
      sessionId,
      event,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
  }

  /**
   * Log intelligence extraction event
   */
  public logIntelligence(
    sessionId: string,
    extractedDataTypes: string[],
    metadata?: Record<string, any>
  ): void {
    this.logger.info('Intelligence Extraction', {
      category: LogCategory.INTELLIGENCE,
      sessionId,
      extractedDataTypes,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
  }

  /**
   * Log performance metrics
   */
  public logPerformance(
    operation: string,
    duration: number,
    metadata?: Record<string, any>
  ): void {
    this.logger.info('Performance Metric', {
      category: LogCategory.PERFORMANCE,
      operation,
      duration,
      timestamp: new Date().toISOString(),
      ...metadata,
    });
  }
}

// Export singleton instance
export const logger = Logger.getInstance();
