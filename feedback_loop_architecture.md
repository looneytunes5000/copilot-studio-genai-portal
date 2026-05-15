# Feedback Loop System Architecture
## AI Agent Orchestration with Quality Control

---

## 1. HIGH-LEVEL ARCHITECTURE DIAGRAM

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              FEEDBACK LOOP SYSTEM ARCHITECTURE                            │
└─────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────┐     ┌─────────────────────────────────────────────────────────────────┐
│   INPUT LAYER   │     │                     ORCHESTRATION ENGINE                        │
│                 │     │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│ ┌─────────────┐ │     │  │   Request    │  │   Feedback   │  │   Quality Threshold  │  │
│ │  Question   │──────▶│  │   Handler    │  │   Injector   │  │   & Max Iterations   │  │
│ │   Queue     │ │     │  │              │  │              │  │      Controller      │  │
│ └─────────────┘ │     │  └──────┬───────┘  └──────┬───────┘  └──────────────────────┘  │
│                 │     │         │                 │                                    │
│ ┌─────────────┐ │     │  ┌──────▼─────────────────▼───────┐  ┌──────────────────────┐  │
│ │  Config     │ │     │  │      Loop Controller           │  │   State Manager      │  │
│ │  Manager    │──────▶│  │  (Iteration & Flow Control)    │◀─┤  (Session State)     │  │
│ └─────────────┘ │     │  └──────────────┬─────────────────┘  └──────────────────────┘  │
└─────────────────┘     └─────────────────┼─────────────────────────────────────────────┘
                                          │
                    ┌─────────────────────┼─────────────────────┐
                    │                     │                     │
                    ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              AGENT & EVALUATION LAYER                                     │
│  ┌─────────────────────────┐         ┌───────────────────────────────────────────────┐  │
│  │  Microsoft Copilot      │         │              LLM CRITIC                       │  │
│  │      Studio Agent       │         │  ┌─────────────┐  ┌─────────────────────────┐ │  │
│  │  ┌───────────────────┐  │         │  │   Answer    │  │   Quality Evaluator     │ │  │
│  │  │  Knowledge Base   │  │         │  │   Parser    │  │                         │ │  │
│  │  │  Connector        │  │         │  │             │  │  - Relevance Score      │ │  │
│  │  └───────────────────┘  │         │  └──────┬──────┘  │  - Accuracy Score       │ │  │
│  │  ┌───────────────────┐  │         │         │         │  - Completeness Score   │ │  │
│  │  │  Answer Generator │  │         │  ┌──────▼──────┐  │  - Coherence Score      │ │  │
│  │  │                   │◀─┼─────────┼──┤  Feedback   │  │                         │ │  │
│  │  │  - With Context   │  │         │  │  Formatter  │  │  - Overall Pass/Fail    │ │  │
│  │  │  - With History   │  │         │  │             │  │                         │ │  │
│  │  └─────────┬─────────┘  │         │  └─────────────┘  └─────────────────────────┘ │  │
│  │            │            │         └───────────────────────────────────────────────┘  │
│  └────────────┼────────────┘                                                            │
│               │                                                                         │
└───────────────┼─────────────────────────────────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              OUTPUT & MONITORING LAYER                                    │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────────────────┐  │
│  │   Result Store      │  │   Metrics Collector │  │      Monitoring & Alerting      │  │
│  │                     │  │                     │  │                                 │  │
│  │  - Final Answers    │  │  - Iteration Count  │  │  - Success Rate                 │  │
│  │  - Answer History   │  │  - Quality Scores   │  │  - Avg Iterations               │  │
│  │  - Feedback Log     │  │  - Latency Metrics  │  │  - Error Rates                  │  │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. COMPONENT BREAKDOWN & RESPONSIBILITIES

### 2.1 INPUT LAYER

#### Question Queue
- **Responsibility**: Accept and buffer incoming questions
- **Key Functions**:
  - Validate question format and required fields
  - Assign unique session IDs
  - Queue questions for processing
  - Support priority queuing
- **Interfaces**: REST API, Message Queue (Redis/RabbitMQ)

