/**
 * Health monitoring and metrics collection system
 */

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  uptime: number;
  checks: HealthCheck[];
  metrics: SystemMetrics;
}

export interface HealthCheck {
  name: string;
  status: 'pass' | 'warn' | 'fail';
  message?: string;
  duration?: number;
  metadata?: Record<string, any>;
}

export interface SystemMetrics {
  memory: MemoryMetrics;
  cpu: CPUMetrics;
  requests: RequestMetrics;
  performance: PerformanceMetrics;
}

export interface MemoryMetrics {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  heapUsedPercentage: number;
}

export interface CPUMetrics {
  user: number;
  system: number;
  usage?: number;
}

export interface RequestMetrics {
  total: number;
  successful: number;
  failed: number;
  averageResponseTime: number;
  requestsPerMinute: number;
}

export interface PerformanceMetrics {
  detectionAverageTime: number;
  conversationAverageTime: number;
  extractionAverageTime: number;
  apiAverageResponseTime: number;
}

export interface MetricEntry {
  timestamp: number;
  value: number;
  metadata?: Record<string, any>;
}

/**
 * Health Monitor class for system monitoring
 */
export class HealthMonitor {
  private startTime: number;
  private requestMetrics: MetricEntry[] = [];
  private performanceMetrics: Map<string, MetricEntry[]> = new Map();
  private healthChecks: Map<string, () => Promise<HealthCheck>> = new Map();
  private metricsRetentionMs: number = 60000; // 1 minute default
  private cleanupInterval?: NodeJS.Timeout;

  constructor(options?: { metricsRetentionMs?: number }) {
    this.startTime = Date.now();
    this.metricsRetentionMs = options?.metricsRetentionMs || 60000;
    
    // Register default health checks
    this.registerHealthCheck('memory', this.checkMemory.bind(this));
    this.registerHealthCheck('uptime', this.checkUptime.bind(this));
    
    // Cleanup old metrics periodically
    this.cleanupInterval = setInterval(() => this.cleanupOldMetrics(), this.metricsRetentionMs);
  }

