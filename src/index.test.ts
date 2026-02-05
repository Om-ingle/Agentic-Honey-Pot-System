/**
 * Basic tests for system initialization and core types
 */

import * as fc from 'fast-check';
import { initializeSystem, SystemConfiguration } from './index';
import { messageGenerator, personaGenerator } from './test/generators';

describe('System Initialization', () => {
  test('should initialize with default configuration', () => {
    const config = initializeSystem();

    expect(config).toBeDefined();
    expect(config.detection.scamThreshold).toBe(0.7);
    expect(config.detection.supportedLanguages).toContain('en');
    expect(config.conversation.maxTurns).toBe(50);
    expect(config.api.rateLimits['requestsPerMinute']).toBe(60);
  });

  test('should merge custom configuration with defaults', () => {
    const customConfig: Partial<SystemConfiguration> = {
      detection: {
        scamThreshold: 0.9,
        confidenceThreshold: 0.85,
        supportedLanguages: ['en', 'hi'],
        modelVersions: { scamDetector: '2.0.0' },
      },
    };

    const config = initializeSystem(customConfig);

    expect(config.detection.scamThreshold).toBe(0.9);
    expect(config.detection.confidenceThreshold).toBe(0.85);
    expect(config.detection.supportedLanguages).toEqual(['en', 'hi']);
    expect(config.detection.modelVersions['scamDetector']).toBe('2.0.0');

    // Should preserve other defaults
    expect(config.conversation.maxTurns).toBe(50);
    expect(config.api.rateLimits['requestsPerMinute']).toBe(60);
  });
});

describe('Property-Based Tests - Core Types', () => {
  test('Message generator produces valid messages', () => {
    fc.assert(
      fc.property(messageGenerator, message => {
        expect(message.id).toBeDefined();
        expect(message.sessionId).toBeDefined();
        expect(['user', 'agent']).toContain(message.sender);
        expect(typeof message.text).toBe('string');
        expect(message.text.length).toBeGreaterThan(0);
        expect(typeof message.timestamp).toBe('number');
        expect(message.timestamp).toBeGreaterThan(0);
        expect(message.metadata).toBeDefined();
        expect(['sms', 'whatsapp', 'email', 'chat']).toContain(
          message.metadata.channel
        );
        expect(['en', 'hi', 'ta', 'te']).toContain(message.metadata.language);
        expect(typeof message.metadata.processed).toBe('boolean');
      }),
      { numRuns: 100 }
    );
  });

  test('Persona generator produces valid personas', () => {
    fc.assert(
      fc.property(personaGenerator, persona => {
        expect(typeof persona.name).toBe('string');
        expect(persona.name.length).toBeGreaterThan(0);
        expect(typeof persona.age).toBe('number');
        expect(persona.age).toBeGreaterThanOrEqual(18);
        expect(persona.age).toBeLessThanOrEqual(80);
        expect(typeof persona.background).toBe('string');
        expect(persona.background.length).toBeGreaterThanOrEqual(20);
        expect(Array.isArray(persona.personality)).toBe(true);
        expect(persona.personality.length).toBeGreaterThan(0);
        expect(Array.isArray(persona.vulnerabilities)).toBe(true);
        expect(persona.vulnerabilities.length).toBeGreaterThan(0);
        expect(persona.responseStyle).toBeDefined();
        expect(['friendly', 'cautious', 'curious', 'trusting']).toContain(
          persona.responseStyle.tone
        );
        expect(['casual', 'formal', 'mixed']).toContain(
          persona.responseStyle.formality
        );
        expect(['concise', 'moderate', 'verbose']).toContain(
          persona.responseStyle.verbosity
        );
      }),
      { numRuns: 100 }
    );
  });
});
