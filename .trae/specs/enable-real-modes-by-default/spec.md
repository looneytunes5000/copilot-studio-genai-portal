# Enable Real Copilot + Real Browser Critic by Default Spec

## Why
The app currently defaults to SIMULATED answers and SIMULATED critic. The user wants Real Copilot Studio API and Real Browser Critic (via VTC GenAI portal) to be the default modes, simplifying the UX by removing the confusing dual-mode toggles and the unused Azure OpenAI API critic option.

## What Changes
- Default `useRealCopilot` to `true` and `useRealCritic` to `true` with `criticMode: 'browser'` in App.tsx initial state.
- Remove the "Azure OpenAI API" critic mode radio option from ConfigPanel, leaving only "VTC GenAI Browser" as the critic option.
- Remove `useRealCopilot` and `useRealCritic` toggle switches from ConfigPanel since they are always-on by default.
- Remove the "Azure OpenAI API" code path (API key input, TODO comments) from ConfigPanel and FeedbackLoopEngine.
- Fix Playwright ESM resolution bug by ensuring the Vite plugin uses dynamic import (already applied, verify it persists).

## Impact
- Affected specs: Copilot + Critic mode defaults, Critic mode configuration UI
- Affected code: `App.tsx`, `ConfigPanel.tsx`, `FeedbackLoopEngine.ts`

## ADDED Requirements

### Requirement: Real Modes as Default
The system SHALL default to Real Copilot Studio API and Real Browser Critic (VTC GenAI via headless browser) without user having to toggle anything.

#### Scenario: Fresh load
- **WHEN** user opens the app for the first time
- **THEN** mode badges show "Copilot: REAL API" and "Critic: REAL BROWSER"
- **THEN** clicking Start Feedback Loop immediately uses real APIs

### Requirement: Simplified Critic Config
The Critic LLM configuration section SHALL only show the VTC GenAI Browser Auth Path field, removing the mode selection radio group and the Azure OpenAI API key field.

## MODIFIED Requirements

### Requirement: Initial Config State (App.tsx)
**Before**: `useRealCopilot: false, useRealCritic: false, criticMode: 'api'`
**After**: `useRealCopilot: true, useRealCritic: true, criticMode: 'browser'`

### Requirement: ConfigPanel UI
**Before**: Shows toggle switches for Copilot and Critic mode, plus radio group to choose Azure OpenAI API or VTC GenAI Browser
**After**: Hides toggle switches, removes Azure OpenAI API option, shows only the Browser Auth State Path input

### Requirement: FeedbackLoopEngine Critic Routing
**Before**: Three branches in `callCriticLLM` (browser, API with key, simulated fallback)
**After**: Single browser critic path when `criticMode === 'browser'`, simulated fallback only as error recovery

## REMOVED Requirements

### Requirement: Azure OpenAI API Critic Mode
**Reason**: User not using Azure OpenAI API for critic evaluation; browser-based VTC GenAI is the primary critic.
**Migration**: The `criticApiKey` field and Azure OpenAI code path removed from ConfigPanel and engine. The `criticMode` type is simplified (only `'browser'` remains, but type kept for future extensibility).
