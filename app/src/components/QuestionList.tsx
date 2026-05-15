import type { Question } from '@/data/questions';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

interface QuestionListProps {
  questions: Question[];
  selected: number[];
  onToggle: (index: number) => void;
  currentIndex: number | null;
}

export function QuestionList({ questions, selected, onToggle, currentIndex }: QuestionListProps) {
  return (
    <ScrollArea className="h-[500px] w-full">
      <div className="space-y-2 pr-4">
        {questions.map((question, index) => (
          <div
            key={question.id}
            className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
              currentIndex === index 
                ? 'bg-blue-50 border-blue-300' 
                : selected.includes(index)
                ? 'bg-slate-50 border-slate-300'
                : 'hover:bg-slate-50 border-transparent'
            }`}
          >
            <Checkbox
              checked={selected.includes(index)}
              onCheckedChange={() => onToggle(index)}
              className="mt-1"
            />
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-500">Q{question.id}</span>
                <Badge variant="secondary" className="text-xs">{question.category}</Badge>
                {currentIndex === index && (
                  <Badge className="bg-blue-100 text-blue-800 text-xs">Processing...</Badge>
                )}
              </div>
              <p className={`text-sm ${selected.includes(index) ? 'text-slate-900' : 'text-slate-600'}`}>
                {question.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
