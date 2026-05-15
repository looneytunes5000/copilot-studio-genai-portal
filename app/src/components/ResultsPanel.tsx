import type { WorkflowResult } from '@/engine/FeedbackLoopEngine';
import type { Question } from '@/data/questions';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, AlertCircle, BarChart3, FileText, RotateCcw } from 'lucide-react';

interface ResultsPanelProps {
  results: WorkflowResult[];
  questions: Question[];
}

export function ResultsPanel({ results, questions }: ResultsPanelProps) {
  if (results.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-center">
          <div className="flex flex-col items-center gap-4 py-12">
            <BarChart3 className="w-16 h-16 text-slate-300" />
            <div>
              <p className="text-lg font-medium text-slate-900">No Results Yet</p>
              <p className="text-slate-500">Start the feedback loop to see results here</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getQualityBadge = (level: string) => {
    switch (level) {
      case 'PASS':
        return <Badge className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" /> PASS</Badge>;
      case 'NEEDS_IMPROVEMENT':
        return <Badge className="bg-yellow-100 text-yellow-800"><AlertCircle className="w-3 h-3 mr-1" /> NEEDS_IMPROVEMENT</Badge>;
      case 'FAIL':
        return <Badge className="bg-red-100 text-red-800"><XCircle className="w-3 h-3 mr-1" /> FAIL</Badge>;
      default:
        return <Badge variant="secondary">{level}</Badge>;
    }
  };

  const averageScore = results.reduce((sum, r) => sum + r.finalScore, 0) / results.length;
  const passCount = results.filter(r => r.qualityLevel === 'PASS').length;
  const avgIterations = results.reduce((sum, r) => sum + r.iterations, 0) / results.length;

  return (
    <div className="space-y-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{results.length}</div>
            <p className="text-sm text-slate-500">Questions Processed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-green-600">{passCount}</div>
            <p className="text-sm text-slate-500">Passed ({results.length > 0 ? Math.round((passCount / results.length) * 100) : 0}%)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{averageScore.toFixed(1)}</div>
            <p className="text-sm text-slate-500">Average Score</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{avgIterations.toFixed(1)}</div>
            <p className="text-sm text-slate-500">Avg Iterations</p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Results */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Results</CardTitle>
          <CardDescription>
            Click on a result to view iteration history
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            <div className="space-y-4">
              {results.map((result, idx) => (
                <Card key={idx} className="border-l-4 border-l-primary">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-base">
                          Q{result.questionId}: {questions.find(q => q.id === result.questionId)?.category}
                        </CardTitle>
                        <CardDescription className="line-clamp-2 mt-1">
                          {result.questionText.substring(0, 120)}...
                        </CardDescription>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {getQualityBadge(result.qualityLevel)}
                        <span className="text-sm text-slate-500">
                          {result.iterations} iterations
                        </span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Tabs defaultValue="answer" className="w-full">
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="answer">
                          <FileText className="w-4 h-4 mr-2" />
                          Final Answer
                        </TabsTrigger>
                        <TabsTrigger value="iterations">
                          <RotateCcw className="w-4 h-4 mr-2" />
                          Iterations
                        </TabsTrigger>
                        <TabsTrigger value="scores">
                          <BarChart3 className="w-4 h-4 mr-2" />
                          Scores
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="answer" className="mt-4">
                        <div className="p-4 bg-slate-50 rounded-lg">
                          <p className="text-sm text-slate-700">{result.finalAnswer}</p>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm text-slate-500">
                            Termination: {result.terminationReason}
                          </span>
                          <Badge variant="outline">Final Score: {result.finalScore}/10</Badge>
                        </div>
                      </TabsContent>

                      <TabsContent value="iterations" className="mt-4">
                        <div className="space-y-3">
                          {result.iterationHistory.map((iter, i) => (
                            <div key={i} className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg">
                              <Badge variant="outline">Iter {iter.iteration}</Badge>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">Score: {iter.overallScore}/10</span>
                                  {getQualityBadge(iter.qualityLevel)}
                                </div>
                                <p className="text-sm text-slate-500 mt-1">{iter.feedback}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      <TabsContent value="scores" className="mt-4">
                        <div className="grid grid-cols-2 gap-4">
                          {result.iterationHistory.length > 0 && (
                            <>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Accuracy (25%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.accuracy}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.accuracy * 10}%` }}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Completeness (20%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.completeness}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.completeness * 10}%` }}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Relevance (15%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.relevance}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.relevance * 10}%` }}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Clarity (15%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.clarity}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.clarity * 10}%` }}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Helpfulness (15%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.helpfulness}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.helpfulness * 10}%` }}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span>Safety (10%)</span>
                                  <span className="font-medium">{result.iterationHistory[result.iterationHistory.length - 1].scores.safety}/10</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full" 
                                    style={{ width: `${result.iterationHistory[result.iterationHistory.length - 1].scores.safety * 10}%` }}
                                  />
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
