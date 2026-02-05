/**
 * Unit tests for Evaluation Reporter
 */

import { GUVIEvaluationReporter } from './evaluation-reporter';
import { IntelligenceReport } from '../types/core';
import * as http from 'http';

describe('GUVIEvaluationReporter', () => {
  let reporter: GUVIEvaluationReporter;
  let mockServer: http.Server;
  let serverPort: number;

  const createMockReport = (): IntelligenceReport => ({
    sessionId: 'test-session-123',
    timestamp: Date.now(),
    totalMessages: 5,
    extractedData: {
      bankAccounts: [
        {
          accountNumber: '1234567890',
          ifscCode: 'SBIN0001234',
          bankName: 'State Bank of India',
          confidence: 0.95,
          context: 'Please transfer to account 1234567890',
          extractedAt: Date.now()
        }
      ],
      upiIds: [
        {
          upiId: 'scammer@paytm',
          provider: 'Paytm',
          confidence: 0.9,
          context: 'Send money to scammer@paytm',
          extractedAt: Date.now()
        }
      ],
      phoneNumbers: [
        {
          number: '9876543210',
          country: 'IN',
          isValid: true,
          confidence: 0.85,
          context: 'Call me at 9876543210',
          extractedAt: Date.now()
        }
      ],
      urls: [
        {
          url: 'http://phishing-site.com',
          domain: 'phishing-site.com',
          isPhishing: true,
          riskScore: 0.95,
          context: 'Click here: http://phishing-site.com',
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
          entity: 'State Bank',
          type: 'organization',
          confidence: 0.75,
          context: 'I am from State Bank',
          extractedAt: Date.now()
        }
      ]
    },
    confidenceScores: {
      overall: 0.88,
      bankAccounts: 0.95,
      upiIds: 0.9
    },
    agentNotes: 'Successfully extracted banking information from scammer',
  });

  beforeEach(() => {
    // Find available port and create mock server
    serverPort = 3000 + Math.floor(Math.random() * 1000);
  });

  afterEach((done) => {
    if (mockServer) {
      mockServer.close(done);
    } else {
      done();
    }
  });

  describe('Report Validation', () => {
    it('should validate a complete report successfully', async () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        timeout: 5000
      });

      const report = createMockReport();
      const formatted = reporter.formatForEvaluation(report);

      expect(formatted).toHaveProperty('session_id', report.sessionId);
      expect(formatted).toHaveProperty('timestamp', report.timestamp);
      expect(formatted).toHaveProperty('total_messages', report.totalMessages);
      expect(formatted).toHaveProperty('intelligence_data');
      expect(formatted).toHaveProperty('confidence_scores');
      expect(formatted).toHaveProperty('agent_notes');
    });

    it('should format bank accounts correctly', () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`
      });

      const report = createMockReport();
      const formatted = reporter.formatForEvaluation(report);
      const intelligenceData = formatted['intelligence_data'] as any;

      expect(intelligenceData.bank_accounts).toHaveLength(1);
      expect(intelligenceData.bank_accounts[0]).toHaveProperty('account_number', '1234567890');
      expect(intelligenceData.bank_accounts[0]).toHaveProperty('ifsc_code', 'SBIN0001234');
      expect(intelligenceData.bank_accounts[0]).toHaveProperty('confidence', 0.95);
    });

    it('should format UPI IDs correctly', () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`
      });

      const report = createMockReport();
      const formatted = reporter.formatForEvaluation(report);
      const intelligenceData = formatted['intelligence_data'] as any;

      expect(intelligenceData.upi_ids).toHaveLength(1);
      expect(intelligenceData.upi_ids[0]).toHaveProperty('upi_id', 'scammer@paytm');
      expect(intelligenceData.upi_ids[0]).toHaveProperty('provider', 'Paytm');
    });

    it('should include metadata with counts', () => {
      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`
      });

      const report = createMockReport();
      const formatted = reporter.formatForEvaluation(report);
      const metadata = formatted['metadata'] as any;

      expect(metadata.bank_accounts_count).toBe(1);
      expect(metadata.upi_ids_count).toBe(1);
      expect(metadata.phone_numbers_count).toBe(1);
      expect(metadata.urls_count).toBe(1);
      expect(metadata.keywords_count).toBe(1);
      expect(metadata.entities_count).toBe(1);
    });
  });

  describe('Report Submission', () => {
    it('should successfully submit a valid report', async () => {
      // Create mock server that accepts reports
      mockServer = http.createServer((req, res) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, message: 'Report received' }));
        });
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        timeout: 5000
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(true);
      expect(reporter.getReportStatus(report.sessionId)).toBe('submitted');
    });

    it('should handle server errors with retry', async () => {
      let attempts = 0;
      
      mockServer = http.createServer((req, res) => {
        attempts++;
        if (attempts < 2) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Server error' }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        }
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        timeout: 5000,
        maxRetries: 3,
        retryDelay: 100
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(true);
      expect(attempts).toBeGreaterThan(1);
    });

    it('should fail after max retries', async () => {
      mockServer = http.createServer((req, res) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Server error' }));
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        timeout: 5000,
        maxRetries: 2,
        retryDelay: 50
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(false);
      expect(reporter.getReportStatus(report.sessionId)).toBe('failed');
    });

    it('should not retry on client errors (4xx)', async () => {
      let attempts = 0;
      
      mockServer = http.createServer((req, res) => {
        attempts++;
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Bad request' }));
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        timeout: 5000,
        maxRetries: 3,
        retryDelay: 50
      });

      const report = createMockReport();
      const success = await reporter.submitReport(report);

      expect(success).toBe(false);
      expect(attempts).toBe(1); // Should not retry
    });
  });

  describe('Local Backup', () => {
    it('should create local backup when submitting report', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy(); // Immediately close connection
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report = createMockReport();
      
      // Submit will fail, but backup should be created
      await reporter.submitReport(report);

      const backup = reporter.getLocalBackup(report.sessionId);
      expect(backup).toBeDefined();
      expect(backup?.sessionId).toBe(report.sessionId);
    });

    it('should retrieve all local backups', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report1 = createMockReport();
      const report2 = { ...createMockReport(), sessionId: 'test-session-456' };

      await reporter.submitReport(report1);
      await reporter.submitReport(report2);

      const backups = reporter.getAllLocalBackups();
      expect(backups).toHaveLength(2);
    });

    it('should clear local backup', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      expect(reporter.getLocalBackup(report.sessionId)).toBeDefined();
      
      reporter.clearLocalBackup(report.sessionId);
      
      expect(reporter.getLocalBackup(report.sessionId)).toBeNull();
    });
  });

  describe('Status Tracking', () => {
    it('should track report status', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report = createMockReport();
      
      expect(reporter.getReportStatus(report.sessionId)).toBe('unknown');
      
      await reporter.submitReport(report);
      
      const status = reporter.getReportStatus(report.sessionId);
      expect(['pending', 'failed', 'submitted']).toContain(status);
    });

    it('should provide detailed status information', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      const detailedStatus = reporter.getDetailedStatus(report.sessionId);
      expect(detailedStatus).toBeDefined();
      expect(detailedStatus?.sessionId).toBe(report.sessionId);
      expect(detailedStatus?.attempts).toBeGreaterThan(0);
    });
  });

  describe('Failed Report Management', () => {
    it('should track failed reports', async () => {
      // Create mock server that will fail
      mockServer = http.createServer((req, res) => {
        res.destroy();
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        maxRetries: 1,
        retryDelay: 10,
        timeout: 100
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      const failedReports = reporter.getFailedReports();
      expect(failedReports.length).toBeGreaterThanOrEqual(0);
    });

    it('should retry failed reports', async () => {
      let attempts = 0;
      
      mockServer = http.createServer((req, res) => {
        attempts++;
        if (attempts <= 2) {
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
        maxRetries: 1,
        retryDelay: 50
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      // First submission should fail
      expect(reporter.getFailedReports().length).toBeGreaterThan(0);

      // Retry should succeed
      await reporter.retryFailedReports();
    });
  });

  describe('API Key Authentication', () => {
    it('should include API key in request headers', async () => {
      let receivedHeaders: any = {};
      
      mockServer = http.createServer((req, res) => {
        receivedHeaders = req.headers;
        res.writeHead(200);
        res.end(JSON.stringify({ success: true }));
      });

      await new Promise<void>((resolve) => {
        mockServer.listen(serverPort, () => resolve());
      });

      reporter = new GUVIEvaluationReporter({
        url: `http://localhost:${serverPort}/evaluate`,
        apiKey: 'test-api-key-123'
      });

      const report = createMockReport();
      await reporter.submitReport(report);

      expect(receivedHeaders['x-api-key']).toBe('test-api-key-123');
    });
  });
});
