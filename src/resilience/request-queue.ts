/**
 * Request Queue Manager for High-Load Scenarios
 * Implements priority-based queuing with resource constraints
 */

export interface QueuedRequest<T> {
  id: string;
  priority: number;
  data: T;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
  timeout: number;
  resolve: (value: any) => void;
  reject: (error: Error) => void;
}

export interface QueueConfig {
  maxSize: number;
  maxConcurrent: number;
  defaultTimeout: number;
  defaultMaxRetries: number;
  processingInterval: number;
}

export interface QueueStats {
  size: number;
  processing: number;
  completed: number;
  failed: number;
  dropped: number;
  averageWaitTime: number;
  averageProcessingTime: number;
}

export class RequestQueue<T> {
  private queue: QueuedRequest<T>[] = [];
  private processing: Set<string> = new Set();
  private config: QueueConfig;
  private stats = {
    completed: 0,
    failed: 0,
    dropped: 0,
    totalWaitTime: 0,
    totalProcessingTime: 0
  };
  private processingInterval?: NodeJS.Timeout;
  private isShuttingDown = false;

  constructor(config: Partial<QueueConfig> = {}) {
    this.config = {
      maxSize: config.maxSize || 1000,
      maxConcurrent: config.maxConcurrent || 10,
      defaultTimeout: config.defaultTimeout || 30000,
      defaultMaxRetries: config.defaultMaxRetries || 3,
      processingInterval: config.processingInterval || 100
    };
  }

  /**
   * Enqueue a request with priority
   */
  async enqueue<R>(
    data: T,
    processor: (data: T) => Promise<R>,
    options: {
      priority?: number;
      timeout?: number;
      maxRetries?: number;
    } = {}
  ): Promise<R> {
    if (this.isShuttingDown) {
      throw new Error('Queue is shutting down');
    }

    // Check queue size limit
    if (this.queue.length >= this.config.maxSize) {
      this.stats.dropped++;
      throw new Error('Queue is full');
    }

    return new Promise<R>((resolve, reject) => {
      const request: QueuedRequest<T> = {
        id: this.generateId(),
        priority: options.priority || 0,
        data,
        timestamp: Date.now(),
        retryCount: 0,
        maxRetries: options.maxRetries ?? this.config.defaultMaxRetries,
        timeout: options.timeout ?? this.config.defaultTimeout,
        resolve,
        reject
      };

      // Insert based on priority (higher priority first)
      const insertIndex = this.queue.findIndex(r => r.priority < request.priority);
      if (insertIndex === -1) {
        this.queue.push(request);
      } else {
        this.queue.splice(insertIndex, 0, request);
      }

      // Start processing if not already running
      if (!this.processingInterval) {
        this.startProcessing(processor);
      }
    });
  }

  /**
   * Start processing queue
   */
  private startProcessing<R>(processor: (data: T) => Promise<R>): void {
    this.processingInterval = setInterval(async () => {
      await this.processNext(processor);
    }, this.config.processingInterval);
  }

  /**
   * Process next request in queue
   */
  private async processNext<R>(processor: (data: T) => Promise<R>): Promise<void> {
    // Check if we can process more requests
    if (this.processing.size >= this.config.maxConcurrent) {
      return;
    }

    // Check for expired requests
    this.cleanupExpiredRequests();

    // Get next request
    const request = this.queue.shift();
    if (!request) {
      // Stop processing if queue is empty
      if (this.processing.size === 0 && this.processingInterval) {
        clearInterval(this.processingInterval);
        this.processingInterval = undefined;
      }
      return;
    }

    // Mark as processing
    this.processing.add(request.id);

    // Calculate wait time
    const waitTime = Date.now() - request.timestamp;
    this.stats.totalWaitTime += waitTime;

    // Process with timeout
    const processingStart = Date.now();
    
    try {
      const result = await this.executeWithTimeout(
        () => processor(request.data),
        request.timeout
      );
      
      const processingTime = Date.now() - processingStart;
      this.stats.totalProcessingTime += processingTime;
      this.stats.completed++;
      
      request.resolve(result);
    } catch (error) {
      // Retry logic
      if (request.retryCount < request.maxRetries) {
        request.retryCount++;
        request.timestamp = Date.now(); // Reset timestamp for retry
        
        // Re-queue with slightly lower priority
        const insertIndex = this.queue.findIndex(r => r.priority < request.priority - 1);
        if (insertIndex === -1) {
          this.queue.push(request);
        } else {
          this.queue.splice(insertIndex, 0, request);
        }
      } else {
        this.stats.failed++;
        request.reject(error as Error);
      }
    } finally {
      this.processing.delete(request.id);
    }
  }

  /**
   * Execute function with timeout
   */
  private async executeWithTimeout<R>(
    fn: () => Promise<R>,
    timeout: number
  ): Promise<R> {
    return Promise.race([
      fn(),
      new Promise<R>((_, reject) =>
        setTimeout(() => reject(new Error('Request timeout')), timeout)
      )
    ]);
  }

  /**
   * Clean up expired requests
   */
  private cleanupExpiredRequests(): void {
    const now = Date.now();
    const expiredRequests: QueuedRequest<T>[] = [];

    this.queue = this.queue.filter(request => {
      const age = now - request.timestamp;
      if (age > request.timeout) {
        expiredRequests.push(request);
        return false;
      }
      return true;
    });

    // Reject expired requests
    expiredRequests.forEach(request => {
      this.stats.failed++;
      request.reject(new Error('Request expired in queue'));
    });
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    const totalCompleted = this.stats.completed || 1; // Avoid division by zero
    
    return {
      size: this.queue.length,
      processing: this.processing.size,
      completed: this.stats.completed,
      failed: this.stats.failed,
      dropped: this.stats.dropped,
      averageWaitTime: this.stats.totalWaitTime / totalCompleted,
      averageProcessingTime: this.stats.totalProcessingTime / totalCompleted
    };
  }

  /**
   * Get current queue size
   */
  getSize(): number {
    return this.queue.length;
  }

  /**
   * Get number of processing requests
   */
  getProcessingCount(): number {
    return this.processing.size;
  }

  /**
   * Check if queue is full
   */
  isFull(): boolean {
    return this.queue.length >= this.config.maxSize;
  }

  /**
   * Clear all pending requests
   */
  clear(): void {
    const pendingRequests = [...this.queue];
    this.queue = [];
    
    pendingRequests.forEach(request => {
      request.reject(new Error('Queue cleared'));
    });
  }

  /**
   * Graceful shutdown - wait for processing requests to complete
   */
  async shutdown(timeout: number = 30000): Promise<void> {
    this.isShuttingDown = true;
    
    // Stop accepting new requests
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }

    // Reject all pending requests
    this.clear();

    // Wait for processing requests to complete
    const startTime = Date.now();
    while (this.processing.size > 0) {
      if (Date.now() - startTime > timeout) {
        throw new Error('Shutdown timeout - some requests still processing');
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Generate unique request ID
   */
  private generateId(): string {
    return `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
