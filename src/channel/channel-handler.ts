/**
 * Channel Handler Implementation
 * Handles message processing and formatting for different communication channels
 */

import { ChannelHandler } from '../types/interfaces';
import { ChannelType, ChannelMetadata, ProcessedMessage } from './types';
import { getChannelConfig } from './channel-config';
import { PersonaProfile } from '../types/core';

export class MultiChannelHandler implements ChannelHandler {
  private supportedChannels: Set<string>;

  constructor() {
    this.supportedChannels = new Set([
      ChannelType.SMS,
      ChannelType.WHATSAPP,
      ChannelType.EMAIL,
      ChannelType.CHAT,
    ]);
  }

  /**
   * Process incoming message based on channel type
   */
  async processMessage(message: string, channel: string): Promise<string> {
    if (!this.validateChannel(channel)) {
      throw new Error(`Unsupported channel: ${channel}`);
    }

    const channelType = channel.toLowerCase() as ChannelType;
    const config = getChannelConfig(channelType);

    // Clean and normalize message
    let processedText = this.normalizeMessage(message);

    // Apply channel-specific processing
    switch (channelType) {
      case ChannelType.SMS:
        processedText = this.processSMS(processedText);
        break;
      case ChannelType.WHATSAPP:
        processedText = this.processWhatsApp(processedText);
        break;
      case ChannelType.EMAIL:
        processedText = this.processEmail(processedText);
        break;
      case ChannelType.CHAT:
        processedText = this.processChat(processedText);
        break;
    }

    return processedText;
  }

  /**
   * Format response based on channel requirements
   */
  formatResponse(response: string, channel: string): string {
    if (!this.validateChannel(channel)) {
      return response;
    }

    const channelType = channel.toLowerCase() as ChannelType;
    const config = getChannelConfig(channelType);

    let formattedResponse = response;

    // Truncate if exceeds channel limits
    if (formattedResponse.length > config.maxMessageLength) {
      formattedResponse = this.truncateMessage(
        formattedResponse,
        config.maxMessageLength
      );
    }

    // Apply channel-specific formatting
    switch (channelType) {
      case ChannelType.SMS:
        formattedResponse = this.formatForSMS(formattedResponse);
        break;
      case ChannelType.WHATSAPP:
        formattedResponse = this.formatForWhatsApp(formattedResponse);
        break;
      case ChannelType.EMAIL:
        formattedResponse = this.formatForEmail(formattedResponse);
        break;
      case ChannelType.CHAT:
        formattedResponse = this.formatForChat(formattedResponse);
        break;
    }

    return formattedResponse;
  }

  /**
   * Validate if channel is supported
   */
  validateChannel(channel: string): boolean {
    return this.supportedChannels.has(channel.toLowerCase());
  }

  /**
   * Extract metadata from message and channel
   */
  extractMetadata(message: string, channel: string): Record<string, unknown> {
    const channelType = channel.toLowerCase() as ChannelType;
    const config = getChannelConfig(channelType);

    const metadata: Record<string, unknown> = {
      channel: channelType,
      timestamp: Date.now(),
      messageFormat: this.detectMessageFormat(message),
      attachments: [],
    };

    // Extract channel-specific metadata
    if (channelType === ChannelType.EMAIL) {
      metadata['platform'] = 'email';
    } else if (channelType === ChannelType.WHATSAPP) {
      metadata['platform'] = 'whatsapp';
    }

    return metadata;
  }

  /**
   * Adapt persona based on channel characteristics
   */
  adaptPersonaForChannel(
    persona: PersonaProfile,
    channel: string
  ): PersonaProfile {
    const config = getChannelConfig(channel);
    const adaptations = config.personaAdaptations;

    return {
      ...persona,
      responseStyle: {
        ...persona.responseStyle,
        formality: adaptations.formalityLevel,
        verbosity:
          adaptations.responseLength === 'short'
            ? 'concise'
            : adaptations.responseLength === 'long'
              ? 'verbose'
              : 'moderate',
      },
    };
  }

  // Private helper methods

  private normalizeMessage(message: string): string {
    // Remove excessive whitespace
    let normalized = message.trim().replace(/\s+/g, ' ');

    // Remove null bytes and control characters
    normalized = normalized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    return normalized;
  }

  private processSMS(message: string): string {
    // SMS-specific processing: remove formatting, keep plain text
    return message.replace(/[*_~`]/g, '');
  }

  private processWhatsApp(message: string): string {
    // WhatsApp-specific processing: preserve basic formatting
    return message;
  }

  private processEmail(message: string): string {
    // Email-specific processing: handle HTML if present
    // Strip HTML tags for security
    return message.replace(/<[^>]*>/g, '');
  }

  private processChat(message: string): string {
    // Chat-specific processing: preserve formatting
    return message;
  }

  private formatForSMS(response: string): string {
    // Remove formatting for SMS
    return response.replace(/[*_~`]/g, '');
  }

  private formatForWhatsApp(response: string): string {
    // Keep basic markdown formatting for WhatsApp
    return response;
  }

  private formatForEmail(response: string): string {
    // Add basic email formatting
    return response;
  }

  private formatForChat(response: string): string {
    // Keep formatting for chat
    return response;
  }

  private truncateMessage(message: string, maxLength: number): string {
    if (message.length <= maxLength) {
      return message;
    }

    // Truncate at word boundary
    const truncated = message.substring(0, maxLength - 3);
    const lastSpace = truncated.lastIndexOf(' ');

    if (lastSpace > maxLength * 0.8) {
      return truncated.substring(0, lastSpace) + '...';
    }

    return truncated + '...';
  }

  private detectMessageFormat(
    message: string
  ): 'text' | 'html' | 'markdown' {
    if (/<[^>]+>/.test(message)) {
      return 'html';
    }
    if (/[*_~`#]/.test(message)) {
      return 'markdown';
    }
    return 'text';
  }
}
