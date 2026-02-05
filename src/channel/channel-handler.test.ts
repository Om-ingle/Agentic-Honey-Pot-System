/**
 * Unit tests for Channel Handler
 */

import { MultiChannelHandler } from './channel-handler';
import { ChannelType } from './types';
import { PersonaProfile } from '../types/core';

describe('MultiChannelHandler', () => {
  let handler: MultiChannelHandler;

  beforeEach(() => {
    handler = new MultiChannelHandler();
  });

  describe('validateChannel', () => {
    it('should validate supported channels', () => {
      expect(handler.validateChannel('sms')).toBe(true);
      expect(handler.validateChannel('whatsapp')).toBe(true);
      expect(handler.validateChannel('email')).toBe(true);
      expect(handler.validateChannel('chat')).toBe(true);
    });

    it('should reject unsupported channels', () => {
      expect(handler.validateChannel('telegram')).toBe(false);
      expect(handler.validateChannel('slack')).toBe(false);
      expect(handler.validateChannel('')).toBe(false);
    });

    it('should be case-insensitive', () => {
      expect(handler.validateChannel('SMS')).toBe(true);
      expect(handler.validateChannel('WhatsApp')).toBe(true);
      expect(handler.validateChannel('EMAIL')).toBe(true);
    });
  });

  describe('processMessage', () => {
    it('should process SMS messages', async () => {
      const message = 'Hello, I need help with my account';
      const result = await handler.processMessage(message, 'sms');
      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });

    it('should process WhatsApp messages', async () => {
      const message = 'Hi! Can you help me? 😊';
      const result = await handler.processMessage(message, 'whatsapp');
      expect(result).toBeTruthy();
    });

    it('should process email messages', async () => {
      const message = '<p>Dear Sir, I need assistance</p>';
      const result = await handler.processMessage(message, 'email');
      expect(result).toBeTruthy();
      expect(result).not.toContain('<p>');
    });

    it('should normalize whitespace', async () => {
      const message = 'Hello    world   \n\n  test';
      const result = await handler.processMessage(message, 'chat');
      expect(result).not.toMatch(/\s{2,}/);
    });

    it('should throw error for unsupported channels', async () => {
      await expect(
        handler.processMessage('test', 'unsupported')
      ).rejects.toThrow('Unsupported channel');
    });
  });

  describe('formatResponse', () => {
    it('should format SMS responses within length limit', () => {
      const response = 'This is a test response';
      const result = handler.formatResponse(response, 'sms');
      expect(result.length).toBeLessThanOrEqual(160);
    });

    it('should truncate long messages for SMS', () => {
      const longMessage = 'a'.repeat(200);
      const result = handler.formatResponse(longMessage, 'sms');
      expect(result.length).toBeLessThanOrEqual(160);
      expect(result).toContain('...');
    });

    it('should preserve formatting for WhatsApp', () => {
      const response = '*Bold* and _italic_ text';
      const result = handler.formatResponse(response, 'whatsapp');
      expect(result).toContain('*Bold*');
      expect(result).toContain('_italic_');
    });

    it('should remove formatting for SMS', () => {
      const response = '*Bold* and _italic_ text';
      const result = handler.formatResponse(response, 'sms');
      expect(result).not.toContain('*');
      expect(result).not.toContain('_');
    });

    it('should handle unsupported channels gracefully', () => {
      const response = 'Test message';
      const result = handler.formatResponse(response, 'unsupported');
      expect(result).toBe(response);
    });
  });

  describe('extractMetadata', () => {
    it('should extract metadata for SMS', () => {
      const metadata = handler.extractMetadata('Test message', 'sms');
      expect(metadata['channel']).toBe(ChannelType.SMS);
      expect(metadata['timestamp']).toBeDefined();
      expect(metadata['messageFormat']).toBeDefined();
    });

    it('should extract metadata for WhatsApp', () => {
      const metadata = handler.extractMetadata('Test message', 'whatsapp');
      expect(metadata['channel']).toBe(ChannelType.WHATSAPP);
      expect(metadata['platform']).toBe('whatsapp');
    });

    it('should extract metadata for email', () => {
      const metadata = handler.extractMetadata('Test message', 'email');
      expect(metadata['channel']).toBe(ChannelType.EMAIL);
      expect(metadata['platform']).toBe('email');
    });

    it('should detect message format', () => {
      const htmlMetadata = handler.extractMetadata(
        '<p>HTML message</p>',
        'email'
      );
      expect(htmlMetadata['messageFormat']).toBe('html');

      const markdownMetadata = handler.extractMetadata(
        '# Markdown heading',
        'chat'
      );
      expect(markdownMetadata['messageFormat']).toBe('markdown');

      const textMetadata = handler.extractMetadata('Plain text', 'sms');
      expect(textMetadata['messageFormat']).toBe('text');
    });
  });

  describe('adaptPersonaForChannel', () => {
    const basePersona: PersonaProfile = {
      name: 'Test User',
      age: 30,
      background: 'Test background',
      personality: ['friendly', 'helpful'],
      vulnerabilities: ['trusting'],
      responseStyle: {
        tone: 'friendly',
        formality: 'casual',
        verbosity: 'moderate',
        emotionalRange: ['happy', 'concerned'],
      },
    };

    it('should adapt persona for SMS (casual, concise)', () => {
      const adapted = handler.adaptPersonaForChannel(basePersona, 'sms');
      expect(adapted.responseStyle.formality).toBe('casual');
      expect(adapted.responseStyle.verbosity).toBe('concise');
    });

    it('should adapt persona for email (formal, verbose)', () => {
      const adapted = handler.adaptPersonaForChannel(basePersona, 'email');
      expect(adapted.responseStyle.formality).toBe('formal');
      expect(adapted.responseStyle.verbosity).toBe('verbose');
    });

    it('should adapt persona for WhatsApp (casual, moderate)', () => {
      const adapted = handler.adaptPersonaForChannel(basePersona, 'whatsapp');
      expect(adapted.responseStyle.formality).toBe('casual');
      expect(adapted.responseStyle.verbosity).toBe('moderate');
    });

    it('should preserve other persona properties', () => {
      const adapted = handler.adaptPersonaForChannel(basePersona, 'chat');
      expect(adapted.name).toBe(basePersona.name);
      expect(adapted.age).toBe(basePersona.age);
      expect(adapted.personality).toEqual(basePersona.personality);
    });
  });
});
