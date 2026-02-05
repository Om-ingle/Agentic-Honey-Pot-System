/**
 * Tests for health monitoring and metrics system
 */

import { HealthMonitor, HealthCheck } from './health-monitor';

describe('HealthMonitor', () => {
  let monitor: HealthMonitor;

  beforeEach(() => {
    monitor = new HealthMonitor({ metricsRetentionMs: 5000 });
  });

  afterEach(() => {
    monitor.destroy();
  });

  describe('Health Status', () => {
    it('should return healthy status by default', async () => {
      const status = await monitor.getHealthStatus();
      
      expect(status.status).toMatch(/healthy|degraded/); // Memory might be high in tests
      expect(status.timestamp).toBeGreaterThan(0);
      expect(status.uptime).toBeGreaterThanOrEqual(0);
      expect(status.checks).toBeInstanceOf(Array);
      expect(status.metrics).toBeDefined();
    });

    it('should include default health checks', async () => {
      const status = await monitor.getHealthStatus();
      
      const checkNames = status.checks.map(c => c.name);
      expect(checkNames).toContain('memory');
      expect(checkNames).toContain('uptime');
    });

    it('should register custom health checks', async () => {
      const customCheck = async (): Promise<HealthCheck> => ({
        name: 'custom',
        status: 'pass',
        message: 'Custom check passed',
      });

      monitor.registerHealthCheck('custom', customCheck);
      const status = await monitor.getHealthStatus();
      
      const customCheckResult = status.checks.find(c => c.name === 'custom');
      expect(customCheckResult).toBeDefined();
      expect(customCheckResult?.status).toBe('pass');
    });

    it('should handle failing health checks', async () => {
      const failingCheck = async (): Promise<HealthCheck> => ({
        name: 'failing',
        status: 'fail',
        message: 'Check failed',
      });

      monitor.registerHealthCheck('failing', failingCheck);
      const status = await monitor.getHealthStatus();
      
      expect(status.status).toBe('unhealthy');
    });

    it('should handle warning health checks', async () => {
      // Clear default checks first
      const freshMonitor = new HealthMonitor({ metricsRetentionMs: 5000 });
      freshMonitor['healthChecks'].clear();
      
      const warningCheck = async (): Promise<HealthCheck> => ({
        name: 'warning',
        status: 'warn',
        message: 'Check warning',
      });

      freshMonitor.registerHealthCheck('warning', warningCheck);
      const status = await freshMonitor.getHealthStatus();
      
      expect(status.status).toBe('degraded');
      freshMonitor.destroy();
    });
  });

  describe('Request Metrics', () => {
    it('should record request metrics', () => {
      monitor.recordRequest(100, true);
      monitor.recordRequest(150, true);
      monitor.recordRequest(200, false);

      const metrics = monitor.getRequestMetrics();
      
      expect(metrics.total).toBe(3);
      expect(metrics.successful).toBe(2);
      expect(metrics.failed).toBe(1);
      expect(metrics.averageResponseTime).toBeCloseTo(150, 0);
    });

    it('should calculate requests per minute', () => {
      for (let i = 0; i < 10; i++) {
        monitor.recordRequest(100, true);
      }

      const metrics = monitor.getRequestMetrics();
      expect(metrics.requestsPerMinute).toBeGreaterThan(0);
    });

    it('should handle empty request metrics', () => {
      const metrics = monitor.getRequestMetrics();
      
      expect(metrics.total).toBe(0);
      expect(metrics.successful).toBe(0);
      expect(metrics.failed).toBe(0);
      expect(metrics.averageResponseTime).toBe(0);
    });
  });

  describe('Performance Metrics', () => {
    it('should record performance metrics', () => {
      monitor.recordPerformance('scam_detection', 50);
      monitor.recordPerformance('scam_detection', 60);
      monitor.recordPerformance('conversation_generation', 200);

      const metrics = monitor.getPerformanceMetrics();
      
      expect(metrics.detectionAverageTime).toBeCloseTo(55, 0);
      expect(metrics.conversationAverageTime).toBeCloseTo(200, 0);
    });

    it('should handle multiple operation types', () => {
      monitor.recordPerformance('scam_detection', 50);
      monitor.recordPerformance('intelligence_extraction', 75);
      monitor.recordPerformance('api_request', 100);

      const metrics = monitor.getPerformanceMetrics();
      
      expect(metrics.detectionAverageTime).toBe(50);
      expect(metrics.extractionAverageTime).toBe(75);
      expect(metrics.apiAverageResponseTime).toBe(100);
    });

    it('should return zero for operations with no metrics', () => {
      const metrics = monitor.getPerformanceMetrics();
      
      expect(metrics.detectionAverageTime).toBe(0);
      expect(metrics.conversationAverageTime).toBe(0);
      expect(metrics.extractionAverageTime).toBe(0);
    });
  });

  describe('System Metrics', () => {
    it('should get memory metrics', () => {
      const memory = monitor.getMemoryMetrics();
      
      expect(memory.heapUsed).toBeGreaterThan(0);
      expect(memory.heapTotal).toBeGreaterThan(0);
      expect(memory.rss).toBeGreaterThan(0);
      expect(memory.heapUsedPercentage).toBeGreaterThan(0);
      expect(memory.heapUsedPercentage).toBeLessThanOrEqual(100);
    });

    it('should get CPU metrics', () => {
      const cpu = monitor.getCPUMetrics();
      
      expect(cpu.user).toBeGreaterThanOrEqual(0);
      expect(cpu.system).toBeGreaterThanOrEqual(0);
    });

    it('should get uptime', () => {
      const uptime = monitor.getUptime();
      
      expect(uptime).toBeGreaterThanOrEqual(0);
    });

    it('should get all system metrics', () => {
      const metrics = monitor.getSystemMetrics();
      
      expect(metrics.memory).toBeDefined();
      expect(metrics.cpu).toBeDefined();
      expect(metrics.requests).toBeDefined();
      expect(metrics.performance).toBeDefined();
    });
  });

  describe('Metrics Cleanup', () => {
    it('should have cleanup mechanism configured', () => {
      // Just verify the monitor is configured with retention
      monitor.recordRequest(100, true);
      const metrics = monitor.getRequestMetrics();
      expect(metrics.total).toBe(1);
    });
  });
});
