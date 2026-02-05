/**
 * Conversational AI Engine
 * Manages AI-powered conversations with scammers
 */

import { ConversationEngine } from '../types/interfaces';
import {
  ConversationContext,
  PersonaProfile,
  AgentResponse,
  PersonaUpdates,
  Message
} from '../types/core';
import { PersonaManager } from './persona-manager';
import { LLMProvider } from './llm-provider';
import { ConversationStrategyManager } from './conversation-strategy';
import { ResponseFilter } from './response-filter';

export interface ConversationEngineConfig {
  maxTurns: number;
  maxDuration: number; // in milliseconds
  disengagementTriggers: string[];
  safetyThreshold: number;
  consistencyCheckInterval: number; // check every N messages
}

export class ConversationEngineImpl implements ConversationEngine {
  private personaManager: PersonaManager;
  private llmProvider: LLMProvider;
  private conversationStrategy: ConversationStrategyManager;
  private responseFilter: ResponseFilter;
  private config: ConversationEngineConfig;
  private conversationMetrics: Map<string, ConversationMetrics> = new Map();

  constructor(
    personaManager: PersonaManager,
    llmProvider: LLMProvider,
    conversationStrategy: ConversationStrategyManager,
    responseFilter: ResponseFilter,
    config: ConversationEngineConfig
  ) {
    this.personaManager = personaManager;
    this.llmProvider = llmProvider;
    this.conversationStrategy = conversationStrategy;
    this.responseFilter = responseFilter;
    this.config = config;
  }

  /**
   * Generate contextually appropriate response
   */
  async generateResponse(
    message: string,
    context: ConversationContext,
    persona: PersonaProfile
  ): Promise<AgentResponse> {
    try {
      // Update conversation metrics
      this.updateConversationMetrics(context.sessionId, message);

      // Check if conversation should continue
      if (this.shouldDisengage(context)) {
        return this.generateDisengagementResponse(context, persona);
      }

      // Check persona consistency periodically
      if (this.shouldCheckConsistency(context)) {
        const consistencyCheck = this.personaManager.checkPersonaConsistency(context.sessionId, context);
        if (!consistencyCheck.isConsistent) {
          console.warn(`Persona consistency issues for session ${context.sessionId}:`, consistencyCheck.violations);
        }
      }

      // Generate conversation strategy
      const strategy = this.conversationStrategy.generateStrategy(context, persona);

      // Create prompt for LLM
      const prompt = this.buildConversationPrompt(message, context, persona, strategy);

      // Generate response using LLM
      const llmResponse = await this.llmProvider.generateResponse(prompt, {
        maxTokens: this.getMaxTokensForPersona(persona),
        temperature: this.getTemperatureForPersona(persona),
        sessionId: context.sessionId
      });

      // Filter response for safety and compliance
      const filteredResponse = await this.responseFilter.filterResponse(llmResponse.text, persona, context);

      // Extract any intelligence from the conversation
      const extractedData = this.conversationStrategy.extractIntelligenceFromExchange(message, filteredResponse.text);

      // Determine if conversation should continue
      const shouldContinue = !this.shouldDisengage(context) &&
        !strategy.shouldDisengage &&
        filteredResponse.isSafe;

      return {
        text: filteredResponse.text,
        confidence: filteredResponse.confidence,
        shouldContinue,
        extractedData
      };

    } catch (error) {
      console.error(`Error generating response for session ${context.sessionId}:`, error);

      // Generate intelligent fallback response based on context
      return {
        text: this.generateIntelligentFallback(message, context, persona),
        confidence: 0.7,
        shouldContinue: true
      };
    }
  }

