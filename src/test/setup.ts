/**
 * Jest test setup file
 * Configures global test environment and utilities
 */

import * as fc from 'fast-check';

// Global test timeout
jest.setTimeout(10000);

// Configure fast-check for property-based testing
export const fcConfig = {
  numRuns: 100, // Minimum 100 iterations as per requirements
  verbose: true,
  seed: 42, // For reproducible tests
};

// Global test utilities
(global as any).fc = fc;
(global as any).fcConfig = fcConfig;

// Mock console methods in test environment to reduce noise
if (process.env['NODE_ENV'] === 'test') {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as any;
}

// Setup test database or external service mocks here if needed
beforeAll(async () => {
  // Global setup
});

afterAll(async () => {
  // Global cleanup
});

beforeEach(() => {
  // Reset mocks before each test
  jest.clearAllMocks();
});

afterEach(() => {
  // Cleanup after each test
});
