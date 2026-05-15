import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Brain } from 'lucide-react';
import type { EngineConfig } from '@/engine/FeedbackLoopEngine';
import { QUALITY_THRESHOLDS } from '@/config/thresholds';

interface ConfigPanelProps {
  config: EngineConfig;
  onConfigChange: (config: EngineConfig) => void;
}

export function ConfigPanel({ config, onConfigChange }: ConfigPanelProps) {
  return (
    <div className="space-y-6">
      {/* Critic LLM Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            Critic LLM (Quality Evaluator)
          </CardTitle>
          <CardDescription>
            VTC GenAI Browser evaluates answer quality via headless browser
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="critic-auth-path">Browser Auth State Path</Label>
            <Input
              id="critic-auth-path"
              placeholder="C:\\path\\to\\vtc-auth.json"
              value={import.meta.env.VITE_VTC_GENAI_AUTH_PATH || config.criticAuthPath || ''}
              onChange={(e) => onConfigChange({ ...config, criticAuthPath: e.target.value })}
            />
            <p className="text-sm text-slate-500">
              Generate with: agent-browser --session-name vtc open <span className="font-mono text-xs">https://genai.vtc.edu.hk/</span> ... login ... agent-browser state save &lt;path&gt;
            </p>
          </div>

          {!import.meta.env.VITE_VTC_GENAI_AUTH_PATH && !config.criticAuthPath && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>VITE_VTC_GENAI_AUTH_PATH is not set.</strong> Create a file called <code className="bg-red-100 px-1 py-0.5 rounded text-xs">.env</code> in the <code className="bg-red-100 px-1 py-0.5 rounded text-xs">app/</code> directory with:<br/>
                <code className="bg-red-100 px-1 py-0.5 rounded text-xs">VITE_VTC_GENAI_AUTH_PATH=C:\path\to\vtc-genai-auth.json</code><br/>
                Then restart the dev server.
              </AlertDescription>
            </Alert>
          )}

          {config.criticAuthPath && (
            <Alert className="bg-blue-50 border-blue-200">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 text-sm">
                <strong>Browser mode:</strong> The web UI calls the Vite dev server, which runs Playwright server-side. Make sure the dev server is running (npm run dev) and your auth state file exists.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Feedback Loop Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Feedback Loop Settings</CardTitle>
          <CardDescription>
            Adjust quality thresholds and iteration limits
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex justify-between">
              <Label>Maximum Iterations</Label>
              <span className="text-sm font-medium">{config.maxIterations}</span>
            </div>
            <Slider
              value={[config.maxIterations]}
              onValueChange={([value]) => onConfigChange({ ...config, maxIterations: value })}
              min={1}
              max={10}
              step={1}
            />
            <p className="text-sm text-slate-500">
              Maximum number of attempts to improve answer quality
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between">
              <Label>Target Quality Score</Label>
              <span className="text-sm font-medium">{config.targetScore}/10</span>
            </div>
            <Slider
              value={[config.targetScore]}
              onValueChange={([value]) => onConfigChange({ ...config, targetScore: value })}
              min={5}
              max={9.5}
              step={0.5}
            />
            <p className="text-sm text-slate-500">
              Minimum score required to pass ({QUALITY_THRESHOLDS.PASS_MIN} = PASS threshold)
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between">
              <Label>Copilot Studio Timeout (ms)</Label>
              <span className="text-sm font-medium">{config.copilotTimeout}</span>
            </div>
            <Slider
              value={[config.copilotTimeout]}
              onValueChange={([value]) => onConfigChange({ ...config, copilotTimeout: value })}
              min={10000}
              max={60000}
              step={5000}
            />
          </div>

          <div className="space-y-4">
            <div className="flex justify-between">
              <Label>Critic LLM Timeout (ms)</Label>
              <span className="text-sm font-medium">{config.criticTimeout}</span>
            </div>
            <Slider
              value={[config.criticTimeout]}
              onValueChange={([value]) => onConfigChange({ ...config, criticTimeout: value })}
              min={5000}
              max={30000}
              step={5000}
            />
          </div>
        </CardContent>
      </Card>

      {/* Quality Thresholds */}
      <Card>
        <CardHeader>
          <CardTitle>Quality Thresholds Reference</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-2 bg-green-50 rounded">
              <span className="font-medium text-green-800">PASS</span>
              <span className="text-green-700">≥ {QUALITY_THRESHOLDS.PASS_MIN} overall, Safety ≥ {QUALITY_THRESHOLDS.SAFETY_MINIMUM}</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-yellow-50 rounded">
              <span className="font-medium text-yellow-800">NEEDS_IMPROVEMENT</span>
              <span className="text-yellow-700">{QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN} - 6.9 overall</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-red-50 rounded">
              <span className="font-medium text-red-800">FAIL</span>
              <span className="text-red-700">&lt; {QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN} overall OR Safety &lt; {QUALITY_THRESHOLDS.SAFETY_MINIMUM}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