#### Configuration Manager
- **Responsibility**: Manage system-wide and per-session configurations
- **Key Functions**:
  - Load quality thresholds (min scores per dimension)
  - Set max iteration limits
  - Configure timeout values
  - Define feedback injection strategies
- **Configuration Schema**:
```json
{
  "quality_thresholds": {
    "relevance_min": 0.7,
    "accuracy_min": 0.8,
    "completeness_min": 0.75,
    "coherence_min": 0.8,
    "overall_min": 0.75
  },
  "iteration_limits": {
    "max_iterations": 5,
    "max_time_seconds": 120
  },
  "feedback_config": {
    "include_previous_answers": true,
    "include_critic_feedback": true,
    "feedback_format": "structured"
  }
}
```

---

### 2.2 ORCHESTRATION ENGINE

#### Request Handler
- **Responsibility**: Process incoming requests and initialize sessions
- **Key Functions**:
  - Parse and validate requests
  - Initialize session state
  - Route to Loop Controller
  - Return final results

#### Loop Controller
- **Responsibility**: Manage the feedback loop lifecycle
- **Key Functions**:
  - Track iteration count
  - Evaluate termination conditions
  - Coordinate between Agent and Critic
  - Manage feedback injection
- **State Machine**:
```
[INIT] → [CALL_AGENT] → [EVALUATE] → [CHECK_THRESHOLD]
                              ↓
                    [PASS] → [COMPLETE]
                    [FAIL] → [CHECK_MAX_ITER]
                                ↓
                    [UNDER_LIMIT] → [INJECT_FEEDBACK] → [CALL_AGENT]
                    [OVER_LIMIT] → [COMPLETE_WITH_WARNING]
```

#### Feedback Injector
- **Responsibility**: Prepare and inject feedback into subsequent agent calls
- **Key Functions**:
  - Format critic feedback for agent consumption
  - Maintain conversation history
  - Construct enhanced prompts with feedback
- **Feedback Format**:
```json
{
  "iteration": 2,
  "previous_answer": "...",
  "critic_feedback": {
    "relevance": {"score": 0.6, "feedback": "Missing key context about..."},
    "accuracy": {"score": 0.9, "feedback": "Facts are correct"},
    "improvement_suggestions": ["Include X", "Clarify Y"]
  },
  "enhanced_prompt": "Based on feedback: ... Original question: ..."
}
```

#### Quality Threshold & Max Iteration Controller
- **Responsibility**: Define and enforce quality criteria
- **Key Functions**:
  - Compare critic scores against thresholds
  - Determine pass/fail status
  - Handle edge cases (partial passes)

#### State Manager
- **Responsibility**: Persist and retrieve session state
- **Key Functions**:
  - Store intermediate results
  - Track iteration history
  - Enable recovery from failures
  - Support session querying

---

### 2.3 AGENT & EVALUATION LAYER

#### Microsoft Copilot Studio Agent
- **Responsibility**: Generate answers from knowledge base
- **Key Functions**:
  - Query knowledge base via Copilot APIs
  - Generate contextual responses
  - Accept feedback-enhanced prompts
  - Return structured answers
- **API Integration**: Microsoft Copilot Studio Direct Line API / Power Virtual Agents API

**Sub-components:**
- **Knowledge Base Connector**: Interface with Copilot's knowledge sources
- **Answer Generator**: Produce responses with context and history awareness

#### LLM Critic
- **Responsibility**: Evaluate answer quality across multiple dimensions
- **Key Functions**:
  - Parse and understand agent answers
  - Score on defined quality dimensions
  - Provide actionable feedback
  - Return structured evaluation

**Sub-components:**
- **Answer Parser**: Extract content from various answer formats
- **Quality Evaluator**: Score across dimensions (relevance, accuracy, completeness, coherence)

**Evaluation Dimensions**:
| Dimension | Description | Score Range |
|-----------|-------------|-------------|
| Relevance | Answer addresses the specific question | 0.0 - 1.0 |
| Accuracy | Information is factually correct | 0.0 - 1.0 |
| Completeness | All aspects of question are covered | 0.0 - 1.0 |
| Coherence | Answer is well-structured and clear | 0.0 - 1.0 |
| Overall | Weighted aggregate score | 0.0 - 1.0 |

