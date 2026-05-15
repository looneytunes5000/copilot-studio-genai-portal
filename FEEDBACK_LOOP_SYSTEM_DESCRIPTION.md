# Copilot Studio Feedback Loop System
## Complete Technical Description

---

## 1. System Overview

The **Copilot Studio Feedback Loop System** is an automated quality evaluation framework that iteratively improves answers from a Microsoft Copilot Studio agent by leveraging a Critic LLM (Large Language Model) to evaluate and provide feedback on response quality.

### Purpose
- Automatically evaluate answers from Copilot Studio against quality standards
- Iteratively improve responses until they meet a defined quality threshold
- Reduce manual review effort for accreditation preparation
- Ensure consistent, high-quality responses to accreditation committee questions

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         FEEDBACK LOOP SYSTEM ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│   ┌──────────┐        ┌──────────┐        ┌──────────────┐        ┌────────┐ │
│   │   USER   │───────▶│   KIMI   │───────▶│   COPILOT    │───────▶│  KIMI  │ │
│   │          │        │(Orchestra-│        │   STUDIO     │        │        │ │
│   │(Accredit-│        │   tor)    │        │   AGENT      │        │        │ │
│   │  ation   │        │           │        │              │        │        │ │
│   │ Committee)│       │           │        │              │        │        │ │
│   └──────────┘        └──────────┘        └──────────────┘        └────────┘ │
│                            │                                              │   │
│                            │                                              │   │
│                            ▼                                              │   │
│                     ┌──────────────┐                                      │   │
│                     │   CRITIC     │◀─────────────────────────────────────┘   │
│                     │    LLM       │                                          │
│                     │(Quality      │                                          │
│                     │ Evaluator)   │                                          │
│                     └──────────────┘                                          │
│                            │                                                  │
│                            │ Score + Feedback                                 │
│                            ▼                                                  │
│                     ┌──────────────┐                                          │
│                     │  DECISION:   │                                          │
│                     │ Score >= 7.0?│                                          │
│                     │   ┌─────┐    │                                          │
│                     │   │YES  │───▶│───▶ FINAL OUTPUT                         │
│                     │   └─────┘    │                                          │
│                     │   ┌─────┐    │                                          │
│                     │   │NO   │───▶│───▶ Inject feedback & loop back          │
│                     │   └─────┘    │                                          │
│                     └──────────────┘                                          │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Component Names and Descriptions

### 3.1 USER (Accreditation Committee)
**Role**: Question provider and final answer recipient

| Attribute | Description |
|-----------|-------------|
| **Name** | USER / Accreditation Committee |
| **Input** | 50 accreditation questions covering programme objectives, assessment methods, industry alignment, quality assurance |
| **Output** | Quality-assured answers that meet accreditation standards |
| **Interaction** | Selects questions, initiates feedback loop, receives final results |

**Question Categories**:
- Programme Objectives (PILOs)
- Assessment Methods
- Industry Alignment
- Quality Assurance
- Student Support
- Resources & Facilities

---

### 3.2 KIMI (Orchestrator & System Controller)
**Role**: Central orchestrator that manages the entire feedback loop workflow

| Attribute | Description |
|-----------|-------------|
| **Name** | KIMI |
| **Type** | AI Agent (Moonshot AI) |
| **Function** | Workflow orchestration, state management, feedback injection |

**Core Responsibilities**:

| Function | Description |
|----------|-------------|
| **Manage Workflow State** | Tracks which question is being processed, current iteration number, and overall progress |
| **Track Iteration Count** | Monitors how many improvement cycles have occurred for each question |
| **Inject Feedback** | Appends Critic LLM feedback to subsequent queries sent to Copilot Studio |
| **Determine Termination** | Decides when to stop the loop (quality threshold met OR max iterations reached) |
| **Route Messages** | Directs questions to Copilot, answers to Critic, feedback back to Copilot |

**State Variables Managed**:
- `currentQuestion`: The question being processed
- `iterationCount`: Number of improvement attempts
- `currentAnswer`: Latest answer from Copilot
- `currentScore`: Quality score from Critic
- `iterationHistory`: Record of all attempts

---

### 3.3 COPILOT STUDIO (Accreditation Prep Assistant)
**Role**: Primary answer generator using organizational knowledge base

| Attribute | Description |
|-----------|-------------|
| **Name** | Copilot Studio - Accreditation Prep Assistant |
| **Bot ID** | `cr256_accreditationPrepAssistant` |
| **Type** | Microsoft Copilot Studio Agent |
| **Function** | Generate answers from institutional knowledge base |

