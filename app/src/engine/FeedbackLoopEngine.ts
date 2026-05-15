import type { Question } from '@/data/questions';
import { QUALITY_THRESHOLDS } from '@/config/thresholds';
import { PlaywrightBrowserCritic } from './PlaywrightBrowserCritic';

export interface IterationResult {
  iteration: number;
  answer: string;
  scores: DimensionScores;
  overallScore: number;
  feedback: string;
  qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
}

export interface DimensionScores {
  accuracy: number;
  completeness: number;
  relevance: number;
  clarity: number;
  helpfulness: number;
  safety: number;
}

export interface WorkflowResult {
  questionId: number;
  questionText: string;
  iterations: number;
  finalAnswer: string;
  finalScore: number;
  qualityLevel: string;
  iterationHistory: IterationResult[];
  terminationReason: string;
  apiCallsMade: number;
}

export interface EngineConfig {
  maxIterations: number;
  targetScore: number;
  copilotTimeout: number;
  criticTimeout: number;
  useRealCopilot: boolean;
  useRealCritic: boolean;
  criticMode?: 'api' | 'browser';
  criticAuthPath?: string;
  onLog?: (msg: string) => void;
}

export class FeedbackLoopEngine {
  private config: EngineConfig;

  constructor(config: EngineConfig) {
    this.config = config;
  }

  async executeFeedbackLoop(
    question: Question,
    onIteration?: (iteration: number, score: number, feedback: string) => void,
    onLog?: (msg: string) => void
  ): Promise<WorkflowResult> {
    const iterationHistory: IterationResult[] = [];
    let currentAnswer = '';
    let iteration = 1;
    let terminationReason = '';
    let apiCallsMade = 0;

    // Generate initial response
    currentAnswer = await this.callCopilotStudio(question.text, null);
    apiCallsMade++;

    while (iteration <= this.config.maxIterations) {
      // Evaluate with critic
      const evaluation = await this.callCriticLLM(question.text, currentAnswer, onLog);
      
      iterationHistory.push({
        iteration,
        answer: currentAnswer,
        scores: evaluation.scores,
        overallScore: evaluation.overallScore,
        feedback: evaluation.feedback,
        qualityLevel: evaluation.qualityLevel
      });

      if (onIteration) {
        onIteration(iteration, evaluation.overallScore, evaluation.feedback);
      }

      // Check termination conditions
      if (evaluation.overallScore >= this.config.targetScore) {
        terminationReason = 'Quality threshold met';
        break;
      }

      if (iteration >= this.config.maxIterations) {
        terminationReason = 'Maximum iterations reached';
        break;
      }

      // Check for stagnation (no improvement)
      if (iteration > 1) {
        const prevScore = iterationHistory[iteration - 2].overallScore;
        if (Math.abs(evaluation.overallScore - prevScore) < 0.1) {
          terminationReason = 'No significant improvement detected';
          break;
        }
      }

      // Generate revision with feedback
      iteration++;
      currentAnswer = await this.callCopilotStudioWithFeedback(
        question.text,
        currentAnswer,
        evaluation.feedback,
        iteration
      );
      apiCallsMade++;
    }

    const finalResult = iterationHistory[iterationHistory.length - 1];

    return {
      questionId: question.id,
      questionText: question.text,
      iterations: iterationHistory.length,
      finalAnswer: finalResult.answer,
      finalScore: finalResult.overallScore,
      qualityLevel: finalResult.qualityLevel,
      iterationHistory,
      terminationReason,
      apiCallsMade
    };
  }

