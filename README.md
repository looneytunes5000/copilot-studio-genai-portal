# Microsoft Copilot Studio Integration Layer

A comprehensive Python implementation for programmatically triggering Microsoft Copilot Studio agents with support for feedback loops, conversation context management, and proper authentication handling.

## Features

- **Direct Line API Integration**: Full support for Bot Framework Direct Line API
- **Authentication**: Azure AD, Managed Identity, and Direct Line Secret support
- **Feedback Loop System**: Inject feedback into subsequent agent requests
- **Conversation State Management**: Redis-based persistent state storage
- **Rate Limiting**: Token bucket rate limiter for API compliance
- **Error Handling**: Comprehensive error classification and retry logic
- **Context Passing**: Maintain conversation context across iterations

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         FEEDBACK LOOP SYSTEM ARCHITECTURE                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐     ┌──────────────────┐     ┌──────────────────────┐    │
│  │   Client     │────▶│  Integration     │────▶│  Microsoft Copilot   │    │
│  │  Application │     │     Layer        │     │      Studio          │    │
│  │              │◀────│                  │◀────│                      │    │
│  └──────────────┘     └──────────────────┘     └──────────────────────┘    │
│                              │                                              │
│                              ▼                                              │
│                       ┌──────────────────┐                                  │
│                       │  Conversation    │                                  │
│                       │  State Store     │                                  │
│                       │  (Redis/Cosmos)  │                                  │
│                       └──────────────────┘                                  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Quick Start

### 1. Installation

```bash
# Clone or download the integration files
pip install -r requirements.txt

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
```

### 2. Configuration

Edit `.env` file with your credentials:

```env
# Required
DIRECT_LINE_SECRET=your_direct_line_secret
REDIS_URL=redis://localhost:6379/0

# Optional (for production)
AZURE_TENANT_ID=your-tenant-id
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
```

### 3. Basic Usage

```python
import asyncio
from copilot_studio_integration import CopilotStudioIntegration

async def main():
    # Initialize integration
    integration = CopilotStudioIntegration()
    
    # Run feedback loop
    async for result in integration.ask_with_feedback_loop(
        question="What are cloud security best practices?",
        max_iterations=3,
        context_tags=["security", "cloud"]
    ):
        print(f"Iteration {result['iteration']}:")
        print(result['response']['text'])
        
        # Submit feedback for next iteration
        if result['iteration'] < 3:
            await integration.orchestrator.submit_feedback(
                conversation_id=result['conversation_id'],
                rating=4,
                comment="Good, but could include more examples",
                categories=["completeness"]
            )

asyncio.run(main())
```

## Files Overview

| File | Description |
|------|-------------|
| `copilot_studio_integration.py` | Main implementation with all classes |
| `copilot_studio_integration_guide.md` | Comprehensive documentation |
| `QUICK_REFERENCE.md` | Quick reference card |
| `.env.example` | Environment configuration template |
| `requirements.txt` | Python dependencies |

## Key Components

### DirectLineClient

Handles Direct Line API communication:

```python
from copilot_studio_integration import DirectLineClient

client = DirectLineClient(secret="your_secret")
token_data = client.generate_token()
```

### FeedbackLoopOrchestrator

Manages the feedback loop execution:

```python
from copilot_studio_integration import FeedbackLoopOrchestrator

orchestrator = FeedbackLoopOrchestrator(
    direct_line_client=client,
    state_store=state_store,
    feedback_injector=injector,
    max_iterations=5
)
```

### ConversationStateStore

Persists conversation context:

```python
from copilot_studio_integration import ConversationStateStore

store = ConversationStateStore(redis_url="redis://localhost:6379")
store.save_context(context)
loaded = store.load_context(conversation_id)
```

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/v3/directline/tokens/generate` | POST | Generate conversation token |
| `/v3/directline/conversations` | POST | Start new conversation |
| `/v3/directline/conversations/{id}/activities` | POST | Send message |
| `/v3/directline/conversations/{id}/activities` | GET | Get responses |

## Authentication Options

### Option 1: Direct Line Secret (Development)

```python
# Set in .env
DIRECT_LINE_SECRET=your_secret
```

### Option 2: Azure AD Service Principal (Production)

```python
from copilot_studio_integration import CopilotStudioAuth

auth = CopilotStudioAuth(
    tenant_id="your-tenant",
    client_id="your-client-id",
    client_secret="your-client-secret"
)
token = auth.get_access_token()
```

### Option 3: Managed Identity (Azure-hosted)

```python
from copilot_studio_integration import ManagedIdentityAuth

auth = ManagedIdentityAuth()
token = auth.get_access_token()
```

## Feedback Loop Flow

```
1. Initialize conversation context
2. Generate Direct Line token
3. Send question (iteration 1)
4. Receive agent response
5. Collect feedback
6. Inject feedback into next request (iteration 2+)
7. Repeat until satisfied or max iterations
8. Clean up conversation state
```

## Context Data Structure

```python
{
  "conversationContext": {
    "sessionId": "sess_abc123",
    "iteration": 2,
    "createdAt": "2024-01-15T10:00:00Z",
    "lastActivityAt": "2024-01-15T10:30:00Z"
  },
  "feedbackContext": {
    "totalFeedbackEntries": 1,
    "latestFeedback": {
      "rating": 4,
      "comment": "Good response",
      "categories": ["accuracy"]
    },
    "averageRating": 4.0
  },
  "contextTags": ["security", "cloud"]
}
```

## Rate Limiting

Default limits:
- Direct Line: 10 requests/second, burst 20
- Power Automate: 300 requests/minute, burst 50

Configure in `.env`:
```env
DIRECT_LINE_RPS=10
DIRECT_LINE_BURST=20
```

## Error Handling

The integration handles these error categories:

| Category | HTTP Codes | Retryable |
|----------|------------|-----------|
| Authentication | 401, 403 | No |
| Rate Limit | 429 | Yes |
| Network | Connection errors | Yes |
| Timeout | 408, 504 | Yes |
| Server | 500, 502, 503 | Yes |

## Best Practices

1. **Use Redis for state management** - Ensures persistence across restarts
2. **Implement proper error handling** - Use the built-in ErrorHandler
3. **Set appropriate TTL** - Clean up old conversation states
4. **Encrypt sensitive data** - Use encryption for PII in context
5. **Monitor rate limits** - The built-in limiter helps comply
6. **Use structured logging** - Enable for production observability

## Testing

```bash
# Install test dependencies
pip install pytest pytest-asyncio

# Run tests
pytest tests/
```

## Troubleshooting

### Token Expired
```
Error: HTTP 401: Unauthorized
Action: Token is expired, call client.refresh_token()
```

### Rate Limited
```
Error: HTTP 429: Too Many Requests
Action: Backoff and retry, rate limiter handles this automatically
```

### Connection Issues
```
Error: Network connection error
Action: Check network connectivity and firewall rules
```

## Additional Resources

- [Microsoft Copilot Studio Docs](https://docs.microsoft.com/power-virtual-agents/)
- [Direct Line API Reference](https://docs.microsoft.com/azure/bot-service/rest-api/bot-framework-rest-direct-line-3-0-concepts)
- [Bot Framework Authentication](https://docs.microsoft.com/azure/bot-service/rest-api/bot-framework-rest-connector-authentication)

## License

MIT License - See LICENSE file for details