  /**
   * Cleanup resources
   */
  public destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }

  /**
   * Register a custom health check
   */
  public registerHealthCheck(name: string, check: () => Promise<HealthCheck>): void {
    this.healthChecks.set(name, check);
  }

  /**
   * Get current health status
   */
  public async getHealthStatus(): Promise<HealthStatus> {
    const checks: HealthCheck[] = [];
    
    // Run all health checks
    for (const [name, check] of this.healthChecks.entries()) {
      try {
        const result = await check();
        checks.push(result);
      } catch (error) {
        checks.push({
          name,
          status: 'fail',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    // Determine overall status
    const hasFailures = checks.some(c => c.status === 'fail');
    const hasWarnings = checks.some(c => c.status === 'warn');
    const status = hasFailures ? 'unhealthy' : hasWarnings ? 'degraded' : 'healthy';

    return {
      status,
      timestamp: Date.now(),
      uptime: this.getUptime(),
      checks,
      metrics: this.getSystemMetrics(),
    };
  }

  /**
   * Record a request metric
   */
  public recordRequest(duration: number, success: boolean, metadata?: Record<string, any>): void {
    this.requestMetrics.push({
      timestamp: Date.now(),
      value: duration,
      metadata: { success, ...metadata },
    });
  }

  /**
   * Record a performance metric
   */
  public recordPerformance(operation: string, duration: number, metadata?: Record<string, any>): void {
    if (!this.performanceMetrics.has(operation)) {
      this.performanceMetrics.set(operation, []);
    }
    
    const entry: MetricEntry = {
      timestamp: Date.now(),
      value: duration,
    };
    
    if (metadata) {
      entry.metadata = metadata;
    }
    
    this.performanceMetrics.get(operation)!.push(entry);
  }

  /**
   * Get system uptime in seconds
   */
  public getUptime(): number {
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  /**
   * Get memory metrics
   */
  public getMemoryMetrics(): MemoryMetrics {
    const usage = process.memoryUsage();
    return {
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      rss: usage.rss,
      heapUsedPercentage: (usage.heapUsed / usage.heapTotal) * 100,
    };
  }

  /**
   * Get CPU metrics
   */
  public getCPUMetrics(): CPUMetrics {
    const usage = process.cpuUsage();
    return {
      user: usage.user,
      system: usage.system,
    };
  }

  /**
   * Get request metrics
   */
  public getRequestMetrics(): RequestMetrics {
    const now = Date.now();
    const recentRequests = this.requestMetrics.filter(
      m => now - m.timestamp < this.metricsRetentionMs
    );

    const total = recentRequests.length;
    const successful = recentRequests.filter(m => m.metadata?.['success']).length;
    const failed = total - successful;
    
    const averageResponseTime = total > 0
      ? recentRequests.reduce((sum, m) => sum + m.value, 0) / total
      : 0;

    const requestsPerMinute = (total / (this.metricsRetentionMs / 60000));

    return {
      total,
      successful,
      failed,
      averageResponseTime,
      requestsPerMinute,
    };
  }

  /**
   * Get performance metrics
   */
  public getPerformanceMetrics(): PerformanceMetrics {
    const getAverage = (operation: string): number => {
      const metrics = this.performanceMetrics.get(operation) || [];
      const now = Date.now();
      const recent = metrics.filter(m => now - m.timestamp < this.metricsRetentionMs);
      
      if (recent.length === 0) return 0;
      return recent.reduce((sum, m) => sum + m.value, 0) / recent.length;
    };

    return {
      detectionAverageTime: getAverage('scam_detection'),
      conversationAverageTime: getAverage('conversation_generation'),
      extractionAverageTime: getAverage('intelligence_extraction'),
      apiAverageResponseTime: getAverage('api_request'),
    };
  }

  /**
   * Get all system metrics
   */
  public getSystemMetrics(): SystemMetrics {
    return {
      memory: this.getMemoryMetrics(),
      cpu: this.getCPUMetrics(),
      requests: this.getRequestMetrics(),
      performance: this.getPerformanceMetrics(),
    };
  }

  /**
   * Check memory health
   */
  private async checkMemory(): Promise<HealthCheck> {
    const memory = this.getMemoryMetrics();
    const heapUsedPercentage = memory.heapUsedPercentage;

    if (heapUsedPercentage > 90) {
      return {
        name: 'memory',
        status: 'fail',
        message: `High memory usage: ${heapUsedPercentage.toFixed(2)}%`,
        metadata: { heapUsedPercentage },
      };
    } else if (heapUsedPercentage > 75) {
      return {
        name: 'memory',
        status: 'warn',
        message: `Elevated memory usage: ${heapUsedPercentage.toFixed(2)}%`,
        metadata: { heapUsedPercentage },
      };
    }

    return {
      name: 'memory',
      status: 'pass',
      message: `Memory usage normal: ${heapUsedPercentage.toFixed(2)}%`,
      metadata: { heapUsedPercentage },
    };
  }

  /**
   * Check uptime health
   */
  private async checkUptime(): Promise<HealthCheck> {
    const uptime = this.getUptime();
    
    return {
      name: 'uptime',
      status: 'pass',
      message: `System uptime: ${uptime} seconds`,
      metadata: { uptime },
    };
  }

  /**
   * Clean up old metrics
   */
  private cleanupOldMetrics(): void {
    const now = Date.now();
    const cutoff = now - this.metricsRetentionMs;

    // Clean request metrics
    this.requestMetrics = this.requestMetrics.filter(m => m.timestamp > cutoff);

    // Clean performance metrics
    for (const [operation, metrics] of this.performanceMetrics.entries()) {
      const filtered = metrics.filter(m => m.timestamp > cutoff);
      if (filtered.length === 0) {
        this.performanceMetrics.delete(operation);
      } else {
        this.performanceMetrics.set(operation, filtered);
      }
    }
  }
}