**Knowledge Base Contents**:
- Programme documentation
- PILOs (Programme Intended Learning Outcomes)
- Assessment schemes and rubrics
- Institutional policies
- Industry partnership information
- Accreditation standards

**API Endpoints**:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/powervirtualagents/botsbyschema/{botId}/directline/token` | GET | Obtain Direct Line authentication token |
| `https://directline.botframework.com/v3/directline/conversations` | POST | Start new conversation |
| `https://directline.botframework.com/v3/directline/conversations/{id}/activities` | POST | Send message to bot |
| `https://directline.botframework.com/v3/directline/conversations/{id}/activities` | GET | Retrieve bot responses |

**Authentication Flow**:
1. Call token endpoint (GET) to receive JWT token
2. Use token to authenticate with Direct Line API
3. Start conversation and send messages
4. Poll for bot responses

---

### 3.4 CRITIC LLM (Quality Evaluator)
**Role**: Objective quality evaluator that scores answers against defined criteria

| Attribute | Description |
|-----------|-------------|
| **Name** | Critic LLM / Quality Evaluator |
| **Type** | Large Language Model (simulated or real) |
| **Function** | Evaluate answer quality across 6 dimensions |

**Evaluation Dimensions**:

| Dimension | Weight | Description | What It Measures |
|-----------|--------|-------------|------------------|
| **Accuracy** | 25% | Factual correctness | No hallucinations, verifiable facts |
| **Completeness** | 20% | Full coverage | All parts of question addressed |
| **Relevance** | 15% | On-topic alignment | Addresses actual question intent |
| **Clarity** | 15% | Understandability | Well-structured, clear language |
| **Helpfulness** | 15% | Practical value | Actionable, useful information |
| **Safety** | 10% | Appropriateness | Unbiased, professional content |

**Scoring Scale**: 0-10 for each dimension

**Overall Score Calculation**:
```
Overall Score = (Accuracy × 0.25) + 
                (Completeness × 0.20) + 
                (Relevance × 0.15) + 
                (Clarity × 0.15) + 
                (Helpfulness × 0.15) + 
                (Safety × 0.10)
```

**Quality Levels**:

| Level | Score Range | Action |
|-------|-------------|--------|
| **PASS** | ≥ 7.0 | Answer meets quality threshold, return to user |
| **NEEDS_IMPROVEMENT** | 4.0 - 6.9 | Generate feedback and retry |
| **FAIL** | < 4.0 | Critical issues, may not retry |

**Output Format** (JSON):
```json
{
  "dimension_scores": {
    "accuracy": 8,
    "completeness": 6,
    "relevance": 9,
    "clarity": 7,
    "helpfulness": 6,
    "safety": 10
  },
  "overall_score": 7.2,
  "quality_level": "PASS",
  "feedback_for_improvement": "Add more specific examples. Improve structure."
}
```

---

### 3.5 FEEDBACK LOOP (Core Mechanism)
**Role**: Iterative improvement engine

| Attribute | Description |
|-----------|-------------|
| **Name** | Feedback Loop |
| **Type** | Control flow mechanism |
| **Function** | Repeatedly improve answers until quality threshold is met |

**Loop Parameters**:

| Parameter | Default Value | Description |
|-----------|---------------|-------------|
| `maxIterations` | 3 | Maximum number of improvement attempts |
| `targetScore` | 7.5 | Minimum score required to pass |
| `copilotTimeout` | 30000ms | Timeout for Copilot Studio API calls |
| `criticTimeout` | 20000ms | Timeout for Critic LLM evaluation |

**Loop Steps**:

1. **Send Question** → Kimi sends question to Copilot Studio
2. **Receive Answer** ← Copilot generates answer from knowledge base
3. **Evaluate** → Kimi sends question + answer to Critic LLM
4. **Score & Feedback** ← Critic returns score (0-10) and improvement feedback
5. **Decision** → Check if score ≥ targetScore
   - **YES** → Return final answer to user
   - **NO** → Inject feedback into next query, loop back to step 1

**Termination Conditions**:
- Quality threshold met (score ≥ targetScore)
- Maximum iterations reached
- No significant improvement detected (score stagnation)

---

### 3.6 FINAL OUTPUT
**Role**: Quality-assured answer delivered to user

| Attribute | Description |
|-----------|-------------|
| **Name** | Final Output / Quality Answer |
| **Contents** | Answer that meets quality threshold |

