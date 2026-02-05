/**
 * Channel-specific configurations
 */

import { ChannelType, ChannelConfig } from './types';

export const CHANNEL_CONFIGS: Record<ChannelType, ChannelConfig> = {
  [ChannelType.SMS]: {
    maxMessageLength: 160,
    supportsFormatting: false,
    supportsAttachments: false,
    responseDelay: 2000,
    personaAdaptations: {
      formalityLevel: 'casual',
      emojiUsage: 'minimal',
      responseLength: 'short',
    },
  },
  [ChannelType.WHATSAPP]: {
    maxMessageLength: 4096,
    supportsFormatting: true,
    supportsAttachments: true,
    responseDelay: 3000,
    personaAdaptations: {
      formalityLevel: 'casual',
      emojiUsage: 'moderate',
      responseLength: 'medium',
    },
  },
  [ChannelType.EMAIL]: {
    maxMessageLength: 10000,
    supportsFormatting: true,
    supportsAttachments: true,
    responseDelay: 5000,
    personaAdaptations: {
      formalityLevel: 'formal',
      emojiUsage: 'none',
      responseLength: 'long',
    },
  },
  [ChannelType.CHAT]: {
    maxMessageLength: 2000,
    supportsFormatting: true,
    supportsAttachments: true,
    responseDelay: 1500,
    personaAdaptations: {
      formalityLevel: 'mixed',
      emojiUsage: 'moderate',
      responseLength: 'medium',
    },
  },
};

export function getChannelConfig(channel: string): ChannelConfig {
  const channelType = channel.toLowerCase() as ChannelType;
  return CHANNEL_CONFIGS[channelType] || CHANNEL_CONFIGS[ChannelType.CHAT];
}
