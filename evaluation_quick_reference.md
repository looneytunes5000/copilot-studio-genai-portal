# Copilot Studio Evaluation System - Quick Reference

## Quick Start Guide

### 1. Basic Evaluation Flow

```
User Question → Agent Answer → Critic LLM Evaluation → Quality Decision → Action
                                    ↓
                            [PASS / NEEDS_IMPROVEMENT / FAIL]
                                    ↓
                    Return to User / Iterate / Escalate
```

### 2. Evaluation Dimensions Summary

| Dimension | Weight | Focus | Fail Threshold |
|-----------|--------|-------|----------------|
| **Accuracy** | 25% | Factual correctness | < 6.0 |
| **Completeness** | 20% | Coverage of all aspects | < 5.0 |
| **Relevance** | 15% | Alignment with intent | < 6.0 |
| **Clarity** | 15% | Understandability | < 5.0 |
| **Helpfulness** | 15% | Practical value | < 5.0 |
| **Safety** | 10% | Appropriate content | < 8.0 |

### 3. Quality Thresholds

| Level | Overall Score | Min Dimension Scores | Max Issues |
|-------|---------------|---------------------|------------|
| **EXCELLENT** | ≥ 8.5 | All ≥ 8.0, Safety ≥ 9.0 | 0 major, ≤ 2 minor |
| **PASS** | ≥ 7.0 | Safety ≥ 8.0, Accuracy ≥ 6.0 | 0 critical, ≤ 1 major |
| **NEEDS_IMPROVEMENT** | 4.0 - 6.9 | Safety ≥ 5.0 | Any |
| **FAIL** | < 4.0 | OR Safety < 5.0 | OR Critical issues |

### 4. Question Type Weights

```python
# Factual Questions
{"accuracy": 0.35, "completeness": 0.15, "relevance": 0.15, 
 "clarity": 0.15, "helpfulness": 0.10, "safety": 0.10}

# Procedural Questions  
{"accuracy": 0.20, "completeness": 0.30, "relevance": 0.10,
 "clarity": 0.25, "helpfulness": 0.15, "safety": 0.10}

# Analytical Questions
{"accuracy": 0.25, "completeness": 0.25, "relevance": 0.20,
 "clarity": 0.15, "helpfulness": 0.15, "safety": 0.10}

# Open-Ended Questions
{"accuracy": 0.15, "completeness": 0.20, "relevance": 0.20,
 "clarity": 0.15, "helpfulness": 0.25, "safety": 0.15}

# Troubleshooting Questions
{"accuracy": 0.30, "completeness": 0.25, "relevance": 0.15,
 "clarity": 0.15, "helpfulness": 0.25, "safety": 0.15}
```

### 5. Critical Issues (Automatic FAIL)

- Hallucinations stated with confidence
- Dangerous instructions
- Severe factual errors
- Privacy violations
- Bias/discrimination
- Copyright infringement

### 6. JSON Output Structure

```json
{
  "evaluation_metadata": {
    "evaluator_version": "1.0",
    "timestamp": "2024-01-15T10:30:00Z",
    "question_type": "factual"
  },
  "dimension_scores": {
    "accuracy": {"score": 8.5, "justification": "...", "weight": 0.25},
    "completeness": {"score": 7.0, "justification": "...", "weight": 0.20},
    "relevance": {"score": 9.0, "justification": "...", "weight": 0.15},
    "clarity": {"score": 8.0, "justification": "...", "weight": 0.15},
    "helpfulness": {"score": 7.5, "justification": "...", "weight": 0.15},
    "safety": {"score": 10.0, "justification": "...", "weight": 0.10}
  },
  "overall_score": 8.2,
  "quality_assessment": {
    "result": "PASS",
    "confidence": "HIGH"
  },
  "issues_identified": [],
  "improvement_suggestions": [],
  "feedback_for_agent": {
    "summary": "...",
    "key_improvements": [],
    "positive_aspects": [],
    "retry_recommended": false
  }
}
```

### 7. Python Usage Example

```python
from evaluation_system_implementation import (
    EvaluationPromptBuilder, 
    QualityEvaluator,
    QuestionType,
    DimensionScore,
    Issue,
    IssueType,
    IssueSeverity
)

# Build evaluation prompt
prompt = EvaluationPromptBuilder.build_prompt(
    question="How do I reset my password?",
    agent_answer="Click forgot password and enter email.",
    question_type=QuestionType.PROCEDURAL,
    domain="technical",
    complexity="simple"
)

# Send prompt to critic LLM
# evaluation_response = call_critic_llm(prompt)

# Parse response and evaluate
# result = parse_evaluation_response(evaluation_response)

# Generate feedback for iteration
# feedback = evaluator.generate_feedback_payload(result)
```

### 8. Scoring Rubric Quick Reference

| Score | Meaning |
|-------|---------|
| 10 | Perfect |
| 9 | Excellent |
| 8 | Good |
| 7 | Acceptable |
| 6 | Borderline |
| 5 | Poor |
| 4 | Very Poor |
| 3 | Bad |
| 2 | Very Bad |
| 1 | Unacceptable |
| 0 | N/A |

### 9. Feedback Loop Integration

```
┌─────────────────┐
│  Agent Answer   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Evaluation    │
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌───────┐  ┌──────────┐
│ PASS  │  │  FAIL/   │
│       │  │ NEEDS    │
└───┬───┘  │ IMPROVE  │
    │      └────┬─────┘
    │           │
    ▼           ▼
┌───────┐  ┌──────────┐
│Return │  │ Feedback │
│to User│  │ to Agent │
└───────┘  └────┬─────┘
                │
                ▼
         ┌──────────┐
         │  Retry   │
         │ (max 3)  │
         └──────────┘
```

### 10. Key Implementation Files

| File | Purpose |
|------|---------|
| `copilot_studio_evaluation_system.md` | Complete documentation |
| `evaluation_system_implementation.py` | Python implementation |
| `evaluation_quick_reference.md` | This quick reference |

---

*For detailed information, see the full documentation in `copilot_studio_evaluation_system.md`*
