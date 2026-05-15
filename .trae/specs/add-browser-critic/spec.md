# Browser-based Critic Integration (genai.vtc.edu.hk) Spec

## Why
The current simulated critic in the Feedback Loop System produces rule-based scores that are not grounded in real LLM judgment. The user wants to use VTC's institutional GenAI portal (`https://genai.vtc.edu.hk/`) as the critic evaluator by automating a browser to submit evaluation prompts and scrape responses. This requires a saved-authentication approach since the portal is behind Azure AD SSO.

## What Changes
- **NEW**: Add `PlaywrightBrowserCritic` class that automates interaction with `genai.vtc.edu.hk`
- **NEW**: Add `VITE_VTC_GENAI_AUTH_PATH` environment variable pointing to saved browser auth state
- **NEW**: Add Critic configuration UI controls for auth path and mode selection
- **MODIFIED**: `FeedbackLoopEngine.callCriticLLM` will delegate to the browser-based critic when `useRealCritic=true` and `criticMode='browser'`
- **MODIFIED**: `EngineConfig` type extended with `criticMode?: 'api' | 'browser'` and `criticAuthPath?: string`
- **NO BREAKING CHANGES**: Simulated critic remains the default; real critic is opt-in via config toggle

## Impact
- Affected files:
  - `app/src/engine/FeedbackLoopEngine.ts` (extend config, wire critic call)
  - `app/src/engine/PlaywrightBrowserCritic.ts` (new browser automation module)
  - `app/src/components/ConfigPanel.tsx` (new critic mode selector, auth path input)
  - `app/src/App.tsx` (pass new config fields)
  - `app/src/config/thresholds.ts` (no change)
  - `.env.example` (new `VITE_VTC_GENAI_AUTH_PATH`)
- Affected behavior: When enabled, each evaluation opens a headless browser, loads saved auth, navigates to the GenAI chat, submits the evaluation prompt, and parses the response.

## ADDED Requirements

### Requirement: Browser-based Critic Module
The system SHALL provide a `PlaywrightBrowserCritic` class that evaluates answer quality by interacting with `https://genai.vtc.edu.hk/` via browser automation.

#### Scenario: Successful evaluation with saved auth
- **WHEN** `useRealCritic` is true, `criticMode` is `'browser'`, and `criticAuthPath` points to a valid saved auth state file
- **THEN** the critic launches a headless browser, loads the auth state, navigates to the GenAI portal, waits for the chat interface to load, submits a structured evaluation prompt containing the question and answer, waits for the AI response, and parses it into scores and feedback
- **AND** the parsed result conforms to the existing `CriticResult` shape (`scores`, `overallScore`, `feedback`, `qualityLevel`)

#### Scenario: Auth state missing or expired
- **WHEN** the auth state file is missing, invalid, or expired (portal redirects to login page)
- **THEN** the critic throws a clear error: `VTC GenAI auth state is missing or expired. Please log in manually and save state with: agent-browser --session-name vtc open https://genai.vtc.edu.hk/ ... agent-browser state save <path>`
- **AND** the engine falls back to simulated critic after logging the error

#### Scenario: Chat interface not found after navigation
- **WHEN** the portal loads but the expected chat input/textarea is not detected within a timeout
- **THEN** the critic takes a screenshot for debugging and throws `GenAI chat interface not detected. The page structure may have changed.`

### Requirement: Extended EngineConfig Type
The system SHALL extend `EngineConfig` to support browser critic configuration without breaking existing configs.

- `criticMode?: 'api' | 'browser'` — defaults to `'api'` when omitted, `'browser'` enables Playwright path
- `criticAuthPath?: string` — absolute or relative path to the saved browser auth state JSON file

### Requirement: Configuration UI Updates
The system SHALL update the Configuration panel to let users select critic mode and provide the auth path.

#### Scenario: User selects browser critic
- **WHEN** the user toggles "Use Real LLM for Evaluation" on
- **THEN** a dropdown or radio group appears to choose between "Azure OpenAI API" and "VTC GenAI Browser"
- **AND** when "VTC GenAI Browser" is selected, a file path input appears for the auth state path, with a helper text explaining how to generate it

#### Scenario: Auth path from env var
- **WHEN** `VITE_VTC_GENAI_AUTH_PATH` is set in `.env`
- **THEN** the Config panel pre-fills the auth path input with that value

## MODIFIED Requirements

### Requirement: FeedbackLoopEngine Critic Dispatch
**Current**: `callCriticLLM` checks `useRealCritic && criticApiKey`, then falls back to `simulateCriticEvaluation`.
**Modified**: `callCriticLLM` shall dispatch based on `criticMode`:
- `criticMode === 'browser'` and `criticAuthPath` present → use `PlaywrightBrowserCritic`
- `criticMode === 'api'` or default → use existing Azure OpenAI path (or simulated fallback)
- All paths still fall back to `simulateCriticEvaluation` on error to keep the loop resilient.

## REMOVED Requirements

None.
