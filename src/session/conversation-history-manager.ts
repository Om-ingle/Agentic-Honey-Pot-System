/**
 * Conversation history management for sessions
 */

import { Message, ConversationContext, ExtractedIntelligence } from '../types/core';

export interface ConversationHistoryConfig {
  maxHistoryLength: number;
  contextWindowSize: number;
  compressionThreshold: number;
}

export interface MessageContext {
  recentMessages: Message[];
  relevantHistory: Message[];
  conversationSummary: string;
  keyTopics: string[];
  extractedIntelligence: ExtractedIntelligence;
}

/**
 * Manages conversation history and context extraction
 */
export class ConversationHistoryManager {
  private config: ConversationHistoryConfig;

  constructor(config: Partial<ConversationHistoryConfig> = {}) {
    this.config = {
      maxHistoryLength: config.maxHistoryLength ?? 100,
      contextWindowSize: config.contextWindowSize ?? 10,
      compressionThreshold: config.compressionThreshold ?? 50,
    };
  }

  /**
   * Add a new message to conversation history
   */
  addMessage(history: Message[], newMessage: Message): Message[] {
    const updatedHistory = [...history, newMessage];
    
    // Compress history if it exceeds threshold
    if (updatedHistory.length > this.config.compressionThreshold) {
      return this.compressHistory(updatedHistory);
    }
    
    return updatedHistory;
  }

  /**
   * Get conversation context for agent processing
   */
  getConversationContext(
    sessionId: string,
    history: Message[],
    extractedIntelligence: ExtractedIntelligence
  ): ConversationContext {
    const recentMessages = this.getRecentMessages(history);
    const conversationGoals = this.extractConversationGoals(history, extractedIntelligence);
    const riskLevel = this.calculateRiskLevel(history, extractedIntelligence);

    return {
      sessionId,
      messageHistory: recentMessages,
      extractedIntelligence,
      conversationGoals,
      riskLevel
    };
  }

  /**
   * Extract message context for agent response generation
   */
  extractMessageContext(history: Message[], extractedIntelligence: ExtractedIntelligence): MessageContext {
    const recentMessages = this.getRecentMessages(history);
    const relevantHistory = this.getRelevantHistory(history);
    const conversationSummary = this.generateConversationSummary(history);
    const keyTopics = this.extractKeyTopics(history);

    return {
      recentMessages,
      relevantHistory,
      conversationSummary,
      keyTopics,
      extractedIntelligence
    };
  }

  /**
   * Check if conversation should be archived based on content analysis
   */
  shouldArchiveConversation(history: Message[], extractedIntelligence: ExtractedIntelligence): boolean {
    // Archive if significant intelligence has been extracted
    const hasSignificantIntelligence = this.hasSignificantIntelligence(extractedIntelligence);
    
    // Archive if conversation shows disengagement patterns
    const showsDisengagement = this.detectDisengagementPatterns(history);
    
    // Archive if conversation has reached natural conclusion
    const hasNaturalConclusion = this.detectNaturalConclusion(history);
    
    return hasSignificantIntelligence || showsDisengagement || hasNaturalConclusion;
  }

  /**
   * Get recent messages within context window
   */
  private getRecentMessages(history: Message[]): Message[] {
    return history.slice(-this.config.contextWindowSize);
  }

  /**
   * Get relevant historical messages for context
   */
  private getRelevantHistory(history: Message[]): Message[] {
    if (history.length <= this.config.contextWindowSize) {
      return history;
    }

    // Get messages with high relevance scores
    const scoredMessages = history.map(msg => ({
      message: msg,
      relevanceScore: this.calculateMessageRelevance(msg, history)
    }));

    // Sort by relevance and take top messages
    const relevantMessages = scoredMessages
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, Math.floor(this.config.contextWindowSize / 2))
      .map(item => item.message);

    // Sort by timestamp to maintain chronological order
    return relevantMessages.sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Calculate relevance score for a message
   */
  private calculateMessageRelevance(message: Message, history: Message[]): number {
    let score = 0;

    // Higher score for messages with scam indicators
    if (message.metadata.scamIndicators && message.metadata.scamIndicators.length > 0) {
      score += message.metadata.scamIndicators.length * 2;
    }

    // Higher score for longer messages (more information)
    score += Math.min(message.text.length / 100, 3);

    // Higher score for questions (engagement)
    if (message.text.includes('?')) {
      score += 1;
    }

    // Higher score for messages containing financial terms
    const financialTerms = ['bank', 'account', 'money', 'transfer', 'payment', 'upi', 'card'];
    const financialMatches = financialTerms.filter(term => 
      message.text.toLowerCase().includes(term)
    ).length;
    score += financialMatches;

    return score;
  }

  /**
   * Generate conversation summary
   */
  private generateConversationSummary(history: Message[]): string {
    if (history.length === 0) return '';

    const userMessages = history.filter(msg => msg.sender === 'user');
    const agentMessages = history.filter(msg => msg.sender === 'agent');

    const topics = this.extractKeyTopics(history);
    const topicsText = topics.length > 0 ? `Topics discussed: ${topics.join(', ')}. ` : '';

    return `Conversation with ${userMessages.length} user messages and ${agentMessages.length} agent responses. ${topicsText}Started ${new Date(history[0].timestamp).toLocaleString()}.`;
  }

