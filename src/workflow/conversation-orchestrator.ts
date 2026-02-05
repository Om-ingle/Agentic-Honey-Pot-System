/**
 * Conversation Workflow Orchestrator
 * Manages the complete conversation pipeline from detection to reporting
 */

import { 
  Message, 
  PersonaProfile, 
  ConversationContext, 
  SessionInitData,
  ExtractedIntelligence,
  IntelligenceReport
} from '../types';
import { logger, LogCategory } from '../logging';

export interface WorkflowComponents {
  scamDetector: any;
  conversationEngine: any;
  sessionManager: any;
  intelligenceExtractor: any;
  evaluationReporter?: any;
}

export interface WorkflowResult {
  success: boolean;
  agentReply?: string;
  shouldContinue: boolean;
  scamDetected: boolean;
  confidence: number;
  sessionArchived: boolean;
  error?: string;
}

export interface WorkflowState {
  sessionId: string;
  currentStep: string;
  detectionResult?: any;
  extractedIntelligence?: ExtractedIntelligence;
  agentResponse?: any;
  errors: string[];
}

/**
 * Orchestrates the complete conversation workflow
 */
export class ConversationOrchestrator {
  private components: WorkflowComponents;
  private workflowStates: Map<string, WorkflowState> = new Map();

  constructor(components: WorkflowComponents) {
    this.components = components;
  }

  /**
   * Process a complete conversation workflow
   */
  async processConversation(
    sessionId: string,
    messageText: string,
    messageTimestamp: number,
    metadata: { channel: string; language: string; locale: string }
  ): Promise<WorkflowResult> {
    // Initialize workflow state
    const state: WorkflowState = {
      sessionId,
      currentStep: 'initialization',
      errors: []
    };
    this.workflowStates.set(sessionId, state);

    try {
      // Step 1: Scam Detection
      state.currentStep = 'scam_detection';
      const detectionResult = await this.performScamDetection(messageText, metadata.language);
      state.detectionResult = detectionResult;

      if (!detectionResult) {
        throw new Error('Scam detection failed');
      }

      // Step 2: Session Management
      state.currentStep = 'session_management';
      const session = await this.manageSession(sessionId, messageText, messageTimestamp, metadata, detectionResult);

      if (!session) {
        throw new Error('Session management failed');
      }

      // Step 3: Intelligence Extraction
      state.currentStep = 'intelligence_extraction';
      const extractedIntelligence = await this.extractIntelligence(sessionId, messageText);
      state.extractedIntelligence = extractedIntelligence;

      // Step 4: Agent Activation Decision
      state.currentStep = 'agent_activation';
      const shouldActivateAgent = this.shouldActivateAgent(detectionResult);

      let agentReply: string;
      let shouldContinue = false;
      let sessionArchived = false;

      if (shouldActivateAgent) {
        // Step 5: Generate Agent Response
        state.currentStep = 'agent_response';
        const agentResponse = await this.generateAgentResponse(sessionId, messageText, session.persona);
        state.agentResponse = agentResponse;

        if (!agentResponse) {
          // Fallback to safe response
          agentReply = this.getFallbackResponse();
          shouldContinue = false;
        } else {
          agentReply = agentResponse.text;
          shouldContinue = agentResponse.shouldContinue;

          // Add agent message to session
          await this.addAgentMessageToSession(sessionId, agentReply, metadata);

          // Extract intelligence from agent conversation
          if (agentResponse.extractedData) {
            await this.extractIntelligence(sessionId, agentReply);
          }
        }

        // Step 6: Check Session Completion
        state.currentStep = 'session_completion';
        if (!shouldContinue) {
          sessionArchived = await this.archiveSessionAndReport(sessionId);
        }
      } else {
        // Non-scam response
        agentReply = this.getNonScamResponse();
        shouldContinue = false;
      }

      // Cleanup workflow state
      this.workflowStates.delete(sessionId);

      return {
        success: true,
        agentReply,
        shouldContinue,
        scamDetected: detectionResult.isScam,
        confidence: detectionResult.confidence,
        sessionArchived
      };

    } catch (error) {
      logger.error('Workflow error', {
        category: LogCategory.SYSTEM,
        sessionId,
        currentStep: state.currentStep,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });

      state.errors.push(error instanceof Error ? error.message : 'Unknown error');

      // Attempt recovery
      const recoveryResult = await this.attemptRecovery(state);
      
      if (recoveryResult.success) {
        return recoveryResult;
      }

      return {
        success: false,
        shouldContinue: false,
        scamDetected: false,
        confidence: 0,
        sessionArchived: false,
        error: error instanceof Error ? error.message : 'Workflow failed'
      };
    }
  }