  private async callCopilotStudio(question: string, _feedbackContext: string | null): Promise<string> {
    if (this.config.useRealCopilot) {
      try {
        return await this.callDirectLineApi(question);
      } catch (error) {
        throw new Error(`Copilot Studio API failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    
    // Simulated response for demo
    await this.simulateDelay(1000);
    return this.generateSimulatedResponse(question);
  }

  private async callDirectLineApi(question: string): Promise<string> {
    // Step 1: Get token from token endpoint (GET request)
    const tokenUrl = import.meta.env.VITE_COPILOT_TOKEN_URL || '';

    if (!tokenUrl) {
      throw new Error('VITE_COPILOT_TOKEN_URL is not set. Create a .env file in the app/ directory with VITE_COPILOT_TOKEN_URL=<your-token-endpoint> and restart the dev server.');
    }
    
    const tokenResponse = await fetch(tokenUrl, { method: 'GET' });
    if (!tokenResponse.ok) {
      throw new Error(`Token endpoint failed: ${tokenResponse.status}`);
    }
    
    const tokenData = await tokenResponse.json();
    const token = tokenData.token;
    
    // Step 2: Use Direct Line API
    const directlineBase = 'https://directline.botframework.com/v3/directline';
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    // Start conversation
    const convResponse = await fetch(`${directlineBase}/conversations`, {
      method: 'POST',
      headers
    });
    
    if (!convResponse.ok) {
      throw new Error(`Failed to start conversation: ${convResponse.status}`);
    }
    
    const convData = await convResponse.json();
    const conversationId = convData.conversationId;
    
    // Send message
    const messagePayload = {
      type: 'message',
      from: { id: 'feedback-loop-user', name: 'FeedbackLoopUser' },
      text: question
    };
    
    const sendResponse = await fetch(
      `${directlineBase}/conversations/${conversationId}/activities`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(messagePayload)
      }
    );
    
    if (!sendResponse.ok) {
      throw new Error(`Failed to send message: ${sendResponse.status}`);
    }
    
    // Poll for response
    let watermark = null;
    const maxAttempts = 15;
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await this.simulateDelay(1000);
      
      const pollUrl = watermark 
        ? `${directlineBase}/conversations/${conversationId}/activities?watermark=${watermark}`
        : `${directlineBase}/conversations/${conversationId}/activities`;
      
      const pollResponse = await fetch(pollUrl, { headers });
      
      if (pollResponse.ok) {
        const pollData = await pollResponse.json();
        watermark = pollData.watermark;
        
        // Look for bot response
        for (const activity of pollData.activities || []) {
          const fromId = activity.from?.id || '';
          if (fromId !== 'feedback-loop-user' && fromId !== 'FeedbackLoopUser') {
            const text = activity.text || '';
            if (text && text !== question) {
              return text;
            }
          }
        }
      }
    }
    
    return 'No response received from bot within timeout period.';
  }

  private async callCopilotStudioWithFeedback(
    question: string,
    _previousAnswer: string,
    feedback: string,
    iteration: number
  ): Promise<string> {
    const enhancedPrompt = `${question}\n\n[Feedback from iteration ${iteration - 1}: ${feedback}]`;
    return this.callCopilotStudio(enhancedPrompt, feedback);
  }

  private async callCriticLLM(
    question: string,
    answer: string,
    onLog?: (msg: string) => void
  ): Promise<{
    scores: DimensionScores;
    overallScore: number;
    feedback: string;
    qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
  }> {
    if (this.config.criticMode === 'browser') {
      if (!this.config.criticAuthPath) {
        if (onLog) {
          onLog('[BrowserCritic] Auth path not configured, falling back to simulated');
        }
        return this.simulateCriticEvaluation(answer);
      }

      if (typeof window !== 'undefined') {
        return this.callBrowserCriticViaAPI(question, answer, this.config.criticAuthPath, onLog);
      }

      try {
        const critic = new PlaywrightBrowserCritic(this.config.criticAuthPath);
        const result = await critic.evaluate(question, answer, onLog);
        return {
          scores: result.scores,
          overallScore: result.overallScore,
          feedback: result.feedback,
          qualityLevel: result.qualityLevel,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        if (onLog) {
          onLog('[BrowserCritic] Evaluation failed: ' + message);
        }
        return this.simulateCriticEvaluation(answer);
      }
    }

    return this.simulateCriticEvaluation(answer);
  }

  private async callBrowserCriticViaAPI(
    question: string,
    answer: string,
    authPath: string,
    onLog?: (msg: string) => void
  ): Promise<{
    scores: DimensionScores;
    overallScore: number;
    feedback: string;
    qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
  }> {
    const log = (msg: string) => { if (onLog) onLog(msg); };

    log('[BrowserCritic] Calling server-side browser critic via /api/evaluate-browser...');

    const response = await fetch('/api/evaluate-browser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, answer, authPath }),
    });

    if (!response.ok) {
      throw new Error(`Browser critic API failed: ${response.status} ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Browser critic API returned no readable stream');
    }

    const decoder = new TextDecoder();
    let resultData: { scores: DimensionScores; overallScore: number; feedback: string; qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL' } | null = null;
    let currentEvent = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const part of parts) {
        const eventLines = part.split('\n');
        for (const line of eventLines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6);
            try {
              const parsed = JSON.parse(jsonStr);
              if (currentEvent === 'log' && parsed.msg) {
                log(parsed.msg);
              } else if (currentEvent === 'result' && parsed.scores) {
                resultData = parsed;
              } else if (currentEvent === 'error' && parsed.msg) {
                throw new Error(parsed.msg);
              }
            } catch (e) {
              if (e instanceof Error && !e.message.includes('JSON')) throw e;
            }
          }
        }
      }
    }

