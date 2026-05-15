#!/usr/bin/env python3
"""
Microsoft Copilot Studio Integration Layer
Complete implementation for feedback loop system

This module provides:
- Direct Line API integration
- Authentication handling (Azure AD, Managed Identity)
- Conversation context management
- Feedback loop orchestration
- Rate limiting and error handling

Requirements:
    pip install requests msal redis python-dotenv backoff cryptography
    pip install structlog opentelemetry-api opentelemetry-sdk
"""

import asyncio
import json
import logging
import os
import threading
import time
import uuid
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum
from functools import wraps
from typing import Any, AsyncIterator, Callable, Dict, List, Optional

import backoff
import requests
import structlog
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# =============================================================================
# CONFIGURATION
# =============================================================================

class DirectLineConfig:
    """Direct Line API configuration"""
    BASE_URL = "https://directline.botframework.com/v3/directline"
    
    ENDPOINTS = {
        'global': "https://directline.botframework.com/v3/directline",
        'us': "https://directline.botframework.com/v3/directline",
        'europe': "https://europe.directline.botframework.com/v3/directline",
        'asia': "https://asia.directline.botframework.com/v3/directline"
    }


# =============================================================================
# AUTHENTICATION
# =============================================================================

class CopilotStudioAuth:
    """Azure AD authentication for Copilot Studio"""
    
    def __init__(self, tenant_id: str, client_id: str, client_secret: str):
        self.tenant_id = tenant_id
        self.client_id = client_id
        self.client_secret = client_secret
        self.authority = f"https://login.microsoftonline.com/{tenant_id}"
        self.scope = ["https://api.powerplatform.com/.default"]
        self.token_cache = {}
    
    def get_access_token(self) -> str:
        """Acquire access token using client credentials flow"""
        try:
            import msal
        except ImportError:
            raise ImportError("Install msal: pip install msal")
        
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


class ManagedIdentityAuth:
    """Managed Identity authentication for Azure-hosted applications"""
    
    def __init__(self):
        try:
            from azure.identity import DefaultAzureCredential
        except ImportError:
            raise ImportError("Install azure-identity: pip install azure-identity")
        
        self.credential = DefaultAzureCredential()
        self.scope = "https://api.powerplatform.com/.default"
    
    def get_access_token(self) -> str:
        """Get token using managed identity"""
        token = self.credential.get_token(self.scope)
        return token.token


# =============================================================================
# DATA MODELS
# =============================================================================

@dataclass
class FeedbackEntry:
    """Represents a single feedback entry"""
    feedback_id: str
    iteration: int
    rating: int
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


# =============================================================================
# STATE MANAGEMENT
# =============================================================================

class ConversationStateStore:
    """Redis-based conversation state store"""
    
    def __init__(self, redis_url: str, ttl_hours: int = 24):
        try:
            import redis
        except ImportError:
            raise ImportError("Install redis: pip install redis")
        
        self.redis = redis.from_url(redis_url)
        self.ttl = timedelta(hours=ttl_hours)
    
    def _get_key(self, conversation_id: str) -> str:
        return f"copilot:conversation:{conversation_id}"
    
    def save_context(self, context: ConversationContext):
        """Save conversation context to Redis"""
        key = self._get_key(context.conversation_id)
        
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
        
        self.redis.setex(key, self.ttl, json.dumps(data))
    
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


# =============================================================================
# DIRECT LINE CLIENT
# =============================================================================

class DirectLineClient:
    """Client for Direct Line API"""
    
    def __init__(self, secret_or_token: str, user_id: Optional[str] = None):
        self.secret = secret_or_token
        self.user_id = user_id or f"user_{uuid.uuid4().hex[:8]}"
        self.conversation_id = None
        self.watermark = None
        self.token = None
        self.expires_in = None
    
    def generate_token(self) -> Dict:
        """Generate a Direct Line token for user authentication"""
        url = f"{DirectLineConfig.BASE_URL}/tokens/generate"
        headers = {
            "Authorization": f"Bearer {self.secret}",
            "Content-Type": "application/json"
        }
        body = {
            "user": {
                "id": self.user_id,
                "name": "FeedbackLoopUser"
            },
            "trustedOrigins": []
        }
        
        response = requests.post(url, headers=headers, json=body)
        response.raise_for_status()
        
        data = response.json()
        self.token = data['token']
        self.conversation_id = data.get('conversationId')
        self.expires_in = data.get('expires_in', 3600)
        
        return data
    
    def refresh_token(self) -> Dict:
        """Refresh an existing token before expiry"""
        url = f"{DirectLineConfig.BASE_URL}/tokens/refresh"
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


# =============================================================================
# FEEDBACK INJECTION
# =============================================================================