  /**
   * Generate intelligent fallback response when LLM fails
   */
  private generateIntelligentFallback(message: string, context: ConversationContext, persona: PersonaProfile): string {
    const messageLower = message.toLowerCase();
    const turnNumber = context.messageHistory.filter((msg: Message) => msg.sender === 'user').length;

    // Detect urgency and financial keywords
    const hasUrgency = /urgent|immediately|now|quick|fast|hurry|minutes|seconds|warning|final/i.test(message);
    const hasAccount = /account|bank|card|number|\d{12,18}/i.test(message);
    const hasOTP = /otp|code|pin|password|verification|cvv/i.test(message);
    const hasPhone = /\d{10}|call|phone|mobile|whatsapp/i.test(message);
    const hasTime = /minutes?|seconds?|hours?|time|expire|block|suspend|lock/i.test(message);

    // Add randomness to responses
    const random = Math.random();

    // Progressive engagement strategy with variety
    if (turnNumber === 1) {
      // First response - show concern but hesitation
      if (hasUrgency && hasAccount) {
        const responses = [
          "Oh my! This sounds serious. But I'm not very good with these technical things. Can you help me understand what exactly is happening?",
          "Oh dear, this is worrying. I'm not sure I understand completely. Could you explain it to me again?",
          "This sounds urgent! But wait, I'm confused. Why would my account be compromised? I haven't done anything unusual.",
          "Oh no! Is this really from the bank? I'm a bit nervous about these things. How do I know this is legitimate?"
        ];
        return responses[Math.floor(random * responses.length)];
      }
      const responses = [
        "I'm a bit confused. Could you explain this to me slowly? I'm not very tech-savvy.",
        "Hello? I'm sorry, I didn't quite catch that. Could you repeat what you said?",
        "Oh, you're from the bank? I wasn't expecting a call. What is this about exactly?",
        "I'm not sure I understand. Can you tell me your name and which department you're calling from?"
      ];
      return responses[Math.floor(random * responses.length)];
    }

    if (turnNumber === 2) {
      // Second response - ask clarifying questions
      if (hasOTP) {
        const responses = [
          "You're asking for an OTP? I just got a message on my phone with some numbers. Is that what you need? But my son told me never to share these codes...",
          "Wait, you want the OTP? I have it here on my phone. But isn't that supposed to be secret? I'm a bit confused.",
          "An OTP code? Let me see... I got something on my phone. But how do I know you're really from the bank?",
          "You need the verification code? I'm not comfortable sharing that. Can I call the bank directly to confirm this?"
        ];
        return responses[Math.floor(random * responses.length)];
      }
      if (hasAccount) {
        const responses = [
          "My account number? I have it written down somewhere. But why do you need it? Isn't it already in your system?",
          "You want my account number? Let me find my passbook. But wait, shouldn't you already have this information?",
          "I'm not sure I should give that over the phone. Can you tell me your employee ID first?",
          "My account details? I keep them in a safe place. But why exactly do you need this? What's the problem with my account?"
        ];
        return responses[Math.floor(random * responses.length)];
      }
      const responses = [
        "I want to help, but I need to make sure this is legitimate. Can you tell me your employee ID or office number?",
        "This seems unusual. Can you give me a number I can call back to verify this?",
        "I'm not comfortable with this. How can I be sure you're really from the bank?",
        "My son warned me about phone scams. Can you prove you're from the bank?"
      ];
      return responses[Math.floor(random * responses.length)];
    }

    if (turnNumber === 3) {
      // Third response - show willingness but seek validation
      if (hasTime && hasUrgency) {
        const responses = [
          "You're saying it's urgent, but I need to be careful. Can I call the bank's official number to verify this?",
          "I understand it's urgent, but my daughter told me to never rush with these things. Let me think for a moment.",
          "This is making me nervous. Can you transfer me to your supervisor? I want to make sure this is real.",
          "Wait, slow down. You're rushing me and that makes me uncomfortable. Is there another way to handle this?"
        ];
        return responses[Math.floor(random * responses.length)];
      }
      if (hasPhone) {
        const responses = [
          "Should I call the bank's customer service number on the back of my card to verify this? Or can you transfer me to your supervisor?",
          "I have the bank's phone number from my card. Let me call them directly to confirm this is legitimate.",
          "Can you give me your direct number so I can call you back after I verify this with the bank?",
          "I'd rather visit the branch in person. This is too confusing over the phone."
        ];
        return responses[Math.floor(random * responses.length)];
      }
      const responses = [
        "My neighbor had a similar call last month and it turned out to be a scam. How can I be sure you're really from the bank?",
        "I'm getting suspicious now. This doesn't feel right. Can you send me an official email or letter?",
        "I think I should talk to my son about this first. He handles all my banking matters.",
        "This is too complicated. I'd prefer to go to the bank branch tomorrow and sort this out in person."
      ];
      return responses[Math.floor(random * responses.length)];
    }

    if (turnNumber === 4) {
      // Fourth response - stalling while appearing cooperative
      const responses = [
        "Okay, let me find my reading glasses first. The numbers are very small on this card. Can you hold on for a minute?",
        "Just a moment, I need to find my bank documents. They're somewhere in my drawer. Please wait.",
        "Hold on, my phone is ringing. Can you call me back in 5 minutes?",
        "I'm having trouble hearing you. The connection is not good. Can you speak louder?"
      ];
      return responses[Math.floor(random * responses.length)];
    }

    if (turnNumber >= 5 && turnNumber <= 7) {
      // Mid-conversation - continue stalling with variety
      const responses = [
        "I'm having trouble reading the numbers. The card is quite old. Can you call me back in 10 minutes?",
        "My phone battery is dying. Let me charge it and call you back at your office number.",
        "I think I should visit the bank branch in person. This seems too complicated over the phone.",
        "My son just came home. He handles all my banking. Let me ask him about this first.",
        "Wait, I need to use the bathroom. Can you hold for a few minutes?",
        "I'm getting a headache from all this stress. Can we continue this later?",
        "Let me write this down. I'm old and I forget things. What was your name again?",
        "I need to take my medicine now. It's very important. Can you call back in an hour?"
      ];
      return responses[Math.floor(random * responses.length)];
    }

    if (turnNumber >= 8) {
      // Late conversation - more resistance
      const responses = [
        "You know what, I'm not comfortable with this anymore. I'm going to hang up and call the bank myself.",
        "This has gone on too long. I don't trust this. Please don't call me again.",
        "I'm going to report this call to the police. This feels like a scam to me.",
        "My son is here now and he says this is definitely a scam. Stop calling me!",
        "I've had enough. I'm blocking this number. Goodbye.",
        "You're being very pushy and that's not how my bank usually operates. I'm ending this call."
      ];
      return responses[Math.floor(random * responses.length)];
    }

    return "I need to think about this carefully. Can we continue this conversation later?";
  }