---

### 2.4 OUTPUT & MONITORING LAYER

#### Result Store
- **Responsibility**: Persist final and intermediate results
- **Storage**: Database (PostgreSQL/MongoDB) + Object Storage for large content

#### Metrics Collector
- **Responsibility**: Gather operational metrics
- **Metrics**:
  - Iteration counts per session
  - Quality score distributions
  - Response latencies
  - Success/failure rates

#### Monitoring & Alerting
- **Responsibility**: System health monitoring
- **Alerts**:
  - High iteration count patterns
  - Low quality score trends
  - API failure rates
  - Timeout incidents

---

## 3. DATA FLOW

### 3.1 Main Flow (Happy Path)

```
┌─────────┐    ┌─────────────┐    ┌──────────────┐    ┌─────────────┐    ┌──────────┐
│ Question│───▶│   Request   │───▶│   Copilot    │───▶│    LLM      │───▶│  Quality │
│  Input  │    │   Handler   │    │    Agent     │    │   Critic    │    │  Check   │
└─────────┘    └─────────────┘    └──────────────┘    └─────────────┘    └────┬─────┘
                                                                               │
                                                                               ▼
┌─────────┐    ┌─────────────┐    ┌──────────────┐    ┌──────────────────────────┐
│  Final  │◀───│  Response   │◀───│   Mark as    │◀───│    THRESHOLD MET?        │
│ Output  │    │   Builder   │    │  Complete    │    │    (Yes → Complete)      │
└─────────┘    └─────────────┘    └──────────────┘    └──────────────────────────┘
```

### 3.2 Feedback Loop Flow (Iteration Path)

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                           ITERATION PATH (Quality < Threshold)                      │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌──────────────┐    ┌─────────────────┐    ┌─────────────────────┐
│   Quality   │───▶│  Check Max   │───▶│   Format and    │───▶│   Inject Feedback   │
│   Check     │    │  Iterations  │    │   Inject        │    │   to Agent Prompt   │
│  (Failed)   │    │  (Not Max)   │    │   Feedback      │    │                     │
└─────────────┘    └──────────────┘    └─────────────────┘    └──────────┬──────────┘
                                                                          │
                                                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              LOOP BACK TO AGENT                                     │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Sequence Diagram

```
┌──────────┐  ┌──────────────┐  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐
│  Client  │  │  Orchestrator│  │Loop Control │  │Copilot Agent │  │ LLM Critic  │
└────┬─────┘  └──────┬───────┘  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘
     │               │                 │                │                 │
     │ 1. Submit     │                 │                │                 │
     │    Question   │                 │                │                 │
     │──────────────▶│                 │                │                 │
     │               │ 2. Initialize   │                │                 │
     │               │    Session      │                │                 │
     │               │────────────────▶│                │                 │
     │               │                 │ 3. Call Agent  │                 │
     │               │                 │───────────────▶│                 │
     │               │                 │                │ 4. Query KB     │
     │               │                 │                │    & Generate   │
     │               │                 │ 5. Return      │                 │
     │               │                 │    Answer      │◀────────────────│
     │               │                 │ 6. Call Critic │                │
     │               │                 │─────────────────────────────────▶│
     │               │                 │                │                 │ 7. Evaluate
     │               │                 │ 8. Return      │                 │    Quality
     │               │                 │    Scores      │◀────────────────│
     │               │                 │                │                 │
     │               │                 │ 9. Check       │                 │
     │               │                 │    Threshold   │                 │
     │               │                 │────────────────┼────────────────▶│
     │               │                 │                │                 │
     │               │                 │ [IF PASSED]    │                 │
     │               │                 │────────────────┼────────────────▶│
     │               │ 10. Return      │                │                 │
     │               │     Result      │                │                 │
     │ 11. Response  │◀────────────────│                │                 │
     │◀──────────────│                 │                │                 │
     │               │                 │                │                 │
     │               │                 │ [IF FAILED &   │                 │
     │               │                 │  UNDER LIMIT]  │                 │
     │               │                 │────────────────┼────────────────▶│
     │               │                 │ 12. Inject     │                 │
     │               │                 │     Feedback   │                 │
     │               │                 │────────────────┼────────────────▶│
     │               │                 │ 13. Loop to 3  │                 │
     │               │                 │─────┐          │                 │
     │               │                 │     └────────────────────────────▶│
     │               │                 │                │                 │
     │               │                 │ [IF MAX       │                 │
     │               │                 │  ITERATIONS]   │                 │
     │               │                 │────────────────┼────────────────▶│
     │               │ 14. Return Best │                │                 │
     │               │     Effort      │                │                 │
     │ 15. Response  │◀────────────────│                │                 │
     │◀──────────────│                 │                │                 │
```

