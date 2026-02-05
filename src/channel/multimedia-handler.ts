/**
 * Multimedia Message Handler
 * Safely extracts text from multimedia messages without executing malicious content
 */

import { AttachmentMetadata, ProcessedMessage, ChannelMetadata } from './types';

export class MultimediaHandler {
  private readonly SAFE_MIME_TYPES = new Set([
    'text/plain',
    'text/html',
    'text/csv',
    'application/json',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
  ]);

  private readonly MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly DANGEROUS_EXTENSIONS = new Set([
    'exe',
    'bat',
    'cmd',
    'com',
    'scr',
    'vbs',
    'js',
    'jar',
    'app',
    'dmg',
    'pkg',
  ]);

  /**
   * Process multimedia message safely
   */
  async processMultimediaMessage(
    text: string,
    attachments: AttachmentMetadata[],
    metadata: ChannelMetadata
  ): Promise<ProcessedMessage> {
    const processedMessage: ProcessedMessage = {
      text: text,
      metadata: metadata,
      hasAttachments: attachments.length > 0,
      isSafe: true,
    };

    if (attachments.length === 0) {
      return processedMessage;
    }

    // Validate all attachments
    const validationResults = attachments.map((attachment) =>
      this.validateAttachment(attachment)
    );

    // Mark as unsafe if any attachment is dangerous
    processedMessage.isSafe = validationResults.every((result) => result);

    // Extract text from safe attachments
    const extractedTexts: string[] = [];
    for (const attachment of attachments) {
      if (this.isSafeForTextExtraction(attachment)) {
        const extracted = await this.extractTextFromAttachment(attachment);
        if (extracted) {
          extractedTexts.push(extracted);
        }
      }
    }

    if (extractedTexts.length > 0) {
      processedMessage.extractedText = extractedTexts.join('\n\n');
    }

    return processedMessage;
  }

