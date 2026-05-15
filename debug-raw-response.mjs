import { chromium } from 'playwright-core';

const authPath = 'C:\\Users\\tylorlun\\Documents\\trae_projects\\Copilot Studio and GenAI Portal App\\vtc-genai-auth.json';
const question = 'What is the capital of France?';
const answer = 'Paris is the capital city of France. It is located in the northern central part of the country and is known for landmarks like the Eiffel Tower, the Louvre Museum, and the Notre-Dame Cathedral.';

const prompt = `You are a quality evaluator for AI-generated answers. Please evaluate the following answer to a question.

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

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: authPath });
const page = await context.newPage();

await page.goto('https://genai.vtc.edu.hk/', { waitUntil: 'networkidle', timeout: 30000 });

const url = page.url();
console.log('Current URL:', url);

if (url.includes('login') || url.includes('signin')) {
  console.log('ERROR: Not logged in');
  await browser.close();
  process.exit(1);
}

const chatInput = await page.waitForSelector(
  'textarea, input[type="text"], [placeholder*="message"], [placeholder*="chat"], .chat-input, #chat-input',
  { timeout: 15000 }
).catch(() => null);

if (!chatInput) {
  console.log('ERROR: Chat input not found');
  await page.screenshot({ path: 'debug-no-chat.png', fullPage: true });
  await browser.close();
  process.exit(1);
}

console.log('Chat input found, submitting prompt...');
await chatInput.fill(prompt);
await chatInput.press('Enter');

await page.waitForTimeout(30000);

const responseText = await page.evaluate(() => {
  const messages = document.querySelectorAll('.message, .chat-message, .assistant-message, [class*="message"], [class*="response"]');
  if (messages.length > 0) {
    return Array.from(messages).map(m => m.textContent).join('\n---SEPARATOR---\n');
  }
  return document.body.innerText;
});

console.log('=== RAW RESPONSE TEXT (first 5000 chars) ===');
console.log(responseText.substring(0, 5000));
console.log('=== END RAW RESPONSE ===');

await page.screenshot({ path: 'debug-response.png', fullPage: true });
console.log('Screenshot saved to debug-response.png');
await browser.close();