  /**
   * Extract key topics from conversation
   */
  private extractKeyTopics(history: Message[]): string[] {
    const topics = new Set<string>();
    const topicKeywords = {
      'lottery': ['lottery', 'winner', 'prize', 'congratulations', 'won'],
      'banking': ['bank', 'account', 'transfer', 'deposit', 'withdraw'],
      'investment': ['investment', 'profit', 'returns', 'scheme', 'trading'],
      'emergency': ['urgent', 'emergency', 'immediate', 'quickly', 'asap'],
      'verification': ['verify', 'confirm', 'validate', 'check', 'otp'],
      'payment': ['payment', 'pay', 'money', 'amount', 'fee', 'charge']
    };

    for (const message of history) {
      const text = message.text.toLowerCase();
      
      for (const [topic, keywords] of Object.entries(topicKeywords)) {
        if (keywords.some(keyword => text.includes(keyword))) {
          topics.add(topic);
        }
      }
    }

    return Array.from(topics);
  }

  /**
   * Extract conversation goals based on history and intelligence
   */
  private extractConversationGoals(history: Message[], intelligence: ExtractedIntelligence): string[] {
    const goals: string[] = [];

    // Goal: Extract financial information
    if (intelligence.bankAccounts.length === 0 && intelligence.upiIds.length === 0) {
      goals.push('extract_financial_info');
    }

    // Goal: Extract contact information
    if (intelligence.phoneNumbers.length === 0) {
      goals.push('extract_contact_info');
    }

    // Goal: Extract malicious URLs
    if (intelligence.urls.length === 0) {
      goals.push('extract_urls');
    }

    // Goal: Maintain engagement
    const recentMessages = this.getRecentMessages(history);
    const userEngagement = recentMessages.filter(msg => msg.sender === 'user').length;
    if (userEngagement > 0) {
      goals.push('maintain_engagement');
    }

    // Goal: Gather more intelligence
    if (intelligence.keywords.length < 5) {
      goals.push('gather_intelligence');
    }

    return goals;
  }

  /**
   * Calculate risk level based on conversation content
   */
  private calculateRiskLevel(history: Message[], intelligence: ExtractedIntelligence): number {
    let riskScore = 0;

    // Risk from extracted intelligence
    riskScore += intelligence.bankAccounts.length * 3;
    riskScore += intelligence.upiIds.length * 3;
    riskScore += intelligence.phoneNumbers.length * 2;
    riskScore += intelligence.urls.filter(url => url.isPhishing).length * 4;

    // Risk from conversation patterns
    const urgencyKeywords = ['urgent', 'immediate', 'quickly', 'asap', 'hurry'];
    const threatKeywords = ['block', 'suspend', 'freeze', 'expire', 'cancel'];
    
    for (const message of history) {
      const text = message.text.toLowerCase();
      
      urgencyKeywords.forEach(keyword => {
        if (text.includes(keyword)) riskScore += 1;
      });
      
      threatKeywords.forEach(keyword => {
        if (text.includes(keyword)) riskScore += 2;
      });
    }

    // Normalize to 0-10 scale
    return Math.min(riskScore / 5, 10);
  }

  /**
   * Check if significant intelligence has been extracted
   */
  private hasSignificantIntelligence(intelligence: ExtractedIntelligence): boolean {
    const totalIntelligence = 
      intelligence.bankAccounts.length +
      intelligence.upiIds.length +
      intelligence.phoneNumbers.length +
      intelligence.urls.filter(url => url.isPhishing).length;

    return totalIntelligence >= 4; // Increased threshold to 4
  }

  /**
   * Detect disengagement patterns in conversation
   */
  private detectDisengagementPatterns(history: Message[]): boolean {
    if (history.length < 4) return false;

    const recentMessages = history.slice(-4);
    const userMessages = recentMessages.filter(msg => msg.sender === 'user');
    
    // Check for short responses indicating disengagement
    const shortResponses = userMessages.filter(msg => msg.text.length < 20).length;
    if (shortResponses >= 2) return true;

    // Check for negative responses
    const negativeKeywords = ['no', 'not interested', 'stop', 'leave me alone', 'bye'];
    const negativeResponses = userMessages.filter(msg => 
      negativeKeywords.some(keyword => msg.text.toLowerCase().includes(keyword))
    ).length;
    
    return negativeResponses >= 1;
  }

  /**
   * Detect natural conclusion patterns
   */
  private detectNaturalConclusion(history: Message[]): boolean {
    if (history.length < 6) return false;

    const lastMessage = history[history.length - 1];
    const conclusionKeywords = ['thanks', 'goodbye', 'bye', 'done', 'finished', 'complete'];
    
    return conclusionKeywords.some(keyword => 
      lastMessage.text.toLowerCase().includes(keyword)
    );
  }

  /**
   * Compress conversation history by removing less relevant messages
   */
  private compressHistory(history: Message[]): Message[] {
    if (history.length <= this.config.maxHistoryLength) {
      return history;
    }

    // Always keep first and last few messages
    const keepFirst = 3;
    const keepLast = this.config.contextWindowSize;
    
    const firstMessages = history.slice(0, keepFirst);
    const lastMessages = history.slice(-keepLast);
    
    // Get middle messages with high relevance scores
    const middleMessages = history.slice(keepFirst, -keepLast);
    const scoredMiddle = middleMessages.map(msg => ({
      message: msg,
      relevanceScore: this.calculateMessageRelevance(msg, history)
    }));

    const keepMiddleCount = this.config.maxHistoryLength - keepFirst - keepLast;
    const relevantMiddle = scoredMiddle
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, keepMiddleCount)
      .map(item => item.message)
      .sort((a, b) => a.timestamp - b.timestamp);

    return [...firstMessages, ...relevantMiddle, ...lastMessages];
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ConversationHistoryConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): ConversationHistoryConfig {
    return { ...this.config };
  }
}