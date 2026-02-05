/**
 * In-memory implementation of session management
 */

import { Session, SessionInitData, SessionUpdates, ExtractedIntelligence, Message, ConversationContext } from '../types/core';
import { SessionManager } from './session-manager';
import { SessionStorage, SessionManagerConfig, SessionMetrics } from './types';
import { ConversationHistoryManager, MessageContext } from './conversation-history-manager';

/**
 * Thread-safe in-memory session storage
 */
class InMemorySessionStorage implements SessionStorage {
  private sessions = new Map<string, Session>();
  private locks = new Map<string, Promise<void>>();

  get(sessionId: string): Session | null {
    return this.sessions.get(sessionId) || null;
  }

  set(sessionId: string, session: Session): void {
    this.sessions.set(sessionId, { ...session });
  }

  delete(sessionId: string): boolean {
    this.locks.delete(sessionId);
    return this.sessions.delete(sessionId);
  }

  has(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  keys(): string[] {
    return Array.from(this.sessions.keys());
  }

  values(): Session[] {
    return Array.from(this.sessions.values());
  }

  size(): number {
    return this.sessions.size;
  }

  clear(): void {
    this.sessions.clear();
    this.locks.clear();
  }

  /**
   * Get a lock for a session to ensure thread-safe operations
   */
  async acquireLock(sessionId: string): Promise<() => void> {
    // Wait for existing lock if any
    const existingLock = this.locks.get(sessionId);
    if (existingLock) {
      await existingLock;
    }

    // Create new lock
    let releaseLock: () => void;
    const lockPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    this.locks.set(sessionId, lockPromise);

    return () => {
      this.locks.delete(sessionId);
      releaseLock!();
    };
  }
}

/**
 * In-memory session manager implementation
 */
export class InMemorySessionManager extends SessionManager {
  private storage: InMemorySessionStorage;
  private archivedSessions = new Map<string, Session>();
  private historyManager: ConversationHistoryManager;

  constructor(config: Partial<SessionManagerConfig> = {}) {
    super(config);
    this.storage = new InMemorySessionStorage();
    this.historyManager = new ConversationHistoryManager();
  }

  /**
   * Create a new session
   */
  createSession(initialData: SessionInitData): Session {
    // Check if we need to make room for new session BEFORE creating
    if (this.storage.size() >= this.config.maxSessions) {
      this.evictOldestSession();
    }

    const now = Date.now();
    
    // Initialize empty intelligence data if not provided
    const emptyIntelligence: ExtractedIntelligence = {
      bankAccounts: [],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: []
    };

    const session: Session = {
      sessionId: initialData.sessionId,
      startTime: now,
      lastActivity: now,
      messageCount: 1, // Initial message counts as first message
      conversationHistory: [initialData.initialMessage],
      persona: initialData.persona,
      extractedIntelligence: emptyIntelligence,
      status: 'active'
    };

    this.storage.set(initialData.sessionId, session);
    return { ...session };
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): Session | null {
    const session = this.storage.get(sessionId);
    return session ? { ...session } : null;
  }

  /**
   * Update session with thread safety
   */
  async updateSessionAsync(sessionId: string, updates: SessionUpdates): Promise<void> {
    const releaseLock = await this.storage.acquireLock(sessionId);
    
    try {
      const session = this.storage.get(sessionId);
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      // Apply updates
      const updatedSession: Session = {
        ...session,
        lastActivity: updates.lastActivity ?? Date.now(),
      };

      // Apply other updates except extractedIntelligence
      if (updates.status !== undefined) updatedSession.status = updates.status;
      if (updates.messageCount !== undefined) updatedSession.messageCount = updates.messageCount;

      // Merge conversation history if provided
      if (updates.conversationHistory) {
        updatedSession.conversationHistory = [...updates.conversationHistory];
        updatedSession.messageCount = updates.conversationHistory.length;
      }

      // Merge extracted intelligence if provided
      if (updates.extractedIntelligence) {
        updatedSession.extractedIntelligence = {
          bankAccounts: updates.extractedIntelligence.bankAccounts ?? session.extractedIntelligence.bankAccounts,
          upiIds: updates.extractedIntelligence.upiIds ?? session.extractedIntelligence.upiIds,
          phoneNumbers: updates.extractedIntelligence.phoneNumbers ?? session.extractedIntelligence.phoneNumbers,
          urls: updates.extractedIntelligence.urls ?? session.extractedIntelligence.urls,
          keywords: updates.extractedIntelligence.keywords ?? session.extractedIntelligence.keywords,
          entities: updates.extractedIntelligence.entities ?? session.extractedIntelligence.entities,
        };
      }

      this.storage.set(sessionId, updatedSession);

      // Check if session should be archived
      if (updatedSession.status === 'active' && this.shouldArchiveSession(updatedSession)) {
        updatedSession.status = 'archived';
        this.storage.set(sessionId, updatedSession);
        this.moveToArchive(sessionId, updatedSession);
      }
    } finally {
      releaseLock();
    }
  }