  /**
   * Update persona for a session
   */
  updatePersona(sessionId: string, updates: PersonaUpdates): void {
    this.personaManager.updateSessionPersona(sessionId, updates);
  }

  /**
   * Determine if conversation should be disengaged
   */
  shouldDisengage(context: ConversationContext): boolean {
    const metrics = this.conversationMetrics.get(context.sessionId);

    // Check turn limit
    if (context.messageHistory.length >= this.config.maxTurns * 2) { // *2 because history includes both user and agent messages
      return true;
    }

    // Check duration limit
    if (metrics) {
      const duration = Date.now() - metrics.startTime;
      if (duration >= this.config.maxDuration) {
        return true;
      }
    }

    // Check for disengagement triggers in recent messages
    const recentUserMessages = context.messageHistory
      .filter((msg: Message) => msg.sender === 'user')
      .slice(-3)
      .map((msg: Message) => msg.text.toLowerCase());

    const hasDisengagementTrigger = this.config.disengagementTriggers.some(trigger =>
      recentUserMessages.some((message: string) => message.includes(trigger.toLowerCase()))
    );

    if (hasDisengagementTrigger) {
      return true;
    }

    // Check if intelligence extraction goals are met
    const intelligenceGoalsMet = this.conversationStrategy.areIntelligenceGoalsMet(context);
    if (intelligenceGoalsMet) {
      return true;
    }

    // Check for suspicious behavior patterns
    if (metrics && metrics.suspiciousPatterns > 3) {
      return true;
    }

    return false;
  }

  /**
   * Build conversation prompt for LLM
   */
  private buildConversationPrompt(
    message: string,
    context: ConversationContext,
    persona: PersonaProfile,
    strategy: any // Using any for now to avoid complex type definition
  ): string {
    const conversationHistory = this.formatConversationHistory(context.messageHistory);
    const turnNumber = context.messageHistory.filter((msg: Message) => msg.sender === 'user').length;

    const prompt = `You are ${persona.name}, a ${persona.age}-year-old ${persona.background}. You are ${persona.personality.join(', ')}.

CONVERSATION SO FAR:
${conversationHistory}

SCAMMER'S LATEST MESSAGE:
"${message}"

YOUR TASK:
This is turn ${turnNumber} of the conversation. Respond naturally as ${persona.name} would. 
- Be conversational and believable
- Show appropriate emotions (concern, confusion, hesitation)
- Ask clarifying questions when suspicious
- Stall for time when pressured
- Never give away that you know this is a scam
- Keep response under 50 words

RESPOND AS ${persona.name}:`;

    return prompt;
  }

  /**
   * Format conversation history for prompt
   */
  private formatConversationHistory(messages: Message[]): string {
    const recentMessages = messages.slice(-10); // Last 10 messages for context
    return recentMessages
      .map(msg => `${msg.sender === 'user' ? 'User' : 'You'}: ${msg.text}`)
      .join('\n');
  }

  /**
   * Get max tokens based on persona verbosity
   */
  private getMaxTokensForPersona(persona: PersonaProfile): number {
    switch (persona.responseStyle.verbosity) {
      case 'concise': return 150;
      case 'moderate': return 250;
      case 'verbose': return 400;
      default: return 250;
    }
  }