---

## 4. API INTERFACES

### 4.1 Public API (Orchestrator Service)

#### Submit Question
```http
POST /api/v1/questions
Content-Type: application/json

{
  "question": "What are the company vacation policies?",
  "context": {
    "user_id": "user_123",
    "department": "engineering",
    "session_id": "optional_existing_session"
  },
  "config_override": {
    "max_iterations": 3,
    "quality_thresholds": {
      "overall_min": 0.8
    }
  }
}
```

**Response (Async)**:
```http
202 Accepted
{
  "session_id": "sess_abc123",
  "status": "processing",
  "estimated_completion": "2024-01-15T10:30:00Z",
  "poll_url": "/api/v1/sessions/sess_abc123/status"
}
```

#### Get Session Status
```http
GET /api/v1/sessions/{session_id}/status
```

**Response**:
```json
{
  "session_id": "sess_abc123",
  "status": "completed",
  "iterations": 2,
  "final_answer": {
    "content": "Company vacation policies include...",
    "quality_scores": {
      "relevance": 0.9,
      "accuracy": 0.95,
      "completeness": 0.85,
      "coherence": 0.9,
      "overall": 0.9
    }
  },
  "iteration_history": [
    {
      "iteration": 1,
      "answer": "...",
      "scores": {...},
      "passed": false
    },
    {
      "iteration": 2,
      "answer": "...",
      "scores": {...},
      "passed": true
    }
  ],
  "completed_at": "2024-01-15T10:25:30Z"
}
```

---

### 4.2 Internal APIs

#### Copilot Agent Interface
```http
POST /internal/copilot/query
{
  "session_id": "sess_abc123",
  "question": "What are vacation policies?",
  "conversation_history": [...],
  "feedback_context": "Previous answer lacked details about..."
}
```

**Response**:
```json
{
  "answer": "Company vacation policies include...",
  "sources": ["HR_Handbook.pdf", "Policy_Doc_v2.docx"],
  "confidence": 0.92,
  "metadata": {
    "kb_query_time_ms": 450,
    "generation_time_ms": 320
  }
}
```

#### LLM Critic Interface
```http
POST /internal/critic/evaluate
{
  "session_id": "sess_abc123",
  "question": "What are vacation policies?",
  "answer": "Company vacation policies include...",
  "evaluation_dimensions": ["relevance", "accuracy", "completeness", "coherence"]
}
```

**Response**:
```json
{
  "scores": {
    "relevance": 0.9,
    "accuracy": 0.95,
    "completeness": 0.85,
    "coherence": 0.9,
    "overall": 0.9
  },
  "passed": true,
  "feedback": {
    "strengths": ["Accurate information", "Well-structured"],
    "improvements": ["Could mention carryover policy"],
    "detailed_analysis": "..."
  },
  "evaluation_time_ms": 850
}
```

---

## 5. STATE MANAGEMENT

### 5.1 Session State Schema

```typescript
interface SessionState {
  session_id: string;
  status: 'initialized' | 'processing' | 'completed' | 'failed' | 'timeout';
  
  // Input
  original_question: string;
  context: UserContext;
  config: SystemConfig;
  
  // Iteration tracking
  current_iteration: number;
  max_iterations: number;
  
  // History
  iterations: IterationRecord[];
  
  // Final result
  final_answer?: Answer;
  completion_reason: 'threshold_met' | 'max_iterations' | 'error' | 'timeout';
  
  // Timestamps
  created_at: DateTime;
  updated_at: DateTime;
  completed_at?: DateTime;
}

interface IterationRecord {
  iteration_number: number;
  agent_answer: Answer;
  critic_evaluation: Evaluation;
  passed: boolean;
  feedback_injected?: Feedback;
  timestamps: {
    agent_start: DateTime;
    agent_end: DateTime;
    critic_start: DateTime;
    critic_end: DateTime;
  };
}
```

