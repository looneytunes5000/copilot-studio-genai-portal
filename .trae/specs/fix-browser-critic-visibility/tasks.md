# Tasks

- [x] Task 1: Add `onLog` callback to EngineConfig and FeedbackLoopEngine
  - [x] SubTask 1.1: Add `onLog?: (msg: string) => void` to `EngineConfig` interface
  - [x] SubTask 1.2: Pass `onLog` through to `callCriticLLM` and browser critic
  - [x] SubTask 1.3: Emit logs at each browser critic stage (launch, navigate, submit, wait, parse)
  - [x] SubTask 1.4: Emit logs on browser critic errors before fallback

- [x] Task 2: Fix silent fallback when auth path is missing
  - [x] SubTask 2.1: In `callCriticLLM`, when `criticMode === 'browser'` but no `criticAuthPath`, log explicit reason before falling back
  - [x] SubTask 2.2: Add missing-auth check in `PlaywrightBrowserCritic.evaluate` throwing clear error

- [x] Task 3: Update ConfigPanel with validation warning
  - [x] SubTask 3.1: Show yellow alert when browser mode selected + auth path empty
  - [x] SubTask 3.2: Show red alert when auth file does not exist at the provided path (optional enhancement)

- [x] Task 4: Update App UI badges and startup logs
  - [x] SubTask 4.1: Change critic badge to show "REAL API" / "REAL BROWSER" / "SIMULATED"
  - [x] SubTask 4.2: Update startup log to include mode: `[REAL CRITIC - BROWSER]: Using VTC GenAI portal`
  - [x] SubTask 4.3: Wire `engine.executeFeedbackLoop` to pass `addLog` as `onLog`

- [x] Task 5: Update unit tests
  - [x] SubTask 5.1: Add tests for `onLog` callback being called during browser evaluation
  - [x] SubTask 5.2: Add tests for missing auth path logging
  - [x] SubTask 5.3: Run full test suite and verify all pass

# Task Dependencies
- Task 2 depends on Task 1 (needs `onLog` to emit messages)
- Task 4 depends on Task 1 (needs `onLog` wired)
- Task 3 is independent UI work
- Task 5 depends on Tasks 1-4
