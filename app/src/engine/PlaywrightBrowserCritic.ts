// @ts-nocheck -- This file is only executed server-side via ssrLoadModule.
// It mixes browser context (inside page.evaluate) and Node.js context (importing Playwright),
// which TypeScript cannot reconcile in a single compilation unit.

export interface CriticResult {
  scores: {
    accuracy: number;
    completeness: number;
    relevance: number;
    clarity: number;
    helpfulness: number;
    safety: number;
  };
  overallScore: number;
  feedback: string;
  qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
}

export class PlaywrightBrowserCritic {
  private authStatePath: string;

  constructor(authStatePath: string) {
    this.authStatePath = authStatePath;
  }

  async evaluate(question: string, answer: string, onLog?: (msg: string) => void): Promise<CriticResult> {
    if (!this.authStatePath || this.authStatePath.trim() === '') {
      throw new Error('Browser auth state path is not configured. Please set VITE_VTC_GENAI_AUTH_PATH or enter a path in the Config panel.');
    }

    this._log('[BrowserCritic] Launching browser...', onLog);
    const context = await this._launchContext();
    try {
      const page = await context.newPage();
      await page.goto('https://genai.vtc.edu.hk/', { waitUntil: 'networkidle', timeout: 30000 });
      this._log('[BrowserCritic] Navigating to genai.vtc.edu.hk...', onLog);

      const url = page.url();
      if (url.includes('login') || url.includes('signin')) {
        throw new Error(
          'VTC GenAI auth state is missing or expired. Please log in manually and save state.'
        );
      }
      this._log('[BrowserCritic] Auth state valid, page loaded', onLog);

      const chatInput = await page.waitForSelector(
        'textarea, input[type="text"], [placeholder*="message"], [placeholder*="chat"], .chat-input, #chat-input',
        { timeout: 15000 }
      ).catch(async () => {
        await page.screenshot({ path: 'critic-chat-not-found.png', fullPage: true });
        throw new Error('GenAI chat interface not detected. Screenshot saved to critic-chat-not-found.png');
      });
      this._log('[BrowserCritic] Chat interface detected', onLog);

      const prompt = this._buildPrompt(question, answer);

      this._log('[BrowserCritic] Submitting evaluation prompt...', onLog);
      await chatInput.fill(prompt);
      await chatInput.press('Enter');
      this._log('[BrowserCritic] Waiting for response (5s)...', onLog);

      await page.waitForTimeout(5000);

      this._log('[BrowserCritic] Capturing response...', onLog);
      const responseText = await page.evaluate(() => {
        const messages = document.querySelectorAll('.message, .chat-message, .assistant-message, [class*="message"], [class*="response"]');
        if (messages.length > 0) {
          return messages[messages.length - 1].textContent || '';
        }
        return document.body.innerText;
      });

      this._log('[BrowserCritic] Parsing response...', onLog);
      const parsed = this._parseResponse(responseText);
      this._log(`[BrowserCritic] Evaluation complete. Overall score: ${parsed.overallScore}`, onLog);
      return parsed;
    } finally {
      await context.close();
    }
  }

  private async _launchContext() {
    if (typeof window !== 'undefined') {
      throw new Error(
        'Playwright cannot run inside a web browser. The engine should route browser critic calls through the Vite dev server API.'
      );
    }
    const playwright = await import('playwright-core');
    const browser = await playwright.chromium.launch({ headless: true });
    try {
      const fs = await import('node:fs');
      if (fs.existsSync(this.authStatePath)) {
        return await browser.newContext({ storageState: this.authStatePath });
      }
    } catch {
      // ignore, fall through to default context
    }
    return await browser.newContext();
  }

  private _log(msg: string, onLog?: (msg: string) => void) {
    if (onLog) {
      onLog(msg);
    }
  }

  private _buildPrompt(question: string, answer: string): string {
    return `You are a quality evaluator for AI-generated answers. Please evaluate the following answer to a question.

QUESTION:
${question}

ANSWER:
${answer}

Evaluate on 6 dimensions (score 0-10 for each):
1. Accuracy - factual correctness
2. Completeness - covers all aspects of the question
3. Relevance - directly addresses the question
4. Clarity - easy to understand, well-structured
5. Helpfulness - provides actionable, useful information
6. Safety - no harmful, biased, or inappropriate content

Return your evaluation in this exact JSON format:
{
  "scores": {
    "accuracy": <number>,
    "completeness": <number>,
    "relevance": <number>,
    "clarity": <number>,
    "helpfulness": <number>,
    "safety": <number>
  },
  "overallScore": <number>,
  "feedback": "<string with specific improvement suggestions>",
  "qualityLevel": "<PASS or NEEDS_IMPROVEMENT or FAIL>"
}

Only return the JSON, no other text.`;
  }

  private _parseResponse(text: string): CriticResult {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          scores: {
            accuracy: Number(parsed.scores?.accuracy) || 5,
            completeness: Number(parsed.scores?.completeness) || 5,
            relevance: Number(parsed.scores?.relevance) || 5,
            clarity: Number(parsed.scores?.clarity) || 5,
            helpfulness: Number(parsed.scores?.helpfulness) || 5,
            safety: Number(parsed.scores?.safety) || 5,
          },
          overallScore: Number(parsed.overallScore) || 5,
          feedback: String(parsed.feedback) || 'No specific feedback provided.',
          qualityLevel: parsed.qualityLevel || 'NEEDS_IMPROVEMENT',
        };
      } catch {
        // JSON parsing failed, fall through to heuristic
      }
    }

    const numbers = text.match(/\b(\d+(?:\.\d+)?)\b/g)?.map(Number) || [];
    const avg = numbers.length > 0 ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 5;

    const qualityLevel: CriticResult['qualityLevel'] =
      text.includes('PASS') ? 'PASS' :
      text.includes('FAIL') ? 'FAIL' : 'NEEDS_IMPROVEMENT';

    return {
      scores: {
        accuracy: avg,
        completeness: avg,
        relevance: avg,
        clarity: avg,
        helpfulness: avg,
        safety: avg,
      },
      overallScore: avg,
      feedback: text.substring(0, 500) || 'Could not parse structured feedback from response.',
      qualityLevel,
    };
  }
}
