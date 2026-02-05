/**
 * Abstract base class for session management
 */

import { Session, SessionInitData, SessionUpdates } from '../types/core';
import { SessionManager as ISessionManager } from '../types/interfaces';
import { SessionManagerConfig, SessionMetrics } from './types';

export abstract class SessionManager implements ISessionManager {
  protected config: SessionManagerConfig;
  protected cleanupTimer?: NodeJS.Timeout | undefined;

  constructor(config: Partial<SessionManagerConfig> = {}) {
    this.config = {
      maxSessions: config.maxSessions ?? 1000,
      sessionTimeout: config.sessionTimeout ?? 30 * 60 * 1000, // 30 minutes
      maxMessagesPerSession: config.maxMessagesPerSession ?? 100,
      maxSessionDuration: config.maxSessionDuration ?? 2 * 60 * 60 * 1000, // 2 hours
      cleanupInterval: config.cleanupInterval ?? 5 * 60 * 1000, // 5 minutes
    };

    this.startCleanupTimer();
  }

  abstract createSession(initialData: SessionInitData): Session;
  abstract getSession(sessionId: string): Session | null;
  abstract updateSession(sessionId: string, updates: SessionUpdates): void;
  abstract archiveSession(sessionId: string): void;
  abstract cleanupExpiredSessions(): void;

  /**
   * Get session metrics for monitoring
   */
  abstract getMetrics(): SessionMetrics;

  /**
   * Check if session should be archived based on limits
   */
  protected shouldArchiveSession(session: Session): boolean {
    const now = Date.now();
    const sessionAge = now - session.startTime;
    const timeSinceLastActivity = now - session.lastActivity;

    return (
      session.messageCount >= this.config.maxMessagesPerSession ||
      sessionAge >= this.config.maxSessionDuration ||
      timeSinceLastActivity >= this.config.sessionTimeout
    );
  }

  /**
   * Start automatic cleanup timer
   */
  protected startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredSessions();
    }, this.config.cleanupInterval);
  }

  /**
   * Stop cleanup timer
   */
  public stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * Update configuration
   */
  public updateConfig(newConfig: Partial<SessionManagerConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Restart cleanup timer with new interval if changed
    if (newConfig.cleanupInterval !== undefined) {
      this.startCleanupTimer();
    }
  }

  /**
   * Get current configuration
   */
  public getConfig(): SessionManagerConfig {
    return { ...this.config };
  }
}