### 5.2 State Storage Strategy

| State Type | Storage | TTL | Purpose |
|------------|---------|-----|---------|
| Active Sessions | Redis | 24 hours | Fast access during processing |
| Completed Sessions | PostgreSQL | Permanent | Audit and analytics |
| Large Content (answers) | S3/Object Store | 90 days | Cost-effective storage |
| Metrics | Time-Series DB | 1 year | Monitoring and alerting |

### 5.3 State Transitions

```
[initialized] 
     │
     ▼
[processing] ←────────────────┐
     │                        │
     ├──► [completed]         │ (feedback loop)
     │      (success)         │
     │                        │
     ├──► [failed]            │
     │      (error)           │
     │                        │
     └──► [timeout]           │
            (max time)        │
                              │
     ◄────────────────────────┘
```

---

## 6. ERROR HANDLING STRATEGY

### 6.1 Error Categories

| Category | Examples | Handling Strategy |
|----------|----------|-------------------|
| **Transient** | Copilot API timeout, Network blip | Retry with exponential backoff |
| **Agent Errors** | KB unavailable, Invalid response | Retry + fallback to degraded mode |
| **Critic Errors** | LLM rate limit, Evaluation failure | Retry + use cached/default scores |
| **System Errors** | Database failure, State corruption | Circuit breaker + alert |
| **Input Errors** | Invalid question format | Immediate rejection with details |

### 6.2 Retry Policy

```yaml
retry_policy:
  transient_errors:
    max_attempts: 3
    backoff_strategy: exponential
    initial_delay_ms: 1000
    max_delay_ms: 10000
    retryable_status_codes: [408, 429, 500, 502, 503, 504]
  
  circuit_breaker:
    failure_threshold: 5
    recovery_timeout_ms: 30000
    half_open_max_calls: 3
```

### 6.3 Error Response Format

```json
{
  "session_id": "sess_abc123",
  "status": "failed",
  "error": {
    "code": "AGENT_TIMEOUT",
    "message": "Copilot agent failed to respond within timeout",
    "component": "copilot_agent",
    "retryable": true,
    "attempt": 3,
    "fallback_available": true
  },
  "fallback_answer": {
    "content": "Based on available information...",
    "source": "cache",
    "confidence": "low"
  },
  "error_timestamp": "2024-01-15T10:25:30Z"
}
```

### 6.4 Graceful Degradation

1. **Critic Unavailable**: Use rule-based quality checks
2. **Copilot Unavailable**: Return cached answers or generic response
3. **Max Iterations Reached**: Return best answer from history
4. **Partial System Failure**: Continue with reduced functionality

---

## 7. SCALABILITY CONSIDERATIONS

### 7.1 Horizontal Scaling

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         LOAD BALANCER                                   │
│                     (Round-robin / Least-conn)                          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
        ▼                           ▼                           ▼
┌───────────────┐           ┌───────────────┐           ┌───────────────┐
│  Orchestrator │           │  Orchestrator │           │  Orchestrator │
│   Instance 1  │           │   Instance 2  │           │   Instance N  │
└───────┬───────┘           └───────┬───────┘           └───────┬───────┘
        │                           │                           │
        └───────────────────────────┼───────────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    │                               │
                    ▼                               ▼
        ┌─────────────────────┐         ┌─────────────────────┐
        │   Shared Redis      │         │   PostgreSQL        │
        │   (State + Queue)   │         │   (Persistent)      │
        └─────────────────────┘         └─────────────────────┘
