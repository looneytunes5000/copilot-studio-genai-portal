# Feedback Loop Workflow Orchestration System
## Copilot Studio ↔ Critic LLM Iteration Control

---

## 1. STATE MACHINE DIAGRAM

### States Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           STATE MACHINE DIAGRAM                              │
└─────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────┐
                              │   START     │
                              │  (Initial)  │
                              └──────┬──────┘
                                     │
                                     ▼
                    ┌────────────────────────────────┐
                    │     INITIALIZE_WORKFLOW        │
                    │  - Load config                 │
                    │  - Create execution context    │
                    │  - Initialize state tracker    │
                    └───────────────┬────────────────┘
                                    │
                                    ▼
                    ┌────────────────────────────────┐
                    │    GENERATE_INITIAL_RESPONSE   │
                    │  - Call Copilot Studio         │
                    │  - Capture raw output          │
                    └───────────────┬────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    │                               │
         ┌──────────▼──────────┐         ┌──────────▼──────────┐
         │   GENERATION_FAILED │         │  AWAITING_CRITIQUE  │
         │   (Retry/Abort)     │         │  - Response ready   │
         └──────────┬──────────┘         └──────────┬──────────┘
                    │                               │
                    │                               ▼
                    │              ┌────────────────────────────────┐
                    │              │      CALL_CRITIC_LLM           │
                    │              │  - Send response for review    │
                    │              │  - Pass context & criteria     │
                    │              └───────────────┬────────────────┘
                    │                              │
        ┌───────────┴───────────┐                  │
        │                       │                  │
┌───────▼────────┐    ┌─────────▼────────┐         │
│  MAX_RETRIES   │    │   CIRCUIT_OPEN   │         │
│   EXCEEDED     │    │   (Cool down)    │         │
└───────┬────────┘    └─────────┬────────┘         │
        │                       │                  │
        └───────────┬───────────┘                  │
                    │                              ▼
                    │           ┌────────────────────────────────┐
                    │           │    EVALUATE_CRITIQUE_RESULT    │
                    │           │  - Parse critic feedback       │
                    │           │  - Calculate quality score     │
                    │           │  - Check termination rules     │
                    │           └───────────────┬────────────────┘
                    │                           │
        ┌───────────┴───────────────────────────┼───────────┐
        │                                       │           │
        │           ┌───────────────────────────┘           │
        │           │                                       │
        ▼           ▼                                       ▼
┌──────────────┐ ┌──────────────────┐          ┌──────────────────────┐
│   ABORTED    │ │  QUALITY_MET     │          │  NEEDS_IMPROVEMENT   │
│  (Terminal)  │ │    (Terminal)    │          │  - Score below thresh│
└──────────────┘ └────────┬─────────┘          └──────────┬───────────┘
                          │                               │
                          │                    ┌──────────┴──────────┐
                          │                    │                     │
                          │          ┌─────────▼────────┐   ┌────────▼────────┐
                          │          │ MAX_ITERATIONS   │   │  CAN_IMPROVE    │
                          │          │    EXCEEDED      │   │                 │
                          │          └─────────┬────────┘   └────────┬────────┘
                          │                    │                     │
                          │                    │                     ▼
                          │                    │      ┌────────────────────────┐
                          │                    │      │   GENERATE_REVISION    │
                          │                    │      │  - Call Copilot Studio │
                          │                    │      │  - Send feedback       │
                          │                    │      └───────────┬────────────┘
                          │                    │                  │
                          │                    │                  ▼
                          │                    │      ┌────────────────────────┐
                          │                    │      │  AWAITING_CRITIQUE     │◄─┐
                          │                    │      │  (Loop back)           │  │
                          │                    │      └───────────┬────────────┘  │
                          │                    │                  │               │
                          │                    └──────────────────┘               │
                          │                                                       │
                          │                    (Iteration Loop)                   │
                          └───────────────────────────────────────────────────────┘
                                              │
                                              ▼
                                    ┌──────────────────┐
                                    │   COMPLETED      │
                                    │   (Terminal)     │
                                    │  - Final output  │
                                    │  - Metrics saved │
                                    └──────────────────┘
