# Tasks

- [x] Task 1: Update default config in App.tsx
  - [x] Change `useRealCopilot: false` → `true`
  - [x] Change `useRealCritic: false` → `true`
  - [x] Change `criticMode: 'api'` → `'browser'`
  - [x] Update log messages to remove `[SIMULATED]` labels

- [x] Task 2: Simplify ConfigPanel UI
  - [x] Remove Copilot Studio toggle switch (keep the env warning/alert section)
  - [x] Remove Critic mode toggle switch
  - [x] Remove radio group for Azure OpenAI API vs VTC GenAI Browser
  - [x] Remove Azure OpenAI API key input field
  - [x] Keep only the Browser Auth State Path input for VTC GenAI
  - [x] Remove the "Simulated Critic" alert

- [x] Task 3: Clean up FeedbackLoopEngine critic routing
  - [x] Remove the `useRealCritic` check branch (always use critic now)
  - [x] Remove the `criticApiKey` API-based critic code path
  - [x] Keep browser critic as primary, simulated as error-recovery fallback only
  - [x] Remove `criticApiKey` from `EngineConfig` interface

- [x] Task 4: Update mode badges and labels
  - [x] Remove mode toggle implications from App.tsx badges (always show REAL API / REAL BROWSER)
  - [x] Update the "The Critic LLM" info card text to reflect real critic as default

- [x] Task 5: Update tests and verify build
  - [x] Update test configs to keep `useRealCopilot: false` for tests (tests should still use simulated answers)
  - [x] Run `npm test` to verify all tests pass
  - [x] Run `npm run build` to verify build passes
  - [x] Verify Playwright ESM resolution fix persists

# Task Dependencies
- Task 2 depends on Task 1 (ConfigPanel uses config state defined in App.tsx)
- Task 3 is independent of Task 1 and 2
- Task 4 depends on Task 1 and 2
- Task 5 depends on all previous tasks
