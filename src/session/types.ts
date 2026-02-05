/**
 * Session management specific types
 */

import { Session, SessionInitData, SessionUpdates } from '../types/core';

export interface SessionStorage {
  get(sessionId: string): Session | null;
  set(sessionId: string, session: Session): void;
  delete(sessionId: string): boolean;
  has(sessionId: string): boolean;
  keys(): string[];
  size(): number;
  clear(): void;
}

export interface SessionManagerConfig {
  maxSessions: number;
  sessionTimeout: number; // in milliseconds
  maxMessagesPerSession: number;
  maxSessionDuration: number; // in milliseconds
  cleanupInterval: number; // in milliseconds
}

export interface SessionMetrics {
  totalSessions: number;
  activeSessions: number;
  archivedSessions: number;
  terminatedSessions: number;
  averageSessionDuration: number;
  averageMessagesPerSession: number;
}