class FeedbackInjectionStrategy(Enum):
    """Strategies for injecting feedback into requests"""
    PREPEND_TO_MESSAGE = "prepend"
    CHANNEL_DATA = "channel_data"
    SYSTEM_MESSAGE = "system"
    CUSTOM_EVENT = "event"


class FeedbackInjector:
    """Handles injection of feedback into Copilot requests"""
    
    def __init__(
        self, 
        strategy: FeedbackInjectionStrategy = FeedbackInjectionStrategy.CHANNEL_DATA
    ):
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
        else:
            return self._channel_data_strategy(message, context, feedback)
    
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


# =============================================================================
# RATE LIMITING
# =============================================================================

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
            
            needed = tokens - self.tokens
            wait_time = needed / self.tokens_per_second
            
            if timeout and wait_time > timeout:
                return False
        
        time.sleep(wait_time)
        return self.acquire(tokens, blocking, timeout)


class CopilotRateLimiter:
    """Rate limiter configured for Copilot Studio limits"""
    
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


# =============================================================================
# ERROR HANDLING
# =============================================================================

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
    
    def __init__(self, max_retries: int = 3):
        self.max_retries = max_retries
    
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
        
        logger.error(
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


# =============================================================================
# FEEDBACK LOOP ORCHESTRATOR
# =============================================================================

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
        self.rate_limiter = CopilotRateLimiter('direct_line')
        self.error_handler = ErrorHandler()
    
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
        
        # Start conversation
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
        
        context = self.state_store.load_context(conversation_id)
        if not context:
            raise ValueError(f"Conversation {conversation_id} not found")
        
        feedback = FeedbackEntry(
            feedback_id=f"fb_{uuid.uuid4().hex[:8]}",
            iteration=context.iteration_count,
            rating=rating,
            comment=comment,
            categories=categories,
            timestamp=datetime.utcnow(),
            related_activity_id=related_activity_id
        )
        
        context.feedback_history.append(feedback)
        self.state_store.save_context(context)
        
        # Optionally send as event to bot
        await self._send_feedback_event(conversation_id, feedback)
        
        return feedback
    
    async def _start_conversation(self) -> str:
        """Start a new Direct Line conversation"""
        self.rate_limiter.wait()
        
        url = f"{DirectLineConfig.BASE_URL}/conversations"
        headers = {
            "Authorization": f"Bearer {self.client.token}",
            "Content-Type": "application/json"
        }
        
        try:
            response = requests.post(url, headers=headers)
            response.raise_for_status()
        except requests.exceptions.RequestException as e:
            error = self.error_handler.classify_error(e)
            raise error
        
        data = response.json()
        self.client.conversation_id = data['conversationId']
        return data['conversationId']
    
    async def _send_activity(self, conversation_id: str, activity: Dict) -> str:
        """Send activity to conversation"""
        self.rate_limiter.wait()
        
        url = f"{DirectLineConfig.BASE_URL}/conversations/{conversation_id}/activities"
        headers = {
            "Authorization": f"Bearer {self.client.token}",
            "Content-Type": "application/json"
        }
        
        try:
            response = requests.post(url, headers=headers, json=activity)
            response.raise_for_status()
        except requests.exceptions.RequestException as e:
            error = self.error_handler.classify_error(e)
            raise error
        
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
            self.rate_limiter.wait()
            
            params = {}
            if last_watermark:
                params['watermark'] = last_watermark
            
            try:
                response = requests.get(url, headers=headers, params=params)
                response.raise_for_status()
            except requests.exceptions.RequestException as e:
                error = self.error_handler.classify_error(e)
                if not error.retryable:
                    raise error
                await asyncio.sleep(poll_interval)
                continue
            
            data = response.json()
            activities = data.get('activities', [])
            
            for activity in activities:
                if activity.get('from', {}).get('id') != self.client.user_id:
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


# =============================================================================
# MAIN INTEGRATION CLASS
# =============================================================================

class CopilotStudioIntegration:
    """Complete integration class for Copilot Studio feedback loop"""
    
    def __init__(self):
        # Configuration
        self.direct_line_secret = os.getenv('DIRECT_LINE_SECRET')
        self.tenant_id = os.getenv('AZURE_TENANT_ID')
        self.client_id = os.getenv('AZURE_CLIENT_ID')
        self.client_secret = os.getenv('AZURE_CLIENT_SECRET')
        self.redis_url = os.getenv('REDIS_URL', 'redis://localhost:6379')
        
        # Validate configuration
        if not self.direct_line_secret:
            raise ValueError("DIRECT_LINE_SECRET environment variable is required")
        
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
            logger.info(f"Started conversation: {token_data.get('conversationId')}")
            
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
            
            logger.error(f"Error: {copilot_error.message}")
            logger.error(f"Recovery action: {recovery['action']}")
            raise


# =============================================================================
# EXAMPLE USAGE
# =============================================================================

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
