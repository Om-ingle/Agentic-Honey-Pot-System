/**
 * Circuit Breaker Tests
 */

import { CircuitBreaker, CircuitState } from './circuit-breaker';

describe('CircuitBreaker', () => {
  describe('Basic Functionality', () => {
    it('should start in CLOSED state', () => {
      const cb = new CircuitBreaker('test-service');
      expect(cb.getState()).toBe(CircuitState.CLOSED);
    });

    it('should execute function successfully when closed', async () => {
      const cb = new CircuitBreaker('test-service');
      const result = await cb.execute(async () => 'success');
      expect(result).toBe('success');
    });

    it('should transition to OPEN after threshold failures', async () => {
      const cb = new CircuitBreaker('test-service', { failureThreshold: 3 });
      
      // Trigger failures
      for (let i = 0; i < 3; i++) {
        try {
          await cb.execute(async () => {
            throw new Error('failure');
          });
        } catch (error) {
          // Expected
        }
      }

      expect(cb.getState()).toBe(CircuitState.OPEN);
    });

    it('should reject requests when OPEN', async () => {
      const cb = new CircuitBreaker('test-service', { failureThreshold: 2 });
      
      // Trigger failures to open circuit
      for (let i = 0; i < 2; i++) {
        try {
          await cb.execute(async () => {
            throw new Error('failure');
          });
        } catch (error) {
          // Expected
        }
      }

      // Should reject new requests
      await expect(
        cb.execute(async () => 'success')
      ).rejects.toThrow("Circuit breaker 'test-service' is OPEN");
    });

    it('should transition to HALF_OPEN after timeout', async () => {
      const cb = new CircuitBreaker('test-service', {
        failureThreshold: 2,
        timeout: 100
      });
      
      // Open circuit
      for (let i = 0; i < 2; i++) {
        try {
          await cb.execute(async () => {
            throw new Error('failure');
          });
        } catch (error) {
          // Expected
        }
      }

      expect(cb.getState()).toBe(CircuitState.OPEN);

      // Wait for timeout
      await new Promise(resolve => setTimeout(resolve, 150));

      // Next request should transition to HALF_OPEN
      try {
        await cb.execute(async () => 'success');
      } catch (error) {
        // May fail but should transition
      }

      const state = cb.getState();
      expect([CircuitState.HALF_OPEN, CircuitState.CLOSED]).toContain(state);
    });

    it('should close from HALF_OPEN after success threshold', async () => {
      const cb = new CircuitBreaker('test-service', {
        failureThreshold: 2,
        successThreshold: 2,
        timeout: 100
      });
      
      // Open circuit
      for (let i = 0; i < 2; i++) {
        try {
          await cb.execute(async () => {
            throw new Error('failure');
          });
        } catch (error) {
          // Expected
        }
      }

      // Wait for timeout
      await new Promise(resolve => setTimeout(resolve, 150));

      // Execute successful requests
      await cb.execute(async () => 'success');
      await cb.execute(async () => 'success');

      expect(cb.getState()).toBe(CircuitState.CLOSED);
    });
  });

  describe('Statistics', () => {
    it('should track failures and successes', async () => {
      const cb = new CircuitBreaker('test-service');
      
      await cb.execute(async () => 'success');
      
      try {
        await cb.execute(async () => {
          throw new Error('failure');
        });
      } catch (error) {
        // Expected
      }

      const stats = cb.getStats();
      expect(stats.successes).toBe(1);
      expect(stats.failures).toBe(1);
      expect(stats.totalCalls).toBe(2);
    });
  });

  describe('Manual Control', () => {
    it('should allow forcing circuit open', () => {
      const cb = new CircuitBreaker('test-service');
      cb.forceOpen();
      expect(cb.getState()).toBe(CircuitState.OPEN);
    });

    it('should allow forcing circuit closed', async () => {
      const cb = new CircuitBreaker('test-service', { failureThreshold: 1 });
      
      // Open circuit
      try {
        await cb.execute(async () => {
          throw new Error('failure');
        });
      } catch (error) {
        // Expected
      }

      cb.forceClosed();
      expect(cb.getState()).toBe(CircuitState.CLOSED);
    });
  });
});
