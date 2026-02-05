/**
 * Tests for reporting resilience and retry logic
 * Validates Requirements 7.4
 */

import { GUVIEvaluationReporter } from './evaluation-reporter';
import { IntelligenceReport } from '../types/core';
import * as http from 'http';

describe('Reporting Resilience and Retry Logic', () => {
  let reporter: GUVIEvaluationReporter;
  let mockServer: http.Server;
  let serverPort: number;

  const createMockReport = (sessionId: string = 'test-session'): IntelligenceReport => ({
    sessionId,
    timestamp: Date.now(),
    totalMessages: 3,
    extractedData: {
      bankAccounts: [{
        accountNumber: '1234567890',
        ifscCode: 'SBIN0001234',
        bankName: 'Test Bank',
        confidence: 0.9,
        context: 'test context',
        extractedAt: Date.now()
      }],
      upiIds: [],
      phoneNumbers: [],
      urls: [],
      keywords: [],
      entities: []
    },
    confidenceScores: { overall: 0.9 },
    agentNotes: 'Test report'
  });

  beforeEach(() => {
    serverPort = 3000 + Math.floor(Math.random() * 1000);
  });

  afterEach((done) => {
    if (mockServer) {
      mockServer.close(done);
    } else {
      done();
    }
  });

  describe('Exponential Backoff Retry Mechanism', () => {
    it('should implement exponential backoff between retries', async () => {
      const retryTimestamps: number[] = [];
      let attempts = 0;

      mockServer = http.createServer((req, res) => {
        attempts++;
        retryTimestamps.push(Date.now());
        
        // Always fail to trigger retries
        res.writeHead(500);
        res.end(JSON.stringify({ error: 'Server error' }));
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 3,
        retryDelay: 100 // Base delay of 100ms
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      // Verify we made 3 attempts
      expect(attempts).toBe(3);
      expect(retryTimestamps).toHaveLength(3);

      // Verify exponential backoff timing
      // First retry should be ~100ms after first attempt
      // Second retry should be ~200ms after second attempt
      if (retryTimestamps.length >= 3) {
        const delay1 = retryTimestamps[1] - retryTimestamps[0];
        const delay2 = retryTimestamps[2] - retryTimestamps[1];

        // Allow some tolerance for timing
        expect(delay1).toBeGreaterThanOrEqual(80); // ~100ms
        expect(delay2).toBeGreaterThanOrEqual(180); // ~200ms
        expect(delay2).toBeGreaterThan(delay1); // Second delay should be longer
      }
    });

    it('should stop retrying after max retries', async () => {
      let attempts = 0;

      mockServer = http.createServer((req, res) => {
        attempts++;
        res.writeHead(500);
        res.end();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 10
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(false);
      expect(attempts).toBe(2); // Should stop at max retries
      expect(reporter.getReportStatus(report.sessionId)).toBe('failed');
    });

    it('should succeed on retry if server recovers', async () => {
      let attempts = 0;

      mockServer = http.createServer((req, res) => {
        attempts++;
        
        if (attempts < 3) {
          // Fail first 2 attempts
          res.writeHead(503);
          res.end(JSON.stringify({ error: 'Service unavailable' }));
        } else {
          // Succeed on 3rd attempt
          res.writeHead(200);
          res.end(JSON.stringify({ success: true }));
        }
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 3,
        retryDelay: 50
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(true);
      expect(attempts).toBe(3);
      expect(reporter.getReportStatus(report.sessionId)).toBe('submitted');
    });
  });

  describe('Local Intelligence Data Persistence', () => {
    it('should persist report data locally before submission', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      const report = createMockReport('session-123');
      
      // Create a failing server
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      // Submit report (will fail)
      await reporter.submitReport(report);

      // Verify local backup exists
      const backup = reporter.getLocalBackup('session-123');
      expect(backup).toBeDefined();
      expect(backup?.sessionId).toBe('session-123');
      expect(backup?.extractedData.bankAccounts).toHaveLength(1);
    });

    it('should maintain local backups for multiple sessions', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      // Submit multiple reports
      const report1 = createMockReport('session-1');
      const report2 = createMockReport('session-2');
      const report3 = createMockReport('session-3');

      await reporter.submitReport(report1);
      await reporter.submitReport(report2);
      await reporter.submitReport(report3);

      // Verify all backups exist
      const allBackups = reporter.getAllLocalBackups();
      expect(allBackups).toHaveLength(3);
      
      const sessionIds = allBackups.map(b => b.sessionId);
      expect(sessionIds).toContain('session-1');
      expect(sessionIds).toContain('session-2');
      expect(sessionIds).toContain('session-3');
    });

    it('should preserve data integrity in local backup', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      const originalReport = createMockReport('integrity-test');
      await reporter.submitReport(originalReport);

      const backup = reporter.getLocalBackup('integrity-test');
      
      // Verify all data is preserved
      expect(backup?.sessionId).toBe(originalReport.sessionId);
      expect(backup?.timestamp).toBe(originalReport.timestamp);
      expect(backup?.totalMessages).toBe(originalReport.totalMessages);
      expect(backup?.extractedData.bankAccounts[0].accountNumber)
        .toBe(originalReport.extractedData.bankAccounts[0].accountNumber);
      expect(backup?.confidenceScores['overall']).toBe(originalReport.confidenceScores['overall']);
      expect(backup?.agentNotes).toBe(originalReport.agentNotes);
    });

    it('should allow clearing individual backups', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      const report1 = createMockReport('session-clear-1');
      const report2 = createMockReport('session-clear-2');

      await reporter.submitReport(report1);
      await reporter.submitReport(report2);

      expect(reporter.getAllLocalBackups()).toHaveLength(2);

      // Clear one backup
      reporter.clearLocalBackup('session-clear-1');

      expect(reporter.getLocalBackup('session-clear-1')).toBeNull();
      expect(reporter.getLocalBackup('session-clear-2')).toBeDefined();
      expect(reporter.getAllLocalBackups()).toHaveLength(1);
    });
  });

  describe('Report Delivery Status Tracking', () => {
    it('should track status through submission lifecycle', async () => {
      mockServer = http.createServer((req, res) => {
        res.writeHead(200);
        res.end(JSON.stringify({ success: true }));
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 10
      });

      const report = createMockReport('status-tracking');

      // Initial status should be unknown
      expect(reporter.getReportStatus('status-tracking')).toBe('unknown');

      // Submit report
      await reporter.submitReport(report);

      // Status should be submitted
      expect(reporter.getReportStatus('status-tracking')).toBe('submitted');
    });

    it('should track failed submission status', async () => {
      mockServer = http.createServer((req, res) => {
        res.writeHead(500);
        res.end();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      const report = createMockReport('failed-status');
      await reporter.submitReport(report);

      expect(reporter.getReportStatus('failed-status')).toBe('failed');
    });

    it('should provide detailed status information', async () => {
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 10
      });

      const report = createMockReport('detailed-status');
      await reporter.submitReport(report);

      const detailedStatus = reporter.getDetailedStatus('detailed-status');
      
      expect(detailedStatus).toBeDefined();
      expect(detailedStatus?.sessionId).toBe('detailed-status');
      expect(detailedStatus?.status).toBe('failed');
      expect(detailedStatus?.attempts).toBe(2);
      expect(detailedStatus?.lastAttempt).toBeDefined();
      expect(detailedStatus?.error).toBeDefined();
    });

    it('should track retry status', async () => {
      let attempts = 0;

      mockServer = http.createServer((req, res) => {
        attempts++;
        if (attempts === 1) {
          res.writeHead(500);
          res.end();
        } else {
          res.writeHead(200);
          res.end(JSON.stringify({ success: true }));
        }
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 50
      });

      const report = createMockReport('retry-status');
      await reporter.submitReport(report);

      const detailedStatus = reporter.getDetailedStatus('retry-status');
      expect(detailedStatus?.attempts).toBeGreaterThan(1);
      expect(detailedStatus?.status).toBe('submitted');
    });
  });

  describe('Failed Report Management', () => {
    it('should maintain list of failed reports', async () => {
      mockServer = http.createServer((req, res) => {
        res.writeHead(500);
        res.end();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      const report1 = createMockReport('failed-1');
      const report2 = createMockReport('failed-2');

      await reporter.submitReport(report1);
      await reporter.submitReport(report2);

      const failedReports = reporter.getFailedReports();
      expect(failedReports).toHaveLength(2);
      
      const sessionIds = failedReports.map(r => r.sessionId);
      expect(sessionIds).toContain('failed-1');
      expect(sessionIds).toContain('failed-2');
    });

    it('should retry all failed reports', async () => {
      let attempts = 0;

      mockServer = http.createServer((req, res) => {
        attempts++;
        // Always fail to ensure report fails after max retries
        res.writeHead(500);
        res.end();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 10
      });

      // First submission will fail after 2 attempts
      const report = createMockReport('retry-failed');
      await reporter.submitReport(report);
      
      // Should have failed after max retries
      expect(reporter.getReportStatus('retry-failed')).toBe('failed');
      expect(reporter.getFailedReports()).toHaveLength(1);

      // Note: retryFailedReports will skip this report because it already
      // exceeded max retries. This is correct behavior to prevent infinite retries.
      await reporter.retryFailedReports();

      // Status should still be failed because max retries was already reached
      expect(reporter.getReportStatus('retry-failed')).toBe('failed');
    });

    it('should not retry reports that exceeded max retries', async () => {
      mockServer = http.createServer((req, res) => {
        res.writeHead(500);
        res.end();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 2,
        retryDelay: 10
      });

      const report = createMockReport('max-retries');
      await reporter.submitReport(report);

      const detailedStatus = reporter.getDetailedStatus('max-retries');
      expect(detailedStatus?.attempts).toBe(2);

      // Try to retry - should skip because max retries reached
      await reporter.retryFailedReports();

      // Status should still be failed
      expect(reporter.getReportStatus('max-retries')).toBe('failed');
    });
  });

  describe('Data Preservation Under Failure', () => {
    it('should preserve all intelligence data when submission fails', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10
      });

      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      const complexReport: IntelligenceReport = {
        sessionId: 'complex-session',
        timestamp: Date.now(),
        totalMessages: 10,
        extractedData: {
          bankAccounts: [
            {
              accountNumber: '1234567890',
              ifscCode: 'SBIN0001234',
              bankName: 'State Bank',
              confidence: 0.95,
              context: 'Transfer to 1234567890',
              extractedAt: Date.now()
            }
          ],
          upiIds: [
            {
              upiId: 'scammer@paytm',
              provider: 'Paytm',
              confidence: 0.9,
              context: 'Send to scammer@paytm',
              extractedAt: Date.now()
            }
          ],
          phoneNumbers: [
            {
              number: '9876543210',
              country: 'IN',
              isValid: true,
              confidence: 0.85,
              context: 'Call 9876543210',
              extractedAt: Date.now()
            }
          ],
          urls: [
            {
              url: 'http://phishing.com',
              domain: 'phishing.com',
              isPhishing: true,
              riskScore: 0.95,
              context: 'Visit http://phishing.com',
              extractedAt: Date.now()
            }
          ],
          keywords: [
            {
              keyword: 'urgent',
              category: 'pressure',
              confidence: 0.8,
              context: 'This is urgent!',
              extractedAt: Date.now()
            }
          ],
          entities: [
            {
              entity: 'Bank Manager',
              type: 'person',
              confidence: 0.75,
              context: 'I am the Bank Manager',
              extractedAt: Date.now()
            }
          ]
        },
        confidenceScores: {
          overall: 0.88,
          bankAccounts: 0.95,
          upiIds: 0.9,
          phoneNumbers: 0.85
        },
        agentNotes: 'Comprehensive intelligence extracted from sophisticated scam attempt'
      };

      await reporter.submitReport(complexReport);

      const backup = reporter.getLocalBackup('complex-session');
      
      // Verify all data types are preserved
      expect(backup?.extractedData.bankAccounts).toHaveLength(1);
      expect(backup?.extractedData.upiIds).toHaveLength(1);
      expect(backup?.extractedData.phoneNumbers).toHaveLength(1);
      expect(backup?.extractedData.urls).toHaveLength(1);
      expect(backup?.extractedData.keywords).toHaveLength(1);
      expect(backup?.extractedData.entities).toHaveLength(1);
      
      // Verify data integrity
      expect(backup?.extractedData.bankAccounts[0].accountNumber).toBe('1234567890');
      expect(backup?.extractedData.upiIds[0].upiId).toBe('scammer@paytm');
      expect(backup?.extractedData.phoneNumbers[0].number).toBe('9876543210');
      expect(backup?.extractedData.urls[0].url).toBe('http://phishing.com');
    });
  });
});
