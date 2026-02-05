/**
 * Evaluation Reporter Implementation
 * Handles intelligence report submission to GUVI evaluation endpoint
 */

import { EvaluationReporter } from '../types/interfaces';
import { IntelligenceReport } from '../types/core';
import * as https from 'https';
import * as http from 'http';

export interface EvaluationEndpointConfig {
  url: string;
  apiKey?: string;
  timeout?: number;
  maxRetries?: number;
  retryDelay?: number;
}

export interface ReportSubmissionResult {
  success: boolean;
  statusCode?: number;
  message?: string;
  error?: string;
}

export interface ReportStatus {
  sessionId: string;
  status: 'pending' | 'submitted' | 'failed' | 'retrying';
  attempts: number;
  lastAttempt?: number;
  error?: string;
}

/**
 * Evaluation Reporter for submitting intelligence reports to external endpoints
 */
export class GUVIEvaluationReporter implements EvaluationReporter {
  private config: Required<EvaluationEndpointConfig>;
  private reportStatuses: Map<string, ReportStatus>;
  private failedReports: Map<string, IntelligenceReport>;
  private localBackup: Map<string, IntelligenceReport>;

  constructor(config: EvaluationEndpointConfig) {
    this.config = {
      url: config.url,
      apiKey: config.apiKey || '',
      timeout: config.timeout || 30000,
      maxRetries: config.maxRetries || 3,
      retryDelay: config.retryDelay || 1000
    };
    
    this.reportStatuses = new Map();
    this.failedReports = new Map();
    this.localBackup = new Map();
  }

  /**
   * Submit intelligence report to evaluation endpoint
   */
  async submitReport(report: IntelligenceReport): Promise<boolean> {
    // Initialize status tracking
    this.reportStatuses.set(report.sessionId, {
      sessionId: report.sessionId,
      status: 'pending',
      attempts: 0
    });

    // Store local backup immediately
    this.localBackup.set(report.sessionId, report);

    // Validate report before submission
    const validationResult = this.validateReport(report);
    if (!validationResult.isValid) {
      this.updateReportStatus(report.sessionId, 'failed', validationResult.errors.join('; '));
      return false;
    }

    // Format report for evaluation endpoint
    const formattedReport = this.formatForEvaluation(report);

    // Attempt submission with retry logic
    const result = await this.submitWithRetry(report.sessionId, formattedReport);

    if (result.success) {
      this.updateReportStatus(report.sessionId, 'submitted');
      return true;
    } else {
      this.failedReports.set(report.sessionId, report);
      this.updateReportStatus(report.sessionId, 'failed', result.error);
      return false;
    }
  }

  /**
   * Format intelligence report for GUVI evaluation endpoint
   */
  formatForEvaluation(report: IntelligenceReport): Record<string, unknown> {
    return {
      session_id: report.sessionId,
      timestamp: report.timestamp,
      total_messages: report.totalMessages,
      intelligence_data: {
        bank_accounts: report.extractedData.bankAccounts.map(acc => ({
          account_number: acc.accountNumber,
          ifsc_code: acc.ifscCode,
          bank_name: acc.bankName,
          confidence: acc.confidence,
          context: acc.context,
          extracted_at: acc.extractedAt
        })),
        upi_ids: report.extractedData.upiIds.map(upi => ({
          upi_id: upi.upiId,
          provider: upi.provider,
          confidence: upi.confidence,
          context: upi.context,
          extracted_at: upi.extractedAt
        })),
        phone_numbers: report.extractedData.phoneNumbers.map(phone => ({
          number: phone.number,
          country: phone.country,
          is_valid: phone.isValid,
          confidence: phone.confidence,
          context: phone.context,
          extracted_at: phone.extractedAt
        })),
        urls: report.extractedData.urls.map(url => ({
          url: url.url,
          domain: url.domain,
          is_phishing: url.isPhishing,
          risk_score: url.riskScore,
          context: url.context,
          extracted_at: url.extractedAt
        })),
        keywords: report.extractedData.keywords.map(kw => ({
          keyword: kw.keyword,
          category: kw.category,
          confidence: kw.confidence,
          context: kw.context,
          extracted_at: kw.extractedAt
        })),
        entities: report.extractedData.entities.map(ent => ({
          entity: ent.entity,
          type: ent.type,
          confidence: ent.confidence,
          context: ent.context,
          extracted_at: ent.extractedAt
        }))
      },
      confidence_scores: report.confidenceScores,
      agent_notes: report.agentNotes,
      metadata: {
        bank_accounts_count: report.extractedData.bankAccounts.length,
        upi_ids_count: report.extractedData.upiIds.length,
        phone_numbers_count: report.extractedData.phoneNumbers.length,
        urls_count: report.extractedData.urls.length,
        keywords_count: report.extractedData.keywords.length,
        entities_count: report.extractedData.entities.length
      }
    };
  }

  /**
   * Retry failed report submissions
   */
  async retryFailedReports(): Promise<void> {
    const failedSessionIds = Array.from(this.failedReports.keys());
    
    for (const sessionId of failedSessionIds) {
      const report = this.failedReports.get(sessionId);
      if (!report) continue;

      const status = this.reportStatuses.get(sessionId);
      if (status && status.attempts >= this.config.maxRetries) {
        continue; // Skip if max retries exceeded
      }

      this.updateReportStatus(sessionId, 'retrying');
      const success = await this.submitReport(report);
      
      if (success) {
        this.failedReports.delete(sessionId);
      }
    }
  }

