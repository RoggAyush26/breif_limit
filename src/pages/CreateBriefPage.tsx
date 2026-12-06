import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eraser,
  FileText,
  Loader2,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import { MotionButton } from '../components/MotionButton';
import type { AnalysisStageEvent, BriefRecord } from '../types/brief';
import { LUXURY_EASE } from '../utils/motion';

interface CreateBriefPageProps {
  onAnalysisComplete: (brief: BriefRecord) => void;
  onGoToMyBriefs: () => void;
}

const SAMPLE_CLIENT_REQUESTS = [
  {
    id: 'fintech',
    label: 'SaaS Analytics Redesign',
    text: `Hi there,

We want to redesign our customer analytics dashboard (PulseMetrics) for SaaS founders. Right now users complain the onboarding takes too long and charts feel sluggish on mobile.

Must-haves for v1:
- Single Sign-On with Google Workspace and email/password login.
- Interactive MRR, churn rate, and cohort retention charts with CSV export.
- Role-based permissions for Admin, Analyst, and Read-Only Viewer.
- Clean minimalist dark mode UI by default.

We might also want Slack alerts when churn spikes, though our team isn't sure if that needs to be in v1 or later. Let's aim to launch before our Series A pitch in October. Budget isn't finalized yet—send us an estimate based on this!

Best,
Devon Brooks, Co-founder at PulseMetrics`,
  },
  {
    id: 'ecommerce',
    label: 'Pet Subscription Store',
    text: `Hey! Looking to launch a direct-to-consumer dog nutrition subscription storefront called HoundBowl. Customers should take a quick 4-step quiz about their dog's breed, weight, and allergies, and then subscribe to monthly fresh food boxes. Stripe subscriptions with pause/skip delivery is mandatory. We want warm editorial photography and fast mobile checkout (Apple Pay). Maybe we'll add a loyalty referral program down the line if budget allows. Need this live ASAP, ideally within 8 weeks.`,
  },
  {
    id: 'nonprofit',
    label: 'Nonprofit Impact Portal',
    text: `Hello, our foundation (GreenRoot Collective) needs a public-facing donor portal where supporters can fund local urban tree-planting campaigns, view interactive neighborhood impact totals, and download annual tax receipts automatically. Accessibility (WCAG AA) and bilingual English/Spanish support are required by our board. Not sure yet which CRM we are migrating to (currently spreadsheets, maybe Salesforce Nonprofit). Please let us know what else you need from us to scope this properly.`,
  },
];

const PIPELINE_STEPS = [
  { id: 'validating', label: 'Checking client request & structure' },
  { id: 'extracting', label: 'Extracting requirements and matching verbatim quotes' },
  { id: 'structuring', label: 'Separating confirmed deliverables and flagging missing details' },
  { id: 'persisting', label: 'Saving brief to your workspace' },
];

