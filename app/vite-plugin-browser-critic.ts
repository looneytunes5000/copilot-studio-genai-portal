import type { Plugin } from 'vite';
import fs from 'node:fs';

// @ts-nocheck -- This file is server-side only (Vite dev server middleware).
// page.evaluate() runs in browser context at runtime where document exists.
// TypeScript doesn't understand this cross-context execution.
// Playwright is loaded dynamically at runtime to avoid Windows ESM resolution bugs during vite build.

export function browserCriticPlugin(): Plugin {
  return {
    name: 'browser-critic-api',
    configureServer(server) {
      server.middlewares.use('/api/evaluate-browser', async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        console.log('[BrowserCriticAPI] POST /api/evaluate-browser received');

        let body = '';
        for await (const chunk of req) {
          body += chunk;
        }

        let params: { question: string; answer: string; authPath: string };
        try {
          params = JSON.parse(body);
        } catch {
          console.error('[BrowserCriticAPI] Invalid JSON body:', body);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
          return;
        }

        console.log('[BrowserCriticAPI] Params:', JSON.stringify(params, null, 2));

        let aborted = false;
        req.on('close', () => {
          console.log('[BrowserCriticAPI] Client disconnected early');
          aborted = true;
        });

        const send = (event: string, data: unknown) => {
          if (aborted) return;
          const line = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          res.write(line);
        };

        try {
          send('log', { msg: '[Server] Browser critic starting...' });

          const playwright = await import('playwright-core') as typeof import('playwright-core');
          const chromium = playwright.chromium;

          let context: import('playwright-core').BrowserContext;
          if (fs.existsSync(params.authPath)) {
            console.log('[BrowserCriticAPI] Loading auth state from:', params.authPath);
            const browser = await chromium.launch({ headless: true });
            context = await browser.newContext({ storageState: params.authPath });
          } else {
            console.log('[BrowserCriticAPI] Auth state file not found:', params.authPath);
            const browser = await chromium.launch({ headless: true });
            context = await browser.newContext();
          }

          try {
            send('log', { msg: '[BrowserCritic] Launching browser...' });
            const page = await context.newPage();
            await page.goto('https://genai.vtc.edu.hk/', { waitUntil: 'networkidle', timeout: 30000 });
            send('log', { msg: '[BrowserCritic] Navigating to genai.vtc.edu.hk...' });

            const url = page.url();
            if (url.includes('login') || url.includes('signin')) {
              throw new Error('VTC GenAI auth state is missing or expired. Please log in manually and save state.');
            }
            send('log', { msg: '[BrowserCritic] Auth state valid, page loaded' });

            const chatInput = await page.waitForSelector(
              'textarea, input[type="text"], [placeholder*="message"], [placeholder*="chat"], .chat-input, #chat-input',
              { timeout: 15000 }
            ).catch(async () => {
              await page.screenshot({ path: 'critic-chat-not-found.png', fullPage: true });
              throw new Error('GenAI chat interface not detected. Screenshot saved to critic-chat-not-found.png');
            });
            send('log', { msg: '[BrowserCritic] Chat interface detected' });

            const prompt = buildPrompt(params.question, params.answer);

            send('log', { msg: '[BrowserCritic] Submitting evaluation prompt...' });
            await chatInput.fill(prompt);
            await chatInput.press('Enter');
            send('log', { msg: '[BrowserCritic] Waiting for response (60s)...' });

            // Wait for the assistant's response to appear
            await page.waitForTimeout(5000);
            // Wait for typing to stop (network activity settles)
            await page.waitForLoadState('networkidle').catch(() => {});
            await page.waitForTimeout(10000);
            // Give it extra time for reasoning
            await page.waitForTimeout(15000);

            send('log', { msg: '[BrowserCritic] Capturing response...' });
            // Get the full page text, then extract the assistant's response
            const fullPageText = await page.evaluate(() => {
              return document.body.innerText;
            });

            // Extract the response: capture everything after the last timestamp
            // VTC GenAI shows: [prompt text] → [date/time stamp] → [assistant response] → [Copy][Regenerate]
            const lines = fullPageText.split('\n');
            // Find the last line that looks like a timestamp (e.g., "DD/MM/YY HH:MM:SS")
            const timestampRegex = /^\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}$/;
            let lastTimestampIndex = -1;
            for (let i = 0; i < lines.length; i++) {
              if (timestampRegex.test(lines[i].trim())) {
                lastTimestampIndex = i;
              }
            }

            let responseText: string;
            if (lastTimestampIndex >= 0) {
              // Take everything after the last timestamp
              responseText = lines.slice(lastTimestampIndex + 1).join('\n');
              // Remove trailing UI text ("Copy", "Regenerate", etc.)
              responseText = responseText.replace(/\bCopy\b/g, '')
                .replace(/\bRegenerate\b/g, '')
                .replace(/\bShare\b/g, '')
                .trim();
            } else {
              // Fallback: try to extract JSON from the page
              const jsonMatch = fullPageText.match(/[\s\n]*\{[\s\S]*"overallScore"[\s\S]*\}[\s\n]*/);
              responseText = jsonMatch ? jsonMatch[0] : fullPageText;
            }

            send('log', { msg: '[BrowserCritic] Parsing response...' });
            const parsed = parseResponse(responseText);
            send('log', { msg: `[BrowserCritic] Evaluation complete. Overall score: ${parsed.overallScore}` });

            if (!aborted) {
              send('result', parsed);
              send('done', {});
            }
          } finally {
            await context.close();
          }
        } catch (err) {
          console.error('[BrowserCriticAPI] Error:', err);
          send('error', { msg: err instanceof Error ? err.message : 'Unknown server error' });
        } finally {
          res.end();
          console.log('[BrowserCriticAPI] Connection closed');
        }
      });
    },
  };
}

function buildPrompt(question: string, answer: string): string {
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

Return your evaluation as a JSON object with these fields: "scores" (object with accuracy, completeness, relevance, clarity, helpfulness, safety), "overallScore" (number), "feedback" (string with specific improvement suggestions), and "qualityLevel" (one of PASS, NEEDS_IMPROVEMENT, or FAIL).

Only return the JSON, no other text.`;

Only return the JSON, no other text.`;
}

interface CriticResult {
  scores: { accuracy: number; completeness: number; relevance: number; clarity: number; helpfulness: number; safety: number };
  overallScore: number;
  feedback: string;
  qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
}

function parseResponse(text: string): CriticResult {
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
      // fall through
    }
  }

  const numbers = text.match(/\b(\d+(?:\.\d+)?)\b/g)?.map(Number) || [];
  const avg = numbers.length > 0 ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 5;

  return {
    scores: { accuracy: avg, completeness: avg, relevance: avg, clarity: avg, helpfulness: avg, safety: avg },
    overallScore: avg,
    feedback: text.substring(0, 500) || 'Could not parse structured feedback from response.',
    qualityLevel: text.includes('PASS') ? 'PASS' : text.includes('FAIL') ? 'FAIL' : 'NEEDS_IMPROVEMENT',
  };
}
