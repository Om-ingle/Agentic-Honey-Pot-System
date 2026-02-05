/**
 * Unit tests for Multimedia Handler
 */

import { MultimediaHandler } from './multimedia-handler';
import { AttachmentMetadata, ChannelMetadata, ChannelType } from './types';

describe('MultimediaHandler', () => {
  let handler: MultimediaHandler;

  beforeEach(() => {
    handler = new MultimediaHandler();
  });

  describe('validateAttachment', () => {
    it('should validate safe text attachments', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'document.txt',
        size: 1024,
        mimeType: 'text/plain',
      };
      expect(handler.validateAttachment(attachment)).toBe(true);
    });

    it('should validate safe image attachments', () => {
      const attachment: AttachmentMetadata = {
        type: 'image',
        filename: 'photo.jpg',
        size: 500000,
        mimeType: 'image/jpeg',
      };
      expect(handler.validateAttachment(attachment)).toBe(true);
    });

    it('should reject executable files', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'malware.exe',
        size: 1024,
        mimeType: 'application/x-msdownload',
      };
      expect(handler.validateAttachment(attachment)).toBe(false);
    });

    it('should reject oversized files', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'large.txt',
        size: 20 * 1024 * 1024, // 20MB
        mimeType: 'text/plain',
      };
      expect(handler.validateAttachment(attachment)).toBe(false);
    });

    it('should reject dangerous extensions', () => {
      const dangerousFiles = [
        'script.js',
        'batch.bat',
        'command.cmd',
        'virus.vbs',
      ];

      dangerousFiles.forEach((filename) => {
        const attachment: AttachmentMetadata = {
          type: 'document',
          filename,
          size: 1024,
        };
        expect(handler.validateAttachment(attachment)).toBe(false);
      });
    });
  });

  describe('isSafeForTextExtraction', () => {
    it('should allow text extraction from plain text', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'document.txt',
        size: 1024,
        mimeType: 'text/plain',
      };
      expect(handler.isSafeForTextExtraction(attachment)).toBe(true);
    });

    it('should allow text extraction from HTML', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'page.html',
        size: 2048,
        mimeType: 'text/html',
      };
      expect(handler.isSafeForTextExtraction(attachment)).toBe(true);
    });

    it('should not extract text from images', () => {
      const attachment: AttachmentMetadata = {
        type: 'image',
        filename: 'photo.jpg',
        size: 500000,
        mimeType: 'image/jpeg',
      };
      expect(handler.isSafeForTextExtraction(attachment)).toBe(false);
    });

    it('should not extract text from dangerous files', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'script.js',
        size: 1024,
        mimeType: 'application/javascript',
      };
      expect(handler.isSafeForTextExtraction(attachment)).toBe(false);
    });
  });

  describe('processMultimediaMessage', () => {
    const baseMetadata: ChannelMetadata = {
      channel: ChannelType.WHATSAPP,
      timestamp: Date.now(),
      messageFormat: 'text',
    };

    it('should process message without attachments', async () => {
      const result = await handler.processMultimediaMessage(
        'Hello',
        [],
        baseMetadata
      );
      expect(result.text).toBe('Hello');
      expect(result.hasAttachments).toBe(false);
      expect(result.isSafe).toBe(true);
    });

    it('should process message with safe attachments', async () => {
      const attachments: AttachmentMetadata[] = [
        {
          type: 'document',
          filename: 'document.txt',
          size: 1024,
          mimeType: 'text/plain',
        },
      ];

      const result = await handler.processMultimediaMessage(
        'Check this file',
        attachments,
        baseMetadata
      );
      expect(result.hasAttachments).toBe(true);
      expect(result.isSafe).toBe(true);
    });

    it('should mark message as unsafe with dangerous attachments', async () => {
      const attachments: AttachmentMetadata[] = [
        {
          type: 'document',
          filename: 'malware.exe',
          size: 1024,
          mimeType: 'application/x-msdownload',
        },
      ];

      const result = await handler.processMultimediaMessage(
        'Run this',
        attachments,
        baseMetadata
      );
      expect(result.hasAttachments).toBe(true);
      expect(result.isSafe).toBe(false);
    });

    it('should extract text from safe text attachments', async () => {
      const attachments: AttachmentMetadata[] = [
        {
          type: 'document',
          filename: 'document.txt',
          size: 1024,
          mimeType: 'text/plain',
        },
      ];

      const result = await handler.processMultimediaMessage(
        'Message text',
        attachments,
        baseMetadata
      );
      expect(result.extractedText).toBeDefined();
      expect(result.extractedText).toContain('document.txt');
    });
  });

  describe('sanitizeExtractedText', () => {
    it('should remove script tags', () => {
      const malicious = 'Hello <script>alert("xss")</script> world';
      const sanitized = handler.sanitizeExtractedText(malicious);
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).toContain('Hello');
      expect(sanitized).toContain('world');
    });

    it('should remove event handlers', () => {
      const malicious = '<div onclick="malicious()">Click me</div>';
      const sanitized = handler.sanitizeExtractedText(malicious);
      expect(sanitized).not.toContain('onclick');
    });

    it('should remove control characters', () => {
      const text = 'Hello\x00\x01\x02World';
      const sanitized = handler.sanitizeExtractedText(text);
      expect(sanitized).not.toMatch(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/);
    });

    it('should normalize whitespace', () => {
      const text = 'Hello    world   \n\n  test';
      const sanitized = handler.sanitizeExtractedText(text);
      expect(sanitized).not.toMatch(/\s{2,}/);
    });
  });

  describe('analyzeAttachmentSecurity', () => {
    it('should identify safe attachments', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'document.txt',
        size: 1024,
        mimeType: 'text/plain',
      };
      const analysis = handler.analyzeAttachmentSecurity(attachment);
      expect(analysis.isSafe).toBe(true);
      expect(analysis.risks).toHaveLength(0);
    });

    it('should identify oversized files', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'large.txt',
        size: 20 * 1024 * 1024,
        mimeType: 'text/plain',
      };
      const analysis = handler.analyzeAttachmentSecurity(attachment);
      expect(analysis.isSafe).toBe(false);
      expect(analysis.risks).toContain('File size exceeds maximum allowed');
    });

    it('should identify dangerous extensions', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'malware.exe',
        size: 1024,
      };
      const analysis = handler.analyzeAttachmentSecurity(attachment);
      expect(analysis.isSafe).toBe(false);
      expect(analysis.risks.some((r) => r.includes('Dangerous file extension'))).toBe(true);
    });

    it('should identify double extensions', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'document.pdf.exe',
        size: 1024,
      };
      const analysis = handler.analyzeAttachmentSecurity(attachment);
      expect(analysis.isSafe).toBe(false);
      expect(analysis.risks.some((r) => r.includes('double extension'))).toBe(true);
    });

    it('should identify MIME type mismatches', () => {
      const attachment: AttachmentMetadata = {
        type: 'document',
        filename: 'document.txt',
        size: 1024,
        mimeType: 'image/jpeg',
      };
      const analysis = handler.analyzeAttachmentSecurity(attachment);
      expect(analysis.isSafe).toBe(false);
      expect(analysis.risks.some((r) => r.includes('MIME type'))).toBe(true);
    });

    it('should identify suspicious URLs', () => {
      const suspiciousUrls = [
        'http://192.168.1.1/file.txt',
        'http://malicious.tk/file.txt',
        'http://a.b.c.d.e.example.com/file.txt',
      ];

      suspiciousUrls.forEach((url) => {
        const attachment: AttachmentMetadata = {
          type: 'document',
          filename: 'file.txt',
          size: 1024,
          mimeType: 'text/plain',
          url,
        };
        const analysis = handler.analyzeAttachmentSecurity(attachment);
        expect(analysis.isSafe).toBe(false);
        expect(analysis.risks.some((r) => r.includes('suspicious'))).toBe(true);
      });
    });
  });
});
