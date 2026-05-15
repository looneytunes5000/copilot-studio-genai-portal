# Fix Browser Critic Pipeline Spec

## Why
The browser critic evaluation flow (web UI → Vite server plugin → Playwright critic) fails with `net::ERR_ABORTED` on the `/api/evaluate-browser` endpoint, results don't appear in the UI after execution, and the backend feedback loop doesn't start by default when clicking "Start Feedback Loop" with real mode enabled.

## What Changes
- Fix `/api/evaluate-browser` SSE connection being aborted — ensure Vite middleware maintains connection until all SSE events are sent, handle errors gracefully
- Fix `criticAuthPath` from `.env` not being passed through properly in app config state
- Fix results UI not auto-switching after run completion — auto-switch to Results tab when results exist
- Make "Start Feedback Loop" the default action on click (remove need for users to navigate to Config first)

## Impact
- Affected specs: browser-critic-visibility (extended)
- Affected code: `vite-plugin-browser-critic.ts`, `FeedbackLoopEngine.ts`, `App.tsx`, `ConfigPanel.tsx`

## MODIFIED Requirements

### Requirement: Browser Critic API Endpoint
The `/api/evaluate-browser` Vite server middleware SHALL maintain a stable SSE connection from request start through Playwright evaluation completion. All `event: log`, `event: result`, and `event: error` events must be flushed before the connection closes.

#### Scenario: Successful browser critic evaluation
- **WHEN** a POST request with valid question/answer/authPath is sent to `/api/evaluate-browser`
- **THEN** the middleware plays PlaywrightBrowserCritic server-side, streams `log` events during evaluation, sends one `result` event with scores/feedback, sends `done` event, then closes connection
- **AND** the browser client receives the full SSE stream without `net::ERR_ABORTED`

#### Scenario: Playwright error or timeout
- **WHEN** Playwright fails (expired cookies, page not found, timeout, etc.)
- **THEN** the middleware sends an `event: error` with a clear message, closes connection gracefully
- **AND** the browser client does NOT abort — it reads the error event and displays it

### Requirement: Auth Path Propagation
The `VITE_VTC_GENAI_AUTH_PATH` env variable SHALL propagate from `.env` through the app's config state into the engine and finally to the server plugin. No silent fallback to missing path.

#### Scenario: Auth path loaded from .env
- **WHEN** `VITE_VTC_GENAI_AUTH_PATH` is set in `app/.env`
- **THEN** the Config Panel shows the path as the default value
- **AND** the engine passes it through to `/api/evaluate-browser` calls

### Requirement: Result Visibility After Run
The Results tab SHALL be auto-switched to after a feedback loop run completes with results. Results SHALL be displayed regardless of which tab is currently active.

#### Scenario: Run completes with results
- **WHEN** feedback loop finishes and results.length > 0
- **THEN** the UI automatically switches to the Results tab to show results
- **AND** the status spinner clears

### Requirement: Default Start Behavior
Clicking "Start Feedback Loop" SHALL immediately run the engine without requiring the user to first visit the Configuration tab. The backend flow (Copilot Studio + Critic) SHALL start automatically.

#### Scenario: User clicks Start with questions selected
- **WHEN** questions are selected and user clicks "Start Feedback Loop"
- **THEN** the engine runs immediately using whatever config is in state
- **AND** progress is shown on the main screen via status alert + progress bar
