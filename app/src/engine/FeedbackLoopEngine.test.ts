import { describe, it, expect } from 'vitest';
import { FeedbackLoopEngine, type EngineConfig } from './FeedbackLoopEngine';

const demoConfig: EngineConfig = {
  maxIterations: 3,
  targetScore: 7.5,
  copilotTimeout: 30000,
  criticTimeout: 20000,
  useRealCopilot: false,
  useRealCritic: false,
};

describe('FeedbackLoopEngine', () => {
  it('generateSimulatedResponse returns demo placeholder', () => {
    const engine = new FeedbackLoopEngine(demoConfig);
    // @ts-expect-error private method
    const result = engine.generateSimulatedResponse('any question');
    expect(result).toContain('[SIMULATED ANSWER]');
    expect(result).toContain('Copilot Studio');
  });

  it('simulateCriticEvaluation returns scores within 0-10 range', async () => {
    const engine = new FeedbackLoopEngine(demoConfig);
    // @ts-expect-error private method
    const result = await engine.simulateCriticEvaluation('short');
    expect(result.scores.accuracy).toBeGreaterThanOrEqual(0);
    expect(result.scores.accuracy).toBeLessThanOrEqual(10);
    expect(result.scores.completeness).toBeGreaterThanOrEqual(0);
    expect(result.scores.completeness).toBeLessThanOrEqual(10);
    expect(result.scores.safety).toBeGreaterThanOrEqual(0);
    expect(result.scores.safety).toBeLessThanOrEqual(10);
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(10);
  });

  it('simulateCriticEvaluation gives higher completeness when examples are present', async () => {
    const engine = new FeedbackLoopEngine(demoConfig);
    // @ts-expect-error private method
    const withoutExample = await engine.simulateCriticEvaluation('This is a basic answer without any examples.');
    // @ts-expect-error private method
    const withExample = await engine.simulateCriticEvaluation('This answer includes an example, e.g., a sample workflow.');
    expect(withExample.scores.completeness).toBeGreaterThanOrEqual(withoutExample.scores.completeness);
  });

  it('simulateCriticEvaluation marks short answers as NEEDS_IMPROVEMENT or FAIL', async () => {
    const engine = new FeedbackLoopEngine(demoConfig);
    // @ts-expect-error private method
    const result = await engine.simulateCriticEvaluation('Short');
    expect(['NEEDS_IMPROVEMENT', 'FAIL']).toContain(result.qualityLevel);
  });

  it('simulateCriticEvaluation marks long structured answers as PASS', async () => {
    const engine = new FeedbackLoopEngine(demoConfig);
    const longAnswer =
      '1. First point with specific details about the programme, including statistics and data from the 2023 industry survey.\n' +
      '2. Second point with an example, e.g., a case study from a partner institution that demonstrates the practical application.\n' +
      '3. Third point with actionable recommendations and clear structure, outlining specific steps students should follow.\n' +
      '4. Fourth point with additional context, references to regulations, and safety considerations that must be observed.\n' +
      '5. Fifth point explaining the rationale behind the curriculum design decisions and how they align with industry standards.\n' +
      'This answer is quite long and has multiple sections to ensure it scores well on completeness, clarity, and helpfulness. ' +
      'The detailed breakdown covers all aspects of the original question with specific examples, measurable outcomes, and practical guidance.';
    // @ts-expect-error private method
    const result = await engine.simulateCriticEvaluation(longAnswer);
    expect(result.qualityLevel).toBe('PASS');
  });
});
