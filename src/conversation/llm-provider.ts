/**
 * LLM Provider for Google Gemini API Integration
 * Handles conversation generation with rate limiting and safety controls
 */

export interface LLMResponse {
  text: string;
  confidence: number;
  finishReason: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | undefined;
}

export interface LLMGenerationOptions {
  maxTokens: number;
  temperature: number;
  sessionId: string;
  topP?: number;
  topK?: number;
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerDay: number;
  maxConcurrentRequests: number;
}

export interface LLMProviderConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  rateLimit: RateLimitConfig;
  timeout: number;
  retryAttempts: number;
  safetySettings: SafetySettings[];
}

export interface SafetySettings {
  category: string;
  threshold: string;
}

export class LLMProvider {
  private config: LLMProviderConfig;
  private requestQueue: RequestQueueItem[] = [];
  private activeRequests: Set<string> = new Set();
  private rateLimitTracker: RateLimitTracker;
  private isProcessingQueue = false;

  constructor(config: LLMProviderConfig) {
    this.config = config;
    this.rateLimitTracker = new RateLimitTracker(config.rateLimit);
    this.startQueueProcessor();
  }

  /**
   * Generate response using Gemini API
   */
  async generateResponse(prompt: string, options: LLMGenerationOptions): Promise<LLMResponse> {
    return new Promise((resolve, reject) => {
      const requestId = `${options.sessionId}_${Date.now()}`;
      const queueItem: RequestQueueItem = {
        id: requestId,
        prompt,
        options,
        resolve,
        reject,
        timestamp: Date.now()
      };

      this.requestQueue.push(queueItem);
      this.processQueue();
    });
  }

  /**
   * Process request queue with rate limiting
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0) {
      // Check rate limits
      if (!this.rateLimitTracker.canMakeRequest()) {
        const waitTime = this.rateLimitTracker.getWaitTime();



        console.log(`Rate limit reached, waiting ${waitTime}ms`);
        await this.sleep(waitTime);
        continue;
      }

      // Check concurrent request limit
      if (this.activeRequests.size >= this.config.rateLimit.maxConcurrentRequests) {
        await this.sleep(100); // Wait briefly and check again
        continue;
      }

      const request = this.requestQueue.shift()!;

      // Check if request has expired (older than 30 seconds)
      if (Date.now() - request.timestamp > 30000) {
        request.reject(new Error('Request expired'));
        continue;
      }

      this.processRequest(request);
    }

    this.isProcessingQueue = false;
  }

  /**
   * Process individual request
   */
  private async processRequest(request: RequestQueueItem): Promise<void> {
    this.activeRequests.add(request.id);
    this.rateLimitTracker.recordRequest();

    try {
      const response = await this.callGeminiAPI(request.prompt, request.options);
      request.resolve(response);
    } catch (error) {
      // Retry logic
      if ((request.retryCount || 0) < this.config.retryAttempts) {
        request.retryCount = (request.retryCount || 0) + 1;
        request.timestamp = Date.now(); // Reset timestamp for retry
        this.requestQueue.unshift(request); // Add back to front of queue
      } else {
        request.reject(error as Error);
      }
    } finally {
      this.activeRequests.delete(request.id);
    }
  }

