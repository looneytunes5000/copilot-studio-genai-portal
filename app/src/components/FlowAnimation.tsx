import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, Brain, ArrowDown, MessageSquare, RotateCcw, Play } from 'lucide-react';

interface ColorClasses {
  border: string;
  shadow: string;
  bg: string;
  text: string;
  badge: string;
}

const COLOR_MAP: Record<string, ColorClasses> = {
  blue: {
    border: 'border-blue-500',
    shadow: 'shadow-blue-500/20',
    bg: 'bg-blue-500',
    text: 'text-blue-600',
    badge: 'bg-blue-500',
  },
  purple: {
    border: 'border-purple-500',
    shadow: 'shadow-purple-500/20',
    bg: 'bg-purple-500',
    text: 'text-purple-700',
    badge: 'bg-purple-500',
  },
  orange: {
    border: 'border-orange-500',
    shadow: 'shadow-orange-500/20',
    bg: 'bg-orange-500',
    text: 'text-orange-700',
    badge: 'bg-orange-500',
  },
};

interface FlowNodeProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  isActive: boolean;
  isCompleted: boolean;
  color: string;
}

function FlowNode({ icon, label, description, isActive, isCompleted, color }: FlowNodeProps) {
  const c = COLOR_MAP[color];
  return (
    <div
      className={`
        relative flex items-center gap-3 p-3 w-full rounded-xl border-2 border-slate-200 transition-all duration-500
        ${isActive ? `${c.border} ${c.shadow} shadow-lg scale-[1.02]` : ''}
        ${isCompleted ? 'border-green-400 bg-green-50' : ''}
        ${!isActive && !isCompleted ? 'bg-white' : 'bg-white'}
      `}
    >
      <div
        className={`
          w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all duration-300
          ${isActive ? `${c.bg} text-white animate-pulse` : ''}
          ${isCompleted ? 'bg-green-400 text-white' : ''}
          ${!isActive && !isCompleted ? 'bg-slate-100 text-slate-500' : ''}
        `}
      >
        {icon}
      </div>
      <div className="flex-1">
        <div className={`
          font-semibold text-sm
          ${isActive ? c.text : ''}
          ${isCompleted ? 'text-green-700' : ''}
          ${!isActive && !isCompleted ? 'text-slate-500' : ''}
        `}>
          {label}
        </div>
        <div className="text-xs text-slate-500 leading-tight">{description}</div>
      </div>

      {isActive && (
        <div className={`absolute -top-1 -right-1 w-4 h-4 ${c.bg} rounded-full animate-ping opacity-75`} />
      )}
      {isCompleted && (
        <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-400 rounded-full flex items-center justify-center">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

interface VerticalConnectorProps {
  active: boolean;
  color: string;
  label: string;
}

function VerticalConnector({ active, color, label }: VerticalConnectorProps) {
  const activeColor = color === 'purple' ? 'text-purple-500' : 'text-orange-500';
  const bg = color === 'purple' ? 'bg-purple-500' : 'bg-orange-500';

  return (
    <div className="relative h-16 w-full flex items-center justify-center">
      {/* Background pipe line */}
      <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-slate-200 -translate-x-1/2" />
      
      {active && (
        <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className={`absolute w-2 h-2 rounded-full ${bg}`}
              style={{
                animation: `verticalFlow 1.2s ease-in-out infinite`,
                animationDelay: `${i * 0.4}s`,
              }}
            />
          ))}
        </div>
      )}
      <div
        className={`
          relative z-10 flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-all duration-300 bg-white border shadow-sm
          ${active ? `${activeColor} border-current` : 'text-slate-300 border-slate-100'}
        `}
      >
        <ArrowDown className="w-3 h-3" />
        <span>{label}</span>
        <ArrowDown className="w-3 h-3" />
      </div>
    </div>
  );
}

type AnimationPhase =
  | 'idle'
  | 'wrapping-question'
  | 'sending-to-copilot'
  | 'copilot-processing'
  | 'receiving-answer'
  | 'wrapping-pair'
  | 'sending-to-critic'
  | 'critic-processing'
  | 'receiving-score'
  | 'complete';

interface DemoStep {
  phase: AnimationPhase;
  duration: number;
  questionIndex?: number;
  question?: string;
  copilotAnswer?: string;
  criticScore?: number;
  criticFeedback?: string;
}

const DEMO_SEQUENCE: DemoStep[] = [
  {
    phase: 'wrapping-question',
    duration: 600,
    questionIndex: 0,
    question: 'How does the programme align with industry needs?',
  },
  {
    phase: 'sending-to-copilot',
    duration: 800,
    questionIndex: 0,
    question: 'How does the programme align with industry needs?',
  },
  {
    phase: 'copilot-processing',
    duration: 2000,
    questionIndex: 0,
  },
  {
    phase: 'receiving-answer',
    duration: 800,
    questionIndex: 0,
    copilotAnswer:
      'The programme aligns with industry needs through regular curriculum reviews with industry advisory boards, incorporation of emerging technologies like AI and automation, and partnerships with leading automotive companies for practical training.',
  },
  {
    phase: 'wrapping-pair',
    duration: 600,
    questionIndex: 0,
    question: 'How does the programme align with industry needs?',
    copilotAnswer:
      'The programme aligns with industry needs through regular curriculum reviews with industry advisory boards...',
  },
  {
    phase: 'sending-to-critic',
    duration: 800,
    questionIndex: 0,
  },
  {
    phase: 'critic-processing',
    duration: 1500,
    questionIndex: 0,
  },
  {
    phase: 'receiving-score',
    duration: 800,
    questionIndex: 0,
    criticScore: 7.8,
    criticFeedback: 'Good answer with specific details. Consider adding concrete examples of industry partnerships.',
  },
  {
    phase: 'wrapping-question',
    duration: 600,
    questionIndex: 1,
    question: 'What are the key learning outcomes?',
  },
  {
    phase: 'sending-to-copilot',
    duration: 800,
    questionIndex: 1,
    question: 'What are the key learning outcomes?',
  },
  {
    phase: 'copilot-processing',
    duration: 2000,
    questionIndex: 1,
  },
  {
    phase: 'receiving-answer',
    duration: 800,
    questionIndex: 1,
    copilotAnswer:
      'Key learning outcomes include: proficiency in automotive diagnostics, understanding of electric vehicle systems, ability to perform complex repairs, knowledge of safety protocols, and competency in using industry-standard tools and equipment.',
  },
  {
    phase: 'wrapping-pair',
    duration: 600,
    questionIndex: 1,
    question: 'What are the key learning outcomes?',
    copilotAnswer: 'Key learning outcomes include: proficiency in automotive diagnostics...',
  },
  {
    phase: 'sending-to-critic',
    duration: 800,
    questionIndex: 1,
  },
  {
    phase: 'critic-processing',
    duration: 1500,
    questionIndex: 1,
  },
  {
    phase: 'receiving-score',
    duration: 800,
    questionIndex: 1,
    criticScore: 8.2,
    criticFeedback: 'Comprehensive answer with clear structure. Consider adding assessment methods for each outcome.',
  },
  {
    phase: 'complete',
    duration: 0,
  },
];

export function FlowAnimation() {
  const [isRunning, setIsRunning] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<AnimationPhase>('idle');
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [currentAnswer, setCurrentAnswer] = useState<string | null>(null);
  const [currentScore, setCurrentScore] = useState<number | null>(null);
  const [currentFeedback, setCurrentFeedback] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [iterationCount, setIterationCount] = useState(0);
  const animationRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetAnimation = useCallback(() => {
    if (animationRef.current) clearTimeout(animationRef.current);
    setIsRunning(false);
    setCurrentPhase('idle');
    setCurrentQuestion(null);
    setCurrentAnswer(null);
    setCurrentScore(null);
    setCurrentFeedback(null);
    setCompletedSteps(new Set());
    setIterationCount(0);
  }, []);

  const startAnimation = useCallback(() => {
    resetAnimation();
    setIsRunning(true);
    setCompletedSteps(new Set());

    let stepIndex = 0;

    const executeStep = (index: number, prevCompleted: Set<string>) => {
      if (index >= DEMO_SEQUENCE.length) {
        setCurrentPhase('complete');
        setIsRunning(false);
        return;
      }

      const step = DEMO_SEQUENCE[index];
      setCurrentPhase(step.phase);
      setIterationCount(step.questionIndex || 0);

      if (step.question) setCurrentQuestion(step.question);
      if (step.copilotAnswer) setCurrentAnswer(step.copilotAnswer);
      if (step.criticScore !== undefined) setCurrentScore(step.criticScore);
      if (step.criticFeedback) setCurrentFeedback(step.criticFeedback);

      const newCompleted = new Set(prevCompleted);
      newCompleted.add(step.phase);
      setCompletedSteps(new Set(newCompleted));

      animationRef.current = setTimeout(() => {
        let nextCompleted = new Set(newCompleted);
        if (step.copilotAnswer || step.criticScore !== undefined) {
          nextCompleted.clear();
          setCompletedSteps(new Set());
        }
        executeStep(index + 1, new Set(nextCompleted));
      }, step.duration);
    };

    executeStep(stepIndex, new Set());
  }, [resetAnimation]);

  useEffect(() => {
    return () => {
      if (animationRef.current) clearTimeout(animationRef.current);
    };
  }, []);

  const isCopilotActive = [
    'sending-to-copilot',
    'copilot-processing',
    'receiving-answer',
  ].includes(currentPhase);

  const isCriticActive = [
    'sending-to-critic',
    'critic-processing',
    'receiving-score',
  ].includes(currentPhase);

  const isSendingToCopilot = currentPhase === 'sending-to-copilot';
  const isSendingToCritic = currentPhase === 'sending-to-critic';

  return (
    <Card className="border-2 border-primary/20">
      <CardHeader>
        <div className="space-y-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              🎬 Backend Flow
            </CardTitle>
            <CardDescription className="text-xs">
              Watch questions flow through the system
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={resetAnimation}
              className="flex-1"
              disabled={!isRunning && currentPhase === 'idle'}
            >
              <RotateCcw className="w-3 h-3 mr-2" />
              Reset
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={startAnimation}
              className="flex-1"
              disabled={isRunning}
            >
              <Play className="w-3 h-3 mr-2" />
              {isRunning ? 'Running...' : 'Start'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Status Bar */}
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium">
              Status:{' '}
              <Badge variant={isRunning ? 'default' : 'secondary'} className="text-xs">
                {isRunning ? 'Running' : currentPhase === 'complete' ? 'Done' : 'Ready'}
              </Badge>
            </div>
            {currentQuestion && (
              <div className="text-xs text-slate-500">
                Q{iterationCount + 1}
              </div>
            )}
          </div>

          {/* Vertical Flow Diagram */}
          <div className="flex flex-col items-center space-y-0">
            {/* Node 1: Question Source */}
            <FlowNode
              icon={<MessageSquare className="w-6 h-6" />}
              label="Source"
              description="User questions"
              isActive={currentPhase === 'wrapping-question'}
              isCompleted={completedSteps.has('wrapping-question')}
              color="blue"
            />

            {/* Connector 1->2 */}
            <VerticalConnector 
              active={isSendingToCopilot} 
              color="purple" 
              label="Send Question" 
            />

            {/* Node 2: Copilot Studio */}
            <FlowNode
              icon={<Bot className="w-6 h-6" />}
              label="Copilot Studio"
              description="Generates answers"
              isActive={isCopilotActive}
              isCompleted={completedSteps.has('receiving-answer')}
              color="purple"
            />

            {/* Connector 2->3 */}
            <VerticalConnector 
              active={isSendingToCritic} 
              color="orange" 
              label="Send Q&A Pair" 
            />

            {/* Node 3: GenAI Portal Critic */}
            <FlowNode
              icon={<Brain className="w-6 h-6" />}
              label="GenAI Critic"
              description="Evaluates quality"
              isActive={isCriticActive}
              isCompleted={completedSteps.has('receiving-score')}
              color="orange"
            />
          </div>

          {/* Current Details Panel */}
          {(currentAnswer || currentScore || currentFeedback) && (
            <div className="space-y-3 bg-slate-50 rounded-lg p-3 border text-xs">
              {currentAnswer && (
                <div>
                  <div className="font-medium text-purple-700 mb-1 flex items-center gap-1">
                    <Bot className="w-3 h-3" /> Copilot Response
                  </div>
                  <div className="text-slate-700 bg-white rounded p-2 border line-clamp-2">
                    {currentAnswer}
                  </div>
                </div>
              )}

              {currentScore !== null && (
                <div>
                  <div className="font-medium text-orange-700 mb-1 flex items-center gap-1">
                    <Brain className="w-3 h-3" /> Evaluation
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className="text-xs px-2 py-0 bg-primary">
                      {currentScore.toFixed(1)}/10
                    </Badge>
                    <Badge
                      className={currentScore >= 7.5 ? 'bg-green-500' : 'bg-yellow-100 text-yellow-800'}
                    >
                      {currentScore >= 7.5 ? 'PASS' : 'NEEDS IMPROVEMENT'}
                    </Badge>
                  </div>
                  {currentFeedback && (
                    <div className="text-slate-700 bg-white rounded p-2 border italic line-clamp-1">
                      {currentFeedback}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Progress Dots */}
          {isRunning && (
            <div className="flex items-center justify-center space-x-2">
              {Array.from({ length: DEMO_SEQUENCE.length }).map((_, i) => {
                const currentIndex = DEMO_SEQUENCE.findIndex((s) => s.phase === currentPhase);
                const isCurrent = currentIndex === i;
                const isPast = currentIndex > i;

                return (
                  <div
                    key={i}
                    className={`
                      w-1.5 h-1.5 rounded-full transition-all duration-300
                      ${isCurrent ? 'bg-primary scale-150' : ''}
                      ${isPast ? 'bg-green-400' : ''}
                      ${!isCurrent && !isPast ? 'bg-slate-300' : ''}
                    `}
                  />
                );
              })}
            </div>
          )}

          {currentPhase === 'complete' && (
            <div className="text-center">
              <Badge className="bg-green-500 px-3 py-1 text-xs">
                ✓ Demo Complete
              </Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