```

### State Descriptions

| State | Description | Entry Actions | Exit Actions |
|-------|-------------|---------------|--------------|
| `START` | Initial state | None | Create workflow ID |
| `INITIALIZE_WORKFLOW` | Setup phase | Load config, init state | Set start timestamp |
| `GENERATE_INITIAL_RESPONSE` | First Copilot call | Prepare prompt | Store raw response |
| `AWAITING_CRITIQUE` | Ready for critic | Validate response format | Log response size |
| `CALL_CRITIC_LLM` | Critic evaluation | Build critique prompt | Parse feedback |
| `EVALUATE_CRITIQUE_RESULT` | Decision point | Extract scores | Check thresholds |
| `NEEDS_IMPROVEMENT` | Below quality bar | Prepare feedback context | Increment counter |
| `GENERATE_REVISION` | Iterative improvement | Inject feedback | Store revision |
| `QUALITY_MET` | Success termination | Format final output | Save success metrics |
| `MAX_ITERATIONS_EXCEEDED` | Iteration limit hit | Log termination reason | Save partial results |
| `GENERATION_FAILED` | Copilot error | Log error details | Trigger retry logic |
| `CIRCUIT_OPEN` | Failure protection | Start cooldown timer | Queue for retry |
| `ABORTED` | Fatal error | Cleanup resources | Save error state |
| `COMPLETED` | Terminal success | Archive workflow | Emit completion event |

### Transitions

| From | To | Trigger | Guard Condition |
|------|-----|---------|-----------------|
| START | INITIALIZE_WORKFLOW | Workflow initiated | Valid config provided |
| INITIALIZE_WORKFLOW | GENERATE_INITIAL_RESPONSE | Setup complete | Config validation passed |
| GENERATE_INITIAL_RESPONSE | AWAITING_CRITIQUE | Response received | HTTP 200, valid JSON |
| GENERATE_INITIAL_RESPONSE | GENERATION_FAILED | Error occurred | HTTP error OR timeout |
| GENERATION_FAILED | GENERATE_INITIAL_RESPONSE | Retry attempt | retry_count < max_retries |
| GENERATION_FAILED | ABORTED | Max retries exceeded | retry_count >= max_retries |
| AWAITING_CRITIQUE | CALL_CRITIC_LLM | Validation passed | Response meets min length |
| CALL_CRITIC_LLM | EVALUATE_CRITIQUE_RESULT | Critique received | Valid critique format |
| CALL_CRITIC_LLM | CIRCUIT_OPEN | Repeated failures | Failure rate > threshold |
| EVALUATE_CRITIQUE_RESULT | QUALITY_MET | Score >= threshold | quality_score >= target |
| EVALUATE_CRITIQUE_RESULT | MAX_ITERATIONS_EXCEEDED | Iteration limit | iteration >= max_iter |
| EVALUATE_CRITIQUE_RESULT | NEEDS_IMPROVEMENT | Score < threshold | quality_score < target |
| NEEDS_IMPROVEMENT | GENERATE_REVISION | Can improve | iteration < max_iter |
| GENERATE_REVISION | AWAITING_CRITIQUE | Revision complete | Valid revision generated |
| MAX_ITERATIONS_EXCEEDED | COMPLETED | Save results | Always (partial success) |
| QUALITY_MET | COMPLETED | Save final result | Always |
| CIRCUIT_OPEN | CALL_CRITIC_LLM | Cooldown complete | timeout elapsed |
| ABORTED | (terminal) | - | - |

---

## 2. LOOP CONTROL LOGIC (Pseudocode)

```python
class FeedbackLoopOrchestrator:
    
    def execute_workflow(self, question: Question, config: WorkflowConfig) -> WorkflowResult:
        """
        Main entry point for feedback loop execution
        """
        # Initialize workflow context
        context = self._initialize_context(question, config)
        state_tracker = StateTracker(context.workflow_id)
        
        try:
            # State: INITIALIZE_WORKFLOW
            self._transition_to(State.INITIALIZING, context)
            self._validate_config(config)
            
            # State: GENERATE_INITIAL_RESPONSE
            self._transition_to(State.GENERATING, context)
            initial_response = self._execute_with_retry(
                fn=self._call_copilot_studio,
                args={"question": question, "iteration": 0},
                config=config.retry_config
            )
            context.record_iteration(0, initial_response)
            
            # Main iteration loop
            for iteration in range(1, config.max_iterations + 1):
                
                # State: CALL_CRITIC_LLM
                self._transition_to(State.CRITIQUING, context, iteration=iteration)
                critique = self._execute_with_circuit_breaker(
                    fn=self._call_critic_llm,
                    args={
                        "response": context.get_last_response(),
                        "question": question,
                        "history": context.get_iteration_history(),
                        "criteria": config.quality_criteria
                    },
                    circuit_breaker=self.critic_circuit_breaker
                )
                
                # State: EVALUATE_CRITIQUE_RESULT
                self._transition_to(State.EVALUATING, context, iteration=iteration)
                evaluation = self._evaluate_critique(critique, config.quality_thresholds)
                context.record_critique(iteration, critique, evaluation)
                
                # Check termination conditions
                termination = self._check_termination(context, evaluation, config)
                
                if termination.should_terminate:
                    if termination.reason == TerminationReason.QUALITY_MET:
                        # State: QUALITY_MET → COMPLETED
                        return self._complete_workflow(context, termination)
                    elif termination.reason == TerminationReason.MAX_ITERATIONS:
                        # State: MAX_ITERATIONS_EXCEEDED → COMPLETED
                        return self._complete_with_partial(context, termination)
                    elif termination.reason == TerminationReason.NO_IMPROVEMENT:
                        return self._complete_with_stagnation(context, termination)
                
                # State: NEEDS_IMPROVEMENT → GENERATE_REVISION
                self._transition_to(State.REVISING, context, iteration=iteration)
                revision = self._execute_with_retry(
                    fn=self._call_copilot_studio_with_feedback,
                    args={
                        "question": question,
                        "previous_response": context.get_last_response(),
                        "critique_feedback": evaluation.feedback,
                        "iteration": iteration
                    },
                    config=config.retry_config
                )
                context.record_iteration(iteration, revision)
                
                # Check for improvement stagnation
                if self._detect_stagnation(context, config.stagnation_threshold):
                    return self._complete_with_stagnation(
                        context, 
                        TerminationDecision.stagnation()
                    )
            
        except FatalWorkflowError as e:
            # State: ABORTED
            return self._abort_workflow(context, e)
        except Exception as e:
            # Unexpected error - attempt graceful degradation
            return self._handle_unexpected_error(context, e)
        
        # Fallback completion
        return self._complete_workflow(context, TerminationDecision.max_iterations())
    
    def _check_termination(self, context: WorkflowContext, 
                          evaluation: EvaluationResult,
                          config: WorkflowConfig) -> TerminationDecision:
        """
        Evaluate all termination conditions
        """
        # Condition 1: Quality threshold met
        if evaluation.overall_score >= config.quality_thresholds.target_score:
            return TerminationDecision.quality_met(
                score=evaluation.overall_score,
                iteration=context.current_iteration
            )
        
        # Condition 2: Max iterations reached
        if context.current_iteration >= config.max_iterations:
            return TerminationDecision.max_iterations(
                score=evaluation.overall_score,
                best_iteration=context.get_best_iteration()
            )
        
        # Condition 3: Sufficient quality with diminishing returns
        if (evaluation.overall_score >= config.quality_thresholds.min_acceptable and
            self._detect_diminishing_returns(context, config.improvement_threshold)):
            return TerminationDecision.diminishing_returns(
                score=evaluation.overall_score,
                iterations=context.current_iteration
            )
        
        # Condition 4: Early exit on perfect score
        if evaluation.overall_score >= config.quality_thresholds.perfect_score:
            return TerminationDecision.perfect_score(
                score=evaluation.overall_score,
                iteration=context.current_iteration
            )
        
        # Continue iteration
        return TerminationDecision.continue_iteration()
    
    def _execute_with_retry(self, fn: Callable, args: Dict, 
                           config: RetryConfig) -> Any:
        """
        Execute function with exponential backoff retry
        """
        last_exception = None
        
        for attempt in range(config.max_attempts):
            try:
                # Attempt execution
                return fn(**args)
                
            except TransientError as e:
                last_exception = e
                
                # Check if we should retry
                if attempt >= config.max_attempts - 1:
                    raise MaxRetriesExceeded(f"Failed after {attempt + 1} attempts")
                
                # Calculate backoff delay
                delay = self._calculate_backoff(attempt, config)
                
                # Log retry attempt
                self.logger.warning(
                    f"Attempt {attempt + 1} failed: {e}. "
                    f"Retrying in {delay:.2f}s..."
                )
                
                # Wait before retry
                time.sleep(delay)
                
            except PermanentError as e:
                # Don't retry permanent errors
                raise FatalWorkflowError(f"Permanent error: {e}")
        
        raise MaxRetriesExceeded(f"Failed after {config.max_attempts} attempts")
    
    def _calculate_backoff(self, attempt: int, config: RetryConfig) -> float:
        """
        Calculate exponential backoff with jitter
        """
        # Exponential backoff: base * 2^attempt
        exponential = config.base_delay * (2 ** attempt)
        
        # Add jitter to prevent thundering herd
        jitter = random.uniform(0, config.max_jitter)
        
        # Cap at max delay
        return min(exponential + jitter, config.max_delay)
    
    def _execute_with_circuit_breaker(self, fn: Callable, args: Dict,
                                     circuit_breaker: CircuitBreaker) -> Any:
        """
        Execute function with circuit breaker protection
        """
        # Check circuit state
        if not circuit_breaker.can_execute():
            raise CircuitBreakerOpen(
                f"Circuit breaker open. Retry after {circuit_breaker.retry_after}"
            )
        
        try:
            # Execute the function
            result = fn(**args)
            
            # Record success
            circuit_breaker.record_success()
            return result
            
        except Exception as e:
            # Record failure
            circuit_breaker.record_failure()
            raise


class CircuitBreaker:
    """
    Circuit breaker implementation for failure protection
    """
    
    def __init__(self, config: CircuitBreakerConfig):
        self.failure_threshold = config.failure_threshold
        self.recovery_timeout = config.recovery_timeout
        self.half_open_max_calls = config.half_open_max_calls
        
        self.state = CircuitState.CLOSED
        self.failure_count = 0
        self.last_failure_time = None
        self.half_open_calls = 0
        self._lock = threading.Lock()
    
    def can_execute(self) -> bool:
        with self._lock:
            if self.state == CircuitState.CLOSED:
                return True
            
            if self.state == CircuitState.OPEN:
                if self._should_attempt_reset():
                    self.state = CircuitState.HALF_OPEN
                    self.half_open_calls = 0
                    return True
                return False
            
            if self.state == CircuitState.HALF_OPEN:
                if self.half_open_calls < self.half_open_max_calls:
                    self.half_open_calls += 1
                    return True
                return False
            
            return True
    
    def record_success(self):
        with self._lock:
            if self.state == CircuitState.HALF_OPEN:
                self.state = CircuitState.CLOSED
                self.failure_count = 0
                self.half_open_calls = 0
            else:
                self.failure_count = max(0, self.failure_count - 1)
    
    def record_failure(self):
        with self._lock:
            self.failure_count += 1
            self.last_failure_time = time.time()
            
            if self.state == CircuitState.HALF_OPEN:
                self.state = CircuitState.OPEN
            elif self.failure_count >= self.failure_threshold:
                self.state = CircuitState.OPEN
    
    def _should_attempt_reset(self) -> bool:
        if self.last_failure_time is None:
            return True
        return (time.time() - self.last_failure_time) >= self.recovery_timeout
    
    @property
    def retry_after(self) -> float:
        if self.last_failure_time is None:
            return 0
        elapsed = time.time() - self.last_failure_time
        return max(0, self.recovery_timeout - elapsed)
