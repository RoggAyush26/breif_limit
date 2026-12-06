import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, FolderKanban, MessageSquareText } from 'lucide-react';
import { MotionButton } from '../components/MotionButton';
import { AssistantPage } from './AssistantPage';
import { DashboardOverview } from './DashboardOverview';
import { MyBriefsPage } from './MyBriefsPage';
import { LUXURY_EASE, SNAPPY_SPRING } from '../utils/motion';
import type { BriefRecord, UserProfile } from '../types/brief';

interface BriefsHubPageProps {
  user: UserProfile | null;
  briefs: BriefRecord[];
  loading: boolean;
  selectedBriefId: string | null;
  subTab: 'library' | 'assistant';
  onSubTabChange: (tab: 'library' | 'assistant') => void;
  onSelectBrief: (briefId: string) => void;
  onOpenBriefInAnalyze: (briefId: string) => void;
  onCreateNew: () => void;
  onBriefUpdated: (brief: BriefRecord) => void;
  onBriefDeleted: (briefId: string) => void;
  onGoAccount: () => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

export function BriefsHubPage({
  user,
  briefs,
  loading,
  selectedBriefId,
  subTab,
  onSubTabChange,
  onSelectBrief,
  onOpenBriefInAnalyze,
  onCreateNew,
  onBriefUpdated,
  onBriefDeleted,
  onGoAccount,
  onJudgeDemo,
  isDemoLoading,
}: BriefsHubPageProps) {
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: LUXURY_EASE }}
          className="rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] p-8 sm:p-10"
        >
          <p className="text-xs font-semibold text-[#37D6E8]">Briefs & Assistant</p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F5F7FF] sm:text-3xl headline-balance">
            Your saved project library and BriefReady Assistant live here.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#929BB3]">
            Launch the pre-populated Judge Demo or sign in to view clarity metrics, search past
            briefs, and ask context-grounded follow-up questions.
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
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
      {/* Smart-Animate Sub-View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg border border-[rgba(245,247,255,0.09)] bg-[#0C1020] p-1">
          <button
            type="button"
            onClick={() => onSubTabChange('library')}
            className={`relative inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'library' ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
            }`}
          >
            {subTab === 'library' && (
              <motion.span
                layoutId="briefs-hub-pill"
                transition={SNAPPY_SPRING}
                className="absolute inset-0 rounded-md bg-[#8257FF]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5" />
              Overview & Briefs
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSubTabChange('assistant')}
            className={`relative inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'assistant' ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
            }`}
          >
            {subTab === 'assistant' && (
              <motion.span
                layoutId="briefs-hub-pill"
                transition={SNAPPY_SPRING}
                className="absolute inset-0 rounded-md bg-[#8257FF]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5" />
              BriefReady Assistant
            </span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {subTab === 'assistant' ? (
          <motion.div
            key="briefs-assistant"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: LUXURY_EASE }}
          >
            <AssistantPage
              briefs={briefs}
              selectedBriefId={selectedBriefId}
              onSelectBrief={onSelectBrief}
              onCreateNew={onCreateNew}
            />
          </motion.div>
        ) : (
          <motion.div
            key="briefs-library"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: LUXURY_EASE }}
            className="space-y-12"
          >
            <DashboardOverview
              user={user}
              briefs={briefs}
              loading={loading}
              onCreateNew={onCreateNew}
              onOpenBrief={onOpenBriefInAnalyze}
            />
            <div className="border-t border-[rgba(245,247,255,0.08)] pt-10">
              <MyBriefsPage
                briefs={briefs}
                onOpenBrief={onOpenBriefInAnalyze}
                onCreateNew={onCreateNew}
                onBriefUpdated={onBriefUpdated}
                onBriefDeleted={onBriefDeleted}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
