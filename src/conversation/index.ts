/**
 * Conversation Module Exports
 * Main entry point for conversational AI components
 */

// Core conversation engine
export { ConversationEngineImpl } from './conversation-engine';
export type { ConversationEngineConfig } from './conversation-engine';

// Persona management
export { PersonaManager } from './persona-manager';
export type {
  PersonaSelectionCriteria,
  PersonaConsistencyCheck
} from './persona-manager';

// LLM provider
export { LLMProvider } from './llm-provider';
export type {
  LLMResponse,
  LLMGenerationOptions,
  LLMProviderConfig,
  RateLimitConfig,
  SafetySettings
} from './llm-provider';

// Response filtering
export { ResponseFilter } from './response-filter';
export type {
  FilteredResponse,
  SafetyRule,
  EthicalGuideline
} from './response-filter';

// Conversation strategy
export { ConversationStrategyManager } from './conversation-strategy';
export type {
  ConversationStrategy,
  ExtractionTarget,
  ConversationGoal,
  StrategyConfig
} from './conversation-strategy';

// Import classes for factory function
import { PersonaManager } from './persona-manager';
import { LLMProvider, type LLMProviderConfig } from './llm-provider';
import { ResponseFilter } from './response-filter';
import { ConversationStrategyManager } from './conversation-strategy';
import { ConversationEngineImpl, type ConversationEngineConfig } from './conversation-engine';
import type { StrategyConfig } from './conversation-strategy';

// Factory function to create a complete conversation engine
export function createConversationEngine(config: {
  llmConfig: LLMProviderConfig;
  engineConfig: ConversationEngineConfig;
  strategyConfig: StrategyConfig;
}, existingLLMProvider?: LLMProvider): ConversationEngineImpl {
  const personaManager = new PersonaManager();
  const llmProvider = existingLLMProvider || new LLMProvider(config.llmConfig);
  const responseFilter = new ResponseFilter();
  const conversationStrategy = new ConversationStrategyManager(config.strategyConfig);

  return new ConversationEngineImpl(
    personaManager,
    llmProvider,
    conversationStrategy,
    responseFilter,
    config.engineConfig
  );
}

// Default configurations
export const DEFAULT_LLM_CONFIG: Partial<LLMProviderConfig> = {
  model: 'gemini-1.5-flash',
  baseUrl: 'https://generativelanguage.googleapis.com',
  rateLimit: {
    requestsPerMinute: 15,
    requestsPerDay: 1500,
    maxConcurrentRequests: 3
  },
  timeout: 30000,
  retryAttempts: 2,
  safetySettings: [
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
  ]
};

export const DEFAULT_ENGINE_CONFIG: ConversationEngineConfig = {
  maxTurns: 20,
  maxDuration: 30 * 60 * 1000, // 30 minutes
  disengagementTriggers: [
    'police', 'arrest', 'legal action', 'court', 'lawyer'
  ],
  safetyThreshold: 0.7,
  consistencyCheckInterval: 5
};

export const DEFAULT_STRATEGY_CONFIG: StrategyConfig = {
  maxExtractionAttempts: 3,
  minEngagementTurns: 3,
  maxEngagementTurns: 15,
  intelligenceThreshold: 0.6,
  disengagementTriggers: [
    'police', 'arrest', 'legal', 'court', 'lawyer'
  ]
};