  /**
   * Synchronous version of updateSession for interface compatibility
   */
  updateSession(sessionId: string, updates: SessionUpdates): void {
    // For synchronous interface compatibility, we'll handle this without locks
    // In production, consider making the interface async
    const session = this.storage.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const updatedSession: Session = {
      ...session,
      lastActivity: updates.lastActivity ?? Date.now(),
    };

    // Apply other updates except extractedIntelligence
    if (updates.status !== undefined) updatedSession.status = updates.status;
    if (updates.messageCount !== undefined) updatedSession.messageCount = updates.messageCount;

    // Merge conversation history if provided
    if (updates.conversationHistory) {
      updatedSession.conversationHistory = [...updates.conversationHistory];
      updatedSession.messageCount = updates.conversationHistory.length;
    }

    // Merge extracted intelligence if provided
    if (updates.extractedIntelligence) {
      updatedSession.extractedIntelligence = {
        bankAccounts: updates.extractedIntelligence.bankAccounts ?? session.extractedIntelligence.bankAccounts,
        upiIds: updates.extractedIntelligence.upiIds ?? session.extractedIntelligence.upiIds,
        phoneNumbers: updates.extractedIntelligence.phoneNumbers ?? session.extractedIntelligence.phoneNumbers,
        urls: updates.extractedIntelligence.urls ?? session.extractedIntelligence.urls,
        keywords: updates.extractedIntelligence.keywords ?? session.extractedIntelligence.keywords,
        entities: updates.extractedIntelligence.entities ?? session.extractedIntelligence.entities,
      };
    }

    this.storage.set(sessionId, updatedSession);

    // Check if session should be archived
    if (updatedSession.status === 'active' && this.shouldArchiveSession(updatedSession)) {
      updatedSession.status = 'archived';
      this.storage.set(sessionId, updatedSession);
      this.moveToArchive(sessionId, updatedSession);
    }
  }

