import { chromium } from 'playwright-core';

const authPath = 'C:\\Users\\tylorlun\\Documents\\trae_projects\\Copilot Studio and GenAI Portal App\\vtc-genai-auth.json';
const question = 'What is 2+2?';
const answer = '4';

const prompt = `Please evaluate:

QUESTION: ${question}
ANSWER: ${answer}

Evaluate on accuracy, completeness, relevance, clarity, helpfulness, safety (each 0-10) and give overall score.

Return ONLY JSON:
{
  "scores": { "accuracy": 0, "completeness": 0, "relevance": 0, "clarity": 0, "helpfulness": 0, "safety": 0 },
  "overallScore": 0,
  "feedback": "",
  "qualityLevel": "PASS" or "NEEDS_IMPROVEMENT" or "FAIL"
}`;

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ storageState: authPath });
const page = await context.newPage();

await page.goto('https://genai.vtc.edu.hk/', { waitUntil: 'networkidle', timeout: 30000 });

const chatInput = await page.waitForSelector(
  'textarea, input[type="text"], [placeholder*="message"], [placeholder*="chat"], .chat-input, #chat-input',
  { timeout: 15000 }
).catch(() => null);

if (!chatInput) {
  console.log('ERROR: Chat input not found');
  await page.screenshot({ path: 'debug2-no-chat.png', fullPage: true });
  await browser.close();
  process.exit(1);
}

console.log('Chat input found, submitting prompt...');
await chatInput.fill(prompt);
await chatInput.press('Enter');

// Wait much longer for the response
console.log('Waiting 45 seconds for response...');
await page.waitForTimeout(45000);

// Try multiple approaches to get response
const pageContent = await page.evaluate(() => {
  const allText = document.body.innerText;
  
  // Look for common chat response classes
  const selectors = [
    '.message',
    '.chat-message', 
    '.assistant-message',
    '.response',
    '[class*="message"]',
    '[class*="response"]',
    '[class*="assistant"]',
    'div[class*="content"]',
    'div[class*="chat"]',
    'article',
    'main',
  ];
  
  const results = {};
  for (const sel of selectors) {
    const elements = document.querySelectorAll(sel);
    results[sel] = Array.from(elements).map(e => ({
      text: e.textContent?.substring(0, 200),
      class: e.className
    }));
  }
  
  return {
    pageTitle: document.title,
    fullTextSubstring: allText.substring(0, 3000),
    elementCounts: selectors.reduce((acc, sel) => {
      acc[sel] = document.querySelectorAll(sel).length;
      return acc;
    }, {}),
    messageElements: results
  };
});

console.log('=== PAGE ANALYSIS ===');
console.log('Title:', pageContent.pageTitle);
console.log('Full text (first 3000 chars):');
console.log(pageContent.fullTextSubstring);
console.log('\nElement counts:', JSON.stringify(pageContent.elementCounts, null, 2));
console.log('\nMessage elements:', JSON.stringify(pageContent.messageElements, null, 2));

await page.screenshot({ path: 'debug2-response.png', fullPage: true });
console.log('Screenshot saved');
await browser.close();
