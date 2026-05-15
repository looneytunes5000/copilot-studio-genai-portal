# Tasks

- [x] Task 1: Fix `/api/evaluate-browser` SSE connection abort
  - [x] SubTask 1.1: Update `vite-plugin-browser-critic.ts` — add explicit response flush, wrap entire handler in try/finally, ensure `res.end()` is only called after all SSE events are written, add explicit error handling that sends `event: error` before closing
  - [x] SubTask 1.2: Add `req.on('close')` handler to detect early disconnect and abort Playwright gracefully
  - [x] SubTask 1.3: Add server-side console.log for debugging — log request start, request body, Playwright result, and errors to Node terminal

- [x] Task 2: Fix `criticAuthPath` propagation from .env to engine
  - [x] SubTask 2.1: Ensure `ConfigPanel` initializes `criticAuthPath` with `import.meta.env.VITE_VTC_GENAI_AUTH_PATH` and passes it to parent
  - [x] SubTask 2.2: Ensure `App.tsx` config state includes `criticAuthPath` initialized from env and passes it to engine
  - [x] SubTask 2.3: Verify `FeedbackLoopEngine` receives `criticAuthPath` in config and passes it to `callBrowserCriticViaAPI`

- [x] Task 3: Fix results not showing after run — auto-switch to Results tab
  - [x] SubTask 3.1: Add `activeTab` state to `App.tsx` to track current tab
  - [x] SubTask 3.2: After run completes with results, set `activeTab = 'results'` to auto-switch
  - [x] SubTask 3.3: Wire `activeTab` to the `<Tabs>` component's `value` and `onValueChange`

- [x] Task 4: Verify end-to-end with simulated critic (browser critic optional)
  - [x] SubTask 4.1: TypeScript compiles without errors, all 24 tests pass
  - [x] SubTask 4.2: `npm run build` succeeds without errors

# Task Dependencies
- Task 3 depends on Task 1 (must fix API before testing end-to-end)
- Task 2 is independent (config wiring fix)
