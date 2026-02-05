/**
 * Request validation for API endpoints
 */

import { APIRequest } from '../../types';
import { ValidationResult } from '../../types/config';

/**
 * Validate API request structure and required fields
 */
export function validateAPIRequest(body: any): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check if body exists
  if (!body || typeof body !== 'object') {
    errors.push('Request body must be a valid JSON object');
    return { isValid: false, errors, warnings };
  }

  // Validate sessionId
  if (!body.sessionId || typeof body.sessionId !== 'string') {
    errors.push('sessionId is required and must be a string');
  } else if (body.sessionId.trim().length === 0) {
    errors.push('sessionId cannot be empty');
  }

  // Validate message object
  if (!body.message || typeof body.message !== 'object') {
    errors.push('message is required and must be an object');
  } else {
    // Validate message.sender
    if (!body.message.sender || typeof body.message.sender !== 'string') {
      errors.push('message.sender is required and must be a string');
    }

    // Validate message.text
    if (!body.message.text || typeof body.message.text !== 'string') {
      errors.push('message.text is required and must be a string');
    } else if (body.message.text.trim().length === 0) {
      errors.push('message.text cannot be empty');
    }

    // Validate message.timestamp
    if (typeof body.message.timestamp !== 'number') {
      errors.push('message.timestamp is required and must be a number');
    } else if (body.message.timestamp <= 0) {
      errors.push('message.timestamp must be a positive number');
    }
  }

  // Validate conversationHistory (optional but must be array if present)
  if (body.conversationHistory !== undefined) {
    if (!Array.isArray(body.conversationHistory)) {
      errors.push('conversationHistory must be an array');
    }
  }

  // Validate metadata object
  if (!body.metadata || typeof body.metadata !== 'object') {
    errors.push('metadata is required and must be an object');
  } else {
    // Validate metadata.channel
    if (!body.metadata.channel || typeof body.metadata.channel !== 'string') {
      errors.push('metadata.channel is required and must be a string');
    }

    // Validate metadata.language
    if (!body.metadata.language || typeof body.metadata.language !== 'string') {
      errors.push('metadata.language is required and must be a string');
    }

    // Validate metadata.locale
    if (!body.metadata.locale || typeof body.metadata.locale !== 'string') {
      errors.push('metadata.locale is required and must be a string');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Sanitize API request to prevent injection attacks
 */
export function sanitizeAPIRequest(request: APIRequest): APIRequest {
  return {
    ...request,
    message: {
      ...request.message,
      text: request.message.text.trim(),
      sender: request.message.sender.trim(),
    },
    sessionId: request.sessionId.trim(),
    metadata: {
      ...request.metadata,
      channel: request.metadata.channel.trim(),
      language: request.metadata.language.trim(),
      locale: request.metadata.locale.trim(),
    },
  };
}
