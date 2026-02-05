/**
 * Intelligence extraction module exports
 */

export { PatternBasedExtractor } from './pattern-extractor';
export { IntelligenceExtractionEngine } from './intelligence-extractor';
export { SafeURLAnalyzer, URLCategory } from './url-analyzer';
export { ContextualKeywordDatabase } from './keyword-database';
export * from './patterns';

// Re-export for convenience
export type { ExtractionPattern } from './patterns';
export type { URLAnalysisResult, URLIndicator, DomainReputation } from './url-analyzer';
export type { KeywordEntry, KeywordPattern, KeywordCombination, ContextualAnalysisResult } from './keyword-database';