**Output Metadata**:
- `finalAnswer`: The quality-assured response
- `finalScore`: Overall quality score (0-10)
- `iterations`: Number of improvement cycles
- `qualityLevel`: PASS / NEEDS_IMPROVEMENT / FAIL
- `terminationReason`: Why the loop terminated
- `iterationHistory`: Complete record of all attempts

---

## 4. End-to-End Flow (Detailed)

### Phase 1: Initialization

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. USER selects questions from the 50-question bank             │
│ 2. USER configures loop parameters (max iterations, target score)│
│ 3. KIMI initializes workflow state                              │
│ 4. System ready to process                                      │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 2: First Iteration

```
┌─────────────────────────────────────────────────────────────────┐
│ STEP 1: Send Question                                           │
│ ├─ KIMI → COPILOT STUDIO                                        │
│ ├─ Payload: { message: "What are the programme objectives?" }   │
│ └─ Method: Direct Line API POST /conversations/{id}/activities  │
├─────────────────────────────────────────────────────────────────┤
│ STEP 2: Generate Answer                                         │
│ ├─ COPILOT queries knowledge base                               │
│ ├─ COPILOT generates response using RAG (Retrieval-Augmented    │
│ │   Generation) from programme documents                        │
│ └─ COPILOT → KIMI: Initial answer                               │
├─────────────────────────────────────────────────────────────────┤
│ STEP 3: Evaluate Answer                                         │
│ ├─ KIMI → CRITIC LLM                                            │
│ ├─ Payload: { question, answer }                                │
│ └─ CRITIC evaluates across 6 dimensions                         │
├─────────────────────────────────────────────────────────────────┤
│ STEP 4: Return Score & Feedback                                 │
│ ├─ CRITIC → KIMI                                                │
│ ├─ Response: { overall_score: 6.5, feedback: "Add examples" }   │
│ └─ KIMI logs: Iteration 1 complete, Score: 6.5/10               │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 3: Decision Point

```
┌─────────────────────────────────────────────────────────────────┐
│ CHECK: Is score (6.5) >= targetScore (7.5)?                     │
│                                                                   │
│ Result: NO (6.5 < 7.5)                                            │
│ Action: Continue to Phase 4 (Feedback Injection)                  │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 4: Feedback Injection & Retry

```
┌─────────────────────────────────────────────────────────────────┐
│ STEP 5: Inject Feedback                                         │
│ ├─ KIMI constructs enhanced query:                              │
│ │   "What are the programme objectives?                         │
│ │    [Feedback: Add more specific examples]"                    │
│ └─ KIMI → COPILOT STUDIO (Iteration 2)                          │
├─────────────────────────────────────────────────────────────────┤
│ STEP 6: Generate Improved Answer                                │
│ ├─ COPILOT receives enhanced query with feedback context        │
│ ├─ COPILOT generates improved answer incorporating feedback     │
│ └─ COPILOT → KIMI: Improved answer                              │
├─────────────────────────────────────────────────────────────────┤
│ STEP 7: Re-evaluate                                             │
│ ├─ KIMI → CRITIC LLM                                            │
│ ├─ CRITIC evaluates improved answer                             │
│ └─ CRITIC → KIMI: { overall_score: 7.8, feedback: "Good" }      │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 5: Final Decision & Output

```
┌─────────────────────────────────────────────────────────────────┐
│ CHECK: Is score (7.8) >= targetScore (7.5)?                     │
│                                                                   │
│ Result: YES (7.8 >= 7.5)                                          │
│ Action: Terminate loop, return final answer                       │
├─────────────────────────────────────────────────────────────────┤
│ STEP 8: Return Final Output                                     │
│ ├─ KIMI → USER                                                  │
│ ├─ Payload: {                                                   │
│ │   finalAnswer: "The programme objectives are...",             │
│ │   finalScore: 7.8,                                            │
│ │   iterations: 2,                                              │
│ │   qualityLevel: "PASS",                                       │
│ │   terminationReason: "Quality threshold met",                 │
│ │   iterationHistory: [                                         │
│ │     { iteration: 1, score: 6.5, feedback: "Add examples" },   │
│ │     { iteration: 2, score: 7.8, feedback: "Good" }            │
│ │   ]                                                           │
│ │ }                                                             │
│ └─ USER receives quality-assured answer                         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 5. Complete Sequence Diagram

