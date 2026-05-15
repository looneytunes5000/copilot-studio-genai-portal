# Microsoft Copilot Studio Integration Layer Design
## Feedback Loop System - Complete Implementation Guide

---

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Authentication Setup](#authentication-setup)
3. [Direct Line API Integration](#direct-line-api-integration)
4. [Power Automate Integration](#power-automate-integration)
5. [Request/Response Payloads](#requestresponse-payloads)
6. [Conversation Context Management](#conversation-context-management)
7. [Feedback Loop Implementation](#feedback-loop-implementation)
8. [Rate Limiting & Error Handling](#rate-limiting--error-handling)
9. [Code Examples](#code-examples)
10. [Best Practices](#best-practices)

---

## Architecture Overview

### Integration Patterns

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

### Key Components

| Component | Purpose | Technology |
|-----------|---------|------------|
| Integration Layer | Orchestrates API calls, handles auth | Python/Node.js/.NET |
| State Management | Persists conversation context | Redis, Cosmos DB, SQL |
| Feedback Processor | Injects feedback into requests | Custom middleware |
| Rate Limiter | Controls API call frequency | Token bucket algorithm |

---

## Authentication Setup

### Option 1: Azure AD Service Principal (Recommended for Production)

#### Step 1: Register Application in Azure AD

```powershell
# Azure CLI commands to set up service principal
az ad app create --display-name "CopilotStudioIntegration" \
  --sign-in-audience AzureADMyOrg

# Create service principal
az ad sp create --id <app-id>

# Create client secret
az ad app credential reset --id <app-id> --append
```

#### Step 2: Configure API Permissions

Required permissions for Microsoft Copilot Studio:

| API | Permission Type | Permission |
|-----|-----------------|------------|
| Microsoft Graph | Delegated | ChannelMessage.Read.All |
| Microsoft Graph | Application | ChannelSettings.Read.All |
| Power Platform API | Delegated | Copilot.Execute |
| Bot Framework | Direct Line | DirectLineChannel |

#### Step 3: Token Acquisition (Python)

```python
import msal
import requests
from datetime import datetime, timedelta

class CopilotStudioAuth:
    def __init__(self, tenant_id, client_id, client_secret):
        self.tenant_id = tenant_id
        self.client_id = client_id
        self.client_secret = client_secret
        self.authority = f"https://login.microsoftonline.com/{tenant_id}"
        self.scope = ["https://api.powerplatform.com/.default"]
        self.token_cache = {}
    
    def get_access_token(self):
        """Acquire access token using client credentials flow"""
        
        # Check cached token
        if 'token' in self.token_cache:
            expiry = self.token_cache.get('expiry')
            if expiry and datetime.now() < expiry - timedelta(minutes=5):
                return self.token_cache['token']
        
        # Create MSAL app
        app = msal.ConfidentialClientApplication(
            self.client_id,
            authority=self.authority,
            client_credential=self.client_secret
        )
        
        # Acquire token
        result = app.acquire_token_for_client(scopes=self.scope)
        
        if 'access_token' in result:
            self.token_cache['token'] = result['access_token']
            self.token_cache['expiry'] = datetime.now() + timedelta(
                seconds=result.get('expires_in', 3600)
            )
            return result['access_token']
        else:
            raise Exception(f"Token acquisition failed: {result.get('error_description')}")
```

### Option 2: Managed Identity (Azure-hosted Applications)

```python
from azure.identity import DefaultAzureCredential
import requests

class ManagedIdentityAuth:
    def __init__(self):
        self.credential = DefaultAzureCredential()
        self.scope = "https://api.powerplatform.com/.default"
    
    def get_access_token(self):
        """Get token using managed identity"""
        token = self.credential.get_token(self.scope)
        return token.token
```

### Option 3: Direct Line Secret (Development Only)

```python
# NOT RECOMMENDED FOR PRODUCTION
# Direct Line secrets should be rotated frequently

DIRECT_LINE_SECRET = "YOUR_DIRECT_LINE_SECRET"  # Store in Key Vault
```

---

## Direct Line API Integration

### API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `https://directline.botframework.com/v3/directline/tokens/generate` | POST | Generate conversation token |
| `https://directline.botframework.com/v3/directline/conversations` | POST | Start new conversation |
| `https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities` | POST | Send activity/message |
| `https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities` | GET | Retrieve activities |
| `https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities/{activityId}` | GET | Get specific activity |

### Base URL Configuration

```python
class DirectLineConfig:
    BASE_URL = "https://directline.botframework.com/v3/directline"
    
    # Regional endpoints (use closest to your deployment)
    ENDPOINTS = {
        'global': "https://directline.botframework.com/v3/directline",
        'us': "https://directline.botframework.com/v3/directline",
        'europe': "https://europe.directline.botframework.com/v3/directline",
        'asia': "https://asia.directline.botframework.com/v3/directline"
    }
```

### Token Generation

```python
import requests
import uuid

class DirectLineClient:
    def __init__(self, secret_or_token, user_id=None):
        self.secret = secret_or_token
        self.user_id = user_id or f"user_{uuid.uuid4().hex[:8]}"
        self.conversation_id = None
        self.watermark = None
        self.token = None
        self.expires_in = None
        
    def generate_token(self):
        """Generate a Direct Line token for user authentication"""
        url = "https://directline.botframework.com/v3/directline/tokens/generate"
        headers = {
            "Authorization": f"Bearer {self.secret}",
            "Content-Type": "application/json"
        }
        body = {
            "user": {
                "id": self.user_id,
                "name": "FeedbackLoopUser"
            },
            "trustedOrigins": []  # Add your domain if needed
        }
        
        response = requests.post(url, headers=headers, json=body)
        response.raise_for_status()
        
        data = response.json()
        self.token = data['token']
        self.conversation_id = data.get('conversationId')
        self.expires_in = data.get('expires_in', 3600)
        
        return data
    
    def refresh_token(self):
        """Refresh an existing token before expiry"""
        url = "https://directline.botframework.com/v3/directline/tokens/refresh"
        headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        
        response = requests.post(url, headers=headers)
        response.raise_for_status()
        
        data = response.json()
        self.token = data['token']
        self.expires_in = data.get('expires_in', 3600)
        
        return data
```

---

## Request/Response Payloads

### Start Conversation

**Request:**
```http
POST https://directline.botframework.com/v3/directline/conversations
Authorization: Bearer {token}
Content-Type: application/json
```

**Response:**
```json
{
  "conversationId": "abc123def456",
  "token": "ew0KICJhbGciOi...",
  "expires_in": 3600,
  "streamUrl": "wss://directline.botframework.com/v3/directline/conversations/abc123def456/stream",
  "referenceGrammarId": "12345678-1234-1234-1234-123456789012"
}
```

### Send Activity (Message)

**Request:**
```http
POST https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities
Authorization: Bearer {token}
Content-Type: application/json

{
  "type": "message",
  "from": {
    "id": "user_12345",
    "name": "FeedbackLoopUser"
  },
  "text": "What are the best practices for cloud security?",
  "locale": "en-US",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "channelData": {
    "feedbackContext": {
      "iteration": 2,
      "previousFeedback": "Answer was too technical",
      "feedbackScore": 3,
      "contextTags": ["security", "cloud", "best-practices"]
    },
    "sessionContext": {
      "sessionId": "sess_abc123",
      "startTime": "2024-01-15T10:00:00.000Z"
    }
  }
}
```

**Response:**
```json
{
  "id": "abc123|0000001"
}
```

### Get Activities (Poll for Responses)

**Request:**
```http
GET https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities?watermark={watermark}
Authorization: Bearer {token}
```

**Response:**
```json
{
  "activities": [
    {
      "type": "message",
      "id": "abc123|0000002",
      "timestamp": "2024-01-15T10:30:02.123Z",
      "localTimestamp": "2024-01-15T10:30:02.123Z",
      "localTimezone": "America/Los_Angeles",
      "from": {
        "id": "bot-id",
        "name": "Copilot Agent"
      },
      "conversation": {
        "id": "abc123"
      },
      "text": "Here are the best practices for cloud security:\n\n1. Implement Zero Trust Architecture\n2. Use Multi-Factor Authentication\n3. Encrypt data at rest and in transit\n4. Regular security audits and monitoring\n5. Implement least privilege access...",
      "speak": "Here are the best practices for cloud security...",
      "inputHint": "acceptingInput",
      "suggestedActions": {
        "actions": [
          {
            "type": "imBack",
            "title": "Tell me more about Zero Trust",
            "value": "Tell me more about Zero Trust"
          },
          {
            "type": "imBack",
            "title": "Show compliance frameworks",
            "value": "Show compliance frameworks"
          }
        ]
      },
      "attachments": [],
      "entities": [
        {
          "type": "SourceInformation",
          "sourceUrl": "https://docs.microsoft.com/security/cloud",
          "confidence": 0.95
        }
      ],
      "channelData": {
        "knowledgeSource": "Microsoft Security Documentation",
        "citations": [
          {
            "title": "Cloud Security Best Practices",
            "url": "https://docs.microsoft.com/security/cloud-best-practices",
            "relevance": 0.98
          }
        ]
      }
    }
  ],
  "watermark": "2"
}
```

### Event Activity (Custom Feedback)

**Request:**
```http
POST https://directline.botframework.com/v3/directline/conversations/{conversationId}/activities
Authorization: Bearer {token}
Content-Type: application/json

{
  "type": "event",
  "from": {
    "id": "user_12345",
    "name": "FeedbackLoopUser"
  },
  "name": "feedbackSubmitted",
  "value": {
    "feedbackId": "fb_001",
    "rating": 4,
    "comment": "Answer was helpful but could include more examples",
    "categories": ["accuracy", "completeness"],
    "iteration": 3,
    "relatedActivityId": "abc123|0000002"
  },
  "channelData": {
    "feedbackLoop": {
      "action": "improve_response",
      "priority": "high"
    }
  }
}
```

---

## Conversation Context Management

### Context Structure

```python
from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any
from datetime import datetime
import json

@dataclass
class FeedbackEntry:
    """Represents a single feedback entry"""
    feedback_id: str
    iteration: int
    rating: int  # 1-5 scale
    comment: str
    categories: List[str]
    timestamp: datetime
    related_activity_id: Optional[str] = None
    metadata: Dict[str, Any] = field(default_factory=dict)

@dataclass
class ConversationContext:
    """Complete conversation context for feedback loop"""
    conversation_id: str
    user_id: str
    session_id: str
    created_at: datetime
    last_activity_at: datetime
    iteration_count: int = 0
    feedback_history: List[FeedbackEntry] = field(default_factory=list)
    context_tags: List[str] = field(default_factory=list)
    custom_properties: Dict[str, Any] = field(default_factory=dict)
    
    def to_channel_data(self) -> Dict:
        """Convert context to channelData format for API"""
        return {
            "conversationContext": {
                "sessionId": self.session_id,
                "iteration": self.iteration_count,
                "createdAt": self.created_at.isoformat(),
                "lastActivityAt": self.last_activity_at.isoformat()
            },
            "feedbackContext": {
                "totalFeedbackEntries": len(self.feedback_history),
                "latestFeedback": self._get_latest_feedback(),
                "averageRating": self._calculate_average_rating(),
                "feedbackCategories": self._get_feedback_categories()
            },
            "contextTags": self.context_tags,
            "customProperties": self.custom_properties
        }
    
    def _get_latest_feedback(self) -> Optional[Dict]:
        if not self.feedback_history:
            return None
        latest = self.feedback_history[-1]
        return {
            "rating": latest.rating,
            "comment": latest.comment,
            "iteration": latest.iteration,
            "categories": latest.categories
        }
    
    def _calculate_average_rating(self) -> float:
        if not self.feedback_history:
            return 0.0
        return sum(f.rating for f in self.feedback_history) / len(self.feedback_history)
    
    def _get_feedback_categories(self) -> List[str]:
        categories = set()
        for feedback in self.feedback_history:
            categories.update(feedback.categories)
        return list(categories)
```

### State Store Implementation (Redis)

```python
import redis
import json
from datetime import datetime, timedelta

class ConversationStateStore:
    """Redis-based conversation state store"""
    
    def __init__(self, redis_url: str, ttl_hours: int = 24):
        self.redis = redis.from_url(redis_url)
        self.ttl = timedelta(hours=ttl_hours)
    
    def _get_key(self, conversation_id: str) -> str:
        return f"copilot:conversation:{conversation_id}"
    
    def save_context(self, context: ConversationContext):
        """Save conversation context to Redis"""
        key = self._get_key(context.conversation_id)
        
        # Convert to JSON-serializable dict
        data = {
            "conversation_id": context.conversation_id,
            "user_id": context.user_id,
            "session_id": context.session_id,
            "created_at": context.created_at.isoformat(),
            "last_activity_at": context.last_activity_at.isoformat(),
            "iteration_count": context.iteration_count,
            "feedback_history": [
                {
                    "feedback_id": f.feedback_id,
                    "iteration": f.iteration,
                    "rating": f.rating,
                    "comment": f.comment,
                    "categories": f.categories,
                    "timestamp": f.timestamp.isoformat(),
                    "related_activity_id": f.related_activity_id,
                    "metadata": f.metadata
                }
                for f in context.feedback_history
            ],
            "context_tags": context.context_tags,
            "custom_properties": context.custom_properties
        }
        
        self.redis.setex(
            key,
            self.ttl,
            json.dumps(data)
        )
    
    def load_context(self, conversation_id: str) -> Optional[ConversationContext]:
        """Load conversation context from Redis"""
        key = self._get_key(conversation_id)
        data = self.redis.get(key)
        
        if not data:
            return None
        
        parsed = json.loads(data)
        
        return ConversationContext(
            conversation_id=parsed["conversation_id"],
            user_id=parsed["user_id"],
            session_id=parsed["session_id"],
            created_at=datetime.fromisoformat(parsed["created_at"]),
            last_activity_at=datetime.fromisoformat(parsed["last_activity_at"]),
            iteration_count=parsed["iteration_count"],
            feedback_history=[
                FeedbackEntry(
                    feedback_id=f["feedback_id"],
                    iteration=f["iteration"],
                    rating=f["rating"],
                    comment=f["comment"],
                    categories=f["categories"],
                    timestamp=datetime.fromisoformat(f["timestamp"]),
                    related_activity_id=f.get("related_activity_id"),
                    metadata=f.get("metadata", {})
                )
                for f in parsed["feedback_history"]
            ],
            context_tags=parsed.get("context_tags", []),
            custom_properties=parsed.get("custom_properties", {})
        )
    
    def delete_context(self, conversation_id: str):
        """Delete conversation context"""
        key = self._get_key(conversation_id)
        self.redis.delete(key)
```

---

## Feedback Loop Implementation

### Feedback Injection Strategy

```python
from enum import Enum
from typing import Callable

class FeedbackInjectionStrategy(Enum):
    """Strategies for injecting feedback into requests"""
    PREPEND_TO_MESSAGE = "prepend"  # Add feedback as prefix to message
    CHANNEL_DATA = "channel_data"    # Use channelData field
    SYSTEM_MESSAGE = "system"        # Send as separate system message
    CUSTOM_EVENT = "event"           # Send as custom event

class FeedbackInjector:
    """Handles injection of feedback into Copilot requests"""
    
    def __init__(self, strategy: FeedbackInjectionStrategy = FeedbackInjectionStrategy.CHANNEL_DATA):
        self.strategy = strategy
    
    def inject_feedback(
        self, 
        message: str, 
        context: ConversationContext,
        feedback: Optional[FeedbackEntry] = None
    ) -> Dict:
        """Create activity payload with injected feedback"""
        
        if self.strategy == FeedbackInjectionStrategy.PREPEND_TO_MESSAGE:
            return self._prepend_strategy(message, context, feedback)
        elif self.strategy == FeedbackInjectionStrategy.CHANNEL_DATA:
            return self._channel_data_strategy(message, context, feedback)
        elif self.strategy == FeedbackInjectionStrategy.SYSTEM_MESSAGE:
            return self._system_message_strategy(message, context, feedback)
        else:
            return self._event_strategy(message, context, feedback)
    
    def _channel_data_strategy(
        self, 
        message: str, 
        context: ConversationContext,
        feedback: Optional[FeedbackEntry]
    ) -> Dict:
        """Inject feedback through channelData"""
        
        activity = {
            "type": "message",
            "from": {
                "id": context.user_id,
                "name": "FeedbackLoopUser"
            },
            "text": message,
            "locale": "en-US",
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "channelData": context.to_channel_data()
        }
        
        # Add specific feedback if provided
        if feedback:
            activity["channelData"]["currentFeedback"] = {
                "feedbackId": feedback.feedback_id,
                "rating": feedback.rating,
                "comment": feedback.comment,
                "categories": feedback.categories,
                "iteration": feedback.iteration
            }
        
        return activity
    
    def _prepend_strategy(
        self, 
        message: str, 
        context: ConversationContext,
        feedback: Optional[FeedbackEntry]
    ) -> Dict:
        """Prepend feedback context to the message text"""
        
        if feedback:
            feedback_prefix = (
                f"[Feedback from iteration {feedback.iteration}: "
                f"Rating {feedback.rating}/5 - {feedback.comment}]\n\n"
            )
            enhanced_message = feedback_prefix + message
        else:
            enhanced_message = message
        
        return {
            "type": "message",
            "from": {
                "id": context.user_id,
                "name": "FeedbackLoopUser"
            },
            "text": enhanced_message,
            "locale": "en-US",
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }
```

### Feedback Loop Orchestrator

```python
import asyncio
from typing import AsyncIterator

class FeedbackLoopOrchestrator:
    """Orchestrates the feedback loop with Copilot Studio"""
    
    def __init__(
        self, 
        direct_line_client: DirectLineClient,
        state_store: ConversationStateStore,
        feedback_injector: FeedbackInjector,
        max_iterations: int = 5
    ):
        self.client = direct_line_client
        self.state_store = state_store
        self.injector = feedback_injector
        self.max_iterations = max_iterations
    
    async def execute_feedback_loop(
        self,
        initial_question: str,
        session_id: str,
        user_id: Optional[str] = None,
        context_tags: Optional[List[str]] = None
    ) -> AsyncIterator[Dict]:
        """
        Execute complete feedback loop
        
        Yields:
            Dict containing iteration results with agent response
        """
        
        # Initialize or load conversation context
        conversation_id = await self._start_conversation()
        
        context = ConversationContext(
            conversation_id=conversation_id,
            user_id=user_id or self.client.user_id,
            session_id=session_id,
            created_at=datetime.utcnow(),
            last_activity_at=datetime.utcnow(),
            context_tags=context_tags or []
        )
        
        current_question = initial_question
        
        for iteration in range(1, self.max_iterations + 1):
            # Update iteration count
            context.iteration_count = iteration
            
            # Inject feedback and send message
            activity = self.injector.inject_feedback(
                current_question, 
                context,
                context.feedback_history[-1] if context.feedback_history else None
            )
            
            # Send to Copilot
            activity_id = await self._send_activity(conversation_id, activity)
            
            # Wait for response
            response = await self._wait_for_response(conversation_id)
            
            # Yield result
            yield {
                "iteration": iteration,
                "question": current_question,
                "response": response,
                "activity_id": activity_id,
                "conversation_id": conversation_id,
                "feedback_history": [
                    {
                        "rating": f.rating,
                        "comment": f.comment,
                        "categories": f.categories
                    }
                    for f in context.feedback_history
                ]
            }
            
            # Save context
            context.last_activity_at = datetime.utcnow()
            self.state_store.save_context(context)
            
            # In a real implementation, you would wait for external feedback here
            # For demonstration, we'll simulate receiving feedback
            # In production, this would come from user input or automated evaluation
            
        # Cleanup
        self.state_store.delete_context(conversation_id)
    
    async def submit_feedback(
        self,
        conversation_id: str,
        rating: int,
        comment: str,
        categories: List[str],
        related_activity_id: Optional[str] = None
    ) -> FeedbackEntry:
        """Submit feedback for an iteration"""
        
        # Load context
        context = self.state_store.load_context(conversation_id)
        if not context:
            raise ValueError(f"Conversation {conversation_id} not found")
        
        # Create feedback entry
        feedback = FeedbackEntry(
            feedback_id=f"fb_{uuid.uuid4().hex[:8]}",
            iteration=context.iteration_count,
            rating=rating,
            comment=comment,
            categories=categories,
            timestamp=datetime.utcnow(),
            related_activity_id=related_activity_id
        )
        
        # Add to history
        context.feedback_history.append(feedback)
        
        # Save updated context
        self.state_store.save_context(context)
        
        # Optionally send as event to bot
        await self._send_feedback_event(conversation_id, feedback)
        
        return feedback
    
    async def _start_conversation(self) -> str:
        """Start a new Direct Line conversation"""
        url = f"{DirectLineConfig.BASE_URL}/conversations"
        headers = {
            "Authorization": f"Bearer {self.client.token}",
            "Content-Type": "application/json"
        }
        
        response = requests.post(url, headers=headers)
        response.raise_for_status()
        
        data = response.json()
        self.client.conversation_id = data['conversationId']
        return data['conversationId']
    
    async def _send_activity(self, conversation_id: str, activity: Dict) -> str:
        """Send activity to conversation"""
        url = f"{DirectLineConfig.BASE_URL}/conversations/{conversation_id}/activities"
        headers = {
            "Authorization": f"Bearer {self.client.token}",
            "Content-Type": "application/json"
        }
        
        response = requests.post(url, headers=headers, json=activity)
        response.raise_for_status()
        
        return response.json()['id']
    
    async def _wait_for_response(
        self, 
        conversation_id: str, 
        timeout: int = 60,
        poll_interval: float = 1.0
    ) -> Dict:
        """Poll for bot response"""
        
        url = f"{DirectLineConfig.BASE_URL}/conversations/{conversation_id}/activities"
        headers = {
            "Authorization": f"Bearer {self.client.token}"
        }
        
        start_time = datetime.utcnow()
        last_watermark = self.client.watermark
        
        while (datetime.utcnow() - start_time).seconds < timeout:
            params = {}
            if last_watermark:
                params['watermark'] = last_watermark
            
            response = requests.get(url, headers=headers, params=params)
            response.raise_for_status()
            
            data = response.json()
            activities = data.get('activities', [])
            
            # Look for bot response
            for activity in activities:
                if activity.get('from', {}).get('id') != self.client.user_id:
                    # Found bot response
                    self.client.watermark = data.get('watermark')
                    return activity
            
            await asyncio.sleep(poll_interval)
        
        raise TimeoutError("No response received within timeout period")
    
    async def _send_feedback_event(self, conversation_id: str, feedback: FeedbackEntry):
        """Send feedback as custom event to bot"""
        
        event_activity = {
            "type": "event",
            "from": {
                "id": self.client.user_id,
                "name": "FeedbackLoopUser"
            },
            "name": "feedbackSubmitted",
            "value": {
                "feedbackId": feedback.feedback_id,
                "rating": feedback.rating,
                "comment": feedback.comment,
                "categories": feedback.categories,
                "iteration": feedback.iteration,
                "relatedActivityId": feedback.related_activity_id
            },
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }
        
        await self._send_activity(conversation_id, event_activity)
```

---

## Rate Limiting & Error Handling

### Rate Limiter Implementation

```python
import time
import threading
from collections import deque
from functools import wraps

class TokenBucketRateLimiter:
    """Token bucket rate limiter for API calls"""
    
    def __init__(self, tokens_per_second: float, bucket_size: int):
        self.tokens_per_second = tokens_per_second
        self.bucket_size = bucket_size
        self.tokens = bucket_size
        self.last_update = time.time()
        self.lock = threading.Lock()
    
    def _add_tokens(self):
        now = time.time()
        elapsed = now - self.last_update
        self.tokens = min(
            self.bucket_size,
            self.tokens + elapsed * self.tokens_per_second
        )
        self.last_update = now
    
    def acquire(self, tokens: int = 1, blocking: bool = True, timeout: float = None) -> bool:
        """Acquire tokens from bucket"""
        with self.lock:
            self._add_tokens()
            
            if self.tokens >= tokens:
                self.tokens -= tokens
                return True
            
            if not blocking:
                return False
            
            # Calculate wait time
            needed = tokens - self.tokens
            wait_time = needed / self.tokens_per_second
            
            if timeout and wait_time > timeout:
                return False
        
        # Wait outside lock
        time.sleep(wait_time)
        return self.acquire(tokens, blocking, timeout)

class CopilotRateLimiter:
    """Rate limiter configured for Copilot Studio limits"""
    
    # Copilot Studio rate limits (adjust based on your tier)
    LIMITS = {
        'direct_line': {
            'requests_per_second': 10,
            'burst_size': 20
        },
        'power_automate': {
            'requests_per_minute': 300,
            'burst_size': 50
        }
    }
    
    def __init__(self, api_type: str = 'direct_line'):
        limits = self.LIMITS.get(api_type, self.LIMITS['direct_line'])
        
        if api_type == 'direct_line':
            self.limiter = TokenBucketRateLimiter(
                tokens_per_second=limits['requests_per_second'],
                bucket_size=limits['burst_size']
            )
        else:
            self.limiter = TokenBucketRateLimiter(
                tokens_per_second=limits['requests_per_minute'] / 60,
                bucket_size=limits['burst_size']
            )
    
    def wait(self):
        """Wait for rate limit allowance"""
        self.limiter.acquire()

def rate_limited(limiter: CopilotRateLimiter):
    """Decorator for rate-limited functions"""
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            limiter.wait()
            return func(*args, **kwargs)
        return wrapper
    return decorator
```

### Error Handler

```python
import logging
from enum import Enum
from typing import Optional, Callable
import backoff

class ErrorCategory(Enum):
    AUTHENTICATION = "authentication"
    RATE_LIMIT = "rate_limit"
    NETWORK = "network"
    TIMEOUT = "timeout"
    SERVER = "server"
    CLIENT = "client"
    UNKNOWN = "unknown"

class CopilotError(Exception):
    """Custom exception for Copilot Studio errors"""
    
    def __init__(
        self, 
        message: str, 
        category: ErrorCategory,
        status_code: Optional[int] = None,
        retryable: bool = False,
        original_error: Optional[Exception] = None
    ):
        super().__init__(message)
        self.category = category
        self.status_code = status_code
        self.retryable = retryable
        self.original_error = original_error

class ErrorHandler:
    """Centralized error handling for Copilot Studio integration"""
    
    # HTTP status code mappings
    STATUS_MAPPINGS = {
        401: (ErrorCategory.AUTHENTICATION, False),
        403: (ErrorCategory.AUTHENTICATION, False),
        429: (ErrorCategory.RATE_LIMIT, True),
        500: (ErrorCategory.SERVER, True),
        502: (ErrorCategory.SERVER, True),
        503: (ErrorCategory.SERVER, True),
        504: (ErrorCategory.TIMEOUT, True),
        408: (ErrorCategory.TIMEOUT, True),
    }
    
    def __init__(self, max_retries: int = 3, logger: Optional[logging.Logger] = None):
        self.max_retries = max_retries
        self.logger = logger or logging.getLogger(__name__)
    
    def classify_error(self, exception: Exception) -> CopilotError:
        """Classify an exception into CopilotError"""
        
        if isinstance(exception, requests.exceptions.HTTPError):
            response = exception.response
            status_code = response.status_code
            
            category, retryable = self.STATUS_MAPPINGS.get(
                status_code, 
                (ErrorCategory.UNKNOWN, False)
            )
            
            return CopilotError(
                message=f"HTTP {status_code}: {response.text}",
                category=category,
                status_code=status_code,
                retryable=retryable,
                original_error=exception
            )
        
        elif isinstance(exception, requests.exceptions.Timeout):
            return CopilotError(
                message="Request timeout",
                category=ErrorCategory.TIMEOUT,
                retryable=True,
                original_error=exception
            )
        
        elif isinstance(exception, requests.exceptions.ConnectionError):
            return CopilotError(
                message="Network connection error",
                category=ErrorCategory.NETWORK,
                retryable=True,
                original_error=exception
            )
        
        else:
            return CopilotError(
                message=str(exception),
                category=ErrorCategory.UNKNOWN,
                retryable=False,
                original_error=exception
            )
    
    def handle_error(self, error: CopilotError, context: Dict) -> Dict:
        """Handle error and return recovery action"""
        
        self.logger.error(
            f"Copilot Studio error: {error.message}",
            extra={
                'category': error.category.value,
                'status_code': error.status_code,
                'context': context
            }
        )
        
        if error.category == ErrorCategory.AUTHENTICATION:
            return {
                'action': 'refresh_token',
                'message': 'Authentication failed, token may be expired'
            }
        
        elif error.category == ErrorCategory.RATE_LIMIT:
            return {
                'action': 'backoff',
                'message': 'Rate limit exceeded, backing off',
                'retry_after': context.get('retry_after', 60)
            }
        
        elif error.category == ErrorCategory.TIMEOUT:
            return {
                'action': 'retry',
                'message': 'Request timed out, will retry'
            }
        
        elif error.retryable:
            return {
                'action': 'retry',
                'message': 'Retryable error occurred'
            }
        
        else:
            return {
                'action': 'fail',
                'message': 'Non-retryable error occurred'
            }

# Retry decorator with exponential backoff
@backoff.on_exception(
    backoff.expo,
    (requests.exceptions.RequestException, CopilotError),
    max_tries=3,
    giveup=lambda e: isinstance(e, CopilotError) and not e.retryable
)
def make_api_call_with_retry(func: Callable, *args, **kwargs):
    """Make API call with automatic retry logic"""
    return func(*args, **kwargs)
```

---

## Code Examples

### Complete Integration Example

```python
#!/usr/bin/env python3
"""
Complete Microsoft Copilot Studio Integration Example
Demonstrates feedback loop system with all components
"""

import asyncio
import os
import uuid
from datetime import datetime
from typing import Optional

import requests
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class CopilotStudioIntegration:
    """Complete integration class for Copilot Studio feedback loop"""
    
    def __init__(self):
        # Configuration
        self.direct_line_secret = os.getenv('DIRECT_LINE_SECRET')
        self.tenant_id = os.getenv('AZURE_TENANT_ID')
        self.client_id = os.getenv('AZURE_CLIENT_ID')
        self.client_secret = os.getenv('AZURE_CLIENT_SECRET')
        self.redis_url = os.getenv('REDIS_URL', 'redis://localhost:6379')
        
        # Initialize components
        self.auth = self._init_auth()
        self.client = DirectLineClient(self.direct_line_secret)
        self.state_store = ConversationStateStore(self.redis_url)
        self.feedback_injector = FeedbackInjector()
        self.orchestrator = FeedbackLoopOrchestrator(
            self.client,
            self.state_store,
            self.feedback_injector
        )
        self.error_handler = ErrorHandler()
    
    def _init_auth(self):
        """Initialize authentication based on configuration"""
        if self.client_id and self.client_secret:
            return CopilotStudioAuth(
                self.tenant_id,
                self.client_id,
                self.client_secret
            )
        return None
    
    async def ask_with_feedback_loop(
        self,
        question: str,
        max_iterations: int = 3,
        context_tags: Optional[list] = None
    ):
        """
        Ask a question and run feedback loop
        
        Usage:
            integration = CopilotStudioIntegration()
            async for result in integration.ask_with_feedback_loop(
                "What is Azure DevOps?",
                max_iterations=3
            ):
                print(f"Iteration {result['iteration']}: {result['response']['text']}")
        """
        
        session_id = f"sess_{uuid.uuid4().hex[:12]}"
        
        try:
            # Generate token
            token_data = self.client.generate_token()
            print(f"Started conversation: {token_data.get('conversationId')}")
            
            # Execute feedback loop
            async for result in self.orchestrator.execute_feedback_loop(
                initial_question=question,
                session_id=session_id,
                context_tags=context_tags or []
            ):
                yield result
                
        except Exception as e:
            copilot_error = self.error_handler.classify_error(e)
            recovery = self.error_handler.handle_error(copilot_error, {})
            
            print(f"Error: {copilot_error.message}")
            print(f"Recovery action: {recovery['action']}")
            raise

# Usage example
async def main():
    """Main execution example"""
    
    integration = CopilotStudioIntegration()
    
    question = "What are the best practices for implementing microservices?"
    
    print(f"Starting feedback loop for: {question}\n")
    
    conversation_id = None
    
    async for result in integration.ask_with_feedback_loop(
        question,
        max_iterations=2,
        context_tags=["architecture", "microservices", "best-practices"]
    ):
        iteration = result['iteration']
        response_text = result['response'].get('text', 'No response')
        
        print(f"=== Iteration {iteration} ===")
        print(f"Response: {response_text[:200]}...\n")
        
        conversation_id = result['conversation_id']
        
        # Simulate user feedback (in production, get from actual user)
        if iteration < 2:
            feedback_rating = 4 if iteration == 1 else 5
            feedback_comment = "Good answer, but could be more detailed" if iteration == 1 else ""
            
            await integration.orchestrator.submit_feedback(
                conversation_id=conversation_id,
                rating=feedback_rating,
                comment=feedback_comment,
                categories=["completeness", "accuracy"],
                related_activity_id=result['activity_id']
            )
            
            print(f"Submitted feedback: {feedback_rating}/5 - {feedback_comment}\n")

if __name__ == "__main__":
    asyncio.run(main())
```

### WebSocket Streaming Example

```python
import websockets
import json

class WebSocketStreamingClient:
    """WebSocket client for streaming Copilot responses"""
    
    def __init__(self, direct_line_client: DirectLineClient):
        self.client = direct_line_client
        self.ws = None
    
    async def connect(self):
        """Connect to Direct Line streaming endpoint"""
        
        # Start conversation first
        if not self.client.conversation_id:
            token_data = self.client.generate_token()
            stream_url = token_data.get('streamUrl')
        else:
            # Refresh token to get stream URL
            token_data = self.client.refresh_token()
            stream_url = token_data.get('streamUrl')
        
        # Connect to WebSocket
        self.ws = await websockets.connect(stream_url)
        print(f"Connected to streaming endpoint")
    
    async def stream_activities(self):
        """Stream activities from WebSocket"""
        
        if not self.ws:
            await self.connect()
        
        try:
            async for message in self.ws:
                data = json.loads(message)
                activities = data.get('activities', [])
                
                for activity in activities:
                    # Filter for bot responses
                    from_id = activity.get('from', {}).get('id', '')
                    if from_id != self.client.user_id:
                        yield activity
                        
        except websockets.exceptions.ConnectionClosed:
            print("WebSocket connection closed")
            # Attempt reconnection
            await self.connect()
    
    async def send_message(self, text: str, channel_data: dict = None):
        """Send message through REST API (WebSocket is receive-only)"""
        
        url = f"{DirectLineConfig.BASE_URL}/conversations/{self.client.conversation_id}/activities"
        headers = {
            "Authorization": f"Bearer {self.client.token}",
            "Content-Type": "application/json"
        }
        
        activity = {
            "type": "message",
            "from": {
                "id": self.client.user_id,
                "name": "FeedbackLoopUser"
            },
            "text": text,
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }
        
        if channel_data:
            activity["channelData"] = channel_data
        
        response = requests.post(url, headers=headers, json=activity)
        response.raise_for_status()
        
        return response.json()['id']
    
    async def close(self):
        """Close WebSocket connection"""
        if self.ws:
            await self.ws.close()
```

### Power Automate Integration

```python
class PowerAutomateIntegration:
    """Integration with Copilot Studio through Power Automate"""
    
    POWER_AUTOMATE_BASE = "https://api.flow.microsoft.com/providers/Microsoft.ProcessSimple"
    
    def __init__(self, access_token: str):
        self.access_token = access_token
        self.headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
            "Accept": "application/json"
        }
    
    def trigger_flow(
        self, 
        environment_id: str, 
        flow_id: str, 
        inputs: dict
    ) -> dict:
        """
        Trigger a Power Automate flow that interacts with Copilot
        
        Args:
            environment_id: Power Platform environment ID
            flow_id: Flow identifier
            inputs: Input parameters for the flow
        
        Returns:
            Flow run information
        """
        
        url = (
            f"{self.POWER_AUTOMATE_BASE}/"
            f"environments/{environment_id}/"
            f"flows/{flow_id}/runs"
        )
        
        body = {
            "properties": {
                "inputs": inputs
            }
        }
        
        response = requests.post(url, headers=self.headers, json=body)
        response.raise_for_status()
        
        return response.json()
    
    def get_flow_run_status(
        self, 
        environment_id: str, 
        flow_id: str, 
        run_id: str
    ) -> dict:
        """Get status of a flow run"""
        
        url = (
            f"{self.POWER_AUTOMATE_BASE}/"
            f"environments/{environment_id}/"
            f"flows/{flow_id}/"
            f"runs/{run_id}"
        )
        
        response = requests.get(url, headers=self.headers)
        response.raise_for_status()
        
        return response.json()
    
    def invoke_copilot_action(
        self,
        environment_id: str,
        copilot_id: str,
        action_name: str,
        parameters: dict
    ) -> dict:
        """
        Invoke a specific Copilot action through Power Automate
        
        Args:
            environment_id: Power Platform environment ID
            copilot_id: Copilot agent ID
            action_name: Name of the action to invoke
            parameters: Action parameters
        """
        
        # This requires a pre-configured flow that exposes Copilot actions
        flow_inputs = {
            "copilotId": copilot_id,
            "actionName": action_name,
            "parameters": json.dumps(parameters),
            "feedbackContext": parameters.get('feedbackContext', {})
        }
        
        # Trigger the flow
        flow_run = self.trigger_flow(
            environment_id=environment_id,
            flow_id="YOUR_COPILOT_FLOW_ID",  # Pre-configured flow
            inputs=flow_inputs
        )
        
        # Poll for completion
        run_id = flow_run['name']
        
        max_attempts = 30
        for _ in range(max_attempts):
            status = self.get_flow_run_status(
                environment_id, 
                "YOUR_COPILOT_FLOW_ID", 
                run_id
            )
            
            run_status = status['properties']['status']
            
            if run_status == 'Succeeded':
                return status['properties']['outputs']
            elif run_status in ['Failed', 'Cancelled']:
                raise Exception(f"Flow run failed: {run_status}")
            
            time.sleep(2)
        
        raise TimeoutError("Flow run did not complete within timeout")
```

---

## Best Practices

### 1. Conversation State Management

```python
"""
Best practices for maintaining conversation state:

1. Use persistent storage (Redis, Cosmos DB) for state
2. Set appropriate TTL based on conversation lifecycle
3. Encrypt sensitive data in state
4. Version your state schema for migrations
"""

class ConversationStateBestPractices:
    
    @staticmethod
    def encrypt_sensitive_data(context: dict, encryption_key: str) -> dict:
        """Encrypt sensitive fields in context"""
        from cryptography.fernet import Fernet
        
        f = Fernet(encryption_key)
        sensitive_fields = ['user_id', 'session_id', 'custom_properties']
        
        encrypted = context.copy()
        for field in sensitive_fields:
            if field in encrypted:
                encrypted[field] = f.encrypt(
                    json.dumps(encrypted[field]).encode()
                ).decode()
        
        return encrypted
    
    @staticmethod
    def schema_versioning(context: dict, target_version: str) -> dict:
        """Handle schema migrations"""
        current_version = context.get('schema_version', '1.0')
        
        # Migration logic
        if current_version == '1.0' and target_version == '2.0':
            # Add new fields
            context['feedback_metadata'] = {}
            context['schema_version'] = '2.0'
        
        return context
```

### 2. Security Best Practices

```python
"""
Security considerations for Copilot Studio integration:
"""

class SecurityBestPractices:
    
    @staticmethod
    def validate_input(text: str) -> bool:
        """Validate and sanitize user input"""
        # Check for injection attempts
        dangerous_patterns = [
            '<script',
            'javascript:',
            'onerror=',
            'onload=',
        ]
        
        text_lower = text.lower()
        for pattern in dangerous_patterns:
            if pattern in text_lower:
                return False
        
        # Check length
        if len(text) > 10000:  # Reasonable limit
            return False
        
        return True
    
    @staticmethod
    def mask_sensitive_data(response: dict) -> dict:
        """Remove sensitive data from responses before logging"""
        
        sensitive_keys = ['token', 'secret', 'password', 'key', 'credential']
        
        def mask_recursive(obj):
            if isinstance(obj, dict):
                return {
                    k: '***MASKED***' if any(
                        sk in k.lower() for sk in sensitive_keys
                    ) else mask_recursive(v)
                    for k, v in obj.items()
                }
            elif isinstance(obj, list):
                return [mask_recursive(item) for item in obj]
            return obj
        
        return mask_recursive(response)
```

### 3. Performance Optimization

```python
"""
Performance optimization strategies:
"""

class PerformanceOptimizations:
    
    @staticmethod
    def batch_requests(activities: list, batch_size: int = 10) -> list:
        """Batch multiple activities into single requests"""
        
        # Note: Direct Line API doesn't natively support batching
        # This is a conceptual example for custom implementations
        
        batches = []
        for i in range(0, len(activities), batch_size):
            batch = activities[i:i + batch_size]
            batches.append(batch)
        
        return batches
    
    @staticmethod
    def cache_responses(cache: dict, key: str, response: dict, ttl: int = 300):
        """Cache frequently requested responses"""
        
        # Simple in-memory cache example
        cache[key] = {
            'data': response,
            'expires': datetime.utcnow().timestamp() + ttl
        }
    
    @staticmethod
    def connection_pooling():
        """Use connection pooling for HTTP requests"""
        
        from requests.adapters import HTTPAdapter
        from urllib3.util.retry import Retry
        
        session = requests.Session()
        
        # Configure retry strategy
        retry_strategy = Retry(
            total=3,
            backoff_factor=1,
            status_forcelist=[429, 500, 502, 503, 504],
        )
        
        adapter = HTTPAdapter(
            max_retries=retry_strategy,
            pool_connections=10,
            pool_maxsize=20
        )
        
        session.mount("http://", adapter)
        session.mount("https://", adapter)
        
        return session
```

### 4. Monitoring and Observability

```python
"""
Monitoring and logging best practices:
"""

import structlog
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

class ObservabilitySetup:
    
    @staticmethod
    def configure_logging():
        """Configure structured logging"""
        
        structlog.configure(
            processors=[
                structlog.stdlib.filter_by_level,
                structlog.stdlib.add_logger_name,
                structlog.stdlib.add_log_level,
                structlog.stdlib.PositionalArgumentsFormatter(),
                structlog.processors.TimeStamper(fmt="iso"),
                structlog.processors.StackInfoRenderer(),
                structlog.processors.format_exc_info,
                structlog.processors.UnicodeDecoder(),
                structlog.processors.JSONRenderer()
            ],
            context_class=dict,
            logger_factory=structlog.stdlib.LoggerFactory(),
            wrapper_class=structlog.stdlib.BoundLogger,
            cache_logger_on_first_use=True,
        )
    
    @staticmethod
    def configure_tracing(service_name: str = "copilot-integration"):
        """Configure distributed tracing"""
        
        provider = TracerProvider()
        processor = BatchSpanProcessor(OTLPSpanExporter())
        provider.add_span_processor(processor)
        trace.set_tracer_provider(provider)
        
        return trace.get_tracer(service_name)

class MonitoredClient:
    """Client with built-in monitoring"""
    
    def __init__(self):
        self.tracer = trace.get_tracer("copilot-client")
        self.logger = structlog.get_logger()
    
    async def send_activity_with_tracing(
        self, 
        conversation_id: str, 
        activity: dict
    ):
        """Send activity with distributed tracing"""
        
        with self.tracer.start_as_current_span("send_activity") as span:
            span.set_attribute("conversation.id", conversation_id)
            span.set_attribute("activity.type", activity.get('type'))
            span.set_attribute("activity.text_length", len(activity.get('text', '')))
            
            try:
                result = await self._send(conversation_id, activity)
                span.set_attribute("success", True)
                return result
                
            except Exception as e:
                span.set_attribute("success", False)
                span.set_attribute("error.message", str(e))
                raise
```

---

## Summary

### Quick Reference: API Endpoints

| Purpose | Endpoint | Method |
|---------|----------|--------|
| Generate Token | `/v3/directline/tokens/generate` | POST |
| Start Conversation | `/v3/directline/conversations` | POST |
| Send Message | `/v3/directline/conversations/{id}/activities` | POST |
| Get Activities | `/v3/directline/conversations/{id}/activities` | GET |
| Refresh Token | `/v3/directline/tokens/refresh` | POST |

### Quick Reference: Authentication Flow

```
1. Register app in Azure AD
2. Configure API permissions (Direct Line, Power Platform)
3. Create client secret or use managed identity
4. Acquire token using MSAL
5. Use token for Direct Line API calls
6. Refresh token before expiry
```

### Quick Reference: Feedback Loop Flow

```
1. Initialize conversation context
2. Generate Direct Line token
3. Send question with context (iteration 1)
4. Receive and process response
5. Collect feedback
6. Inject feedback into next request (iteration 2+)
7. Repeat until satisfied or max iterations reached
8. Clean up conversation state
```

---

## Additional Resources

- [Microsoft Copilot Studio Documentation](https://docs.microsoft.com/power-virtual-agents/)
- [Direct Line API Reference](https://docs.microsoft.com/azure/bot-service/rest-api/bot-framework-rest-direct-line-3-0-concepts)
- [Bot Framework Authentication](https://docs.microsoft.com/azure/bot-service/rest-api/bot-framework-rest-connector-authentication)
- [Power Automate Documentation](https://docs.microsoft.com/power-autimate/)
