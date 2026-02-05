/**
 * Channel-specific types and enums
 */

export enum ChannelType {
  SMS = 'sms',
  WHATSAPP = 'whatsapp',
  EMAIL = 'email',
  CHAT = 'chat',
}

export interface ChannelMetadata {
  channel: ChannelType;
  platform?: string;
  deviceInfo?: string;
  timestamp: number;
  messageFormat?: 'text' | 'html' | 'markdown';
  attachments?: AttachmentMetadata[];
}

export interface AttachmentMetadata {
  type: 'image' | 'video' | 'audio' | 'document' | 'unknown';
  filename?: string;
  size?: number;
  mimeType?: string;
  url?: string;
}

export interface ProcessedMessage {
  text: string;
  metadata: ChannelMetadata;
  extractedText?: string;
  hasAttachments: boolean;
  isSafe: boolean;
}

export interface ChannelConfig {
  maxMessageLength: number;
  supportsFormatting: boolean;
  supportsAttachments: boolean;
  responseDelay: number; // milliseconds
  personaAdaptations: {
    formalityLevel: 'casual' | 'formal' | 'mixed';
    emojiUsage: 'none' | 'minimal' | 'moderate' | 'frequent';
    responseLength: 'short' | 'medium' | 'long';
  };
}