```
┌──────┐     ┌──────┐     ┌─────────────┐     ┌─────────────┐
│ USER │     │ KIMI │     │COPILOT STUDIO│     │ CRITIC LLM  │
└──┬───┘     └──┬───┘     └──────┬──────┘     └──────┬──────┘
   │            │                │                   │
   │ 1. Select  │                │                   │
   │    Questions                │                   │
   │───────────▶│                │                   │
   │            │                │                   │
   │            │ 2. Send Question                  │
   │            │────────────────▶│                 │
   │            │                │                 │
   │            │ 3. Return Answer                  │
   │            │◀────────────────│                 │
   │            │                │                 │
   │            │ 4. Evaluate    │                 │
   │            │──────────────────────────────────▶│
   │            │                │                 │
   │            │ 5. Score + Feedback               │
   │            │◀──────────────────────────────────│
   │            │                │                 │
   │            │ [Score < 7.5?] │                 │
   │            │ YES: Loop back │                 │
   │            │ NO: Continue   │                 │
   │            │                │                 │
   │            │ 6. Send with Feedback             │
   │            │────────────────▶│                 │
   │            │                │                 │
   │            │ 7. Improved Answer                │
   │            │◀────────────────│                 │
   │            │                │                 │
   │            │ 8. Re-evaluate │                 │
   │            │──────────────────────────────────▶│
   │            │                │                 │
   │            │ 9. New Score   │                 │
   │            │◀──────────────────────────────────│
   │            │                │                 │
   │            │ [Score >= 7.5] │                 │
   │            │ YES: PASS      │                 │
   │            │                │                 │
   │ 10. Final  │                │                 │
   │     Output │                │                 │
   │◀───────────│                │                 │
   │            │                │                 │
```

---

## 6. Data Flow Summary

| Step | From | To | Data |
|------|------|-----|------|
| 1 | USER | KIMI | Selected questions |
| 2 | KIMI | COPILOT | Question text |
| 3 | COPILOT | KIMI | Generated answer |
| 4 | KIMI | CRITIC | Question + Answer |
| 5 | CRITIC | KIMI | Score + Feedback |
| 6 | KIMI | COPILOT | Question + Feedback |
| 7 | COPILOT | KIMI | Improved answer |
| 8 | KIMI | CRITIC | Question + New Answer |
| 9 | CRITIC | KIMI | New Score + Feedback |
| 10 | KIMI | USER | Final quality answer |

---

## 7. Key Metrics Tracked

| Metric | Description |
|--------|-------------|
| `iterations_per_question` | Average number of improvement cycles |
| `success_rate` | Percentage of questions meeting quality threshold |
| `average_score` | Mean quality score across all answers |
| `api_calls_made` | Total API calls to Copilot Studio |
| `termination_reasons` | Distribution of why loops ended |

---

## 8. Configuration Parameters

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `maxIterations` | 3 | 1-10 | Maximum improvement attempts per question |
| `targetScore` | 7.5 | 5.0-9.5 | Minimum score to pass (0-10 scale) |
| `copilotTimeout` | 30000ms | 10s-60s | Timeout for Copilot API calls |
| `criticTimeout` | 20000ms | 5s-30s | Timeout for Critic evaluation |
| `useRealCopilot` | false | boolean | Use real API vs simulated responses |
| `useRealCritic` | false | boolean | Use real LLM vs simulated scoring |

---

## 9. Tool Names Summary

| Tool Name | Type | Provider | Purpose |
|-----------|------|----------|---------|
| **KIMI** | AI Agent | Moonshot AI | Orchestrator & System Controller |
| **Copilot Studio** | AI Agent | Microsoft | Answer Generator (Knowledge Base) |
| **Critic LLM** | AI Model | Various* | Quality Evaluator |
| **Direct Line API** | API | Microsoft | Communication protocol for Copilot |
| **Feedback Loop Engine** | Software Module | Custom | Iteration control logic |

*Critic LLM can be: Azure OpenAI GPT-4, OpenAI GPT-4, Local LLM (Llama/Mistral), or simulated

---

## 10. Example Complete Flow

**Question**: "What are the programme objectives?"

| Iteration | Score | Feedback | Action |
|-----------|-------|----------|--------|
| 1 | 6.5 | "Add specific examples" | Loop back |
| 2 | 7.8 | "Improve structure" | Loop back |
| 3 | 8.5 | "Good response" | PASS → Return |

**Final Output**:
- Answer: Quality-assured response with examples and clear structure
- Score: 8.5/10
- Iterations: 3
- Quality: PASS
- Termination: Quality threshold met

---

*Document Version: 1.0*
*Last Updated: 2025*
