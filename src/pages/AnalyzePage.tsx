import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, FilePlus2, Layers } from 'lucide-react';
import { MotionButton } from '../components/MotionButton';
import { AnalysisResultsPage } from './AnalysisResultsPage';
import { CreateBriefPage } from './CreateBriefPage';
import { LUXURY_EASE, SNAPPY_SPRING } from '../utils/motion';
import type { BriefRecord, UserProfile } from '../types/brief';

interface AnalyzePageProps {
  user: UserProfile | null;
  activeBrief: BriefRecord | null;
  mode: 'create' | 'results';
  onModeChange: (mode: 'create' | 'results') => void;
  onAnalysisComplete: (brief: BriefRecord) => void;
  onBriefUpdated: (brief: BriefRecord) => void;
  onOpenAssistant: (briefId: string) => void;
  onGoToBriefs: () => void;
  onGoAccount: () => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

export function AnalyzePage({
  user,
  activeBrief,
  mode,
  onModeChange,
  onAnalysisComplete,
  onBriefUpdated,
  onOpenAssistant,
  onGoToBriefs,
  onGoAccount,
  onJudgeDemo,
  isDemoLoading,
}: AnalyzePageProps) {
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: LUXURY_EASE }}
          className="rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] p-8 sm:p-10"
        >
          <p className="text-xs font-semibold text-[#37D6E8]">Analyze Workspace</p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F5F7FF] sm:text-3xl headline-balance">
            Sign in or launch the Judge Demo to analyze client requests.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#929BB3]">
            Your extracted requirements, verified client quotes, deliverables checklist, and
            exported PDFs are saved directly to your workspace.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <MotionButton
              variant="primary"
              disabled={isDemoLoading}
              onClick={() => void onJudgeDemo()}
              className="px-5 py-2.5 text-sm font-semibold"
            >
              {isDemoLoading ? 'Opening Judge Demo…' : 'Open Judge Demo Workspace'}
              <ArrowRight className="h-4 w-4" />
            </MotionButton>
            <MotionButton
              variant="secondary"
              onClick={onGoAccount}
              className="px-5 py-2.5 text-sm font-medium"
            >
              Log In or Create Account
            </MotionButton>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      {/* Smart-Animate Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg border border-[rgba(245,247,255,0.09)] bg-[#0C1020] p-1">
          <button
            type="button"
            onClick={() => onModeChange('create')}
            className={`relative inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'create' ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
            }`}
          >
            {mode === 'create' && (
              <motion.span
                layoutId="analyze-mode-pill"
                transition={SNAPPY_SPRING}
                className="absolute inset-0 rounded-md bg-[#8257FF]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <FilePlus2 className="h-3.5 w-3.5" />
              New Request
            </span>
          </button>

          <button
            type="button"
            disabled={!activeBrief}
            onClick={() => activeBrief && onModeChange('results')}
            className={`relative inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
              mode === 'results' ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
            }`}
          >
            {mode === 'results' && (
              <motion.span
                layoutId="analyze-mode-pill"
                transition={SNAPPY_SPRING}
                className="absolute inset-0 rounded-md bg-[#8257FF]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Analysis Results
            </span>
          </button>
        </div>

        {activeBrief && mode === 'create' && (
          <button
            type="button"
            onClick={() => onModeChange('results')}
            className="text-xs font-medium text-[#37D6E8] hover:underline cursor-pointer"
          >
            Resume “{activeBrief.projectName}” →
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {mode === 'results' && activeBrief ? (
          <motion.div
            key={`results-${activeBrief.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: LUXURY_EASE }}
          >
            <AnalysisResultsPage
              brief={activeBrief}
              user={user}
              onBriefUpdated={onBriefUpdated}
              onOpenAssistant={() => onOpenAssistant(activeBrief.id)}
              onBackToList={onGoToBriefs}
            />
          </motion.div>
        ) : (
          <motion.div
            key="create-brief"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: LUXURY_EASE }}
          >
            <CreateBriefPage
              onAnalysisComplete={onAnalysisComplete}
              onGoToMyBriefs={onGoToBriefs}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