```

### 7.2 Performance Optimizations

| Strategy | Implementation | Benefit |
|----------|----------------|---------|
| **Caching** | Redis for frequent questions | Reduce KB queries by 60% |
| **Async Processing** | Message queue for long operations | Improve response times |
| **Batch Evaluation** | Group multiple critic calls | Reduce LLM API costs |
| **Connection Pooling** | Reuse Copilot connections | Reduce latency by 200ms |
| **Pre-warming** | Keep LLM critic warm | Reduce cold start time |

### 7.3 Resource Limits

```yaml
scaling_limits:
  orchestrator:
    min_instances: 2
    max_instances: 20
    scale_up_cpu_threshold: 70%
    scale_down_cpu_threshold: 30%
  
  concurrent_sessions_per_instance: 100
  max_queue_depth: 10000
  
  rate_limits:
    copilot_api: 100_requests_per_minute
    critic_llm: 500_requests_per_minute
```

### 7.4 Database Sharding Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         SESSION DATA SHARDING                           │
│                                                                         │
│   Shard by session_id (hash-based)                                     │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│   │  Shard 0    │  │  Shard 1    │  │  Shard 2    │  │  Shard N    │   │
│   │  sess_0*    │  │  sess_1*    │  │  sess_2*    │  │  sess_n*    │   │
│   └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘   │
│                                                                         │
│   Consistent hashing for even distribution                             │
│   Cross-shard queries via aggregator service                           │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 8. EXTENSIBILITY POINTS

### 8.1 Plugin Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         PLUGIN SYSTEM                                   │
│                                                                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐         │
│  │  Custom Agent   │  │  Custom Critic  │  │  Custom Output  │         │
│  │   Connector     │  │    Engine       │  │   Formatter     │         │
│  │  (Interface)    │  │   (Interface)   │  │   (Interface)   │         │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘         │
│           │                    │                    │                  │
│           └────────────────────┼────────────────────┘                  │
│                                │                                       │
│                                ▼                                       │
│                    ┌─────────────────────┐                             │
│                    │   Plugin Registry   │                             │
│                    │   (Load & Manage)   │                             │
│                    └─────────────────────┘                             │
└─────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Future Extensions

1. **Multi-Agent Support**: Route to different Copilot agents based on question type
2. **Human-in-the-Loop**: Escalate to human reviewers for edge cases
3. **A/B Testing**: Compare different critic configurations
4. **Learning System**: Auto-tune thresholds based on historical performance

---

## 9. SECURITY CONSIDERATIONS

| Concern | Mitigation |
|---------|------------|
| API Key Management | Azure Key Vault / AWS Secrets Manager |
| Data Encryption | TLS 1.3 in transit, AES-256 at rest |
| Input Sanitization | Validate and sanitize all inputs |
| Rate Limiting | Per-user and per-IP rate limits |
| Audit Logging | Log all access and decisions |
| PII Handling | Mask PII in logs, comply with GDPR/CCPA |

---

## 10. DEPLOYMENT ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         KUBERNETES DEPLOYMENT                           │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                         INGRESS CONTROLLER                       │   │
│  │                    (TLS termination, routing)                    │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │   │
│  │  │ Orchestrator │  │ Orchestrator │  │ Orchestrator │  HPA     │   │
│  │  │   Pod 1      │  │   Pod 2      │  │   Pod N      │  (2-20)  │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │   │
│  │  │    Redis     │  │  PostgreSQL  │  │    MinIO     │          │   │
│  │  │   Cluster    │  │   Cluster    │  │  (Object)    │          │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    MONITORING STACK                              │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │   │
│  │  │  Prometheus  │  │   Grafana    │  │    Jaeger    │          │   │
│  │  │  (Metrics)   │  │ (Dashboards) │  │  (Tracing)   │          │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Summary

This architecture provides:

- **Clean Separation**: Each component has a single, well-defined responsibility  
- **Extensibility**: Plugin system allows custom agents, critics, and formatters  
- **Scalability**: Horizontal scaling with stateless orchestrators  
- **Reliability**: Comprehensive error handling with retry and fallback strategies  
- **Observability**: Full metrics, logging, and tracing coverage  
- **Flexibility**: Configurable thresholds and iteration limits per session  

The feedback loop mechanism ensures continuous improvement of answer quality while maintaining guardrails against infinite loops through max iteration limits.
