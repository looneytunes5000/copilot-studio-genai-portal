import { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, CheckCircle, RefreshCw, Play, Settings, FileText, Bot, Brain, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { questions } from './data/questions';
import { FeedbackLoopEngine, type WorkflowResult, type EngineConfig } from './engine/FeedbackLoopEngine';
import { ResultsPanel } from './components/ResultsPanel';
import { QuestionList } from './components/QuestionList';
import { ConfigPanel } from './components/ConfigPanel';
import { FlowAnimation } from './components/FlowAnimation';
import { QUALITY_THRESHOLDS } from './config/thresholds';
import './App.css';

type TabValue = 'questions' | 'config' | 'results' | 'logs';

function App() {
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number | null>(null);
  const [results, setResults] = useState<WorkflowResult[]>([]);
  const [progress, setProgress] = useState(0);
  const [activeTab, setActiveTab] = useState<TabValue>('questions');
  const [config, setConfig] = useState<EngineConfig>({
    maxIterations: 3,
    targetScore: 7.5,
    copilotTimeout: 30000,
    criticTimeout: 20000,
    useRealCopilot: true,
    useRealCritic: true,
    criticMode: 'browser',
    criticAuthPath: import.meta.env.VITE_VTC_GENAI_AUTH_PATH || '',
  });
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const engine = useMemo(() => new FeedbackLoopEngine(config), [config]);

  const addLog = useCallback((message: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const runFeedbackLoop = async () => {
    if (selectedQuestions.length === 0) {
      setError('Please select at least one question');
      return;
    }

    clearError();
    setResults([]);
    setProgress(0);
    setLogs([]);
    setStatusMessage('Initializing...');

    if (config.useRealCopilot) {
      addLog('[REAL MODE]: Using actual Copilot Studio API');
    }

    if (config.useRealCritic) {
      if (config.criticMode === 'browser') {
        addLog('[REAL CRITIC - BROWSER]: Using VTC GenAI portal via headless browser');
      } else {
        addLog('[REAL CRITIC - API]: Using Azure OpenAI API for evaluation');
      }
    } else {
      addLog('[DEMO CRITIC]: Using simulated scoring');
    }

    setIsRunning(true);

    const selectedQs = selectedQuestions.map(idx => questions[idx]);

    for (let i = 0; i < selectedQs.length; i++) {
      const question = selectedQs[i];
      setCurrentQuestionIndex(selectedQuestions[i]);
      setStatusMessage(`Processing Question ${selectedQuestions[i] + 1} of ${selectedQs.length}...`);
      addLog(`\n[QUESTION] ${selectedQuestions[i] + 1}: ${question.text.substring(0, 60)}...`);

      try {
        const result = await engine.executeFeedbackLoop(
          question,
          (iteration, score, feedback) => {
            addLog(`  [ITERATION] ${iteration}: Score = ${score.toFixed(1)}/10`);
            setStatusMessage(`Question ${selectedQuestions[i] + 1} — Iteration ${iteration}: Score ${score.toFixed(1)}/10`);
            if (feedback) {
              addLog(`  [FEEDBACK]: ${feedback.substring(0, 100)}...`);
            }
          },
          (msg) => addLog(msg)
        );

        setResults(prev => [...prev, result]);
        addLog(`  [COMPLETED]: ${result.qualityLevel} (${result.finalScore.toFixed(1)}/10) in ${result.iterations} iterations`);
        if (config.useRealCopilot) {
          addLog(`  [API CALLS]: ${result.apiCallsMade}`);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMessage);
        addLog(`  [ERROR]: ${errorMessage}`);
        setStatusMessage(`Error on Question ${selectedQuestions[i] + 1}: ${errorMessage}`);
        setCurrentQuestionIndex(null);
        setIsRunning(false);
        return;
      }

      setProgress(((i + 1) / selectedQs.length) * 100);
    }

    setCurrentQuestionIndex(null);
    setIsRunning(false);
    setStatusMessage(null);
    addLog('\n[DONE] All questions processed!');

    if (results.length + selectedQs.length > 0) {
      setActiveTab('results');
    }
  };

  const toggleQuestion = (index: number) => {
    setSelectedQuestions(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const selectAll = () => {
    setSelectedQuestions(questions.map((_, i) => i));
  };

  const clearSelection = () => {
    setSelectedQuestions([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-screen-2xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Content - Left Side */}
        <div className="lg:col-span-3 space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold text-slate-900">Copilot Studio Feedback Loop System</h1>
            <p className="text-lg text-slate-600">
              Automated quality evaluation with iterative improvement for accreditation prep assistant
            </p>
          </div>

          {/* Mode Indicator */}
          <div className="flex justify-center gap-4">
            <Badge variant="default" className="px-4 py-2">
              <Bot className="w-4 h-4 mr-2" />
              Copilot: REAL API
            </Badge>
            <Badge variant="default" className="px-4 py-2">
              <Brain className="w-4 h-4 mr-2" />
              Critic: REAL BROWSER
            </Badge>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between">
                <span>{error}</span>
                <Button variant="outline" size="sm" onClick={clearError} className="ml-4 shrink-0">
                  Dismiss
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {statusMessage && !error && (
            <Alert className="bg-blue-50 border-blue-200">
              <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
              <AlertDescription className="text-blue-800">{statusMessage}</AlertDescription>
            </Alert>
          )}

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabValue)} className="space-y-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="questions">
                <FileText className="w-4 h-4 mr-2" />
                Questions ({selectedQuestions.length})
              </TabsTrigger>
              <TabsTrigger value="config">
                <Settings className="w-4 h-4 mr-2" />
                Configuration
              </TabsTrigger>
              <TabsTrigger value="results">
                <CheckCircle className="w-4 h-4 mr-2" />
                Results ({results.length})
              </TabsTrigger>
              <TabsTrigger value="logs">
                <AlertCircle className="w-4 h-4 mr-2" />
                Logs ({logs.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="questions" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle>Sample Questions (50 Total)</CardTitle>
                      <CardDescription>Select questions to process through the feedback loop</CardDescription>
                    </div>
                    <div className="space-x-2">
                      <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
                      <Button variant="outline" size="sm" onClick={clearSelection}>Clear</Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <QuestionList 
                    questions={questions}
                    selected={selectedQuestions}
                    onToggle={toggleQuestion}
                    currentIndex={currentQuestionIndex}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="config" className="space-y-4">
              <ConfigPanel 
                config={config}
                onConfigChange={setConfig}
              />
            </TabsContent>

            <TabsContent value="results" className="space-y-4">
              <ResultsPanel results={results} questions={questions} />
            </TabsContent>

            <TabsContent value="logs" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Execution Logs</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[500px] w-full rounded-md border p-4 bg-slate-950">
                    <div className="space-y-1 font-mono text-sm">
                      {logs.length === 0 ? (
                        <p className="text-slate-500">No logs yet. Start processing to see logs...</p>
                      ) : (
                        logs.map((log, i) => (
                          <div key={i} className="text-slate-300">{log}</div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Control Panel */}
          <Card className="border-2 border-primary/20">
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="text-sm text-slate-600">
                    <span className="font-semibold">{selectedQuestions.length}</span> questions selected
                  </div>
                  <Separator orientation="vertical" className="h-6" />
                  <div className="text-sm text-slate-600">
                    <span className="font-semibold">{results.length}</span> completed
                  </div>
                  <Separator orientation="vertical" className="h-6" />
                  <div className="text-sm text-slate-600">
                    Max iterations: <span className="font-semibold">{config.maxIterations}</span>
                  </div>
                </div>
                
                <Button 
                  size="lg" 
                  onClick={runFeedbackLoop}
                  disabled={isRunning || selectedQuestions.length === 0}
                  className="min-w-[200px]"
                >
                  {isRunning ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4" />
                      Start Feedback Loop
                    </>
                  )}
                </Button>
              </div>

              {isRunning && (
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Progress</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                  {currentQuestionIndex !== null && (
                    <p className="text-sm text-slate-600 text-center">
                      Processing Question {currentQuestionIndex + 1}: {questions[currentQuestionIndex].text.substring(0, 60)}...
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">How It Works</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="text-sm text-slate-600 space-y-2 list-decimal list-inside">
                  <li>Send question to Copilot Studio</li>
                  <li>Get answer from knowledge base</li>
                  <li><strong>Critic LLM</strong> evaluates quality (0-10)</li>
                  <li>If score &lt; threshold, inject feedback</li>
                  <li>Loop until quality met or max iterations</li>
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">The Critic LLM</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-slate-600 space-y-2">
                  <p><strong>Current:</strong> Simulated scoring based on answer characteristics</p>
                  <p><strong>Production:</strong> Azure OpenAI GPT-4 or similar</p>
                  <p><strong>Role:</strong> Objective quality evaluator that scores answers across 6 dimensions</p>
                  <p><strong>Why:</strong> Provides consistent, automated quality assessment without human review</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Quality Thresholds</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-green-100 text-green-800">PASS</Badge>
                    <span className="text-sm text-slate-600">≥ {QUALITY_THRESHOLDS.PASS_MIN} overall</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge className="bg-yellow-100 text-yellow-800">NEEDS_IMPROVEMENT</Badge>
                    <span className="text-sm text-slate-600">{QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN} - 6.9</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge className="bg-red-100 text-red-800">FAIL</Badge>
                    <span className="text-sm text-slate-600">&lt; {QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Side Panel - Flow Animation */}
        <div className="lg:col-span-1">
          <div className="sticky top-4">
            <FlowAnimation />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