export function CreateBriefPage({
  onAnalysisComplete,
  onGoToMyBriefs,
}: CreateBriefPageProps) {
  const [rawRequest, setRawRequest] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [stageState, setStageState] = useState<AnalysisStageEvent | null>(null);
  const [errorInfo, setErrorInfo] = useState<{ message: string; code?: string } | null>(null);

  const charCount = rawRequest.length;
  const trimmedLength = rawRequest.trim().length;

  const handleAnalyze = async () => {
    setErrorInfo(null);

    if (trimmedLength < 30) {
      setErrorInfo({
        message: 'Please paste at least 30 characters of a client request before analyzing.',
      });
      return;
    }

    setIsAnalyzing(true);
    setStageState({
      type: 'stage',
      stage: 'validating',
      label: 'Preparing client request for extraction…',
      progress: 12,
    });

    try {
      const brief = await api.analyzeBriefStream(rawRequest, (event) => {
        if (event.type === 'stage') {
          setStageState(event);
        }
      });
      onAnalysisComplete(brief);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to complete brief analysis.';
      const code = err instanceof ApiError ? err.code : undefined;
      setErrorInfo({ message, code });
      setIsAnalyzing(false);
    }
  };

  if (isAnalyzing) {
    const activeIndex = PIPELINE_STEPS.findIndex((s) => s.id === stageState?.stage);
    const progressPct = stageState?.progress ?? 15;

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-xl py-12"
      >
        <div className="rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] p-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-[#8257FF]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#F5F7FF]">
                  Reviewing client request
                </h1>
                <p className="text-xs text-[#929BB3]">
                  {stageState?.label || 'Processing brief…'}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[#37D6E8] tabular-nums">
              {progressPct}%
            </span>
          </div>

          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#080B16]">
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              className="h-full rounded-full bg-[#8257FF]"
            />
          </div>

          <div className="mt-6 divide-y divide-[rgba(245,247,255,0.07)] border-t border-[rgba(245,247,255,0.07)]">
            {PIPELINE_STEPS.map((step, idx) => {
              const isDone = activeIndex > idx || progressPct === 100;
              const isCurrent = activeIndex === idx && progressPct < 100;
              return (
                <div
                  key={step.id}
                  className={`flex items-center gap-3 py-3.5 text-sm ${
                    isCurrent
                      ? 'text-[#F5F7FF] font-medium'
                      : isDone
                      ? 'text-emerald-300'
                      : 'text-[#929BB3]/70'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : isCurrent ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#8257FF]" />
                  ) : (
                    <span className="mx-1 h-1.5 w-1.5 rounded-full bg-[#929BB3]/40 shrink-0" />
                  )}
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-6"
    >
      <div className="border-b border-[rgba(245,247,255,0.08)] pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FF]">
          Create New Project Brief
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#929BB3]">
          Paste a client email, chat thread, or call notes below. Confirmed points are matched
          directly to quotes, while unmentioned details remain marked “To be confirmed”.
        </p>
      </div>

      {/* Sample Request Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#929BB3]">
          Try a sample client message:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_CLIENT_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setRawRequest(sample.text);
                setErrorInfo(null);
              }}
              className="rounded-lg border border-[rgba(245,247,255,0.12)] bg-[#0C1020] px-3 py-1.5 text-xs font-medium text-[#F5F7FF] hover:border-[#8257FF]/60 hover:text-[#37D6E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {errorInfo && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div className="space-y-2">
              <p className="font-medium text-[#F5F7FF]">{errorInfo.message}</p>
              {(errorInfo.code === 'MISSING_API_KEY' || errorInfo.code === 'INVALID_API_KEY') && (
                <div className="text-xs text-[#929BB3] space-y-1">
                  <p>
                    Open <strong className="text-[#F5F7FF]">Settings &gt; Secrets</strong> in AI
                    Studio and add a valid <code className="text-[#37D6E8]">GEMINI_API_KEY</code>.
                  </p>
                  <button
                    type="button"
                    onClick={onGoToMyBriefs}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#37D6E8] hover:underline cursor-pointer"
                  >
                    View existing sample briefs in My Briefs
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Client Intake Sheet */}
      <div className="rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(245,247,255,0.08)]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#929BB3]">
            <FileText className="h-4 w-4 text-[#8257FF]" />
            <span>Client Request Transcript</span>
          </div>
          <span className="font-mono text-xs text-[#929BB3] tabular-nums">
            {charCount.toLocaleString()} characters
          </span>
        </div>

        <textarea
          value={rawRequest}
          onChange={(e) => {
            setRawRequest(e.target.value);
            if (errorInfo) setErrorInfo(null);
          }}
          rows={13}
          placeholder="Paste your client’s email, message, or project requirements here…"
          className="mt-4 w-full resize-y rounded-xl border border-[rgba(245,247,255,0.1)] bg-[#080B16] p-4 text-sm leading-relaxed text-[#F5F7FF] placeholder-[#929BB3]/55 focus:border-[#8257FF] focus:outline-none"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#929BB3]">
            Only confirmed client statements enter deliverables. Gaps stay “To be confirmed”.
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setRawRequest('');
                setErrorInfo(null);
              }}
              disabled={charCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(245,247,255,0.12)] px-4 py-2.5 text-xs font-medium text-[#929BB3] hover:text-[#F5F7FF] hover:bg-[#080B16] transition-colors cursor-pointer disabled:opacity-40"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear
            </button>

            <MotionButton
              type="button"
              variant="primary"
              onClick={() => void handleAnalyze()}
              className="px-5 py-2.5 text-sm font-semibold"
            >
              Analyze Request
              <ArrowRight className="h-4 w-4" />
            </MotionButton>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
