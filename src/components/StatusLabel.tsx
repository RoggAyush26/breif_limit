import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import type { QuestionPriority, RequirementStatus } from '../types/brief';

export function RequirementStatusBadge({ status }: { status: RequirementStatus }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        Confirmed
      </span>
    );
  }

  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/12 px-2.5 py-1 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
        Unclear
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/12 px-2.5 py-1 text-xs font-medium text-red-300 whitespace-nowrap shrink-0">
      <HelpCircle className="h-3.5 w-3.5 text-red-400" />
      Missing
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  if (priority === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/12 px-2.5 py-0.5 text-xs font-medium text-red-300 whitespace-nowrap shrink-0">
        High Priority
      </span>
    );
  }
  if (priority === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0">
        Medium Priority
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#37D6E8]/30 bg-[#37D6E8]/10 px-2.5 py-0.5 text-xs font-medium text-[#37D6E8] whitespace-nowrap shrink-0">
      Low Priority
    </span>
  );
}
