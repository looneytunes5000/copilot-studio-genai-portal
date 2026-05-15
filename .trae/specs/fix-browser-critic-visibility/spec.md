# Fix Browser Critic Visibility Spec

## Why
The user enables "Use Real LLM for Evaluation" and selects "VTC GenAI Browser" mode, but sees no evidence the browser is working. This happens because: (1) browser critic errors are only logged to `console.error` and never surface in the app logs; (2) when `criticAuthPath` is empty, the browser critic is silently skipped with fallback to simulated; (3) the UI badge and logs say generic "REAL LLM" without indicating "BROWSER" mode; (4) there is no progress indication during the multi-second browser evaluation. The user cannot tell whether the browser is running, failed, or was never invoked.

## What Changes
- Add UI validation warning when browser mode is selected but `criticAuthPath` is empty
- Surface browser critic errors into app execution logs (via `onLog` callback)
- Add critic mode-specific badge: "REAL API" vs "REAL BROWSER" vs "SIMULATED"
- Add detailed startup and progress logs for browser critic (launching, navigating, submitting, parsing)
- Pass a logger callback through the engine so all errors/progress reach the UI

## Impact
- Affected code: `FeedbackLoopEngine.ts`, `PlaywrightBrowserCritic.ts`, `ConfigPanel.tsx`, `App.tsx`
- Affected tests: `FeedbackLoopEngine.critic.test.ts`

## ADDED Requirements

### Requirement: Browser Critic Error Visibility
The system SHALL surface all browser critic errors into the app's execution logs so the user knows when/why fallback occurred.

#### Scenario: Browser critic auth missing
- **WHEN** `criticMode === 'browser'` and `criticAuthPath` is empty
- **THEN** `callCriticLLM` logs `[BrowserCritic] Auth path not configured, falling back to simulated`

#### Scenario: Browser critic auth expired
- **WHEN** browser critic throws "auth state is missing or expired"
- **THEN** the error message appears in execution logs before fallback

#### Scenario: Browser critic chat interface not found
- **WHEN** browser critic throws "chat interface not detected"
- **THEN** the error message and screenshot path appear in execution logs

### Requirement: Config Validation UI
The system SHALL show a warning in ConfigPanel when browser mode is selected but the auth path is missing.

#### Scenario: Empty auth path with browser mode
- **WHEN** `useRealCritic === true` and `criticMode === 'browser'` and `criticAuthPath` is empty
- **THEN** ConfigPanel shows a yellow alert: "Browser auth state path is required. Set VITE_VTC_GENAI_AUTH_PATH in .env or enter a path above."

### Requirement: Mode-Specific UI Badges
The system SHALL display distinct badges for critic sub-modes so the user knows which backend is active.

#### Scenario: All critic mode combinations
- **WHEN** `useRealCritic === false` → badge shows "SIMULATED"
- **WHEN** `useRealCritic === true` and `criticMode === 'api'` → badge shows "REAL API"
- **WHEN** `useRealCritic === true` and `criticMode === 'browser'` → badge shows "REAL BROWSER"

### Requirement: Browser Critic Progress Logging
The system SHALL emit progress logs during browser evaluation so the user knows the headless browser is actively working.

#### Scenario: Browser evaluation in progress
- **WHEN** browser critic starts evaluating
- **THEN** logs appear: `[BrowserCritic] Launching browser...`, `[BrowserCritic] Navigating to genai.vtc.edu.hk...`, `[BrowserCritic] Submitting evaluation prompt...`, `[BrowserCritic] Waiting for response...`, `[BrowserCritic] Parsing response...`

## MODIFIED Requirements

### Requirement: Engine Logger Injection
The `FeedbackLoopEngine.executeFeedbackLoop` method SHALL accept an optional `onLog` callback that forwards to `callCriticLLM` and `PlaywrightBrowserCritic`.

#### Scenario: Logging during execution
- **WHEN** `executeFeedbackLoop` is called with `onLog`
- **THEN** all browser critic stages and errors are emitted through `onLog`

## REMOVED Requirements
None.