  /**
   * Get temperature based on persona personality
   */
  private getTemperatureForPersona(persona: PersonaProfile): number {
    // More analytical personalities get lower temperature (more deterministic)
    if (persona.personality.includes('analytical') || persona.personality.includes('methodical')) {
      return 0.3;
    }
    // More emotional/creative personalities get higher temperature
    if (persona.personality.includes('caring') || persona.personality.includes('trusting')) {
      return 0.7;
    }
    return 0.5; // Default
  }

  /**
   * Check if persona consistency should be checked
   */
  private shouldCheckConsistency(context: ConversationContext): boolean {
    const agentMessageCount = context.messageHistory.filter((msg: Message) => msg.sender === 'agent').length;
    return agentMessageCount > 0 && agentMessageCount % this.config.consistencyCheckInterval === 0;
  }

  /**
   * Generate disengagement response using LLM
   */
  private async generateDisengagementResponse(context: ConversationContext, persona: PersonaProfile): Promise<AgentResponse> {
    const prompt = `
You are ${persona.name}, a ${persona.age}-year-old ${persona.background}. You are ${persona.personality.join(', ')}.

Context: You are talking to a suspected scammer and you want to end the call/conversation.
Reason: The conversation has either gone on too long, or you are uncomfortable/suspicious.

Task: Generate a final message to end the conversation.
- Be consistent with your persona
- Give a plausible excuse (e.g., family member arriving, need to go to work/bank, battery dying)
- Be firm but natural
- Do not explicitly say "you are a scanner" or "this is a simulation"
- Keep it under 30 words

Disengagement Message:
`;

    try {
      const response = await this.llmProvider.generate(prompt, {
        temperature: 0.7,
        maxTokens: 50,
        sessionId: context.sessionId
      });

      return {
        text: response.trim().replace(/^"|"$/g, ''), // Cleanup quotes
        confidence: 0.95,
        shouldContinue: false,
        extractedData: undefined
      };

    } catch (error) {
      console.warn('LLM Disengagement failed, falling back to rule-based', error);

      const disengagementResponses = [
        "I need to go now, thank you for your time.",
        "I have to attend to something urgent. Take care.",
        "I'm not comfortable continuing this conversation.",
        "I think there might be some misunderstanding. I should go.",
        "I need to discuss this with my family first.",
        "My son just arrived, I'll let him handle this.",
        "I'm going to visit the bank personally to sort this out.",
        "This feels unsafe. I'm hanging up."
      ];

      const selectedResponse = disengagementResponses[Math.floor(Math.random() * disengagementResponses.length)];

      return {
        text: selectedResponse || "I need to go now.",
        confidence: 0.9,
        shouldContinue: false
      };
    }
  }

  /**
   * Generate fallback response for errors
   */
  private generateFallbackResponse(_persona: PersonaProfile): string {
    const fallbackResponses = [
      "I'm sorry, I didn't understand that clearly.",
      "Could you please repeat that?",
      "I'm having trouble following. Can you explain again?",
      "I need a moment to think about this."
    ];

    return fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)] || fallbackResponses[0];
  }

  /**
   * Update conversation metrics
   */
  private updateConversationMetrics(sessionId: string, message: string): void {
    if (!this.conversationMetrics.has(sessionId)) {
      this.conversationMetrics.set(sessionId, {
        startTime: Date.now(),
        messageCount: 0,
        suspiciousPatterns: 0,
        lastActivity: Date.now()
      });
    }

    const metrics = this.conversationMetrics.get(sessionId)!;
    metrics.messageCount++;
    metrics.lastActivity = Date.now();

    // Check for suspicious patterns
    const suspiciousKeywords = ['police', 'arrest', 'legal action', 'court', 'lawyer'];
    if (suspiciousKeywords.some(keyword => message.toLowerCase().includes(keyword))) {
      metrics.suspiciousPatterns++;
    }
  }

  /**
   * Clean up metrics for expired sessions
   */
  cleanupExpiredSessions(expiredSessionIds: string[]): void {
    expiredSessionIds.forEach(sessionId => {
      this.conversationMetrics.delete(sessionId);
    });
  }

  /**
   * Get conversation metrics for a session
   */
  getConversationMetrics(sessionId: string): ConversationMetrics | null {
    return this.conversationMetrics.get(sessionId) || null;
  }
}

interface ConversationMetrics {
  startTime: number;
  messageCount: number;
  suspiciousPatterns: number;
  lastActivity: number;
}

interface ConversationStrategyResult {
  description: string;
  goals: string[];
  shouldDisengage: boolean;
}