```

---

## 3. STATE TRACKING STRUCTURE

```python
@dataclass
class WorkflowContext:
    """
    Primary state container for workflow execution
    """
    workflow_id: str
    question_id: str
    question_text: str
    start_time: datetime
    config: WorkflowConfig
    
    # Iteration tracking
    iterations: List[IterationRecord] = field(default_factory=list)
    critiques: List[CritiqueRecord] = field(default_factory=list)
    current_iteration: int = 0
    
    # Quality tracking
    best_score: float = 0.0
    best_iteration: int = 0
    score_history: List[float] = field(default_factory=list)
    
    # Status tracking
    status: WorkflowStatus = WorkflowStatus.PENDING
    current_state: State = State.START
    
    # Error tracking
    errors: List[ErrorRecord] = field(default_factory=list)
    retry_counts: Dict[str, int] = field(default_factory=dict)
    
    # Performance metrics
    timing: Dict[str, timedelta] = field(default_factory=dict)
    token_usage: TokenUsage = field(default_factory=TokenUsage)
    
    # Concurrency
    lock: threading.Lock = field(default_factory=threading.Lock)
    
    def record_iteration(self, iteration: int, response: CopilotResponse):
        """Record a new iteration"""
        with self.lock:
            record = IterationRecord(
                iteration_number=iteration,
                timestamp=datetime.utcnow(),
                response=response.text,
                response_metadata=response.metadata,
                latency_ms=response.latency_ms
            )
            self.iterations.append(record)
            self.current_iteration = iteration
    
    def record_critique(self, iteration: int, critique: CriticResponse, 
                       evaluation: EvaluationResult):
        """Record critique and evaluation"""
        with self.lock:
            record = CritiqueRecord(
                iteration_number=iteration,
                timestamp=datetime.utcnow(),
                critique_text=critique.feedback,
                scores=critique.scores,
                evaluation=evaluation,
                latency_ms=critique.latency_ms
            )
            self.critiques.append(record)
            self.score_history.append(evaluation.overall_score)
            
            # Track best score
            if evaluation.overall_score > self.best_score:
                self.best_score = evaluation.overall_score
                self.best_iteration = iteration
    
    def get_last_response(self) -> str:
        """Get the most recent response"""
        if not self.iterations:
            return ""
        return self.iterations[-1].response
    
    def get_iteration_history(self) -> List[Dict]:
        """Get history of all iterations for context"""
        return [
            {
                "iteration": i.iteration_number,
                "response_preview": i.response[:500] + "...",
                "score": self._get_score_for_iteration(i.iteration_number)
            }
            for i in self.iterations
        ]
    
    def to_persistence_format(self) -> Dict:
        """Convert to format suitable for persistence"""
        return {
            "workflow_id": self.workflow_id,
            "question_id": self.question_id,
            "question_text": self.question_text,
            "start_time": self.start_time.isoformat(),
            "end_time": datetime.utcnow().isoformat(),
            "status": self.status.value,
            "current_iteration": self.current_iteration,
            "best_score": self.best_score,
            "best_iteration": self.best_iteration,
            "iterations": [asdict(i) for i in self.iterations],
            "critiques": [asdict(c) for c in self.critiques],
            "score_history": self.score_history,
            "errors": [asdict(e) for e in self.errors],
            "timing": {k: v.total_seconds() for k, v in self.timing.items()},
            "token_usage": asdict(self.token_usage)
        }


@dataclass
class IterationRecord:
    """Record of a single iteration"""
    iteration_number: int
    timestamp: datetime
    response: str
    response_metadata: Dict
    latency_ms: float
    revision_type: str = "initial"  # "initial", "feedback_based", "self_corrected"


@dataclass
class CritiqueRecord:
    """Record of a critique/evaluation"""
    iteration_number: int
    timestamp: datetime
    critique_text: str
    scores: Dict[str, float]  # Individual dimension scores
    evaluation: EvaluationResult
    latency_ms: float
    critic_model_version: str = ""


@dataclass
class EvaluationResult:
    """Structured evaluation from critic"""
    overall_score: float
    dimension_scores: Dict[str, float]
    feedback: str
    improvement_suggestions: List[str]
    critical_issues: List[str]
    pass_fail: Dict[str, bool]  # Per-criteria pass/fail
    confidence: float  # Critic's confidence in evaluation


@dataclass
class ErrorRecord:
    """Record of an error"""
    timestamp: datetime
    iteration: int
    state: State
    error_type: str
    error_message: str
    stack_trace: str
    recoverable: bool
    action_taken: str