  /**
   * Archive a session
   */
  archiveSession(sessionId: string): void {
    const session = this.storage.get(sessionId);
    if (!session) {
      return;
    }

    const archivedSession: Session = {
      ...session,
      status: 'archived',
      lastActivity: Date.now()
    };

    this.moveToArchive(sessionId, archivedSession);
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions(): void {
    const now = Date.now();
    const sessionsToArchive: string[] = [];

    for (const sessionId of this.storage.keys()) {
      const session = this.storage.get(sessionId);
      if (!session) continue;

      if (this.shouldArchiveSession(session)) {
        sessionsToArchive.push(sessionId);
      }
    }

    for (const sessionId of sessionsToArchive) {
      this.archiveSession(sessionId);
    }
  }

  /**
   * Get session metrics
   */
  getMetrics(): SessionMetrics {
    const activeSessions = this.storage.keys().filter(id => {
      const session = this.storage.get(id);
      return session?.status === 'active';
    }).length;

    const archivedCount = this.archivedSessions.size;
    const terminatedCount = Array.from(this.archivedSessions.values())
      .filter(s => s.status === 'terminated').length;

    // Calculate averages
    let totalDuration = 0;
    let totalMessages = 0;
    let sessionCount = 0;

    // Count active sessions
    for (const sessionId of this.storage.keys()) {
      const session = this.storage.get(sessionId);
      if (session) {
        totalDuration += session.lastActivity - session.startTime;
        totalMessages += session.messageCount;
        sessionCount++;
      }
    }

    // Count archived sessions
    for (const session of this.archivedSessions.values()) {
      totalDuration += session.lastActivity - session.startTime;
      totalMessages += session.messageCount;
      sessionCount++;
    }

    return {
      totalSessions: sessionCount,
      activeSessions,
      archivedSessions: archivedCount,
      terminatedSessions: terminatedCount,
      averageSessionDuration: sessionCount > 0 ? totalDuration / sessionCount : 0,
      averageMessagesPerSession: sessionCount > 0 ? totalMessages / sessionCount : 0
    };
  }

  /**
   * Get all active session IDs
   */
  getActiveSessionIds(): string[] {
    return this.storage.keys().filter(id => {
      const session = this.storage.get(id);
      return session?.status === 'active';
    });
  }

  /**
   * Get all archived sessions
   */
  getArchivedSessions(): Session[] {
    return Array.from(this.archivedSessions.values());
  }

  /**
   * Clear all sessions (for testing)
   */
  clear(): void {
    this.storage.clear();
    this.archivedSessions.clear();
  }

  /**
   * Add message to session conversation history
   */
  addMessageToSession(sessionId: string, message: Message): void {
    const session = this.storage.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const updatedHistory = this.historyManager.addMessage(session.conversationHistory, message);
    
    this.updateSession(sessionId, {
      conversationHistory: updatedHistory,
      lastActivity: Date.now()
    });

    // Check if conversation should be archived based on content analysis
    if (this.historyManager.shouldArchiveConversation(updatedHistory, session.extractedIntelligence)) {
      this.archiveSession(sessionId);
    }
  }

  /**
   * Get conversation context for agent processing
   */
  getConversationContext(sessionId: string): ConversationContext | null {
    const session = this.storage.get(sessionId);
    if (!session) {
      return null;
    }

    return this.historyManager.getConversationContext(
      sessionId,
      session.conversationHistory,
      session.extractedIntelligence
    );
  }

  /**
   * Get message context for agent response generation
   */
  getMessageContext(sessionId: string): MessageContext | null {
    const session = this.storage.get(sessionId);
    if (!session) {
      return null;
    }

    return this.historyManager.extractMessageContext(
      session.conversationHistory,
      session.extractedIntelligence
    );
  }

  /**
   * Get conversation history for a session
   */
  getConversationHistory(sessionId: string, limit?: number): Message[] {
    const session = this.storage.get(sessionId);
    if (!session) {
      return [];
    }

    const history = session.conversationHistory;
    return limit ? history.slice(-limit) : history;
  }

  /**
   * Search messages in session history
   */
  searchMessages(sessionId: string, query: string): Message[] {
    const session = this.storage.get(sessionId);
    if (!session) {
      return [];
    }

    const searchTerm = query.toLowerCase();
    return session.conversationHistory.filter(message =>
      message.text.toLowerCase().includes(searchTerm) ||
      (message.metadata.scamIndicators && 
       message.metadata.scamIndicators.some(indicator => 
         indicator.toLowerCase().includes(searchTerm)
       ))
    );
  }

  /**
   * Get session statistics
   */
  getSessionStatistics(sessionId: string): {
    messageCount: number;
    userMessages: number;
    agentMessages: number;
    averageMessageLength: number;
    conversationDuration: number;
    lastActivity: number;
  } | null {
    const session = this.storage.get(sessionId);
    if (!session) {
      return null;
    }

    const userMessages = session.conversationHistory.filter(msg => msg.sender === 'user').length;
    const agentMessages = session.conversationHistory.filter(msg => msg.sender === 'agent').length;
    
    const totalLength = session.conversationHistory.reduce((sum, msg) => sum + msg.text.length, 0);
    const averageMessageLength = session.conversationHistory.length > 0 
      ? totalLength / session.conversationHistory.length 
      : 0;

    return {
      messageCount: session.messageCount,
      userMessages,
      agentMessages,
      averageMessageLength,
      conversationDuration: session.lastActivity - session.startTime,
      lastActivity: session.lastActivity
    };
  }

  /**
   * Move session to archive storage
   */
  private moveToArchive(sessionId: string, session: Session): void {
    this.archivedSessions.set(sessionId, session);
    this.storage.delete(sessionId);
  }

  /**
   * Evict oldest session to make room for new ones
   */
  private evictOldestSession(): void {
    let oldestSessionId: string | null = null;
    let oldestTime = Date.now();

    for (const sessionId of this.storage.keys()) {
      const session = this.storage.get(sessionId);
      if (session && session.lastActivity < oldestTime) {
        oldestTime = session.lastActivity;
        oldestSessionId = sessionId;
      }
    }

    if (oldestSessionId) {
      this.archiveSession(oldestSessionId);
    }
  }
}