  /**
   * Call Gemini API with Exponential Backoff
   */
  private async callGeminiAPI(prompt: string, options: LLMGenerationOptions, retryCount = 0): Promise<LLMResponse> {
    const requestBody = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        maxOutputTokens: options.maxTokens,
        temperature: options.temperature,
        topP: options.topP || 0.8,
        topK: options.topK || 40
      },
      safetySettings: this.config.safetySettings
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(`${this.config.baseUrl}/v1beta/models/${this.config.model}:generateContent?key=${this.config.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // Handle Rate Limits (429) & Server Errors (503/500)
      if (response.status === 429 || response.status === 503) {
        if (retryCount < this.config.retryAttempts) {
          // Exponential Backoff: 1s, 2s, 4s... + Jitter
          const attempt = retryCount + 1;
          const waitTime = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          console.warn(`Rate limit hit (${response.status}). Retrying in ${Math.round(waitTime)}ms...`);

          await this.sleep(waitTime);
          return this.callGeminiAPI(prompt, options, attempt);
        }
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({})) as any;
        throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json() as any;

      // Handle safety blocks
      if (data.promptFeedback?.blockReason) {
        throw new Error(`Content blocked: ${data.promptFeedback.blockReason}`);
      }

      if (!data.candidates || data.candidates.length === 0) {
        throw new Error('No response candidates generated');
      }

      const candidate = data.candidates[0];

      // Check if response was blocked
      if (candidate.finishReason === 'SAFETY') {
        throw new Error('Response blocked by safety filters');
      }

      const text = candidate.content?.parts?.[0]?.text || '';
      if (!text) {
        throw new Error('Empty response generated');
      }

      return {
        text: text.trim(),
        confidence: this.calculateConfidence(candidate),
        finishReason: candidate.finishReason || 'STOP',
        usage: data.usageMetadata ? {
          promptTokens: data.usageMetadata.promptTokenCount || 0,
          completionTokens: data.usageMetadata.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata.totalTokenCount || 0
        } : undefined
      };

    } catch (error) {
      clearTimeout(timeoutId);

      // Special handling for AbortError (Timeouts)
      if ((error as any).name === 'AbortError') {
        throw new Error('Request timeout');
      }

      throw error;
    }
  }

  /**
   * Calculate confidence score based on response metadata
   */
  private calculateConfidence(candidate: any): number {
    // Base confidence
    let confidence = 0.8;

    // Adjust based on finish reason
    switch (candidate.finishReason) {
      case 'STOP':
        confidence = 0.9;
        break;
      case 'MAX_TOKENS':
        confidence = 0.7;
        break;
      case 'SAFETY':
        confidence = 0.1;
        break;
      case 'RECITATION':
        confidence = 0.3;
        break;
      default:
        confidence = 0.5;
    }

    // Adjust based on safety ratings if available
    if (candidate.safetyRatings) {
      const highRiskRatings = candidate.safetyRatings.filter(
        (rating: any) => rating.probability === 'HIGH' || rating.probability === 'MEDIUM'
      );
      confidence -= highRiskRatings.length * 0.1;
    }

    return Math.max(0.1, Math.min(1.0, confidence));
  }

  /**
   * Start queue processor
   */
  private startQueueProcessor(): void {
    setInterval(() => {
      if (this.requestQueue.length > 0 && !this.isProcessingQueue) {
        this.processQueue();
      }
    }, 1000); // Check every second
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current queue status
   */
  getQueueStatus(): QueueStatus {
    return {
      queueLength: this.requestQueue.length,
      activeRequests: this.activeRequests.size,
      rateLimitStatus: this.rateLimitTracker.getStatus()
    };
  }

  /**
   * Clear expired requests from queue
   */
  clearExpiredRequests(): void {
    const now = Date.now();
    const expiredRequests = this.requestQueue.filter(req => now - req.timestamp > 30000);

    expiredRequests.forEach(req => {
      req.reject(new Error('Request expired'));
    });

    this.requestQueue = this.requestQueue.filter(req => now - req.timestamp <= 30000);
  }

  /**
   * Generic generation method returning simple text
   */
  async generate(prompt: string, options?: Partial<LLMGenerationOptions>): Promise<string> {
    const defaultOptions: LLMGenerationOptions = {
      sessionId: 'internal-system',
      maxTokens: 1024,
      temperature: 0.7,
      ...options
    };

    const response = await this.generateResponse(prompt, defaultOptions);
    return response.text;
  }

  /**
   * Generic generation method returning parsed JSON
   */
  async generateJSON<T>(prompt: string, options?: Partial<LLMGenerationOptions>): Promise<T> {
    const text = await this.generate(prompt, { ...options, temperature: 0.1 });

    // Extract JSON from markdown code blocks if present
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) ||
      text.match(/```\n([\s\S]*?)\n```/) ||
      [null, text];

    const jsonStr = jsonMatch[1] || text;

    try {
      return JSON.parse(jsonStr) as T;
    } catch (error) {
      console.error('Failed to parse JSON from LLM response:', text);
      throw new Error('Invalid JSON response from LLM');
    }
  }
}

/**
 * Rate limit tracker
 */
class RateLimitTracker {
  private config: RateLimitConfig;
  private minuteRequests: number[] = [];
  private dayRequests: number[] = [];

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  canMakeRequest(): boolean {
    this.cleanupOldRequests();

    const minuteCount = this.minuteRequests.length;
    const dayCount = this.dayRequests.length;

    return minuteCount < this.config.requestsPerMinute &&
      dayCount < this.config.requestsPerDay;
  }

  recordRequest(): void {
    const now = Date.now();
    this.minuteRequests.push(now);
    this.dayRequests.push(now);
  }

  getWaitTime(): number {
    this.cleanupOldRequests();

    if (this.minuteRequests.length >= this.config.requestsPerMinute) {
      const oldestRequest = Math.min(...this.minuteRequests);
      return Math.max(0, 60000 - (Date.now() - oldestRequest));
    }

    if (this.dayRequests.length >= this.config.requestsPerDay) {
      const oldestRequest = Math.min(...this.dayRequests);
      return Math.max(0, 86400000 - (Date.now() - oldestRequest));
    }

    return 0;
  }

  getStatus(): RateLimitStatus {
    this.cleanupOldRequests();

    return {
      minuteRequests: this.minuteRequests.length,
      maxMinuteRequests: this.config.requestsPerMinute,
      dayRequests: this.dayRequests.length,
      maxDayRequests: this.config.requestsPerDay,
      waitTime: this.getWaitTime()
    };
  }

  private cleanupOldRequests(): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    const oneDayAgo = now - 86400000;

    this.minuteRequests = this.minuteRequests.filter(timestamp => timestamp > oneMinuteAgo);
    this.dayRequests = this.dayRequests.filter(timestamp => timestamp > oneDayAgo);
  }
}

// Supporting interfaces
interface RequestQueueItem {
  id: string;
  prompt: string;
  options: LLMGenerationOptions;
  resolve: (response: LLMResponse) => void;
  reject: (error: Error) => void;
  timestamp: number;
  retryCount?: number;
}

interface QueueStatus {
  queueLength: number;
  activeRequests: number;
  rateLimitStatus: RateLimitStatus;
}

interface RateLimitStatus {
  minuteRequests: number;
  maxMinuteRequests: number;
  dayRequests: number;
  maxDayRequests: number;
  waitTime: number;
}