  /**
   * Perform scam detection with error handling
   */
  private async performScamDetection(text: string, language: string): Promise<any> {
    try {
      return this.components.scamDetector.analyzeMessage(text, language);
    } catch (error) {
      logger.error('Scam detection error', {
        category: LogCategory.DETECTION,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      // Return safe default
      return {
        isScam: false,
        confidence: 0,
        scamType: 'unknown',
        indicators: [],
        riskScore: 0
      };
    }
  }

  /**
   * Manage session creation or update
   */
  private async manageSession(
    sessionId: string,
    messageText: string,
    timestamp: number,
    metadata: any,
    detectionResult: any
  ): Promise<any> {
    try {
      let session = this.components.sessionManager.getSession(sessionId);

      if (!session) {
        // Create new session with default persona
        const defaultPersona = this.getDefaultPersona();
        
        const userMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          sessionId,
          sender: 'user',
          text: messageText,
          timestamp,
          metadata: {
            channel: metadata.channel,
            language: metadata.language,
            processed: true,
            scamIndicators: detectionResult.indicators
          }
        };

        const sessionInitData: SessionInitData = {
          sessionId,
          initialMessage: userMessage,
          persona: defaultPersona
        };

        session = this.components.sessionManager.createSession(sessionInitData);
      } else {
        // Add message to existing session
        const userMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          sessionId,
          sender: 'user',
          text: messageText,
          timestamp,
          metadata: {
            channel: metadata.channel,
            language: metadata.language,
            processed: true,
            scamIndicators: detectionResult.indicators
          }
        };

        this.components.sessionManager.addMessageToSession(sessionId, userMessage);
        session = this.components.sessionManager.getSession(sessionId);
      }

      return session;
    } catch (error) {
      logger.error('Session management error', {
        category: LogCategory.SYSTEM,
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Extract intelligence from message
   */
  private async extractIntelligence(sessionId: string, text: string): Promise<ExtractedIntelligence> {
    try {
      return this.components.intelligenceExtractor.addMessageToSession(sessionId, text);
    } catch (error) {
      logger.error('Intelligence extraction error', {
        category: LogCategory.INTELLIGENCE,
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      // Return empty intelligence
      return {
        bankAccounts: [],
        upiIds: [],
        phoneNumbers: [],
        urls: [],
        keywords: [],
        entities: []
      };
    }
  }

  /**
   * Determine if agent should be activated
   */
  private shouldActivateAgent(detectionResult: any): boolean {
    return detectionResult.isScam && detectionResult.confidence >= 0.5;
  }

  /**
   * Generate agent response
   */
  private async generateAgentResponse(
    sessionId: string,
    messageText: string,
    persona: PersonaProfile
  ): Promise<any> {
    try {
      const context: ConversationContext = this.components.sessionManager.getConversationContext(sessionId);
      
      if (!context) {
        throw new Error('Failed to get conversation context');
      }

      return await this.components.conversationEngine.generateResponse(
        messageText,
        context,
        persona
      );
    } catch (error) {
      logger.error('Agent response generation error', {
        category: LogCategory.CONVERSATION,
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  }

  /**
   * Add agent message to session
   */
  private async addAgentMessageToSession(
    sessionId: string,
    agentReply: string,
    metadata: any
  ): Promise<void> {
    try {
      const agentMessage: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        sessionId,
        sender: 'agent',
        text: agentReply,
        timestamp: Date.now(),
        metadata: {
          channel: metadata.channel,
          language: metadata.language,
          processed: true
        }
      };

      this.components.sessionManager.addMessageToSession(sessionId, agentMessage);
    } catch (error) {
      logger.error('Failed to add agent message to session', {
        category: LogCategory.SYSTEM,
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Archive session and generate intelligence report
   */
  private async archiveSessionAndReport(sessionId: string): Promise<boolean> {
    try {
      // Archive session
      this.components.sessionManager.archiveSession(sessionId);

      // Generate intelligence report
      if (this.components.evaluationReporter) {
        const report: IntelligenceReport = this.components.intelligenceExtractor.generateReport(sessionId);
        
        // Submit report to evaluation endpoint
        await this.components.evaluationReporter.submitReport(report);
        
        logger.info('Intelligence report submitted', {
          category: LogCategory.SYSTEM,
          sessionId
        });
      }

      // Cleanup intelligence extractor session data
      this.components.intelligenceExtractor.clearSession(sessionId);

      return true;
    } catch (error) {
      logger.error('Failed to archive session and report', {
        category: LogCategory.SYSTEM,
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Attempt to recover from workflow error
   */
  private async attemptRecovery(state: WorkflowState): Promise<WorkflowResult> {
    logger.info('Attempting workflow recovery', {
      category: LogCategory.SYSTEM,
      sessionId: state.sessionId,
      failedStep: state.currentStep
    });

    // Return safe fallback response
    return {
      success: true,
      agentReply: this.getFallbackResponse(),
      shouldContinue: false,
      scamDetected: state.detectionResult?.isScam || false,
      confidence: state.detectionResult?.confidence || 0,
      sessionArchived: false
    };
  }

  /**
   * Get default persona for new sessions
   */
  private getDefaultPersona(): PersonaProfile {
    const personas: PersonaProfile[] = [
      {
        name: 'Rajesh Kumar',
        age: 45,
        background: 'Small business owner in Mumbai',
        personality: ['trusting', 'family-oriented', 'cautious with technology'],
        vulnerabilities: ['limited tech knowledge', 'eager to help family'],
        responseStyle: {
          tone: 'polite',
          formality: 'formal',
          verbosity: 'moderate',
          emotionalRange: ['calm', 'friendly']
        }
      },
      {
        name: 'Priya Sharma',
        age: 35,
        background: 'Homemaker in Delhi',
        personality: ['caring', 'trusting', 'family-oriented'],
        vulnerabilities: ['limited financial knowledge', 'wants to help children'],
        responseStyle: {
          tone: 'warm',
          formality: 'casual',
          verbosity: 'moderate',
          emotionalRange: ['caring', 'concerned', 'hopeful']
        }
      }
    ];

    return personas[Math.floor(Math.random() * personas.length)]!;
  }

  /**
   * Get fallback response for errors
   */
  private getFallbackResponse(): string {
    const responses = [
      "I'm sorry, I didn't understand that clearly.",
      "Could you please repeat that?",
      "I'm having trouble following. Can you explain again?"
    ];
    return responses[Math.floor(Math.random() * responses.length)]!;
  }

  /**
   * Get non-scam response
   */
  private getNonScamResponse(): string {
    return 'Thank you for your message. How can I help you today?';
  }

  /**
   * Get workflow state for debugging
   */
  getWorkflowState(sessionId: string): WorkflowState | undefined {
    return this.workflowStates.get(sessionId);
  }

  /**
   * Clear workflow state
   */
  clearWorkflowState(sessionId: string): void {
    this.workflowStates.delete(sessionId);
  }
}