  /**
   * Get report submission status
   */
  getReportStatus(sessionId: string): string {
    const status = this.reportStatuses.get(sessionId);
    if (!status) return 'unknown';
    
    return status.status;
  }

  /**
   * Get detailed report status information
   */
  getDetailedStatus(sessionId: string): ReportStatus | null {
    return this.reportStatuses.get(sessionId) || null;
  }

  /**
   * Get all failed reports
   */
  getFailedReports(): IntelligenceReport[] {
    return Array.from(this.failedReports.values());
  }

  /**
   * Get local backup of a report
   */
  getLocalBackup(sessionId: string): IntelligenceReport | null {
    return this.localBackup.get(sessionId) || null;
  }

  /**
   * Get all local backups
   */
  getAllLocalBackups(): IntelligenceReport[] {
    return Array.from(this.localBackup.values());
  }

  /**
   * Clear local backup for a session
   */
  clearLocalBackup(sessionId: string): void {
    this.localBackup.delete(sessionId);
  }

  /**
   * Submit report with exponential backoff retry logic
   */
  private async submitWithRetry(
    sessionId: string,
    formattedReport: Record<string, unknown>
  ): Promise<ReportSubmissionResult> {
    let lastError: string = '';
    
    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      const status = this.reportStatuses.get(sessionId);
      if (status) {
        status.attempts = attempt + 1;
        status.lastAttempt = Date.now();
      }

      try {
        const result = await this.sendHttpRequest(formattedReport);
        
        if (result.success) {
          return result;
        }
        
        lastError = result.error || 'Unknown error';
        
        // Don't retry on client errors (4xx)
        if (result.statusCode && result.statusCode >= 400 && result.statusCode < 500) {
          return result;
        }
        
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }

      // Exponential backoff: wait before next retry
      if (attempt < this.config.maxRetries - 1) {
        const delay = this.config.retryDelay * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }

    return {
      success: false,
      error: `Failed after ${this.config.maxRetries} attempts. Last error: ${lastError}`
    };
  }

  /**
   * Send HTTP request to evaluation endpoint
   */
  private async sendHttpRequest(data: Record<string, unknown>): Promise<ReportSubmissionResult> {
    return new Promise((resolve) => {
      const url = new URL(this.config.url);
      const isHttps = url.protocol === 'https:';
      const httpModule = isHttps ? https : http;

      const postData = JSON.stringify(data);
      
      const options: http.RequestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          ...(this.config.apiKey ? { 'x-api-key': this.config.apiKey } : {})
        },
        timeout: this.config.timeout
      };

      const req = httpModule.request(options, (res) => {
        let responseData = '';

        res.on('data', (chunk) => {
          responseData += chunk;
        });

        res.on('end', () => {
          const statusCode = res.statusCode || 0;
          
          if (statusCode >= 200 && statusCode < 300) {
            resolve({
              success: true,
              statusCode,
              message: responseData
            });
          } else {
            resolve({
              success: false,
              statusCode,
              error: `HTTP ${statusCode}: ${responseData}`
            });
          }
        });
      });

      req.on('error', (error) => {
        resolve({
          success: false,
          error: `Request error: ${error.message}`
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({
          success: false,
          error: 'Request timeout'
        });
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Validate report against required schema
   */
  private validateReport(report: IntelligenceReport): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate required fields
    if (!report.sessionId || typeof report.sessionId !== 'string') {
      errors.push('Missing or invalid sessionId');
    }

    if (!report.timestamp || typeof report.timestamp !== 'number') {
      errors.push('Missing or invalid timestamp');
    }

    if (report.totalMessages === undefined || typeof report.totalMessages !== 'number') {
      errors.push('Missing or invalid totalMessages');
    }

    if (!report.extractedData) {
      errors.push('Missing extractedData');
    } else {
      // Validate extracted data structure
      if (!Array.isArray(report.extractedData.bankAccounts)) {
        errors.push('Invalid bankAccounts array');
      }
      if (!Array.isArray(report.extractedData.upiIds)) {
        errors.push('Invalid upiIds array');
      }
      if (!Array.isArray(report.extractedData.phoneNumbers)) {
        errors.push('Invalid phoneNumbers array');
      }
      if (!Array.isArray(report.extractedData.urls)) {
        errors.push('Invalid urls array');
      }
      if (!Array.isArray(report.extractedData.keywords)) {
        errors.push('Invalid keywords array');
      }
      if (!Array.isArray(report.extractedData.entities)) {
        errors.push('Invalid entities array');
      }
    }

    if (!report.confidenceScores || typeof report.confidenceScores !== 'object') {
      errors.push('Missing or invalid confidenceScores');
    }

    if (report.agentNotes === undefined || typeof report.agentNotes !== 'string') {
      errors.push('Missing or invalid agentNotes');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Update report status
   */
  private updateReportStatus(
    sessionId: string,
    status: ReportStatus['status'],
    error?: string
  ): void {
    const currentStatus = this.reportStatuses.get(sessionId);
    if (currentStatus) {
      currentStatus.status = status;
      if (error) {
        currentStatus.error = error;
      }
    }
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