  /**
   * Validate attachment for security
   */
  validateAttachment(attachment: AttachmentMetadata): boolean {
    // Check file size
    if (attachment.size && attachment.size > this.MAX_ATTACHMENT_SIZE) {
      return false;
    }

    // Check file extension
    if (attachment.filename) {
      const extension = this.getFileExtension(attachment.filename);
      if (this.DANGEROUS_EXTENSIONS.has(extension.toLowerCase())) {
        return false;
      }
    }

    // Check MIME type
    if (
      attachment.mimeType &&
      !this.SAFE_MIME_TYPES.has(attachment.mimeType)
    ) {
      // Allow unknown image types but not executables
      if (!attachment.mimeType.startsWith('image/')) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check if attachment is safe for text extraction
   */
  isSafeForTextExtraction(attachment: AttachmentMetadata): boolean {
    if (!this.validateAttachment(attachment)) {
      return false;
    }

    // Only extract text from text-based formats
    const textMimeTypes = [
      'text/plain',
      'text/html',
      'text/csv',
      'application/json',
    ];

    return (
      attachment.mimeType !== undefined &&
      textMimeTypes.includes(attachment.mimeType)
    );
  }

  /**
   * Extract text from attachment without executing content
   */
  async extractTextFromAttachment(
    attachment: AttachmentMetadata
  ): Promise<string | null> {
    // In a real implementation, this would:
    // 1. Download the attachment to a sandboxed environment
    // 2. Use safe parsing libraries to extract text
    // 3. Sanitize the extracted content
    // 4. Return the safe text

    // For now, return a placeholder indicating text extraction would occur
    if (!attachment.mimeType) {
      return null;
    }

    switch (attachment.mimeType) {
      case 'text/plain':
        return this.extractPlainText(attachment);
      case 'text/html':
        return this.extractHTMLText(attachment);
      case 'text/csv':
        return this.extractCSVText(attachment);
      case 'application/json':
        return this.extractJSONText(attachment);
      default:
        return null;
    }
  }

  /**
   * Sanitize extracted text to remove malicious content
   */
  sanitizeExtractedText(text: string): string {
    // Remove script tags and event handlers
    let sanitized = text.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      ''
    );
    sanitized = sanitized.replace(/on\w+\s*=\s*["'][^"']*["']/gi, '');

    // Remove null bytes and control characters
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // Remove excessive whitespace
    sanitized = sanitized.trim().replace(/\s+/g, ' ');

    return sanitized;
  }

  /**
   * Analyze attachment for suspicious patterns
   */
  analyzeAttachmentSecurity(attachment: AttachmentMetadata): {
    isSafe: boolean;
    risks: string[];
  } {
    const risks: string[] = [];

    // Check file size
    if (attachment.size && attachment.size > this.MAX_ATTACHMENT_SIZE) {
      risks.push('File size exceeds maximum allowed');
    }

    // Check extension
    if (attachment.filename) {
      const extension = this.getFileExtension(attachment.filename);
      if (this.DANGEROUS_EXTENSIONS.has(extension.toLowerCase())) {
        risks.push(`Dangerous file extension: ${extension}`);
      }

      // Check for double extensions
      if (this.hasDoubleExtension(attachment.filename)) {
        risks.push('File has suspicious double extension');
      }
    }

    // Check MIME type mismatch
    if (attachment.filename && attachment.mimeType) {
      const extension = this.getFileExtension(attachment.filename);
      if (!this.mimeTypeMatchesExtension(attachment.mimeType, extension)) {
        risks.push('MIME type does not match file extension');
      }
    }

    // Check for suspicious URLs
    if (attachment.url) {
      if (this.isSuspiciousURL(attachment.url)) {
        risks.push('Attachment URL appears suspicious');
      }
    }

    return {
      isSafe: risks.length === 0,
      risks,
    };
  }

  // Private helper methods

  private getFileExtension(filename: string): string {
    const parts = filename.split('.');
    return parts.length > 1 ? parts[parts.length - 1] : '';
  }

  private hasDoubleExtension(filename: string): boolean {
    const parts = filename.split('.');
    return parts.length > 2;
  }

  private mimeTypeMatchesExtension(
    mimeType: string,
    extension: string
  ): boolean {
    const mimeMap: Record<string, string[]> = {
      'text/plain': ['txt', 'text'],
      'text/html': ['html', 'htm'],
      'text/csv': ['csv'],
      'application/json': ['json'],
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/gif': ['gif'],
    };

    const expectedExtensions = mimeMap[mimeType];
    return (
      expectedExtensions !== undefined &&
      expectedExtensions.includes(extension.toLowerCase())
    );
  }

  private isSuspiciousURL(url: string): boolean {
    try {
      const urlObj = new URL(url);

      // Check for IP addresses instead of domains
      if (/^\d+\.\d+\.\d+\.\d+$/.test(urlObj.hostname)) {
        return true;
      }

      // Check for suspicious TLDs
      const suspiciousTLDs = ['.tk', '.ml', '.ga', '.cf', '.gq'];
      if (suspiciousTLDs.some((tld) => urlObj.hostname.endsWith(tld))) {
        return true;
      }

      // Check for excessive subdomains
      const subdomains = urlObj.hostname.split('.');
      if (subdomains.length > 4) {
        return true;
      }

      return false;
    } catch {
      return true; // Invalid URL is suspicious
    }
  }

  private async extractPlainText(
    attachment: AttachmentMetadata
  ): Promise<string | null> {
    // Placeholder for actual text extraction
    // In real implementation, would fetch and parse the file
    return `[Text extracted from ${attachment.filename || 'attachment'}]`;
  }

  private async extractHTMLText(
    attachment: AttachmentMetadata
  ): Promise<string | null> {
    // Placeholder for HTML text extraction
    // Would strip HTML tags and extract text content
    return `[HTML text extracted from ${attachment.filename || 'attachment'}]`;
  }

  private async extractCSVText(
    attachment: AttachmentMetadata
  ): Promise<string | null> {
    // Placeholder for CSV text extraction
    return `[CSV data extracted from ${attachment.filename || 'attachment'}]`;
  }

  private async extractJSONText(
    attachment: AttachmentMetadata
  ): Promise<string | null> {
    // Placeholder for JSON text extraction
    return `[JSON data extracted from ${attachment.filename || 'attachment'}]`;
  }
}
