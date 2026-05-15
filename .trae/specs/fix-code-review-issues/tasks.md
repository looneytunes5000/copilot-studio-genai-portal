# Tasks

- [x] Task 1: Remove hardcoded API endpoint and add env var support
  - [x] SubTask 1.1: Add `VITE_COPILOT_TOKEN_URL` to `.env.example`
  - [x] SubTask 1.2: Update `FeedbackLoopEngine.ts` to read endpoint from `import.meta.env.VITE_COPILOT_TOKEN_URL`
  - [x] SubTask 1.3: Update `ConfigPanel.tsx` to display endpoint from env var instead of hardcoded string
  - [x] SubTask 1.4: Add fallback error UI when env var is missing but real mode is enabled

- [x] Task 2: Replace fabricated demo responses with placeholder
  - [x] SubTask 2.1: Remove the 50-entry `responses` dictionary from `FeedbackLoopEngine.ts`
  - [x] SubTask 2.2: Replace `generateSimulatedResponse` with a single placeholder: `[DEMO MODE] This is a simulated response. In production, the Copilot Studio knowledge base would provide the real answer.`
  - [x] SubTask 2.3: Replace meta-commentary fallback string with the same placeholder

- [x] Task 3: Fix engine instance recreation bug
  - [x] SubTask 3.1: Wrap `new FeedbackLoopEngine(config)` in `useMemo` in `App.tsx`
  - [x] SubTask 3.2: Ensure `FeedbackLoopEngine` constructor is safe for reuse

- [x] Task 4: Improve type safety and code quality
  - [x] SubTask 4.1: Change `onConfigChange: (config: any)` to `onConfigChange: (config: EngineConfig)` in `ConfigPanel.tsx`
  - [x] SubTask 4.2: Remove `console.error` from `FeedbackLoopEngine.ts`; throw structured error instead
  - [x] SubTask 4.3: Update `App.tsx` catch block to log engine errors via `addLog`
  - [x] SubTask 4.4: Guard `passCount/results.length*100` against division by zero in `ResultsPanel.tsx`
  - [x] SubTask 4.5: Replace emoji log strings in `App.tsx` with text labels (`[DEMO]`, `[REAL]`, `[OK]`, `[INFO]`, `[ERROR]`)

- [x] Task 5: Extract shared quality thresholds
  - [x] SubTask 5.1: Create `app/src/config/thresholds.ts` with PASS (7.0), NEEDS_IMPROVEMENT (4.0), FAIL (<4.0) and safety minimum (5.0)
  - [x] SubTask 5.2: Import thresholds in `FeedbackLoopEngine.ts` and replace hardcoded values
  - [x] SubTask 5.3: Import thresholds in `App.tsx` info cards and `ConfigPanel.tsx` reference card

- [x] Task 6: Add minimal unit tests
  - [x] SubTask 6.1: Install testing dependencies (Vitest + React Testing Library if needed)
  - [x] SubTask 6.2: Write test for `FeedbackLoopEngine.simulateCriticEvaluation` scoring logic
  - [x] SubTask 6.3: Write test for `QualityEvaluator.calculate_overall_score` and `determine_quality_level`

- [x] Task 7: Clean up Python integration
  - [x] SubTask 7.1: Remove unused `AsyncIterator` import from `copilot_studio_integration.py`

# Task Dependencies
- Task 4 depends on Task 3 (engine stability should be fixed before refining error handling)
- Task 5 can run in parallel with Tasks 1-4
- Task 6 depends on Task 5 (tests should verify shared threshold constants)
- Task 7 is independent
