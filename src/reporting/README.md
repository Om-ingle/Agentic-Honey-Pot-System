# Intelligence Reporting System

This module implements the intelligence reporting system for the Agentic Honey-Pot System, providing robust submission of intelligence reports to external evaluation endpoints with comprehensive error handling and data preservation.

## Features

### 1. Report Submission
- Submit intelligence reports to GUVI evaluation endpoint
- Automatic report validation before submission
- Structured JSON formatting according to evaluation schema
- Support for API key authentication

### 2. Resilience and Retry Logic
- **Exponential Backoff**: Automatic retry with exponential backoff (base delay × 2^attempt)
- **Configurable Retries**: Set maximum retry attempts and base delay
- **Smart Retry Logic**: Skip retries for client errors (4xx), retry server errors (5xx)
- **Failed Report Management**: Track and retry failed submissions

### 3. Data Preservation
- **Local Backup**: Automatic local backup of all reports before submission
- **Data Integrity**: Complete preservation of intelligence data on failure
- **Backup Management**: Retrieve, list, and clear local backups

### 4. Status Tracking
- **Real-time Status**: Track submission status (pending, submitted, failed, retrying)
- **Detailed Information**: Access attempt counts, timestamps, and error messages
- **Monitoring Support**: Query status for operational monitoring

## Usage

### Basic Setup

```typescript
import { GUVIEvaluationReporter } from './reporting';

const reporter = new GUVIEvaluationReporter({
  url: 'https://evaluation-endpoint.guvi.in/api/reports',
  apiKey: 'your-api-key',
  timeout: 30000,
  maxRetries: 3,
  retryDelay: 1000
});
```

### Submit a Report

```typescript
const report: IntelligenceReport = {
  sessionId: 'session-123',
  timestamp: Date.now(),
  totalMessages: 10,
  extractedData: {
    bankAccounts: [...],
    upiIds: [...],
    phoneNumbers: [...],
    urls: [...],
    keywords: [...],
    entities: [...]
  },
  confidenceScores: {
    overall: 0.88,
    bankAccounts: 0.95
  },
  agentNotes: 'Successfully extracted banking information'
};

const success = await reporter.submitReport(report);
if (success) {
  console.log('Report submitted successfully');
} else {
  console.log('Report submission failed, stored in local backup');
}
```

### Check Report Status

```typescript
// Get simple status
const status = reporter.getReportStatus('session-123');
console.log(`Status: ${status}`); // 'submitted', 'failed', 'pending', etc.

// Get detailed status
const detailedStatus = reporter.getDetailedStatus('session-123');
console.log(`Attempts: ${detailedStatus?.attempts}`);
console.log(`Last attempt: ${detailedStatus?.lastAttempt}`);
console.log(`Error: ${detailedStatus?.error}`);
```

### Manage Local Backups

```typescript
// Get specific backup
const backup = reporter.getLocalBackup('session-123');

// Get all backups
const allBackups = reporter.getAllLocalBackups();
console.log(`Total backups: ${allBackups.length}`);

// Clear backup after successful manual submission
reporter.clearLocalBackup('session-123');
```

### Retry Failed Reports

```typescript
// Retry all failed reports
await reporter.retryFailedReports();

// Get list of failed reports
const failedReports = reporter.getFailedReports();
for (const report of failedReports) {
  console.log(`Failed: ${report.sessionId}`);
}
```

## Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `url` | string | required | Evaluation endpoint URL |
| `apiKey` | string | '' | API key for authentication |
| `timeout` | number | 30000 | Request timeout in milliseconds |
| `maxRetries` | number | 3 | Maximum retry attempts |
| `retryDelay` | number | 1000 | Base delay for exponential backoff (ms) |

## Report Format

The reporter formats intelligence reports according to the GUVI evaluation schema:

```json
{
  "session_id": "string",
  "timestamp": "number",
  "total_messages": "number",
  "intelligence_data": {
    "bank_accounts": [...],
    "upi_ids": [...],
    "phone_numbers": [...],
    "urls": [...],
    "keywords": [...],
    "entities": [...]
  },
  "confidence_scores": {...},
  "agent_notes": "string",
  "metadata": {
    "bank_accounts_count": "number",
    "upi_ids_count": "number",
    ...
  }
}
```

## Error Handling

The reporter implements comprehensive error handling:

- **Validation Errors**: Reports are validated before submission
- **Network Errors**: Automatic retry with exponential backoff
- **Timeout Errors**: Configurable timeout with retry
- **Server Errors**: Retry with backoff for 5xx errors
- **Client Errors**: No retry for 4xx errors (invalid request)

## Requirements Validation

This implementation validates the following requirements:

- **Requirement 7.1**: Compile comprehensive intelligence reports
- **Requirement 7.2**: Format data according to GUVI evaluation endpoint schema
- **Requirement 7.3**: Include session metadata and extracted data categories
- **Requirement 7.4**: Retry with exponential backoff and maintain local copies
- **Requirement 7.5**: Generate agent notes summarizing conversation outcomes

## Testing

The module includes comprehensive unit tests:

```bash
# Run all reporting tests
npm test -- src/reporting

# Run specific test suites
npm test -- src/reporting/evaluation-reporter.test.ts
npm test -- src/reporting/resilience.test.ts
```

Test coverage includes:
- Report validation and formatting
- Successful submission scenarios
- Retry logic and exponential backoff
- Local backup and data preservation
- Status tracking and monitoring
- Failed report management
- API key authentication
