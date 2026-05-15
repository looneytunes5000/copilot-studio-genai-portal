# Tasks

- [ ] Task 1: Extend EngineConfig type and update .env.example
  - [ ] SubTask 1.1: Add `criticMode?: 'api' | 'browser'` and `criticAuthPath?: string` to `EngineConfig` in `FeedbackLoopEngine.ts`
  - [ ] SubTask 1.2: Add `VITE_VTC_GENAI_AUTH_PATH` to `.env.example` with comment

- [ ] Task 2: Implement PlaywrightBrowserCritic
  - [ ] SubTask 2.1: Install `playwright` as a dev dependency in the app
  - [ ] SubTask 2.2: Create `app/src/engine/PlaywrightBrowserCritic.ts` with:
    - Constructor accepting auth state path
    - `evaluate(question: string, answer: string)` method
    - Launch browser, load auth state, navigate to `https://genai.vtc.edu.hk/`
    - Wait for chat interface (textarea or input) using Playwright selectors
    - Submit structured evaluation prompt
    - Wait for AI response to appear
    - Parse response text into `CriticResult` shape using regex/JSON extraction
    - Handle auth expiry: detect login page redirect, throw descriptive error
    - Handle chat timeout: throw descriptive error with screenshot path
    - Close browser context after each call
  - [ ] SubTask 2.3: Export `CriticResult` type matching existing `simulateCriticEvaluation` return shape

- [ ] Task 3: Wire BrowserCritic into FeedbackLoopEngine
  - [ ] SubTask 3.1: Import `PlaywrightBrowserCritic` into `FeedbackLoopEngine.ts`
  - [ ] SubTask 3.2: Update `callCriticLLM` to dispatch:
    - `criticMode === 'browser'` + auth path → instantiate `PlaywrightBrowserCritic` and call `evaluate`
    - `criticMode === 'api'` or default → existing Azure OpenAI logic (simulated fallback)
    - On any error → log error and fall back to `simulateCriticEvaluation`
  - [ ] SubTask 3.3: Ensure engine constructor is safe for reuse with Playwright

- [ ] Task 4: Update Configuration UI
  - [ ] SubTask 4.1: In `ConfigPanel.tsx`, when `useRealCritic` is true, show:
    - Radio group for "Critic Mode": Azure OpenAI API / VTC GenAI Browser
    - When Browser selected: Input for auth path (pre-filled from `VITE_VTC_GENAI_AUTH_PATH` or `config.criticAuthPath`)
    - Helper text with command to generate auth state
  - [ ] SubTask 4.2: Update App.tsx to pass `criticMode` and `criticAuthPath` defaults

- [ ] Task 5: Add tests
  - [ ] SubTask 5.1: Add unit test for PlaywrightBrowserCritic prompt formatting
  - [ ] SubTask 5.2: Add unit test for Engine dispatch logic (mocked critic)

# Task Dependencies
- Task 2 depends on Task 1 (config shape must be known)
- Task 3 depends on Task 2 (critic class must exist)
- Task 4 depends on Task 3 (engine must accept new config fields)
- Task 5 depends on Task 3 (test the integration)
