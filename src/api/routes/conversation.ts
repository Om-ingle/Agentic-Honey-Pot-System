/**
 * Conversation endpoint for processing scam detection and agent responses
 */

import { Router, Request, Response } from 'express';
import { APIRequest, APIResponse, Message, PersonaProfile, ConversationContext, SessionInitData } from '../../types';
import { validateAPIRequest } from '../validation/request-validator';
import { logger, LogCategory } from '../../logging';

export interface ConversationRouteConfig {
  scamDetector: any;
  conversationEngine: any;
  sessionManager: any;
  intelligenceExtractor: any;
}

/**
 * Create conversation router
 */
export function createConversationRouter(config: ConversationRouteConfig): Router {
  const router = Router();

  /**
   * POST /conversation
   * Main endpoint for processing messages and generating responses
   */
  router.post('/', async (req: Request, res: Response): Promise<void> => {
    const requestId = (req as any).requestId || 'unknown';

    try {
      // Validate request body
      const validation = validateAPIRequest(req.body);
      if (!validation.isValid) {
        logger.warn('Invalid API request', {
          category: LogCategory.API,
          requestId,
          errors: validation.errors
        });

        res.status(400).json({
          status: 'error',
          error: 'Bad Request',
          message: 'Invalid request format',
          details: validation.errors,
        });
        return;
      }

      const apiRequest: APIRequest = req.body;
      const { sessionId, message, metadata } = apiRequest;

      logger.info('Processing conversation request', {
        category: LogCategory.API,
        requestId,
        sessionId,
        channel: metadata.channel,
        language: metadata.language
      });

      // Check if components are available
      if (!config.scamDetector || !config.conversationEngine ||
        !config.sessionManager || !config.intelligenceExtractor) {
        logger.error('Application components not initialized', {
          category: LogCategory.API,
          requestId,
          sessionId
        });

        res.status(503).json({
          status: 'error',
          error: 'Service Unavailable',
          message: 'System components not initialized',
          sessionId
        });
        return;
      }

      // Step 1: Detect scam in the incoming message
      const detectionResult = await config.scamDetector.analyzeMessage(
        message.text,
        metadata.language || 'english'
      );

      logger.info('Scam detection completed', {
        category: LogCategory.DETECTION,
        requestId,
        sessionId,
        isScam: detectionResult.isScam,
        confidence: detectionResult.confidence,
        scamType: detectionResult.scamType
      });

      // Step 2: Check if session exists or create new one
      let session = config.sessionManager.getSession(sessionId);

      if (!session) {
        // Create default persona for new session
        const defaultPersona: PersonaProfile = {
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
        };

        const userMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          sessionId,
          sender: 'user',
          text: message.text,
          timestamp: message.timestamp,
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

        session = config.sessionManager.createSession(sessionInitData);

        logger.info('New session created', {
          category: LogCategory.SYSTEM,
          requestId,
          sessionId,
          persona: defaultPersona.name
        });
      } else {
        // Add message to existing session
        const userMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          sessionId,
          sender: 'user',
          text: message.text,
          timestamp: message.timestamp,
          metadata: {
            channel: metadata.channel,
            language: metadata.language,
            processed: true,
            scamIndicators: detectionResult.indicators
          }
        };

        config.sessionManager.addMessageToSession(sessionId, userMessage);

        logger.debug('Message added to existing session', {
          category: LogCategory.SYSTEM,
          requestId,
          sessionId
        });
      }

      // Step 3: Extract intelligence from the message
      const extractedIntelligence = await config.intelligenceExtractor.addMessageToSession(
        sessionId,
        message.text
      );

      logger.info('Intelligence extraction completed', {
        category: LogCategory.INTELLIGENCE,
        requestId,
        sessionId,
        bankAccounts: extractedIntelligence.bankAccounts.length,
        upiIds: extractedIntelligence.upiIds.length,
        phoneNumbers: extractedIntelligence.phoneNumbers.length,
        urls: extractedIntelligence.urls.length
      });

      // Step 4: Determine if agent should be activated
      const shouldActivateAgent = detectionResult.isScam &&
        detectionResult.confidence >= 0.40;

      let agentReply: string;
      let shouldContinue = false;

      if (shouldActivateAgent) {
        // Step 5: Generate agent response using conversation engine
        const conversationContext: ConversationContext = config.sessionManager.getConversationContext(sessionId);

        if (!conversationContext) {
          throw new Error('Failed to get conversation context');
        }

        const agentResponse = await config.conversationEngine.generateResponse(
          message.text,
          conversationContext,
          session.persona
        );

        agentReply = agentResponse.text;
        shouldContinue = agentResponse.shouldContinue;

        // Add agent response to session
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

        config.sessionManager.addMessageToSession(sessionId, agentMessage);

        logger.info('Agent response generated', {
          category: LogCategory.CONVERSATION,
          requestId,
          sessionId,
          shouldContinue,
          responseLength: agentReply.length
        });

        // Extract intelligence from agent's conversation
        if (agentResponse.extractedData) {
          await config.intelligenceExtractor.addMessageToSession(sessionId, agentReply);
        }
      } else {
        // Non-scam or low confidence - return standard response
        agentReply = 'Thank you for your message. How can I help you today?';
        shouldContinue = false;

        logger.info('Non-scam message, standard response sent', {
          category: LogCategory.API,
          requestId,
          sessionId
        });
      }

      // Step 6: Check if session should be archived
      const updatedSession = config.sessionManager.getSession(sessionId);
      if (updatedSession && !shouldContinue) {
        config.sessionManager.archiveSession(sessionId);

        logger.info('Session archived', {
          category: LogCategory.SYSTEM,
          requestId,
          sessionId,
          messageCount: updatedSession.messageCount
        });
      }

      // Step 7: Prepare and send response
      const response: APIResponse = {
        status: 'success',
        reply: agentReply,
        sessionId,
        metadata: {
          scamDetected: detectionResult.isScam,
          confidence: detectionResult.confidence,
          agentActivated: shouldActivateAgent,
        },
        metrics: {
          probDuration: updatedSession ? Date.now() - updatedSession.startTime : 0,
          turnCount: updatedSession ? updatedSession.messageCount : 0,
        },
        intelligence: updatedSession ? updatedSession.extractedIntelligence : undefined,
      };

      logger.info('Conversation request completed successfully', {
        category: LogCategory.API,
        requestId,
        sessionId,
        scamDetected: detectionResult.isScam,
        agentActivated: shouldActivateAgent
      });

      res.json(response);
    } catch (error) {
      logger.error('Error processing conversation request', {
        category: LogCategory.API,
        requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });

      res.status(500).json({
        status: 'error',
        error: 'Internal Server Error',
        message: 'Failed to process conversation request',
        sessionId: req.body?.sessionId || 'unknown',
      });
    }
  });

  return router;
}
