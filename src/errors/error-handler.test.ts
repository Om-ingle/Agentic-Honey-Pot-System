/**
 * Error Handler Tests
 */

import {
  ErrorHandler,
  RecoveryStrategy,
  sessionRecoveryStrategy,
  externalServiceRecoveryStrategy
} from './error-handler';
import {
  ApplicationError,
  DetectionError,
  SessionExpiredError,
  ExternalServiceError,
  ErrorCategory,
  ErrorSeverity
} from './error-types';

describe('ErrorHandler', () => {
  describe('Error Handling', () => {
    it('should handle application errors', async () => {
      const handler = new ErrorHandler({ enableLogging: false });
      const error = new DetectionError('Test error');
      
      await expect(handler.handle(error)).resolves.not.toThrow();
    });

    it('should handle generic errors', async () => {
      const handler = new ErrorHandler({ enableLogging: false });
      const error = new Error('Generic error');
      
      await expect(handler.handle(error)).resolves.not.toThrow();
    });

    it('should format error responses', () => {
      const handler = new ErrorHandler();
      const error = new DetectionError('Test error', {
        requestId: 'req-123',
        severity: ErrorSeverity.HIGH
      });
      
      const response = handler.formatErrorResponse(error);
      
      expect(response.error).toBe('DetectionError');
      expect(response.message).toBe('Test error');
      expect(response.category).toBe(ErrorCategory.DETECTION);
      expect(response.requestId).toBe('req-123');
    });

    it('should include details when requested', () => {
      const handler = new ErrorHandler();
      const error = new DetectionError('Test error', {
        metadata: { key: 'value' }
      });
      
      const response = handler.formatErrorResponse(error, true);
      
      expect(response.details).toEqual({ key: 'value' });
    });
  });

  describe('Recovery Strategies', () => {
    it('should register and use recovery strategies', async () => {
      const handler = new ErrorHandler({ enableLogging: false });
      let recovered = false;
      
      const strategy: RecoveryStrategy = {
        canRecover: (error) => error.message === 'recoverable',
        recover: async () => {
          recovered = true;
        }
      };
      
      handler.registerRecoveryStrategy(strategy);
      
      const error = new Error('recoverable');
      await handler.handle(error);
      
      expect(recovered).toBe(true);
    });

    it('should handle session recovery', () => {
      const error = new SessionExpiredError('session-123');
      expect(sessionRecoveryStrategy.canRecover(error)).toBe(true);
    });

    it('should handle external service recovery', () => {
      const error = new ExternalServiceError('gemini', 'timeout');
      expect(externalServiceRecoveryStrategy.canRecover(error)).toBe(true);
    });
  });

  describe('Function Wrapping', () => {
    it('should wrap async functions', async () => {
      const handler = new ErrorHandler({ enableLogging: false });
      
      const fn = async (x: number) => x * 2;
      const wrapped = handler.wrapAsync(fn);
      
      const result = await wrapped(5);
      expect(result).toBe(10);
    });

    it('should handle errors in wrapped async functions', async () => {
      const handler = new ErrorHandler({ enableLogging: false });
      
      const fn = async () => {
        throw new Error('test error');
      };
      const wrapped = handler.wrapAsync(fn);
      
      await expect(wrapped()).rejects.toThrow('test error');
    });

    it('should wrap sync functions', () => {
      const handler = new ErrorHandler({ enableLogging: false });
      
      const fn = (x: number) => x * 2;
      const wrapped = handler.wrapSync(fn);
      
      const result = wrapped(5);
      expect(result).toBe(10);
    });

    it('should handle errors in wrapped sync functions', () => {
      const handler = new ErrorHandler({ enableLogging: false });
      
      const fn = () => {
        throw new Error('test error');
      };
      const wrapped = handler.wrapSync(fn);
      
      expect(() => wrapped()).toThrow('test error');
    });
  });
});
