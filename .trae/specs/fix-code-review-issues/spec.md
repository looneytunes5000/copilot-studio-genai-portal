# Fix Code Review Issues Spec

## Why
The recent code review identified multiple critical, high, and medium severity issues in the Copilot Studio Feedback Loop System. These include: hardcoded production API endpoints, massive fabricated demo data presented as real answers, type safety gaps, engine instance recreation bugs, emoji-laden logs, and missing test coverage. This spec defines the minimal, focused fixes needed to bring the codebase to production-ready quality.

## What Changes
- **CRITICAL**: Remove hardcoded Direct Line token endpoint from source code; move to environment variables
- **CRITICAL**: Replace 50-entry fabricated `responses` dictionary with a single clear demo-mode placeholder
- **CRITICAL**: Remove meta-commentary fallback response template
- **HIGH**: Fix `FeedbackLoopEngine` recreation on every render using `useMemo`
- **HIGH**: Replace `any` type in `ConfigPanelProps.onConfigChange` with `EngineConfig` type
- **HIGH**: Replace emoji characters in log messages with text indicators
- **HIGH**: Remove `console.error` from engine; pass errors to caller
- **HIGH**: Guard against division-by-zero in `ResultsPanel` statistics
- **MEDIUM**: Extract quality thresholds into a shared constants module
- **MEDIUM**: Add clear comment/warning about API key handling in `ConfigPanel`
- **MEDIUM**: Add minimal unit tests for `FeedbackLoopEngine` and `QualityEvaluator`
- **LOW**: Inline style objects for progress bars are acceptable for dynamic widths; no change needed
- **LOW**: Remove unused `AsyncIterator` import from Python integration

## Impact
- Affected files:
  - `app/src/engine/FeedbackLoopEngine.ts`
  - `app/src/App.tsx`
  - `app/src/components/ConfigPanel.tsx`
  - `app/src/components/ResultsPanel.tsx`
  - `app/src/data/questions.ts` (no changes needed)
  - `copilot_studio_integration.py`
  - `evaluation_system_implementation.py` (no changes needed)
  - New: `app/src/config/thresholds.ts`
  - New: test files
- Affected behavior: Demo mode answers will be clearly labeled as simulated; real API mode will require env vars

## ADDED Requirements

### Requirement: Environment-based API Configuration
The system SHALL read the Copilot Studio token endpoint URL from an environment variable rather than a hardcoded string.

#### Scenario: Developer runs in dev mode
- **WHEN** the application starts in development
- **THEN** it reads `VITE_COPILOT_TOKEN_URL` from `.env`
- **AND** the UI displays the configured endpoint (if any) without exposing it in compiled source

#### Scenario: Missing env var
- **WHEN** `useRealCopilot` is toggled on but `VITE_COPILOT_TOKEN_URL` is missing
- **THEN** the system shows an error state instructing the user to configure the environment variable

### Requirement: Demo-mode Placeholder Responses
The system SHALL replace fabricated demo responses with a single, clearly labeled placeholder message.

#### Scenario: Demo mode active
- **WHEN** `useRealCopilot` is false and a question is processed
- **THEN** the engine returns a response clearly marked as `[DEMO MODE] Simulated response`
- **AND** the response does not contain fabricated statistics, dates, or institutional details

### Requirement: Type Safety for Config Panel
The system SHALL use the existing `EngineConfig` interface for the `ConfigPanel` `onConfigChange` prop.

### Requirement: Engine Instance Stability
The system SHALL instantiate `FeedbackLoopEngine` once per config change using `useMemo`, not on every render.

### Requirement: Text-based Log Indicators
The system SHALL replace all emoji characters in execution logs with plain text labels (`[DEMO]`, `[REAL]`, `[OK]`, `[INFO]`, `[ERROR]`).

### Requirement: Safe Statistics Calculation
The system SHALL guard all percentage calculations in `ResultsPanel` against division by zero.

### Requirement: Shared Quality Thresholds
The system SHALL define PASS / NEEDS_IMPROVEMENT / FAIL thresholds in a single shared module imported by both the engine and the UI.

### Requirement: Basic Unit Tests
The system SHALL include at least minimal unit tests for `FeedbackLoopEngine` and `QualityEvaluator`.

## MODIFIED Requirements

### Requirement: Error Handling in Engine
**Current**: Engine logs errors via `console.error` and throws.
**Modified**: Engine throws structured errors to the caller; caller (`App.tsx`) logs via the existing `addLog` callback. No `console.error` inside the engine class.

## REMOVED Requirements

### Requirement: 50-entry fabricated response dictionary
**Reason**: Presents fake data as real answers to users.
**Migration**: Replace with single placeholder response; real answers come from Copilot Studio API.

### Requirement: Meta-commentary fallback template
**Reason**: Contains internal implementation notes that could leak to users.
**Migration**: Return clean demo label instead.
