# Spec: Remove "[DEMO MODE]" Confusion from Simulated Answers

## Context
Users enabling "Use Real LLM for Evaluation" with "VTC GenAI Browser" mode still see `[DEMO MODE]` in execution logs and answer text. This happens because `[DEMO MODE]` refers to the **simulated Copilot Studio answers**, NOT the browser critic evaluation. The terminology is confusing - users think the entire system is in demo mode when only the answer generation is simulated.

## Problem Statement
- `FeedbackLoopEngine.ts:369` returns `'[DEMO MODE] This is a simulated response...'` as simulated answer text
- `App.tsx:60` logs `[DEMO MODE]: Using simulated Copilot responses` 
- The phrase "DEMO" implies the entire system is fake, which is misleading when the critic evaluation is actually real (via browser or API)

## Requirements

### 1. RENAME SIMULATED ANSWER LABELS
- **Current:** `[DEMO MODE] This is a simulated response. In production, the Copilot Studio knowledge base would provide the real answer.`
- **New:** `[SIMULATED ANSWER] This would come from Copilot Studio in production. Enable "Use Real Copilot Studio API" to fetch real answers.`
- **Affected File:** `FeedbackLoopEngine.ts` line 369, `generateSimulatedResponse()` method
- **Acceptance Criteria:** All simulated answers show `[SIMULATED ANSWER]` prefix instead of `[DEMO MODE]`

### 2. UPDATE LOG MESSAGES TO BE MORE SPECIFIC
- **Current:** `[DEMO MODE]: Using simulated Copilot responses`
- **New:** `[ANSWERS SIMULATED]: Using placeholder text instead of Copilot Studio API`
- **Affected File:** `App.tsx` line 60
- **Acceptance Criteria:** Log message clearly indicates that only the *answers* are simulated, not the entire system

### 3. UPDATE CONFIG PANEL WARNING TEXT
- **Current:** `<strong>Demo Mode:</strong> Using simulated responses based on question keywords. No actual API calls are made to Copilot Studio.`
- **New:** `<strong>Simulated Answers:</strong> The Copilot Studio answers are simulated. Only the critic evaluation is real (browser/API). Enable "Use Real Copilot Studio API" to fetch real answers.`
- **Affected File:** `ConfigPanel.tsx` line 73
- **Acceptance Criteria:** Warning text clarifies the distinction between simulated answers and real critic evaluation

### 4. UPDATE TEST EXPECTATIONS
- **Current:** Test expects `'[DEMO MODE]'` in simulated response content
- **New:** Test should expect `'[SIMULATED ANSWER]'` instead
- **Affected File:** `FeedbackLoopEngine.test.ts` line 18
- **Acceptance Criteria:** Test passes with new label text

## Scope
- 1 Requirement Modified: Answer/label terminology to distinguish simulated answers from real critic
- 0 Requirements Removed
- Files Modified: `FeedbackLoopEngine.ts`, `App.tsx`, `ConfigPanel.tsx`, `FeedbackLoopEngine.test.ts`

## Acceptance Criteria Summary
1. All instances of `[DEMO MODE]` replaced with `[SIMULATED ANSWER]` or similar clear labeling
2. Log messages distinguish between "simulated answers" and "simulated critic"
3. Config panel warning specifically states simulated answers vs real critic
4. All existing tests pass with updated expectations
5. UI clearly shows "SIMULATED" for answers while showing "REAL BROWSER" or "REAL API" for critic