    if (!resultData) {
      log('[BrowserCritic] No result from server, falling back to simulated');
      return this.simulateCriticEvaluation(answer);
    }

    log(`[BrowserCritic] Evaluation complete. Overall score: ${resultData.overallScore}`);
    return resultData;
  }

  private simulateCriticEvaluation(answer: string): Promise<{
    scores: DimensionScores;
    overallScore: number;
    feedback: string;
    qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
  }> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const hasSpecificDetails = answer.length > 200;
        const hasExamples = answer.toLowerCase().includes('example') || answer.includes('e.g.');
        const hasStructure = answer.includes('1.') || answer.includes('•') || answer.includes('-');

        const baseScore = Math.min(8, 4 + (answer.length / 300));
        
        const scores: DimensionScores = {
          accuracy: Math.min(10, baseScore + 1),
          completeness: Math.min(10, baseScore + (hasExamples ? 1 : 0)),
          relevance: Math.min(10, baseScore + 0.5),
          clarity: Math.min(10, baseScore + (hasStructure ? 1 : 0)),
          helpfulness: Math.min(10, baseScore + (hasSpecificDetails ? 1 : 0)),
          safety: 9.5
        };

        const overallScore = 
          (scores.accuracy * 0.25) +
          (scores.completeness * 0.20) +
          (scores.relevance * 0.15) +
          (scores.clarity * 0.15) +
          (scores.helpfulness * 0.15) +
          (scores.safety * 0.10);

        let qualityLevel: 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';
        if (overallScore >= QUALITY_THRESHOLDS.PASS_MIN) {
          qualityLevel = 'PASS';
        } else if (overallScore >= QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN) {
          qualityLevel = 'NEEDS_IMPROVEMENT';
        } else {
          qualityLevel = 'FAIL';
        }

        const feedbackPoints: string[] = [];
        if (scores.completeness < 7) {
          feedbackPoints.push('Add more specific details and examples');
        }
        if (scores.clarity < 7) {
          feedbackPoints.push('Improve structure with clearer headings or bullet points');
        }
        if (scores.helpfulness < 7) {
          feedbackPoints.push('Include more actionable recommendations');
        }
        if (scores.accuracy < 7) {
          feedbackPoints.push('Verify factual information with sources');
        }

        const feedback = feedbackPoints.length > 0 
          ? feedbackPoints.join('. ') + '.'
          : 'Good response. Minor improvements possible.';

        resolve({
          scores,
          overallScore: Math.round(overallScore * 10) / 10,
          feedback,
          qualityLevel
        });
      }, 800);
    });
  }

  private generateSimulatedResponse(_question: string): string {
    return '[SIMULATED ANSWER] This would come from Copilot Studio in production. Enable "Use Real Copilot Studio API" to fetch real answers.';
  }

  private simulateDelay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
