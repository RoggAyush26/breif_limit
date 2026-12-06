import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Quote,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { MotionButton } from '../components/MotionButton';
import {
  LUXURY_EASE,
  MASKED_LINE_VARIANTS,
  REVEAL_UP_VARIANTS,
  SNAPPY_SPRING,
  STAGGER_CONTAINER_VARIANTS,
} from '../utils/motion';

interface LandingPageProps {
  onGoAnalyze: () => void;
  onGoBriefs: () => void;
  onGoAccount: () => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

interface PreviewSample {
  id: string;
  tabLabel: string;
  sender: string;
  subject: string;
  segments: Array<{
    text: string;
    highlight?: 'confirmed' | 'unclear';
  }>;
  extracted: Array<{
    status: 'confirmed' | 'unclear' | 'missing';
    title: string;
    note: string;
  }>;
  briefFields: {
    timeline: string;
    budget: string;
    nextQuestion: string;
  };
}

const PREVIEW_SAMPLES: PreviewSample[] = [
  {
    id: 'wholesale',
    tabLabel: 'Wholesale Email',
    sender: 'Marcus Chen · VP Operations, Lumina Botanicals',
    subject: 'Re: Wholesale ordering rebuild before Q3',
    segments: [
      { text: 'We need to replace our emailed PDF order sheets before Q3. Buyers must have ' },
      {
        text: 'role-based login so regional salons only see their pricing tier',
        highlight: 'confirmed',
      },
      { text: ', plus a ' },
      {
        text: 'fast SKU quick-order grid with CSV upload',
        highlight: 'confirmed',
      },
      { text: ' and ' },
      {
        text: 'automated PDF invoices right after checkout',
        highlight: 'confirmed',
      },
      { text: '. Also ' },
      {
        text: 'we think the warehouse ERP is NetSuite—let me check with IT',
        highlight: 'unclear',
      },
      { text: '. Budget is flexible depending on phasing.' },
    ],
    extracted: [
      {
        status: 'confirmed',
        title: 'Tiered distributor login & pricing visibility',
        note: 'Quoted directly from signed-off must-haves',
      },
      {
        status: 'confirmed',
        title: 'Bulk SKU grid + CSV import + invoice PDFs',
        note: 'Quoted directly from core ordering workflow',
      },
      {
        status: 'unclear',
        title: 'Warehouse ERP sync (possibly NetSuite)',
        note: 'Pending IT confirmation — excluded from deliverables',
      },
      {
        status: 'missing',
        title: 'Approved budget & payment terms (card vs. Net-30)',
        note: 'Marked "To be confirmed" in brief',
      },
    ],
    briefFields: {
      timeline: 'Before Q3 summit (exact date to be confirmed)',
      budget: 'To be confirmed',
      nextQuestion: 'Can IT confirm the ERP platform and whether API access is ready?',
    },
  },
  {
    id: 'clinic',
    tabLabel: 'Clinic Intake Note',
    sender: 'Dr. Priya Nair · MotionCare Physical Therapy',
    subject: 'Patient booking & intake web app',
    segments: [
      { text: 'Looking to launch a booking app for our 3 clinics. Patients should ' },
      {
        text: 'pick a clinic location, choose a therapist, and finish digital intake forms',
        highlight: 'confirmed',
      },
      { text: ' before arriving. We definitely need ' },
      {
        text: 'HIPAA-compliant hosting and automated 24-hour SMS reminders',
        highlight: 'confirmed',
      },
      { text: '. ' },
      {
        text: 'Not sure yet if insurance card scanning goes in launch or later',
        highlight: 'unclear',
      },
      { text: '. Hoping to go live in 6 weeks.' },
    ],
    extracted: [
      {
        status: 'confirmed',
        title: '3-location therapist booking & digital intake',
        note: 'Quoted directly from clinic workflow',
      },
      {
        status: 'confirmed',
        title: 'HIPAA-compliant hosting + 24h SMS reminders',
        note: 'Quoted directly from compliance requirement',
      },
      {
        status: 'unclear',
        title: 'Insurance card OCR scanning at launch',
        note: 'Client undecided — flagged for Phase 2 check',
      },
      {
        status: 'missing',
        title: 'Existing EHR calendar integration & budget',
        note: 'Marked "To be confirmed" in brief',
      },
    ],
    briefFields: {
      timeline: '6-week target (contingent on EHR clarity)',
      budget: 'To be confirmed',
      nextQuestion: 'Which EHR software do your 3 clinics use for therapist schedules?',
    },
  },
];

const STORY_CHAPTERS = [
  {
    id: 'inbox',
    num: '01',
    title: 'Start with the client’s raw, unedited words.',
    copy: 'Email chains, voice-note transcripts, and Slack dumps hide real obligations inside conversational filler. Paste the entire message untouched.',
    stageTag: 'Chapter 01 · Raw Client Intake',
    stageHeadline: 'Unfiltered stakeholder message',
    stageBody:
      '“We need a portal before Q3 where buyers upload CSVs and get PDF invoices. Maybe connect NetSuite—let me ask IT. Budget is flexible.”',
    stageItems: [
      { label: 'Source preserved verbatim', tone: 'neutral' as const },
      { label: 'Zero pre-editing required', tone: 'neutral' as const },
    ],
  },
  {
    id: 'quote',
    num: '02',
    title: 'Anchor every confirmed requirement to a quote.',
    copy: 'Nothing earns Confirmed status without supporting text. BriefReady surfaces exact client phrasing alongside every verified scope item.',
    stageTag: 'Chapter 02 · Evidence Extraction',
    stageHeadline: 'Verified against client quotes',
    stageBody:
      'Confirmed: Bulk CSV ordering & automated PDF invoices — backed by verbatim sentence citations.',
    stageItems: [
      { label: 'Confirmed · CSV bulk upload grid', tone: 'green' as const },
      { label: 'Confirmed · Post-order invoice PDFs', tone: 'green' as const },
      { label: 'Unclear · NetSuite ERP pending IT', tone: 'amber' as const },
    ],
  },
  {
    id: 'guardrails',
    num: '03',
    title: 'Lock gaps behind “To be confirmed”.',
    copy: 'Where other tools guess a budget or invent a 6-week milestone, BriefReady leaves unspecified commitments explicitly flagged for human approval.',
    stageTag: 'Chapter 03 · Anti-Assumption Guardrails',
    stageHeadline: 'No fabricated dates or budgets',
    stageBody:
      'Tentative wishes stay separated from deliverables, and unmentioned commercial terms never slip into proposals.',
    stageItems: [
      { label: 'Budget · To be confirmed', tone: 'amber' as const },
      { label: 'Payment terms · Missing', tone: 'red' as const },
      { label: 'Deliverables · Confirmed scope only', tone: 'green' as const },
    ],
  },
  {
    id: 'handoff',
    num: '04',
    title: 'Align faster with prioritized questions & clean PDFs.',
    copy: 'Walk into kickoff with High, Medium, and Low priority questions already drafted—and export a clean white brief document when scope is approved.',
    stageTag: 'Chapter 04 · Client Alignment & Export',
    stageHeadline: 'Ready for client sign-off',
    stageBody:
      'One-click Markdown copy, polished follow-up wording via BriefReady Assistant, and clean white PDF handoff.',
    stageItems: [
      { label: 'High Priority · Confirm ERP & API readiness', tone: 'red' as const },
      { label: 'High Priority · Clarify Net-30 vs. checkout', tone: 'red' as const },
      { label: 'Export · Clean white client-ready PDF', tone: 'cyan' as const },
    ],
  },
];

function StoryChapterTrigger({
  chapter,
  isActive,
  onActivate,
}: {
  chapter: (typeof STORY_CHAPTERS)[number];
  isActive: boolean;
  onActivate: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { margin: '-40% 0px -40% 0px' });

  useEffect(() => {
    if (inView) {
      onActivate();
    }
  }, [inView, onActivate]);

  return (
    <div
      ref={ref}
      onClick={onActivate}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
      className={`cursor-pointer border-l-2 pl-6 py-4 transition-all duration-300 ${
        isActive
          ? 'border-[#8257FF] opacity-100'
          : 'border-[rgba(245,247,255,0.12)] opacity-55 hover:opacity-85'
      }`}
    >
      <span className="font-mono text-xs font-medium text-[#37D6E8] tabular-nums">
        Chapter {chapter.num}
      </span>
      <h3 className="mt-1.5 font-display text-xl font-bold text-[#F5F7FF]">
        {chapter.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-[#929BB3]">{chapter.copy}</p>
    </div>
  );
}

export function LandingPage({
  onGoAnalyze,
  onGoBriefs,
  onGoAccount,
  onJudgeDemo,
  isDemoLoading,
}: LandingPageProps) {
  const [sampleIndex, setSampleIndex] = useState(0);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const prismContainerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: prismScroll } = useScroll({
    target: prismContainerRef,
    offset: ['start end', 'end start'],
  });
  const prismScale = useTransform(prismScroll, [0, 0.5, 1], [1.08, 1.02, 1.0]);
  const prismY = useTransform(prismScroll, [0, 1], [-18, 18]);

  const activeSample = PREVIEW_SAMPLES[sampleIndex];
  const activeChapter = STORY_CHAPTERS[activeChapterIdx];

  return (
    <div id="home" className="bg-[#080B16] text-[#F5F7FF]">
      {/* Hero Section with Masked Kinetic Typography */}
      <section className="border-b border-[rgba(245,247,255,0.08)]">
        <div className="mx-auto max-w-7xl px-6 pb-20 pt-14 lg:pb-24 lg:pt-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-6 lg:pt-4">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: LUXURY_EASE }}
                className="text-sm font-medium text-[#37D6E8]"
              >
                Editorial requirements verification · Built for delivery teams
              </motion.p>

              <h1
                className="mt-4 font-display headline-balance font-bold tracking-tight text-[#F5F7FF]"
                style={{ fontSize: 'clamp(2.35rem, 4.3vw, 3.7rem)', lineHeight: 1.07 }}
              >
                <span className="block overflow-hidden">
                  <motion.span
                    className="block"
                    variants={MASKED_LINE_VARIANTS}
                    initial="hidden"
                    animate="visible"
                  >
                    Turn Client Chaos
                  </motion.span>
                </span>
                <span className="block overflow-hidden">
                  <motion.span
                    className="block"
                    variants={MASKED_LINE_VARIANTS}
                    initial="hidden"
                    animate="visible"
                    transition={{ delay: 0.08, duration: 0.65, ease: LUXURY_EASE }}
                  >
                    Into Project Clarity.
                  </motion.span>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16, duration: 0.55, ease: LUXURY_EASE }}
                className="mt-5 max-w-xl text-base leading-relaxed text-[#929BB3] sm:text-[17px]"
              >
                Transform unstructured client requests into actionable project briefs, verified
                requirements, and smarter questions — without guessing.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24, duration: 0.55, ease: LUXURY_EASE }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <MotionButton
                  variant="primary"
                  onClick={onGoAnalyze}
                  className="px-5 py-3 text-sm font-semibold"
                >
                  Generate Your First Brief
                  <ArrowRight className="h-4 w-4" />
                </MotionButton>
                <a
                  href="#scrollytelling"
                  className="inline-flex items-center rounded-lg border border-[rgba(245,247,255,0.14)] px-5 py-3 text-sm font-medium text-[#F5F7FF] hover:bg-[#11172A] transition-colors whitespace-nowrap shrink-0"
                >
                  Explore the Story
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.32, duration: 0.5 }}
                className="mt-6 flex flex-wrap items-center gap-5 text-sm text-[#929BB3]"
              >
                <button
                  type="button"
                  onClick={() => void onJudgeDemo()}
                  disabled={isDemoLoading}
                  className="font-medium text-[#37D6E8] hover:underline cursor-pointer disabled:opacity-60"
                >
                  {isDemoLoading ? 'Opening demo workspace…' : 'Open pre-loaded Judge Demo →'}
                </button>
                <span aria-hidden="true" className="text-[rgba(245,247,255,0.2)]">|</span>
                <button
                  type="button"
                  onClick={onGoBriefs}
                  className="hover:text-[#F5F7FF] transition-colors cursor-pointer"
                >
                  Browse Briefs
                </button>
              </motion.div>
            </div>

            {/* Interactive Annotated Desk Artifact with Figma-style Smart Animate */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.6, ease: LUXURY_EASE }}
              className="lg:col-span-6 rounded-2xl border border-[rgba(245,247,255,0.12)] bg-[#0C1020] shadow-2xl overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(245,247,255,0.08)] bg-[#080B16]/70 px-5 py-3">
                <span className="text-xs font-medium text-[#929BB3]">Interactive brief preview</span>
                <div className="flex items-center gap-1 rounded-md bg-[#080B16] p-0.5 border border-[rgba(245,247,255,0.08)]">
                  {PREVIEW_SAMPLES.map((sample, idx) => {
                    const active = sampleIndex === idx;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setSampleIndex(idx)}
                        className={`relative rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-sample-pill"
                            transition={SNAPPY_SPRING}
                            className="absolute inset-0 rounded bg-[#8257FF]"
                          />
                        )}
                        <span className="relative z-10">{sample.tabLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSample.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: LUXURY_EASE }}
                >
                  <div className="border-b border-[rgba(245,247,255,0.08)] px-5 py-4 bg-[#080B16]/40">
                    <p className="text-xs text-[#929BB3]">{activeSample.sender}</p>
                    <p className="mt-0.5 text-xs font-semibold text-[#F5F7FF]">
                      {activeSample.subject}
                    </p>
                    <p className="mt-3 text-[13px] leading-relaxed text-[#F5F7FF]/85">
                      {activeSample.segments.map((seg, i) => {
                        if (seg.highlight === 'confirmed') {
                          return (
                            <mark
                              key={i}
                              className="rounded-sm bg-emerald-500/15 px-1 py-0.5 text-emerald-200 underline decoration-emerald-400/60 underline-offset-2"
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        if (seg.highlight === 'unclear') {
                          return (
                            <mark
                              key={i}
                              className="rounded-sm bg-amber-500/15 px-1 py-0.5 text-amber-200 underline decoration-amber-400/60 underline-offset-2"
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        return <span key={i}>{seg.text}</span>;
                      })}
                    </p>
                  </div>

                  <div className="divide-y divide-[rgba(245,247,255,0.07)] px-5">
                    {activeSample.extracted.map((row) => (
                      <div key={row.title} className="flex items-start justify-between gap-4 py-3.5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F5F7FF]">{row.title}</p>
                          <p className="mt-0.5 text-xs text-[#929BB3]">{row.note}</p>
                        </div>
                        <span
                          className={`shrink-0 text-xs font-semibold ${
                            row.status === 'confirmed'
                              ? 'text-emerald-400'
                              : row.status === 'unclear'
                              ? 'text-amber-300'
                              : 'text-red-400'
                          }`}
                        >
                          {row.status === 'confirmed'
                            ? 'Confirmed'
                            : row.status === 'unclear'
                            ? 'Unclear'
                            : 'Missing'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-[rgba(245,247,255,0.08)] bg-[#080B16]/70 px-5 py-4 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#929BB3]">
                        Timeline:{' '}
                        <span className="text-[#F5F7FF]">{activeSample.briefFields.timeline}</span>
                      </span>
                      <span className="text-[#929BB3]">
                        Budget:{' '}
                        <span className="font-medium text-amber-300">
                          {activeSample.briefFields.budget}
                        </span>
                      </span>
                    </div>
                    <p className="text-[#929BB3]">
                      <span className="font-medium text-[#37D6E8]">Top question:</span>{' '}
                      {activeSample.briefFields.nextQuestion}
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Scrollytelling Narrative Stage */}
      <section
        id="scrollytelling"
        className="border-b border-[rgba(245,247,255,0.08)] bg-[#0C1020] py-20 lg:py-28"
      >
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            variants={REVEAL_UP_VARIANTS}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-semibold text-[#37D6E8]">Scroll-driven workflow</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F7FF] headline-balance">
              From unstructured inbox thread to verified client brief
            </h2>
          </motion.div>

          <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            {/* Scroll Chapters */}
            <div className="lg:col-span-5 space-y-10 lg:py-6">
              {STORY_CHAPTERS.map((ch, idx) => (
                <StoryChapterTrigger
                  key={ch.id}
                  chapter={ch}
                  isActive={activeChapterIdx === idx}
                  onActivate={() => setActiveChapterIdx(idx)}
                />
              ))}
            </div>

            {/* Sticky Smart-Animate Visual Stage */}
            <div className="lg:col-span-7 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-[rgba(245,247,255,0.12)] bg-[#080B16] p-6 sm:p-8 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[rgba(245,247,255,0.08)] pb-4">
                  <span className="font-mono text-xs text-[#37D6E8] tabular-nums">
                    {activeChapter.stageTag}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {STORY_CHAPTERS.map((ch, idx) => (
                      <button
                        key={ch.id}
                        type="button"
                        aria-label={`Jump to chapter ${ch.num}`}
                        onClick={() => setActiveChapterIdx(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          activeChapterIdx === idx
                            ? 'w-6 bg-[#8257FF]'
                            : 'w-2 bg-[rgba(245,247,255,0.2)] hover:bg-[rgba(245,247,255,0.4)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeChapter.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.32, ease: LUXURY_EASE }}
                    className="mt-6 space-y-6"
                  >
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#F5F7FF]">
                        {activeChapter.stageHeadline}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#929BB3]">
                        {activeChapter.stageBody}
                      </p>
                    </div>

                    <div className="divide-y divide-[rgba(245,247,255,0.07)] rounded-xl border border-[rgba(245,247,255,0.08)] bg-[#0C1020]">
                      {activeChapter.stageItems.map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center justify-between px-4 py-3 text-sm"
                        >
                          <span className="text-[#F5F7FF]">{item.label}</span>
                          <span
                            className={`h-2 w-2 rounded-full ${
                              item.tone === 'green'
                                ? 'bg-emerald-400'
                                : item.tone === 'amber'
                                ? 'bg-amber-400'
                                : item.tone === 'red'
                                ? 'bg-red-400'
                                : item.tone === 'cyan'
                                ? 'bg-[#37D6E8]'
                                : 'bg-[#929BB3]'
                            }`}
                          />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities & Human Control Ledger */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:py-24">
        <motion.div
          variants={STAGGER_CONTAINER_VARIANTS}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="grid grid-cols-1 gap-12 lg:grid-cols-12"
        >
          <motion.div variants={REVEAL_UP_VARIANTS} className="lg:col-span-4">
            <p className="text-xs font-semibold text-[#8257FF]">Built for accountability</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F7FF] headline-balance">
              Every decision traces back to verified evidence.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#929BB3]">
              Explore the complete 4-page workflow—from raw intake analysis to saved brief
              libraries and context-aware follow-ups.
            </p>
            <div className="mt-6">
              <MotionButton
                variant="secondary"
                onClick={onGoAnalyze}
                className="px-4 py-2.5 text-xs font-semibold"
              >
                Open Analyze Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </MotionButton>
            </div>
          </motion.div>

          <div className="lg:col-span-8 divide-y divide-[rgba(245,247,255,0.08)] border-y border-[rgba(245,247,255,0.08)]">
            {[
              {
                title: 'Verbatim Client Quotations & Reclassification',
                detail:
                  'Inspect the exact phrase behind every Confirmed or Unclear requirement, override classifications, and save team notes.',
              },
              {
                title: '10-Section Project Brief & White Client PDF',
                detail:
                  'Edit overview, objectives, scope, timeline, and budget inline, keeping unverified fields explicitly marked “To be confirmed”.',
              },
              {
                title: 'Confirmed-Only Deliverables Checklist',
                detail:
                  'Track completion percentages against deliverables derived exclusively from confirmed scope.',
              },
              {
                title: 'Prioritized Questions & BriefReady Assistant',
                detail:
                  'Sort High, Medium, and Low priority gaps, polish outreach wording, and query your brief context without hallucinations.',
              },
            ].map((feat) => (
              <motion.div
                key={feat.title}
                variants={REVEAL_UP_VARIANTS}
                whileHover={{ x: 4 }}
                transition={{ duration: 0.18, ease: LUXURY_EASE }}
                className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:gap-6"
              >
                <h3 className="sm:col-span-5 font-display text-base font-semibold text-[#F5F7FF]">
                  {feat.title}
                </h3>
                <p className="sm:col-span-7 text-sm leading-relaxed text-[#929BB3]">
                  {feat.detail}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Parallax Editorial Image & Human Manifesto */}
      <section className="border-t border-[rgba(245,247,255,0.08)] bg-[#0C1020] py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12 items-stretch">
          <motion.div
            variants={REVEAL_UP_VARIANTS}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            className="lg:col-span-6 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-[#37D6E8]">Our core principle</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F5F7FF] headline-balance">
                Clarity without assumptions. Structure without guesswork. Human control at every
                step.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#929BB3]">
                BriefReady accelerates requirements discovery while keeping human judgment in
                command—surfacing evidence, preserving uncertainty honestly, and preparing sharper
                client conversations.
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-[#F5F7FF]/90">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Confirmed requirements validated against source text</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#37D6E8] shrink-0" />
                  <span>Full inline editing across brief, deliverables, and questions</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 border-t border-[rgba(245,247,255,0.08)] pt-6">
              <p className="flex items-start gap-2.5 text-sm italic text-[#F5F7FF]/90">
                <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#8257FF]" />
                <span>
                  “We cut client scoping calls in half because every unclear line already had a
                  written follow-up ready before our kickoff.”
                </span>
              </p>
              <p className="mt-2 text-xs text-[#929BB3]">
                Elena Vance · Agency Principal, Northstar Digital
              </p>
            </div>
          </motion.div>

          <div
            ref={prismContainerRef}
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#080B16]"
          >
            {!imageFailed ? (
              <motion.img
                style={{ scale: prismScale, y: prismY }}
                src="/src/assets/images/editorial_clarity_glass_1796528129714.jpg"
                alt="Architectural glass prism refracting light into clear distinct beams"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover min-h-[280px] lg:h-full will-change-transform"
              />
            ) : (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center p-8 text-center">
                <BrandMark className="h-10 w-10" />
                <p className="mt-3 font-display text-base font-semibold text-[#F5F7FF]">
                  Evidence-First Project Scoping
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <motion.div
          variants={REVEAL_UP_VARIANTS}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#11172A] px-7 py-10 sm:flex-row sm:items-center sm:px-10"
        >
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F7FF] headline-balance">
              Bring rhythm and clarity to your next client kickoff.
            </h2>
            <p className="mt-1.5 text-sm text-[#929BB3]">
              Start analyzing requests or step straight into the pre-populated Judge Demo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <MotionButton
              variant="primary"
              onClick={onGoAnalyze}
              className="px-5 py-2.5 text-sm font-semibold"
            >
              Generate Your First Brief
            </MotionButton>
            <MotionButton
              variant="secondary"
              disabled={isDemoLoading}
              onClick={() => void onJudgeDemo()}
              className="px-5 py-2.5 text-sm font-medium"
            >
              {isDemoLoading ? 'Opening Demo…' : 'Try Judge Demo'}
            </MotionButton>
          </div>
        </motion.div>
      </section>

      {/* Quiet 4-Page Footer */}
      <footer className="border-t border-[rgba(245,247,255,0.08)] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-[#929BB3] sm:flex-row">
          <div className="flex items-center gap-2 text-[#F5F7FF] font-medium">
            <BrandMark className="h-5 w-5" />
            <span>BriefReady</span>
            <span aria-hidden="true" className="text-[#929BB3]">·</span>
            <span className="font-normal text-[#929BB3]">Human-reviewed project briefs</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onGoAnalyze} className="hover:text-[#F5F7FF] cursor-pointer">
              Analyze
            </button>
            <button type="button" onClick={onGoBriefs} className="hover:text-[#F5F7FF] cursor-pointer">
              Briefs
            </button>
            <button type="button" onClick={onGoAccount} className="hover:text-[#F5F7FF] cursor-pointer">
              Account
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
