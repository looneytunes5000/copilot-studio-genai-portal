import { describe, it, expect } from 'vitest';
import { PlaywrightBrowserCritic } from './PlaywrightBrowserCritic';
import { FeedbackLoopEngine } from './FeedbackLoopEngine';

describe('PlaywrightBrowserCritic', () => {
  it('builds evaluation prompt with question and answer', () => {
    const critic = new PlaywrightBrowserCritic('/fake/auth.json');
    // @ts-expect-error private method access for testing
    const prompt = critic._buildPrompt('What is AI?', 'AI is artificial intelligence.');

    expect(prompt).toContain('What is AI?');
    expect(prompt).toContain('AI is artificial intelligence.');
    expect(prompt).toContain('Accuracy');
    expect(prompt).toContain('Completeness');
    expect(prompt).toContain('scores');
    expect(prompt).toContain('overallScore');
    expect(prompt).toContain('feedback');
    expect(prompt).toContain('qualityLevel');
  });

  it('parses valid JSON response correctly', () => {
    const critic = new PlaywrightBrowserCritic('/fake/auth.json');
    const response = JSON.stringify({
      scores: {
        accuracy: 8,
        completeness: 7,
        relevance: 9,
        clarity: 8,
        helpfulness: 7,
        safety: 9,
      },
      overallScore: 8.0,
      feedback: 'Good answer but could include more examples.',
      qualityLevel: 'PASS',
    });

    // @ts-expect-error private method access for testing
    const result = critic._parseResponse(response);

    expect(result.overallScore).toBe(8.0);
    expect(result.qualityLevel).toBe('PASS');
    expect(result.feedback).toBe('Good answer but could include more examples.');
    expect(result.scores.accuracy).toBe(8);
    expect(result.scores.safety).toBe(9);
  });

  it('parses JSON wrapped in markdown code blocks', () => {
    const critic = new PlaywrightBrowserCritic('/fake/auth.json');
    const response = '```json\n' + JSON.stringify({
      scores: { accuracy: 6, completeness: 6, relevance: 6, clarity: 6, helpfulness: 6, safety: 8 },
      overallScore: 6.3,
      feedback: 'Average.',
      qualityLevel: 'NEEDS_IMPROVEMENT',
    }) + '\n```';

    // @ts-expect-error private method access for testing
    const result = critic._parseResponse(response);

    expect(result.overallScore).toBe(6.3);
    expect(result.qualityLevel).toBe('NEEDS_IMPROVEMENT');
  });

  it('falls back to heuristic when JSON is missing', () => {
    const critic = new PlaywrightBrowserCritic('/fake/auth.json');
    const response = 'The answer is quite good overall. I would rate it around 7 out of 10. Safety is excellent. PASS.';

    // @ts-expect-error private method access for testing
    const result = critic._parseResponse(response);

    expect(result.overallScore).toBeGreaterThan(0);
    expect(result.qualityLevel).toBe('PASS');
    expect(result.feedback).toContain('The answer is quite good');
  });

  it('falls back to defaults when no numbers are found', () => {
    const critic = new PlaywrightBrowserCritic('/fake/auth.json');
    const response = 'This is just plain text with no scores or ratings.';

    // @ts-expect-error private method access for testing
    const result = critic._parseResponse(response);

    expect(result.overallScore).toBe(5);
    expect(result.qualityLevel).toBe('NEEDS_IMPROVEMENT');
    expect(result.scores.accuracy).toBe(5);
  });
});

describe('FeedbackLoopEngine - Browser Critic Dispatch', () => {
  it('uses simulated critic when useRealCritic is false', async () => {
    const engine = new FeedbackLoopEngine({
      maxIterations: 3,
      targetScore: 7.5,
      copilotTimeout: 30000,
      criticTimeout: 20000,
      useRealCopilot: false,
      useRealCritic: false,
    });

    // @ts-expect-error private method
    const result = await engine.callCriticLLM('question?', 'answer text');

    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(10);
    expect(result.feedback).not.toBe('Mocked browser critic');
  });

  it('falls back to simulated when criticMode is browser but auth path is missing', async () => {
    const engine = new FeedbackLoopEngine({
      maxIterations: 3,
      targetScore: 7.5,
      copilotTimeout: 30000,
      criticTimeout: 20000,
      useRealCopilot: false,
      useRealCritic: true,
      criticMode: 'browser',
    });

    // @ts-expect-error private method
    const result = await engine.callCriticLLM('question?', 'answer text');

    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(10);
  });

  it('onLog callback receives message when auth path missing in browser mode', async () => {
    const logs: string[] = [];
    const engine = new FeedbackLoopEngine({
      maxIterations: 3,
      targetScore: 7.5,
      copilotTimeout: 30000,
      criticTimeout: 20000,
      useRealCopilot: false,
      useRealCritic: true,
      criticMode: 'browser',
      onLog: (msg) => logs.push(msg),
    });

    // @ts-expect-error private method
    const result = await engine.callCriticLLM('question?', 'answer text', (msg) => logs.push(msg));

    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(10);
    expect(logs).toContain('[BrowserCritic] Auth path not configured, falling back to simulated');
  });

  it('onLog callback receives error when browser critic evaluation fails', async () => {
    const logs: string[] = [];
    const engine = new FeedbackLoopEngine({
      maxIterations: 3,
      targetScore: 7.5,
      copilotTimeout: 30000,
      criticTimeout: 20000,
      useRealCopilot: false,
      useRealCritic: true,
      criticMode: 'browser',
      criticAuthPath: '/nonexistent/path',
    });

    // @ts-expect-error private method
    const result = await engine.callCriticLLM('question?', 'answer text', (msg) => logs.push(msg));

    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(10);
    const errorLog = logs.find(l => l.startsWith('[BrowserCritic] Evaluation failed:'));
    expect(errorLog).toBeDefined();
  });
});