```

---

## 4. TERMINATION CONDITION LOGIC

```python
class TerminationEvaluator:
    """
    Evaluates all termination conditions for the feedback loop
    """
    
    def __init__(self, config: TerminationConfig):
        self.config = config
    
    def evaluate(self, context: WorkflowContext, 
                 evaluation: EvaluationResult) -> TerminationDecision:
        """
        Check all termination conditions in priority order
        """
        checks = [
            self._check_perfect_score,
            self._check_quality_threshold,
            self._check_max_iterations,
            self._check_no_improvement,
            self._check_diminishing_returns,
            self._check_stagnation,
            self._check_time_budget,
        ]
        
        for check in checks:
            decision = check(context, evaluation)
            if decision.should_terminate:
                return decision
        
        return TerminationDecision.continue_iteration()
    
    def _check_perfect_score(self, context: WorkflowContext,
                             evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if perfect score achieved"""
        if evaluation.overall_score >= self.config.perfect_score:
            return TerminationDecision(
                should_terminate=True,
                reason=TerminationReason.PERFECT_SCORE,
                final_score=evaluation.overall_score,
                message=f"Perfect score {evaluation.overall_score} achieved"
            )
        return TerminationDecision.continue_iteration()
    
    def _check_quality_threshold(self, context: WorkflowContext,
                                  evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if quality threshold met"""
        if evaluation.overall_score >= self.config.target_score:
            # Additional check: ensure all critical dimensions pass
            critical_passed = all(
                evaluation.pass_fail.get(dim, False)
                for dim in self.config.critical_dimensions
            )
            
            if critical_passed:
                return TerminationDecision(
                    should_terminate=True,
                    reason=TerminationReason.QUALITY_MET,
                    final_score=evaluation.overall_score,
                    message=f"Target score {self.config.target_score} met with all critical dimensions passing"
                )
        return TerminationDecision.continue_iteration()
    
    def _check_max_iterations(self, context: WorkflowContext,
                              evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if max iterations reached"""
        if context.current_iteration >= self.config.max_iterations:
            return TerminationDecision(
                should_terminate=True,
                reason=TerminationReason.MAX_ITERATIONS,
                final_score=evaluation.overall_score,
                best_score=context.best_score,
                best_iteration=context.best_iteration,
                message=f"Maximum iterations ({self.config.max_iterations}) reached"
            )
        return TerminationDecision.continue_iteration()
    
    def _check_no_improvement(self, context: WorkflowContext,
                              evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if no improvement over N iterations"""
        window_size = self.config.no_improvement_window
        
        if len(context.score_history) >= window_size:
            recent_scores = context.score_history[-window_size:]
            
            # Check if all recent scores are within epsilon of each other
            score_range = max(recent_scores) - min(recent_scores)
            
            if score_range < self.config.improvement_epsilon:
                return TerminationDecision(
                    should_terminate=True,
                    reason=TerminationReason.NO_IMPROVEMENT,
                    final_score=evaluation.overall_score,
                    message=f"No significant improvement over last {window_size} iterations"
                )
        return TerminationDecision.continue_iteration()
    
    def _check_diminishing_returns(self, context: WorkflowContext,
                                   evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if improvement rate drops below threshold"""
        min_iterations = 3  # Need at least 3 iterations to measure
        
        if len(context.score_history) >= min_iterations:
            # Calculate improvement rates
            improvements = [
                context.score_history[i] - context.score_history[i-1]
                for i in range(1, len(context.score_history))
            ]
            
            # Average improvement over last N iterations
            recent_improvements = improvements[-min_iterations:]
            avg_improvement = sum(recent_improvements) / len(recent_improvements)
            
            # Also check if we're above minimum acceptable
            if (evaluation.overall_score >= self.config.min_acceptable_score and
                avg_improvement < self.config.min_improvement_rate):
                return TerminationDecision(
                    should_terminate=True,
                    reason=TerminationReason.DIMINISHING_RETURNS,
                    final_score=evaluation.overall_score,
                    message=f"Diminishing returns detected (avg improvement: {avg_improvement:.4f})"
                )
        return TerminationDecision.continue_iteration()
    
    def _check_stagnation(self, context: WorkflowContext,
                          evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if oscillating or stuck"""
        if len(context.score_history) >= 4:
            recent = context.score_history[-4:]
            
            # Check for oscillation (up-down-up-down pattern)
            diffs = [recent[i+1] - recent[i] for i in range(3)]
            sign_changes = sum(1 for i in range(2) if diffs[i] * diffs[i+1] < 0)
            
            if sign_changes >= 2:  # Oscillating
                return TerminationDecision(
                    should_terminate=True,
                    reason=TerminationReason.STAGNATION,
                    final_score=evaluation.overall_score,
                    message="Score oscillation detected - no convergence"
                )
        return TerminationDecision.continue_iteration()
    
    def _check_time_budget(self, context: WorkflowContext,
                           evaluation: EvaluationResult) -> TerminationDecision:
        """Terminate if time budget exceeded"""
        elapsed = datetime.utcnow() - context.start_time
        
        if elapsed > self.config.max_duration:
            return TerminationDecision(
                should_terminate=True,
                reason=TerminationReason.TIME_BUDGET,
                final_score=evaluation.overall_score,
                message=f"Time budget exceeded ({elapsed.total_seconds():.1f}s > {self.config.max_duration.total_seconds():.1f}s)"
            )
        return TerminationDecision.continue_iteration()


@dataclass
class TerminationDecision:
    """Decision on whether to terminate the workflow"""
    should_terminate: bool
    reason: Optional[TerminationReason] = None
    final_score: Optional[float] = None
    best_score: Optional[float] = None
    best_iteration: Optional[int] = None
    message: str = ""
    
    @classmethod
    def continue_iteration(cls):
        return cls(should_terminate=False, message="Continue to next iteration")
    
    @classmethod
    def quality_met(cls, score: float, iteration: int):
        return cls(
            should_terminate=True,
            reason=TerminationReason.QUALITY_MET,
            final_score=score,
            message=f"Quality threshold met at iteration {iteration}"
        )
    
    @classmethod
    def max_iterations(cls, score: float, best_iteration: int):
        return cls(
            should_terminate=True,
            reason=TerminationReason.MAX_ITERATIONS,
            final_score=score,
            best_iteration=best_iteration,
            message="Maximum iterations reached"
        )


class TerminationReason(Enum):
    """Reasons for workflow termination"""
    QUALITY_MET = "quality_threshold_met"
    MAX_ITERATIONS = "max_iterations_reached"
    PERFECT_SCORE = "perfect_score_achieved"
    NO_IMPROVEMENT = "no_improvement_detected"
    DIMINISHING_RETURNS = "diminishing_returns"
    STAGNATION = "stagnation_detected"
    TIME_BUDGET = "time_budget_exceeded"
    FATAL_ERROR = "fatal_error"
    USER_CANCELLED = "user_cancelled"
```

---

## 5. RETRY AND BACKOFF STRATEGIES

```python
class RetryStrategy(ABC):
    """Abstract base for retry strategies"""
    
    @abstractmethod
    def get_delay(self, attempt: int, last_error: Exception) -> float:
        pass
    
    @abstractmethod
    def should_retry(self, attempt: int, error: Exception) -> bool:
        pass


class ExponentialBackoffStrategy(RetryStrategy):
    """
    Exponential backoff with full jitter
    Formula: min(base * 2^attempt + random(0, jitter), max_delay)
    """
    
    def __init__(self, base_delay: float = 1.0, max_delay: float = 60.0,
                 max_jitter: float = 1.0, max_attempts: int = 3):
        self.base_delay = base_delay
        self.max_delay = max_delay
        self.max_jitter = max_jitter
        self.max_attempts = max_attempts
    
    def get_delay(self, attempt: int, last_error: Exception) -> float:
        # Exponential component
        exponential = self.base_delay * (2 ** attempt)
        
        # Add jitter to prevent thundering herd
        jitter = random.uniform(0, self.max_jitter)
        
        # Cap at max delay
        return min(exponential + jitter, self.max_delay)
    
    def should_retry(self, attempt: int, error: Exception) -> bool:
        # Don't retry permanent errors
        if isinstance(error, PermanentError):
            return False
        
        # Don't retry if max attempts reached
        if attempt >= self.max_attempts:
            return False
        
        # Retry transient errors
        return isinstance(error, TransientError)


class LinearBackoffStrategy(RetryStrategy):
    """Linear backoff for predictable delays"""
    
    def __init__(self, base_delay: float = 2.0, increment: float = 1.0,
                 max_delay: float = 30.0, max_attempts: int = 3):
        self.base_delay = base_delay
        self.increment = increment
        self.max_delay = max_delay
        self.max_attempts = max_attempts
    
    def get_delay(self, attempt: int, last_error: Exception) -> float:
        delay = self.base_delay + (self.increment * attempt)
        return min(delay, self.max_delay)
    
    def should_retry(self, attempt: int, error: Exception) -> bool:
        return attempt < self.max_attempts and isinstance(error, TransientError)


class AdaptiveBackoffStrategy(RetryStrategy):
    """
    Adaptive backoff that considers error type and rate limiting
    """
    
    def __init__(self, base_delay: float = 1.0, max_delay: float = 300.0,
                 max_attempts: int = 5):
        self.base_delay = base_delay
        self.max_delay = max_delay
        self.max_attempts = max_attempts
        
        # Error-specific multipliers
        self.error_multipliers = {
            RateLimitError: 5.0,      # 5x for rate limits
            TimeoutError: 1.5,        # 1.5x for timeouts
            ServiceUnavailableError: 2.0,  # 2x for 503s
            ConnectionError: 1.0,     # 1x for connection issues
        }
    
    def get_delay(self, attempt: int, last_error: Exception) -> float:
        # Get error-specific multiplier
        multiplier = self.error_multipliers.get(type(last_error), 1.0)
        
        # Check for rate limit headers
        if isinstance(last_error, RateLimitError):
            if last_error.retry_after:
                return min(last_error.retry_after, self.max_delay)
        
        # Calculate adaptive delay
        exponential = self.base_delay * (2 ** attempt) * multiplier
        jitter = random.uniform(0, exponential * 0.1)  # 10% jitter
        
        return min(exponential + jitter, self.max_delay)
    
    def should_retry(self, attempt: int, error: Exception) -> bool:
        if attempt >= self.max_attempts:
            return False
        
        # Always retry rate limits (with appropriate delay)
        if isinstance(error, RateLimitError):
            return True
        
        # Retry other transient errors
        return isinstance(error, TransientError)


class RetryExecutor:
    """
    Executes functions with configurable retry logic
    """
    
    def __init__(self, strategy: RetryStrategy, 
                 on_retry: Optional[Callable] = None,
                 on_failure: Optional[Callable] = None):
        self.strategy = strategy
        self.on_retry = on_retry
        self.on_failure = on_failure
        self.attempt_history: List[AttemptRecord] = []
    
    async def execute(self, operation: Callable, *args, **kwargs) -> Any:
        """Execute with retry logic"""
        attempt = 0
        last_error = None
        
        while True:
            attempt_start = time.time()
            
            try:
                result = await operation(*args, **kwargs)
                
                # Record successful attempt
                self.attempt_history.append(AttemptRecord(
                    attempt_number=attempt,
                    success=True,
                    duration_ms=(time.time() - attempt_start) * 1000
                ))
                
                return result
                
            except Exception as e:
                last_error = e
                duration_ms = (time.time() - attempt_start) * 1000
                
                # Record failed attempt
                self.attempt_history.append(AttemptRecord(
                    attempt_number=attempt,
                    success=False,
                    error_type=type(e).__name__,
                    error_message=str(e),
                    duration_ms=duration_ms
                ))
                
                # Check if we should retry
                if not self.strategy.should_retry(attempt, e):
                    if self.on_failure:
                        self.on_failure(e, attempt)
                    raise MaxRetriesExceeded(
                        f"Operation failed after {attempt + 1} attempts: {e}"
                    ) from e
                
                # Calculate delay
                delay = self.strategy.get_delay(attempt, e)
                
                # Notify retry callback
                if self.on_retry:
                    self.on_retry(e, attempt, delay)
                
                # Wait before retry
                await asyncio.sleep(delay)
                attempt += 1
```

---

## 6. CIRCUIT BREAKER PATTERN

```python
class CircuitState(Enum):
    """Circuit breaker states"""
    CLOSED = "closed"       # Normal operation
    OPEN = "open"          # Failing - reject requests
    HALF_OPEN = "half_open"  # Testing if recovered


class CircuitBreakerConfig:
    """Configuration for circuit breaker"""
    failure_threshold: int = 5          # Failures before opening
    recovery_timeout: float = 30.0      # Seconds before half-open
    half_open_max_calls: int = 3        # Test calls in half-open
    success_threshold: int = 2          # Successes to close
    monitoring_window: float = 60.0     # Window for failure rate


class CircuitBreaker:
    """
    Circuit breaker for protecting external service calls
    """
    
    def __init__(self, name: str, config: CircuitBreakerConfig,
                 metrics_collector: Optional[MetricsCollector] = None):
        self.name = name
        self.config = config
        self.metrics = metrics_collector
        
        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._last_failure_time: Optional[float] = None
        self._half_open_calls = 0
        self._lock = asyncio.Lock()
        
        # Metrics
        self._state_change_count = 0
        self._total_calls = 0
        self._rejected_calls = 0
    
    @property
    def state(self) -> CircuitState:
        return self._state
    
    async def call(self, operation: Callable, *args, **kwargs) -> Any:
        """Execute operation with circuit breaker protection"""
        async with self._lock:
            await self._update_state()
            
            if self._state == CircuitState.OPEN:
                self._rejected_calls += 1
                raise CircuitBreakerOpen(
                    f"Circuit '{self.name}' is OPEN. "
                    f"Retry after {self.retry_after:.1f}s"
                )
            
            if self._state == CircuitState.HALF_OPEN:
                if self._half_open_calls >= self.config.half_open_max_calls:
                    raise CircuitBreakerOpen(
                        f"Circuit '{self.name}' HALF_OPEN limit reached"
                    )
                self._half_open_calls += 1
            
            self._total_calls += 1
        
        # Execute outside lock
        try:
            result = await operation(*args, **kwargs)
            await self._record_success()
            return result
        except Exception as e:
            await self._record_failure()
            raise
    
    async def _update_state(self):
        """Update circuit state based on time"""
        if self._state == CircuitState.OPEN:
            if self._should_attempt_reset():
                self._transition_to(CircuitState.HALF_OPEN)
                self._half_open_calls = 0
    
    async def _record_success(self):
        """Record successful call"""
        async with self._lock:
            if self._state == CircuitState.HALF_OPEN:
                self._success_count += 1
                if self._success_count >= self.config.success_threshold:
                    self._transition_to(CircuitState.CLOSED)
                    self._failure_count = 0
                    self._success_count = 0
            else:
                # Decrement failure count on success (gradual recovery)
                self._failure_count = max(0, self._failure_count - 1)
            
            if self.metrics:
                self.metrics.record_circuit_success(self.name)
    
    async def _record_failure(self):
        """Record failed call"""
        async with self._lock:
            self._failure_count += 1
            self._last_failure_time = time.time()
            
            if self._state == CircuitState.HALF_OPEN:
                # Failure in half-open -> go back to open
                self._transition_to(CircuitState.OPEN)
            elif self._failure_count >= self.config.failure_threshold:
                # Threshold reached -> open circuit
                self._transition_to(CircuitState.OPEN)
            
            if self.metrics:
                self.metrics.record_circuit_failure(self.name)
    
    def _transition_to(self, new_state: CircuitState):
        """Transition to new state"""
        old_state = self._state
        self._state = new_state
        self._state_change_count += 1
        
        logger.warning(
            f"Circuit '{self.name}' transitioned: {old_state.value} -> {new_state.value}"
        )
        
        if self.metrics:
            self.metrics.record_circuit_state_change(
                self.name, old_state.value, new_state.value
            )
    
    def _should_attempt_reset(self) -> bool:
        """Check if enough time has passed to try reset"""
        if self._last_failure_time is None:
            return True
        elapsed = time.time() - self._last_failure_time
        return elapsed >= self.config.recovery_timeout
    
    @property
    def retry_after(self) -> float:
        """Seconds until circuit might allow requests"""
        if self._state != CircuitState.OPEN:
            return 0
        if self._last_failure_time is None:
            return 0
        elapsed = time.time() - self._last_failure_time
        return max(0, self.config.recovery_timeout - elapsed)
    
    def get_stats(self) -> Dict:
        """Get circuit breaker statistics"""
        return {
            "name": self.name,
            "state": self._state.value,
            "failure_count": self._failure_count,
            "success_count": self._success_count,
            "total_calls": self._total_calls,
            "rejected_calls": self._rejected_calls,
            "state_changes": self._state_change_count,
            "retry_after": self.retry_after,
            "half_open_calls": self._half_open_calls
        }


class CircuitBreakerRegistry:
    """
    Registry for managing multiple circuit breakers
    """
    
    def __init__(self):
        self._breakers: Dict[str, CircuitBreaker] = {}
        self._lock = threading.Lock()
    
    def register(self, name: str, config: CircuitBreakerConfig) -> CircuitBreaker:
        """Register a new circuit breaker"""
        with self._lock:
            if name in self._breakers:
                raise ValueError(f"Circuit breaker '{name}' already exists")
            
            breaker = CircuitBreaker(name, config)
            self._breakers[name] = breaker
            return breaker
    
    def get(self, name: str) -> Optional[CircuitBreaker]:
        """Get circuit breaker by name"""
        with self._lock:
            return self._breakers.get(name)
    
    def get_or_create(self, name: str, config: CircuitBreakerConfig) -> CircuitBreaker:
        """Get existing or create new circuit breaker"""
        with self._lock:
            if name not in self._breakers:
                self._breakers[name] = CircuitBreaker(name, config)
            return self._breakers[name]
    
    def get_all_stats(self) -> Dict[str, Dict]:
        """Get stats for all circuit breakers"""
        with self._lock:
            return {name: cb.get_stats() for name, cb in self._breakers.items()}
    
    async def reset_all(self):
        """Reset all circuit breakers to CLOSED"""
        with self._lock:
            for breaker in self._breakers.values():
                async with breaker._lock:
                    breaker._state = CircuitState.CLOSED
                    breaker._failure_count = 0
                    breaker._success_count = 0
                    breaker._half_open_calls = 0
```

---

## 7. CONCURRENCY HANDLING

```python
class ConcurrentWorkflowManager:
    """
    Manages concurrent execution of multiple feedback loop workflows
    """
    
    def __init__(self, config: ConcurrencyConfig):
        self.config = config
        
        # Semaphore for limiting concurrent workflows
        self.workflow_semaphore = asyncio.Semaphore(config.max_concurrent_workflows)
        
        # Rate limiters per service
        self.copilot_rate_limiter = RateLimiter(
            max_requests=config.copilot_rpm,
            window_seconds=60
        )
        self.critic_rate_limiter = RateLimiter(
            max_requests=config.critic_rpm,
            window_seconds=60
        )
        
        # Active workflow tracking
        self.active_workflows: Dict[str, WorkflowHandle] = {}
        self.workflow_queue: asyncio.Queue = asyncio.Queue()
        
        # Circuit breakers per service
        self.circuit_registry = CircuitBreakerRegistry()
        self.copilot_circuit = self.circuit_registry.register(
            "copilot_studio",
            config.copilot_circuit_config
        )
        self.critic_circuit = self.circuit_registry.register(
            "critic_llm",
            config.critic_circuit_config
        )
        
        # Metrics
        self.metrics = ConcurrencyMetrics()
    
    async def submit_workflow(self, question: Question,
                              priority: int = 5) -> WorkflowHandle:
        """
        Submit a new workflow for execution
        
        Args:
            question: The question to process
            priority: Priority (1-10, lower = higher priority)
        
        Returns:
            WorkflowHandle for tracking and control
        """
        workflow_id = str(uuid.uuid4())
        
        handle = WorkflowHandle(
            workflow_id=workflow_id,
            question=question,
            status=WorkflowStatus.QUEUED,
            priority=priority,
            submitted_at=datetime.utcnow()
        )
        
        # Add to queue with priority
        await self.workflow_queue.put((priority, workflow_id, handle))
        self.active_workflows[workflow_id] = handle
        
        logger.info(f"Workflow {workflow_id} submitted with priority {priority}")
        
        return handle
    
    async def process_queue(self):
        """Main loop for processing queued workflows"""
        while True:
            # Get next workflow from queue
            priority, workflow_id, handle = await self.workflow_queue.get()
            
            # Acquire semaphore slot
            async with self.workflow_semaphore:
                handle.status = WorkflowStatus.RUNNING
                handle.started_at = datetime.utcnow()
                
                try:
                    # Execute workflow
                    result = await self._execute_workflow(handle)
                    handle.result = result
                    handle.status = WorkflowStatus.COMPLETED
                    
                except Exception as e:
                    logger.error(f"Workflow {workflow_id} failed: {e}")
                    handle.status = WorkflowStatus.FAILED
                    handle.error = str(e)
                
                finally:
                    handle.completed_at = datetime.utcnow()
                    self.metrics.record_completion(handle)
    
    async def _execute_workflow(self, handle: WorkflowHandle) -> WorkflowResult:
        """Execute a single workflow with resource management"""
        orchestrator = FeedbackLoopOrchestrator(
            copilot_client=self._create_copilot_client(),
            critic_client=self._create_critic_client(),
            config=self.config.workflow_config
        )
        
        return await orchestrator.execute_workflow(
            question=handle.question,
            config=self.config.workflow_config
        )
    
    def _create_copilot_client(self) -> CopilotClient:
        """Create Copilot client with rate limiting and circuit breaker"""
        return CopilotClient(
            rate_limiter=self.copilot_rate_limiter,
            circuit_breaker=self.copilot_circuit,
            timeout=self.config.copilot_timeout
        )
    
    def _create_critic_client(self) -> CriticClient:
        """Create Critic client with rate limiting and circuit breaker"""
        return CriticClient(
            rate_limiter=self.critic_rate_limiter,
            circuit_breaker=self.critic_circuit,
            timeout=self.config.critic_timeout
        )
    
    async def cancel_workflow(self, workflow_id: str) -> bool:
        """Cancel a running workflow"""
        handle = self.active_workflows.get(workflow_id)
        if not handle:
            return False
        
        handle.cancel_requested = True
        
        # Wait for cancellation to take effect
        for _ in range(10):  # Max 5 seconds
            if handle.status in (WorkflowStatus.CANCELLED, WorkflowStatus.COMPLETED):
                return True
            await asyncio.sleep(0.5)
        
        return False
    
    def get_queue_status(self) -> Dict:
        """Get current queue status"""
        return {
            "queue_size": self.workflow_queue.qsize(),
            "active_count": len([h for h in self.active_workflows.values() 
                                 if h.status == WorkflowStatus.RUNNING]),
            "max_concurrent": self.config.max_concurrent_workflows,
            "available_slots": self.workflow_semaphore._value,
            "workflows_by_status": self._count_by_status()
        }
    
    def _count_by_status(self) -> Dict[str, int]:
        """Count workflows by status"""
        counts = defaultdict(int)
        for handle in self.active_workflows.values():
            counts[handle.status.value] += 1
        return dict(counts)


class RateLimiter:
    """
    Token bucket rate limiter
    """
    
    def __init__(self, max_requests: int, window_seconds: float):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        
        self.tokens = max_requests
        self.last_update = time.time()
        self._lock = asyncio.Lock()
    
    async def acquire(self):
        """Acquire a token, waiting if necessary"""
        while True:
            async with self._lock:
                self._add_tokens()
                
                if self.tokens >= 1:
                    self.tokens -= 1
                    return
            
            # Wait before retrying
            await asyncio.sleep(0.1)
    
    async def try_acquire(self) -> bool:
        """Try to acquire a token without waiting"""
        async with self._lock:
            self._add_tokens()
            
            if self.tokens >= 1:
                self.tokens -= 1
                return True
            return False
    
    def _add_tokens(self):
        """Add tokens based on elapsed time"""
        now = time.time()
        elapsed = now - self.last_update
        
        # Add tokens proportional to elapsed time
        tokens_to_add = elapsed * (self.max_requests / self.window_seconds)
        self.tokens = min(self.max_requests, self.tokens + tokens_to_add)
        self.last_update = now


class WorkflowHandle:
    """
    Handle for tracking and controlling a workflow
    """
    
    def __init__(self, workflow_id: str, question: Question,
                 priority: int, submitted_at: datetime):
        self.workflow_id = workflow_id
        self.question = question
        self.priority = priority
        self.submitted_at = submitted_at
        
        self.status = WorkflowStatus.QUEUED
        self.started_at: Optional[datetime] = None
        self.completed_at: Optional[datetime] = None
        
        self.result: Optional[WorkflowResult] = None
        self.error: Optional[str] = None
        self.cancel_requested = False
        
        # Progress tracking
        self.current_iteration = 0
        self.current_score = 0.0
        
        # Event for cancellation
        self._cancel_event = asyncio.Event()
    
    def check_cancelled(self):
        """Check if cancellation was requested"""
        if self.cancel_requested:
            raise WorkflowCancelled("Workflow was cancelled by user")
    
    async def wait_for_completion(self, timeout: Optional[float] = None) -> WorkflowResult:
        """Wait for workflow to complete"""
        start = time.time()
        while self.status not in (WorkflowStatus.COMPLETED, WorkflowStatus.FAILED, 
                                   WorkflowStatus.CANCELLED):
            await asyncio.sleep(0.1)
            
            if timeout and (time.time() - start) > timeout:
                raise TimeoutError("Workflow completion timeout")
        
        if self.error:
            raise WorkflowError(self.error)
        
        return self.result
```

---

## 8. LOGGING AND OBSERVABILITY

```python
class WorkflowLogger:
    """
    Structured logging for workflow execution
    """
    
    def __init__(self, workflow_id: str):
        self.workflow_id = workflow_id
        self.logger = logging.getLogger(f"workflow.{workflow_id}")
        
        # Create structured formatter
        self.formatter = jsonlogger.JsonFormatter(
            '%(timestamp)s %(level)s %(workflow_id)s %(event)s %(message)s',
            rename_fields={'levelname': 'level'}
        )
    
    def log_state_transition(self, from_state: State, to_state: State,
                             iteration: Optional[int] = None,
                             metadata: Optional[Dict] = None):
        """Log state machine transition"""
        self.logger.info(
            f"State transition: {from_state.value} -> {to_state.value}",
            extra={
                "event": "state_transition",
                "workflow_id": self.workflow_id,
                "from_state": from_state.value,
                "to_state": to_state.value,
                "iteration": iteration,
                "metadata": metadata or {}
            }
        )
    
    def log_iteration_start(self, iteration: int, context: Dict):
        """Log iteration start"""
        self.logger.info(
            f"Starting iteration {iteration}",
            extra={
                "event": "iteration_start",
                "workflow_id": self.workflow_id,
                "iteration": iteration,
                "context": context
            }
        )
    
    def log_iteration_complete(self, iteration: int, result: Dict):
        """Log iteration completion"""
        self.logger.info(
            f"Iteration {iteration} complete",
            extra={
                "event": "iteration_complete",
                "workflow_id": self.workflow_id,
                "iteration": iteration,
                "result": result
            }
        )
    
    def log_critic_call(self, iteration: int, latency_ms: float,
                        token_usage: Dict):
        """Log critic LLM call"""
        self.logger.info(
            f"Critic call completed",
            extra={
                "event": "critic_call",
                "workflow_id": self.workflow_id,
                "iteration": iteration,
                "latency_ms": latency_ms,
                "token_usage": token_usage
            }
        )
    
    def log_termination(self, reason: TerminationReason, 
                        final_score: float, iterations: int):
        """Log workflow termination"""
        self.logger.info(
            f"Workflow terminated: {reason.value}",
            extra={
                "event": "workflow_terminated",
                "workflow_id": self.workflow_id,
                "reason": reason.value,
                "final_score": final_score,
                "total_iterations": iterations
            }
        )
    
    def log_error(self, error: Exception, state: State, 
                  iteration: Optional[int] = None):
        """Log error with context"""
        self.logger.error(
            f"Error in state {state.value}: {str(error)}",
            extra={
                "event": "error",
                "workflow_id": self.workflow_id,
                "error_type": type(error).__name__,
                "error_message": str(error),
                "state": state.value,
                "iteration": iteration,
                "stack_trace": traceback.format_exc()
            }
        )
    
    def log_retry(self, attempt: int, max_attempts: int, 
                  delay: float, error: Exception):
        """Log retry attempt"""
        self.logger.warning(
            f"Retry {attempt}/{max_attempts} after {delay:.2f}s: {str(error)}",
            extra={
                "event": "retry",
                "workflow_id": self.workflow_id,
                "attempt": attempt,
                "max_attempts": max_attempts,
                "delay_seconds": delay,
                "error_type": type(error).__name__
            }
        )


class MetricsCollector:
    """
    Metrics collection for observability
    """
    
    def __init__(self, metrics_backend: Optional[Any] = None):
        self.backend = metrics_backend
        
        # Counters
        self.workflows_started = Counter('workflows_started_total')
        self.workflows_completed = Counter('workflows_completed_total', 
                                           ['reason'])
        self.workflows_failed = Counter('workflows_failed_total',
                                        ['error_type'])
        
        # Histograms
        self.iteration_duration = Histogram('iteration_duration_seconds',
                                            buckets=[0.5, 1, 2, 5, 10, 30, 60])
        self.workflow_duration = Histogram('workflow_duration_seconds',
                                           buckets=[1, 5, 10, 30, 60, 120, 300])
        self.quality_score = Histogram('quality_score',
                                       buckets=[0.1, 0.2, 0.3, 0.4, 0.5, 
                                               0.6, 0.7, 0.8, 0.9, 1.0])
        
        # Gauges
        self.active_workflows = Gauge('active_workflows')
        self.queue_depth = Gauge('queue_depth')
        self.circuit_state = Gauge('circuit_breaker_state',
                                   ['service_name'])
        
        # Summaries
        self.iterations_per_workflow = Summary('iterations_per_workflow')
        self.retry_attempts = Summary('retry_attempts_per_call')
    
    def record_workflow_start(self, workflow_id: str):
        """Record workflow start"""
        self.workflows_started.inc()
        self.active_workflows.inc()
    
    def record_workflow_complete(self, workflow_id: str, 
                                  reason: TerminationReason,
                                  duration: timedelta,
                                  iterations: int,
                                  final_score: float):
        """Record workflow completion"""
        self.workflows_completed.labels(reason=reason.value).inc()
        self.active_workflows.dec()
        self.workflow_duration.observe(duration.total_seconds())
        self.iterations_per_workflow.observe(iterations)
        self.quality_score.observe(final_score)
    
    def record_iteration(self, workflow_id: str, iteration: int,
                         duration: timedelta, score: float):
        """Record iteration metrics"""
        self.iteration_duration.observe(duration.total_seconds())
    
    def record_retry(self, operation: str, attempt: int):
        """Record retry attempt"""
        self.retry_attempts.observe(attempt)
    
    def record_circuit_state_change(self, service_name: str,
                                     old_state: str, new_state: str):
        """Record circuit breaker state change"""
        state_values = {'closed': 0, 'half_open': 1, 'open': 2}
        self.circuit_state.labels(service_name=service_name).set(
            state_values.get(new_state, -1)
        )


class DistributedTracer:
    """
    Distributed tracing for workflow execution
    """
    
    def __init__(self, tracer_provider: Optional[TracerProvider] = None):
        self.tracer = (tracer_provider or trace.get_tracer_provider()).get_tracer(
            "feedback_loop"
        )
    
    def start_workflow_trace(self, workflow_id: str, 
                             question_id: str) -> Span:
        """Start a trace for the entire workflow"""
        return self.tracer.start_as_current_span(
            "feedback_loop.workflow",
            attributes={
                "workflow.id": workflow_id,
                "question.id": question_id,
            }
        )
    
    def trace_iteration(self, workflow_id: str, iteration: int) -> Span:
        """Trace a single iteration"""
        return self.tracer.start_as_current_span(
            "feedback_loop.iteration",
            attributes={
                "workflow.id": workflow_id,
                "iteration.number": iteration,
            }
        )
    
    def trace_copilot_call(self, workflow_id: str, iteration: int) -> Span:
        """Trace Copilot Studio API call"""
        return self.tracer.start_as_current_span(
            "feedback_loop.copilot_call",
            attributes={
                "workflow.id": workflow_id,
                "iteration.number": iteration,
                "service": "copilot_studio"
            }
        )
    
    def trace_critic_call(self, workflow_id: str, iteration: int) -> Span:
        """Trace Critic LLM API call"""
        return self.tracer.start_as_current_span(
            "feedback_loop.critic_call",
            attributes={
                "workflow.id": workflow_id,
                "iteration.number": iteration,
                "service": "critic_llm"
            }
        )


class HealthChecker:
    """
    Health check endpoint for the orchestration system
    """
    
    def __init__(self, manager: ConcurrentWorkflowManager):
        self.manager = manager
    
    async def health_check(self) -> Dict:
        """Perform comprehensive health check"""
        checks = {
            "queue": await self._check_queue_health(),
            "circuits": self._check_circuit_health(),
            "rate_limiters": self._check_rate_limiter_health(),
            "resources": self._check_resource_usage(),
        }
        
        overall = all(c["status"] == "healthy" for c in checks.values())
        
        return {
            "status": "healthy" if overall else "degraded",
            "timestamp": datetime.utcnow().isoformat(),
            "checks": checks
        }
    
    def _check_circuit_health(self) -> Dict:
        """Check circuit breaker health"""
        stats = self.manager.circuit_registry.get_all_stats()
        
        open_circuits = [s for s in stats.values() if s["state"] == "open"]
        
        return {
            "status": "unhealthy" if len(open_circuits) > 0 else "healthy",
            "open_circuits": len(open_circuits),
            "total_circuits": len(stats),
            "details": stats
        }
```

---

## 9. CONFIGURATION PARAMETERS

```python
@dataclass
class WorkflowConfig:
    """
    Main configuration for feedback loop workflow
    """
    
    # Iteration limits
    max_iterations: int = 5
    """Maximum number of refinement iterations"""
    
    min_iterations: int = 1
    """Minimum iterations before allowing early termination"""
    
    # Quality thresholds
    quality_thresholds: QualityThresholds = field(
        default_factory=lambda: QualityThresholds()
    )
    
    # Timeouts
    copilot_timeout: float = 30.0
    """Timeout for Copilot Studio calls (seconds)"""
    
    critic_timeout: float = 20.0
    """Timeout for Critic LLM calls (seconds)"""
    
    workflow_timeout: float = 300.0
    """Total workflow timeout (seconds)"""
    
    # Retry configuration
    retry_config: RetryConfig = field(default_factory=lambda: RetryConfig())
    
    # Circuit breaker configuration
    copilot_circuit_config: CircuitBreakerConfig = field(
        default_factory=lambda: CircuitBreakerConfig(
            failure_threshold=5,
            recovery_timeout=30.0,
            half_open_max_calls=3
        )
    )
    
    critic_circuit_config: CircuitBreakerConfig = field(
        default_factory=lambda: CircuitBreakerConfig(
            failure_threshold=3,
            recovery_timeout=60.0,
            half_open_max_calls=2
        )
    )
    
    # Termination conditions
    termination_config: TerminationConfig = field(
        default_factory=lambda: TerminationConfig()
    )
    
    # Concurrency settings
    concurrency_config: ConcurrencyConfig = field(
        default_factory=lambda: ConcurrencyConfig()
    )
    
    # Logging
    log_level: str = "INFO"
    enable_structured_logging: bool = True
    enable_distributed_tracing: bool = True


@dataclass
class QualityThresholds:
    """Quality score thresholds"""
    
    target_score: float = 0.85
    """Target quality score to achieve (0-1)"""
    
    min_acceptable_score: float = 0.70
    """Minimum acceptable score for early termination"""
    
    perfect_score: float = 0.98
    """Score considered perfect (immediate termination)"""
    
    critical_dimensions: List[str] = field(
        default_factory=lambda: ["accuracy", "safety"]
    )
    """Dimensions that must pass regardless of overall score"""


@dataclass
class RetryConfig:
    """Retry configuration"""
    
    max_attempts: int = 3
    """Maximum retry attempts per operation"""
    
    base_delay: float = 1.0
    """Initial delay between retries (seconds)"""
    
    max_delay: float = 30.0
    """Maximum delay between retries (seconds)"""
    
    max_jitter: float = 1.0
    """Maximum random jitter (seconds)"""
    
    retry_strategy: str = "exponential_backoff"
    """Strategy: exponential_backoff, linear, adaptive"""
    
    # Per-error-type overrides
    rate_limit_delay: float = 60.0
    """Fixed delay for rate limit errors"""
    
    timeout_multiplier: float = 1.5
    """Multiplier for timeout errors"""


@dataclass
class TerminationConfig:
    """Termination condition configuration"""
    
    # Quality-based
    target_score: float = 0.85
    perfect_score: float = 0.98
    min_acceptable_score: float = 0.70
    critical_dimensions: List[str] = field(
        default_factory=lambda: ["accuracy", "safety"]
    )
    
    # Iteration-based
    max_iterations: int = 5
    
    # Improvement-based
    no_improvement_window: int = 3
    """Iterations without improvement to trigger termination"""
    
    improvement_epsilon: float = 0.01
    """Minimum score change to count as improvement"""
    
    min_improvement_rate: float = 0.02
    """Minimum average improvement per iteration"""
    
    # Time-based
    max_duration: timedelta = field(
        default_factory=lambda: timedelta(minutes=5)
    )


@dataclass
class ConcurrencyConfig:
    """Concurrency and rate limiting configuration"""
    
    max_concurrent_workflows: int = 10
    """Maximum parallel workflow executions"""
    
    # Copilot Studio rate limits
    copilot_rpm: int = 60
    """Copilot Studio requests per minute"""
    
    copilot_concurrent: int = 5
    """Max concurrent Copilot calls"""
    
    # Critic LLM rate limits
    critic_rpm: int = 120
    """Critic LLM requests per minute"""
    
    critic_concurrent: int = 10
    """Max concurrent Critic calls"""
    
    # Queue settings
    max_queue_size: int = 100
    """Maximum pending workflows in queue"""
    
    queue_timeout: float = 300.0
    """Maximum time in queue before rejection"""


# Default configuration presets
DEFAULT_CONFIG = WorkflowConfig()

# Aggressive optimization - minimize iterations
AGGRESSIVE_CONFIG = WorkflowConfig(
    max_iterations=3,
    quality_thresholds=QualityThresholds(
        target_score=0.80,
        min_acceptable_score=0.65
    ),
    termination_config=TerminationConfig(
        no_improvement_window=2,
        min_improvement_rate=0.05
    )
)

# High quality - maximize output quality
QUALITY_CONFIG = WorkflowConfig(
    max_iterations=10,
    quality_thresholds=QualityThresholds(
        target_score=0.95,
        min_acceptable_score=0.85,
        perfect_score=0.99
    ),
    termination_config=TerminationConfig(
        no_improvement_window=4,
        improvement_epsilon=0.005
    )
)

# Resilient - handle failures gracefully
RESILIENT_CONFIG = WorkflowConfig(
    retry_config=RetryConfig(
        max_attempts=5,
        base_delay=2.0,
        max_delay=60.0
    ),
    copilot_circuit_config=CircuitBreakerConfig(
        failure_threshold=3,
        recovery_timeout=60.0
    ),
    critic_circuit_config=CircuitBreakerConfig(
        failure_threshold=2,
        recovery_timeout=120.0
    )
)
```

---

## 10. COMPLETE WORKFLOW PSEUDOCODE

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    COMPLETE WORKFLOW FLOWCHART                               │
└─────────────────────────────────────────────────────────────────────────────┘

    ┌─────────┐
    │  START  │
    └────┬────┘
         │
         ▼
┌─────────────────────┐     ┌─────────────────┐
│  LOAD CONFIG        │────▶│  CONFIG INVALID │
│  - Validate params  │     │  ABORT          │
│  - Set defaults     │     └─────────────────┘
└────────┬────────────┘
         │
         ▼
┌─────────────────────┐
│  INITIALIZE STATE   │
│  - workflow_id      │
│  - start_time       │
│  - iteration = 0    │
└────────┬────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────┐
│  CALL COPILOT STUDIO (with retry & circuit breaker)  │
│  - Send question                                     │
│  - Get initial response                              │
└────────┬─────────────────────────────────────────────┘
         │
         ├──► FAILED ──► RETRY? ──► YES ──► [BACKOFF] ──┐
         │                    │                           │
         │                   NO                           │
         │                    │                           │
         │                    ▼                           │
         │              ┌──────────┐                      │
         │              │  ABORT   │                      │
         │              └──────────┘                      │
         │                                              ◄─┘
         ▼
┌─────────────────────┐
│  STORE RESPONSE     │
│  - iteration 0      │
│  - raw output       │
└────────┬────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────┐
│  ITERATION LOOP (max_iterations times)               │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │ ITERATION N                                    │  │
│  │                                                │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ CALL CRITIC LLM                         │   │  │
│  │  │ - Send current response                 │   │  │
│  │  │ - Send quality criteria                 │   │  │
│  │  │ - Get critique & scores                 │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ├──► FAILED ──► CIRCUIT OPEN?        │  │
│  │           │              - Wait cooldown       │  │
│  │           │              - Try HALF-OPEN       │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ PARSE & EVALUATE CRITIQUE               │   │  │
│  │  │ - Extract dimension scores              │   │  │
│  │  │ - Calculate overall score               │   │  │
│  │  │ - Identify issues                       │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ CHECK TERMINATION CONDITIONS            │   │  │
│  │  │                                         │   │  │
│  │  │ 1. Score >= target? ──────► COMPLETE    │   │  │
│  │  │ 2. Score >= perfect? ─────► COMPLETE    │   │  │
│  │  │ 3. Iteration >= max? ─────► COMPLETE    │   │  │
│  │  │    (with best iteration)                │   │  │
│  │  │ 4. No improvement? ───────► COMPLETE    │   │  │
│  │  │ 5. Diminishing returns? ──► COMPLETE    │   │  │
│  │  │ 6. Time budget exceeded? ─► COMPLETE    │   │  │
│  │  │                                         │   │  │
│  │  │ NONE MET ──► CONTINUE                   │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ PREPARE FEEDBACK CONTEXT                │   │  │
│  │  │ - Current response                      │   │  │
│  │  │ - Critique feedback                     │   │  │
│  │  │ - Improvement suggestions               │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ CALL COPILOT WITH FEEDBACK              │   │  │
│  │  │ (with retry & circuit breaker)          │   │  │
│  │  │ - Send question + context               │   │  │
│  │  │ - Get revised response                  │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ├──► FAILED ──► RETRY?               │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ STORE REVISION                          │   │  │
│  │  │ - iteration N                           │   │  │
│  │  │ - Compare with previous                 │   │  │
│  │  └────────┬────────────────────────────────┘   │  │
│  │           │                                    │  │
│  │           ▼                                    │  │
│  │  ┌─────────────────────────────────────────┐   │  │
│  │  │ CHECK FOR STAGNATION                    │   │  │
│  │  │ - Oscillation detection                 │   │  │
│  │  │ - Score regression                      │   │  │
│  │  │ - If detected ──► COMPLETE              │   │  │
│  │  └─────────────────────────────────────────┘   │  │
│  │                                                │  │
│  │  ◄─────────────────────────────────────────────┘  │
│  │  (LOOP TO NEXT ITERATION)                         │
│  └────────────────────────────────────────────────────┘
│                                                      │
└──────────────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────┐
│  COMPLETION HANDLER                                  │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │ DETERMINE FINAL OUTPUT                         │  │
│  │ - If quality_met: use current response         │  │
│  │ - If max_iter: use best iteration response     │  │
│  │ - If stagnation: use best iteration response   │  │
│  └────────────────────────────────────────────────┘  │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │ SAVE RESULTS                                   │  │
│  │ - Final response                               │  │
│  │ - All iterations                               │  │
│  │ - All critiques                                │  │
│  │ - Metrics & timing                             │  │
│  └────────────────────────────────────────────────┘  │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │ EMIT EVENTS                                    │  │
│  │ - workflow.completed                           │  │
│  │ - metrics.final_score                          │  │
│  │ - metrics.iteration_count                      │  │
│  └────────────────────────────────────────────────┘  │
│                                                      │
└──────────────────────────────────────────────────────┘
         │
         ▼
    ┌─────────┐
    │   END   │
    └─────────┘
```

---

## Summary

This workflow orchestration system provides:

1. **Robust State Management**: Clear state machine with 13 states and well-defined transitions
2. **Flexible Termination**: 8 different termination conditions for optimal stopping
3. **Resilient Error Handling**: Retry with exponential backoff, circuit breakers, and graceful degradation
4. **Concurrent Processing**: Rate limiting, semaphores, and queue management
5. **Full Observability**: Structured logging, metrics, distributed tracing, and health checks
6. **Configurable Behavior**: Presets for different optimization goals (speed, quality, resilience)

The system is designed to handle production workloads with proper resource management, failure isolation, and comprehensive monitoring.
