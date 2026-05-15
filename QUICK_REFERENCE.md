# Microsoft Copilot Studio Integration - Quick Reference

## API Endpoints

| Purpose | Endpoint | Method | Auth |
|---------|----------|--------|------|
| Generate Token | `/v3/directline/tokens/generate` | POST | Bearer Secret |
| Start Conversation | `/v3/directline/conversations` | POST | Bearer Token |
| Send Message | `/v3/directline/conversations/{id}/activities` | POST | Bearer Token |
| Get Activities | `/v3/directline/conversations/{id}/activities` | GET | Bearer Token |
| Refresh Token | `/v3/directline/tokens/refresh` | POST | Bearer Token |

## Authentication Flow

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  Azure AD   │────▶│  Get Token   │────▶│ Direct Line │
│   Login     │     │  (MSAL)      │     │    API      │
└─────────────┘     └──────────────┘     └─────────────┘
```

## Quick Start Code

```python
from copilot_studio_integration import (
    CopilotStudioIntegration,
    DirectLineClient,
    FeedbackInjector
)

# Initialize
integration = CopilotStudioIntegration()

# Run feedback loop
async for result in integration.ask_with_feedback_loop(
    question="Your question here",
    max_iterations=3,
    context_tags=["tag1", "tag2"]
):
    print(f"Iteration {result['iteration']}: {result['response']['text']}")
    
    # Submit feedback
    await integration.orchestrator.submit_feedback(
        conversation_id=result['conversation_id'],
        rating=4,
        comment="Good response",
        categories=["accuracy"]
    )
```

## Request Payload Example

```json
{
  "type": "message",
  "from": {
    "id": "user_12345",
    "name": "FeedbackLoopUser"
  },
  "text": "Your question here",
  "channelData": {
    "conversationContext": {
      "sessionId": "sess_abc123",
      "iteration": 2
    },
    "feedbackContext": {
      "latestFeedback": {
        "rating": 3,
        "comment": "Could be more detailed"
      }
    }
  }
}
```

## Response Payload Example

```json
{
  "type": "message",
  "id": "abc123|0000002",
  "from": {
    "id": "bot-id",
    "name": "Copilot Agent"
  },
  "text": "Response text here...",
  "channelData": {
    "knowledgeSource": "Microsoft Documentation",
    "citations": [
      {
        "title": "Source Title",
        "url": "https://...",
        "relevance": 0.95
      }
    ]
  }
}
```

## Error Codes

| Code | Meaning | Action |
|------|---------|--------|
| 401 | Unauthorized | Refresh token |
| 403 | Forbidden | Check permissions |
| 429 | Rate Limited | Backoff and retry |
| 500 | Server Error | Retry with backoff |
| 503 | Service Unavailable | Retry with backoff |
| 504 | Gateway Timeout | Retry |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DIRECT_LINE_SECRET` | Yes | Direct Line API secret |
| `REDIS_URL` | Yes | Redis connection URL |
| `AZURE_TENANT_ID` | No | Azure AD tenant |
| `AZURE_CLIENT_ID` | No | Azure AD app ID |
| `AZURE_CLIENT_SECRET` | No | Azure AD secret |

## Rate Limits

| API | Limit | Burst |
|-----|-------|-------|
| Direct Line | 10 req/s | 20 |
| Power Automate | 300 req/min | 50 |

## Feedback Loop Flow

```
1. Initialize context
2. Generate token
3. Send question (iteration 1)
4. Receive response
5. Collect feedback
6. Inject feedback → next iteration
7. Repeat until done
8. Cleanup state
```
