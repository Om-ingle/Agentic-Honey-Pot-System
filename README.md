# Agentic Honey-Pot System

An AI-powered cybersecurity solution designed to detect fraudulent communications and autonomously engage with scammers to extract actionable intelligence.

## Features

- **Scam Detection**: Advanced pattern recognition and ML-based classification
- **Conversational AI**: Autonomous agent engagement with believable personas
- **Intelligence Extraction**: Automated extraction of actionable threat data
- **Multi-Channel Support**: SMS, WhatsApp, Email, and chat platform integration
- **REST API**: Secure API gateway with authentication and rate limiting
- **Property-Based Testing**: Comprehensive testing with fast-check library

## Project Structure

```
src/
├── types/           # TypeScript type definitions
│   ├── core.ts      # Core data types and interfaces
│   ├── interfaces.ts # Component interfaces
│   ├── config.ts    # Configuration types
│   └── index.ts     # Type exports
├── test/            # Testing utilities
│   ├── setup.ts     # Jest test setup
│   └── generators.ts # Fast-check property generators
└── index.ts         # Main entry point
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- TypeScript 5.x

### Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test

# Run linting
npm run lint

# Format code
npm run format
```

### Development

```bash
# Run in development mode
npm run dev

# Watch mode for tests
npm run test:watch

# Generate test coverage
npm run test:coverage
```

## Configuration

The system supports configurable parameters for:

- Scam detection thresholds
- Conversation management settings
- Intelligence extraction patterns
- API rate limits and timeouts

See `src/types/config.ts` for complete configuration options.

## Testing

The project uses Jest with property-based testing via fast-check:

- **Unit Tests**: Specific examples and edge cases
- **Property Tests**: Universal properties across randomized inputs
- **Integration Tests**: End-to-end workflow validation

All property tests run with minimum 100 iterations as per requirements.

## Architecture

The system follows a microservices architecture with:

- **Detection Engine**: Scam classification and threat analysis
- **Conversation Engine**: AI agent conversation management
- **Intelligence Extractor**: Data extraction and validation
- **Session Manager**: Conversation state and history
- **API Gateway**: REST interface and authentication

## License

MIT License - see LICENSE file for details.