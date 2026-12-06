import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Edit3,
  MessageSquareText,
  PenLine,
  Plus,
  Quote,
  Save,
  Trash2,
} from 'lucide-react';
import { MotionButton } from '../components/MotionButton';
import { PriorityBadge, RequirementStatusBadge } from '../components/StatusLabel';
import { useToast } from '../components/Toast';
import { api, ApiError } from '../services/api';
import type {
  BriefRecord,
  DeliverableItem,
  ProjectBriefContent,
  QuestionItem,
  QuestionPriority,
  RequirementItem,
  RequirementStatus,
  UserProfile,
} from '../types/brief';
import { LUXURY_EASE, SNAPPY_SPRING } from '../utils/motion';
import { exportBriefToPdf, formatBriefMarkdown } from '../utils/pdfExport';

type ResultTab = 'overview' | 'requirements' | 'brief' | 'deliverables' | 'questions';

interface AnalysisResultsPageProps {
  brief: BriefRecord;
  user: UserProfile;
  onBriefUpdated: (updated: BriefRecord) => void;
  onOpenAssistant: () => void;
  onBackToList: () => void;
}

export function AnalysisResultsPage({
  brief,
  user,
  onBriefUpdated,
  onOpenAssistant,
  onBackToList,
}: AnalysisResultsPageProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');

  const [projectName, setProjectName] = useState(brief.projectName);
  const [requirements, setRequirements] = useState<RequirementItem[]>(brief.requirements);
  const [projectBrief, setProjectBrief] = useState<ProjectBriefContent>(brief.projectBrief);
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>(brief.deliverables);
  const [questions, setQuestions] = useState<QuestionItem[]>(brief.questions);

  const [reqFilter, setReqFilter] = useState<'all' | RequirementStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | QuestionPriority>(
    user.preferences.defaultQuestionPriority
  );
  const [editingBrief, setEditingBrief] = useState(false);
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [rewordingQuestionId, setRewordingQuestionId] = useState<string | null>(null);
  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');
  const [editingDeliverableId, setEditingDeliverableId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setProjectName(brief.projectName);
    setRequirements(brief.requirements);
    setProjectBrief(brief.projectBrief);
    setDeliverables(brief.deliverables);
    setQuestions(brief.questions);
  }, [brief]);

  const counts = useMemo(() => {
    const confirmed = requirements.filter((r) => r.status === 'confirmed').length;
    const unclear = requirements.filter((r) => r.status === 'unclear').length;
    const missing = requirements.filter((r) => r.status === 'missing').length;
    const doneDeliv = deliverables.filter((d) => d.completed).length;
    const delivPct = deliverables.length
      ? Math.round((doneDeliv / deliverables.length) * 100)
      : 0;
    return { confirmed, unclear, missing, doneDeliv, delivPct };
  }, [requirements, deliverables]);

  const persistChanges = async (
    overrides?: {
      projectName?: string;
      requirements?: RequirementItem[];
      projectBrief?: ProjectBriefContent;
      deliverables?: DeliverableItem[];
      questions?: QuestionItem[];
    },
    silent = false
  ) => {
    setSaving(true);
    try {
      const res = await api.updateBrief(brief.id, {
        projectName: overrides?.projectName ?? projectName,
        requirements: overrides?.requirements ?? requirements,
        projectBrief: overrides?.projectBrief ?? projectBrief,
        deliverables: overrides?.deliverables ?? deliverables,
        questions: overrides?.questions ?? questions,
      });
      onBriefUpdated(res.brief);
      if (!silent) {
        showToast('Changes saved.', 'success');
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyBrief = async () => {
    try {
      const currentSnapshot: BriefRecord = {
        ...brief,
        projectName,
        requirements,
        projectBrief,
        deliverables,
        questions,
      };
      await navigator.clipboard.writeText(formatBriefMarkdown(currentSnapshot));
      showToast('Project brief copied to clipboard.', 'success');
    } catch {
      showToast('Clipboard permission denied in browser.', 'error');
    }
  };

  const handleExportPdf = () => {
    const currentSnapshot: BriefRecord = {
      ...brief,
      projectName,
      requirements,
      projectBrief,
      deliverables,
      questions,
    };
    exportBriefToPdf(currentSnapshot, user.preferences.defaultPdfTheme);
    showToast('Client-ready PDF downloaded.', 'success');
  };

  const handleUpdateRequirement = (
    id: string,
    patch: Partial<RequirementItem>,
    saveImmediately = false
  ) => {
    const next = requirements.map((r) => (r.id === id ? { ...r, ...patch } : r));
    setRequirements(next);
    if (saveImmediately) {
      void persistChanges({ requirements: next });
    }
  };

  const handleToggleDeliverable = (id: string) => {
    const next = deliverables.map((d) =>
      d.id === id ? { ...d, completed: !d.completed } : d
    );
    setDeliverables(next);
    void persistChanges({ deliverables: next }, true);
  };

  const handleAddDeliverable = () => {
    const title = newDeliverableTitle.trim();
    if (!title) return;
    const next: DeliverableItem[] = [
      ...deliverables,
      {
        id: `del-${Date.now()}`,
        title,
        completed: false,
        sourceRequirement: 'Added during human review',
      },
    ];
    setDeliverables(next);
    setNewDeliverableTitle('');
    void persistChanges({ deliverables: next });
  };

  const handleDeleteDeliverable = (id: string) => {
    const next = deliverables.filter((d) => d.id !== id);
    setDeliverables(next);
    void persistChanges({ deliverables: next });
  };

  const handleCopyQuestion = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Question copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy question.', 'error');
    }
  };

  const handleRewordQuestion = async (q: QuestionItem) => {
    setRewordingQuestionId(q.id);
    try {
      const res = await api.rewordQuestion({
        briefId: brief.id,
        question: q.question,
        reason: q.reason,
      });
      const next = questions.map((item) =>
        item.id === q.id ? { ...item, question: res.reworded } : item
      );
      setQuestions(next);
      await persistChanges({ questions: next }, true);
      showToast('Question wording polished.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to polish question.', 'error');
    } finally {
      setRewordingQuestionId(null);
    }
  };

  const filteredRequirements = requirements.filter((r) =>
    reqFilter === 'all' ? true : r.status === reqFilter
  );

  const filteredQuestions = questions.filter((q) =>
    priorityFilter === 'all' ? true : q.priority === priorityFilter
  );

  const updateArrayBriefField = (
    field:
      | 'objectives'
      | 'scope'
      | 'features'
      | 'designRequirements'
      | 'technicalRequirements'
      | 'constraints',
    rawLines: string
  ) => {
    const arr = rawLines
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    setProjectBrief((prev) => ({
      ...prev,
      [field]: arr.length > 0 ? arr : ['To be confirmed'],
    }));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[rgba(245,247,255,0.08)] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 text-xs text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Project Briefs
          </button>
          <h1 className="mt-1.5 truncate font-display text-2xl font-bold text-[#F5F7FF]">
            {projectName}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#929BB3] tabular-nums">
            <span>Last edited {new Date(brief.updatedAt).toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">{counts.confirmed} confirmed</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">{counts.unclear} unclear</span>
            <span aria-hidden="true">·</span>
            <span className="text-red-300">{counts.missing} missing</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <MotionButton
            type="button"
            variant="secondary"
            onClick={onOpenAssistant}
            className="px-3.5 py-2 text-xs font-medium hover:border-[#37D6E8]/45 hover:text-[#37D6E8]"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Ask Assistant
          </MotionButton>
          <MotionButton
            type="button"
            variant="secondary"
            onClick={() => void handleCopyBrief()}
            className="px-3.5 py-2 text-xs font-medium"
          >
            <ClipboardCopy className="h-3.5 w-3.5" />
            Copy Brief
          </MotionButton>
          <MotionButton
            type="button"
            variant="primary"
            onClick={handleExportPdf}
            className="px-3.5 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </MotionButton>
        </div>
      </div>

      {/* Underline Tab Navigation with Smart-Animate sliding underline */}
      <div className="flex items-center gap-6 overflow-x-auto border-b border-[rgba(245,247,255,0.08)]">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'requirements', label: `Requirements (${requirements.length})` },
            { id: 'brief', label: 'Project Brief' },
            { id: 'deliverables', label: `Deliverables (${deliverables.length})` },
            { id: 'questions', label: `Questions (${questions.length})` },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative pb-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#F5F7FF]' : 'text-[#929BB3] hover:text-[#F5F7FF]'
              }`}
            >
              {tab.label}
              {isActive && (
                <motion.span
                  layoutId="analysis-result-tab"
                  transition={SNAPPY_SPRING}
                  className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#8257FF]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[rgba(245,247,255,0.08)] rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] sm:grid-cols-4">
            <div className="p-4 sm:p-5">
              <p className="text-xs text-[#929BB3]">Confirmed</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                {counts.confirmed}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-[#929BB3]">Unclear</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
                {counts.unclear}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-[#929BB3]">Missing</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-red-400 tabular-nums">
                {counts.missing}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-[#929BB3]">Deliverables</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#37D6E8] tabular-nums">
                {counts.delivPct}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
                  Project summary
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#F5F7FF]/90">
                  {projectBrief.overview}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-[rgba(245,247,255,0.08)] pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-[#929BB3]">Timeline</p>
                  <p
                    className={`mt-1 text-sm ${
                      projectBrief.timeline.toLowerCase().includes('to be confirmed')
                        ? 'font-medium text-amber-300'
                        : 'text-[#F5F7FF]'
                    }`}
                  >
                    {projectBrief.timeline}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#929BB3]">Budget</p>
                  <p
                    className={`mt-1 text-sm ${
                      projectBrief.budget.toLowerCase().includes('to be confirmed')
                        ? 'font-medium text-amber-300'
                        : 'text-[#F5F7FF]'
                    }`}
                  >
                    {projectBrief.budget}
                  </p>
                </div>
              </div>

              <div className="border-t border-[rgba(245,247,255,0.08)] pt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('requirements')}
                  className="rounded-lg border border-[rgba(245,247,255,0.14)] px-3.5 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-[#11172A] cursor-pointer"
                >
                  Review quotes & statuses
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('questions')}
                  className="rounded-lg border border-[rgba(245,247,255,0.14)] px-3.5 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-[#11172A] cursor-pointer"
                >
                  View client questions
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] p-6">
              <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
                Client’s original message
              </h2>
              <p className="mt-1 text-xs text-[#929BB3]">
                Unedited source transcript
              </p>
              <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-[rgba(245,247,255,0.07)] bg-[#080B16] p-4 text-xs leading-relaxed text-[#F5F7FF]/85 whitespace-pre-wrap">
                {brief.rawRequest}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REQUIREMENTS */}
      {activeTab === 'requirements' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#0C1020] p-1 border border-[rgba(245,247,255,0.08)]">
              {(
                [
                  { id: 'all', label: `All (${requirements.length})` },
                  { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
                  { id: 'unclear', label: `Unclear (${counts.unclear})` },
                  { id: 'missing', label: `Missing (${counts.missing})` },
                ] as const
              ).map((f) => {
                const active = reqFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReqFilter(f.id)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="req-filter-pill"
                        transition={SNAPPY_SPRING}
                        className="absolute inset-0 rounded-md bg-[#8257FF]"
                      />
                    )}
                    <span className="relative z-10">{f.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#929BB3]">
              Adjust any classification or leave review notes for your team.
            </p>
          </div>

          <div className="divide-y divide-[rgba(245,247,255,0.08)] rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020]">
            {filteredRequirements.map((req) => {
              const isEditing = editingReqId === req.id;
              return (
                <div key={req.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-base font-semibold text-[#F5F7FF]">
                          {req.title}
                        </h3>
                        <RequirementStatusBadge status={req.status} />
                      </div>
                      <p className="text-sm text-[#929BB3]">{req.description}</p>
                    </div>

                    {user.preferences.showConfidenceScores && typeof req.confidence === 'number' && (
                      <span className="font-mono text-xs text-[#929BB3] tabular-nums shrink-0">
                        {req.confidence >= 85
                          ? 'High certainty'
                          : req.confidence >= 65
                          ? 'Moderate certainty'
                          : 'Low certainty'}{' '}
                        · {req.confidence}%
                      </span>
                    )}
                  </div>

                  {/* Clean Margin Quote */}
                  <div className="rounded-lg bg-[#080B16] px-4 py-3 border border-[rgba(245,247,255,0.06)]">
                    <p className="flex items-start gap-2 text-sm italic text-[#F5F7FF]/90">
                      <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#37D6E8]" />
                      <span>“{req.evidence}”</span>
                    </p>
                    <p className="mt-1.5 text-xs text-[#929BB3]">{req.reason}</p>
                  </div>

                  {req.userNotes && !isEditing && (
                    <div className="rounded-lg border border-[#8257FF]/30 bg-[#8257FF]/10 px-3.5 py-2.5 text-xs text-[#F5F7FF]">
                      <span className="font-semibold text-[#8257FF]">Team note: </span>
                      {req.userNotes}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-xs text-[#929BB3]">Status:</span>
                      {(['confirmed', 'unclear', 'missing'] as const).map((statusOption) => (
                        <button
                          key={statusOption}
                          type="button"
                          onClick={() =>
                            handleUpdateRequirement(req.id, { status: statusOption }, true)
                          }
                          className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                            req.status === statusOption
                              ? 'bg-[#F5F7FF] text-[#080B16]'
                              : 'border border-[rgba(245,247,255,0.12)] text-[#929BB3] hover:text-[#F5F7FF]'
                          }`}
                        >
                          {statusOption}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingReqId(isEditing ? null : req.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#37D6E8] hover:underline cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {isEditing ? 'Close note' : req.userNotes ? 'Edit note' : 'Add note'}
                    </button>
                  </div>

                  {isEditing && (
                    <div className="space-y-2.5 pt-1">
                      <textarea
                        rows={2}
                        value={req.userNotes ?? ''}
                        onChange={(e) =>
                          handleUpdateRequirement(req.id, { userNotes: e.target.value })
                        }
                        placeholder="Write a review note, follow-up outcome, or scope caveat…"
                        className="w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] p-3 text-xs text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReqId(null);
                            void persistChanges();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#8257FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7144F5] cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Save note
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PROJECT BRIEF (Calm Document Sheet) */}
      {activeTab === 'brief' && (
        <div className="mx-auto max-w-4xl rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] p-6 sm:p-9 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(245,247,255,0.08)] pb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F5F7FF]">
                {projectName}
              </h2>
              <p className="mt-1 text-xs text-[#929BB3]">
                Built strictly from confirmed statements. Unverified fields stay “To be confirmed”.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {editingBrief ? (
                <MotionButton
                  type="button"
                  variant="primary"
                  disabled={saving}
                  onClick={() => {
                    setEditingBrief(false);
                    void persistChanges();
                  }}
                  className="px-4 py-2 text-xs font-semibold"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save Changes'}
                </MotionButton>
              ) : (
                <MotionButton
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingBrief(true)}
                  className="px-4 py-2 text-xs font-medium"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Brief
                </MotionButton>
              )}
            </div>
          </div>

          {editingBrief ? (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#929BB3]">Project Name</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#929BB3]">Project Overview</label>
                <textarea
                  rows={3}
                  value={projectBrief.overview}
                  onChange={(e) =>
                    setProjectBrief((p) => ({ ...p, overview: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] p-3 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#929BB3]">Target Audience</label>
                  <input
                    type="text"
                    value={projectBrief.targetAudience}
                    onChange={(e) =>
                      setProjectBrief((p) => ({ ...p, targetAudience: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#929BB3]">Timeline</label>
                  <input
                    type="text"
                    value={projectBrief.timeline}
                    onChange={(e) =>
                      setProjectBrief((p) => ({ ...p, timeline: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#929BB3]">Budget</label>
                  <input
                    type="text"
                    value={projectBrief.budget}
                    onChange={(e) =>
                      setProjectBrief((p) => ({ ...p, budget: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
              </div>

              {(
                [
                  { key: 'objectives', label: 'Project Objectives (one per line)' },
                  { key: 'scope', label: 'Confirmed Scope (one per line)' },
                  { key: 'features', label: 'Required Features (one per line)' },
                  { key: 'designRequirements', label: 'Design Requirements (one per line)' },
                  { key: 'technicalRequirements', label: 'Technical Requirements (one per line)' },
                  { key: 'constraints', label: 'Constraints (one per line)' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium text-[#929BB3]">
                    {field.label}
                  </label>
                  <textarea
                    rows={3}
                    value={projectBrief[field.key].join('\n')}
                    onChange={(e) => updateArrayBriefField(field.key, e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] p-3 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-7">
              <section>
                <h3 className="text-xs font-semibold text-[#929BB3]">Project Overview</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#F5F7FF]">
                  {projectBrief.overview}
                </p>
              </section>

              <section className="grid grid-cols-1 gap-6 border-y border-[rgba(245,247,255,0.08)] py-5 md:grid-cols-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#929BB3]">Target Audience</h3>
                  <p
                    className={`mt-1.5 text-sm ${
                      projectBrief.targetAudience.toLowerCase().includes('to be confirmed')
                        ? 'italic text-amber-300'
                        : 'text-[#F5F7FF]'
                    }`}
                  >
                    {projectBrief.targetAudience}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#929BB3]">Timeline</h3>
                  <p
                    className={`mt-1.5 text-sm ${
                      projectBrief.timeline.toLowerCase().includes('to be confirmed')
                        ? 'italic text-amber-300'
                        : 'text-[#F5F7FF]'
                    }`}
                  >
                    {projectBrief.timeline}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#929BB3]">Budget</h3>
                  <p
                    className={`mt-1.5 text-sm ${
                      projectBrief.budget.toLowerCase().includes('to be confirmed')
                        ? 'italic text-amber-300'
                        : 'text-[#F5F7FF]'
                    }`}
                  >
                    {projectBrief.budget}
                  </p>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {(
                  [
                    { key: 'objectives', title: 'Project Objectives' },
                    { key: 'scope', title: 'Confirmed Scope' },
                    { key: 'features', title: 'Required Features' },
                    { key: 'designRequirements', title: 'Design Requirements' },
                    { key: 'technicalRequirements', title: 'Technical Requirements' },
                    { key: 'constraints', title: 'Constraints' },
                  ] as const
                ).map((section) => (
                  <section key={section.key}>
                    <h3 className="font-display text-sm font-semibold text-[#F5F7FF] border-b border-[rgba(245,247,255,0.07)] pb-2">
                      {section.title}
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm">
                      {projectBrief[section.key].map((item, idx) => {
                        const isTbc = item.toLowerCase().includes('to be confirmed');
                        return (
                          <li
                            key={`${section.key}-${idx}`}
                            className={`flex items-start gap-2.5 ${
                              isTbc ? 'italic text-amber-300' : 'text-[#929BB3]'
                            }`}
                          >
                            <span className="mt-2 h-1 w-1 rounded-full bg-[#37D6E8] shrink-0" />
                            <span>{item}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DELIVERABLES */}
      {activeTab === 'deliverables' && (
        <div className="rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F7FF]">
                Confirmed Deliverables
              </h2>
              <p className="text-xs text-[#929BB3]">
                Built only from confirmed requirements. Check items off or add custom deliverables.
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono text-lg font-semibold text-[#37D6E8] tabular-nums">
                {counts.delivPct}%
              </span>
              <p className="text-xs text-[#929BB3] tabular-nums">
                {counts.doneDeliv} of {deliverables.length} complete
              </p>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#080B16]">
            <motion.div
              animate={{ width: `${counts.delivPct}%` }}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              className="h-full rounded-full bg-[#37D6E8]"
            />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newDeliverableTitle}
              onChange={(e) => setNewDeliverableTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDeliverable();
                }
              }}
              placeholder="Add a custom deliverable…"
              className="flex-1 rounded-lg border border-[rgba(245,247,255,0.12)] bg-[#080B16] px-3.5 py-2 text-sm text-[#F5F7FF] placeholder-[#929BB3]/55 focus:border-[#8257FF] focus:outline-none"
            />
            <MotionButton
              type="button"
              variant="primary"
              onClick={handleAddDeliverable}
              className="px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              Add Deliverable
            </MotionButton>
          </div>

          <div className="divide-y divide-[rgba(245,247,255,0.07)] border-t border-[rgba(245,247,255,0.07)]">
            {deliverables.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#929BB3]">
                No confirmed deliverables yet. Confirm requirements or add custom deliverables above.
              </div>
            ) : (
              deliverables.map((item) => {
                const isEditing = editingDeliverableId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => handleToggleDeliverable(item.id)}
                        aria-label={`Mark ${item.title} ${item.completed ? 'incomplete' : 'complete'}`}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                          item.completed
                            ? 'border-emerald-500 bg-emerald-500 text-[#080B16]'
                            : 'border-[rgba(245,247,255,0.24)] hover:border-[#8257FF]'
                        }`}
                      >
                        <AnimatePresence>
                          {item.completed && (
                            <motion.svg
                              viewBox="0 0 14 14"
                              fill="none"
                              className="h-3.5 w-3.5"
                              initial={{ opacity: 0, scale: 0.7 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.7 }}
                              transition={{ duration: 0.18 }}
                            >
                              <motion.path
                                d="M3 7.5L5.8 10.2L11.2 4.2"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.22, ease: LUXURY_EASE }}
                              />
                            </motion.svg>
                          )}
                        </AnimatePresence>
                      </motion.button>

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              setDeliverables((prev) =>
                                prev.map((d) =>
                                  d.id === item.id ? { ...d, title: e.target.value } : d
                                )
                              )
                            }
                            onBlur={() => {
                              setEditingDeliverableId(null);
                              void persistChanges({ deliverables }, true);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                setEditingDeliverableId(null);
                                void persistChanges({ deliverables });
                              }
                            }}
                            autoFocus
                            className="w-full rounded border border-[#8257FF] bg-[#080B16] px-2.5 py-1 text-sm text-[#F5F7FF] focus:outline-none"
                          />
                        ) : (
                          <p
                            className={`text-sm font-medium ${
                              item.completed ? 'line-through text-[#929BB3]' : 'text-[#F5F7FF]'
                            }`}
                          >
                            {item.title}
                          </p>
                        )}
                        {item.sourceRequirement && (
                          <p className="mt-0.5 text-xs text-[#929BB3]">
                            From: {item.sourceRequirement}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingDeliverableId(isEditing ? null : item.id)}
                        aria-label="Edit deliverable"
                        className="rounded p-1.5 text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDeliverable(item.id)}
                        aria-label="Delete deliverable"
                        className="rounded p-1.5 text-[#929BB3] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: QUESTIONS */}
      {activeTab === 'questions' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#0C1020] p-1 border border-[rgba(245,247,255,0.08)]">
              {(
                [
                  { id: 'all', label: 'All Priorities' },
                  { id: 'high', label: 'High Priority' },
                  { id: 'medium', label: 'Medium Priority' },
                  { id: 'low', label: 'Low Priority' },
                ] as const
              ).map((p) => {
                const active = priorityFilter === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPriorityFilter(p.id)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-white' : 'text-[#929BB3] hover:text-[#F5F7FF]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="q-priority-pill"
                        transition={SNAPPY_SPRING}
                        className="absolute inset-0 rounded-md bg-[#8257FF]"
                      />
                    )}
                    <span className="relative z-10">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[rgba(245,247,255,0.08)] rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020]">
            {filteredQuestions.map((q) => {
              const isEditing = editingQuestionId === q.id;
              return (
                <div
                  key={q.id}
                  className={`p-5 sm:p-6 space-y-3 ${q.resolved ? 'opacity-65' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <PriorityBadge priority={q.priority} />
                      <span className="text-xs text-[#929BB3]">
                        Related to{' '}
                        <strong className="font-medium text-[#F5F7FF]">
                          {q.relatedRequirement}
                        </strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = questions.map((item) =>
                          item.id === q.id ? { ...item, resolved: !item.resolved } : item
                        );
                        setQuestions(next);
                        void persistChanges({ questions: next }, true);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        q.resolved
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'border border-[rgba(245,247,255,0.14)] text-[#929BB3] hover:text-[#F5F7FF]'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {q.resolved ? 'Answered' : 'Mark Answered'}
                    </button>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={q.question}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id ? { ...item, question: e.target.value } : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#8257FF] bg-[#080B16] p-3 text-sm text-[#F5F7FF] focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuestionId(null);
                            void persistChanges({ questions });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#8257FF] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Save Question
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[15px] font-medium leading-relaxed text-[#F5F7FF]">
                      {q.question}
                    </p>
                  )}

                  <p className="text-xs text-[#929BB3]">Why ask: {q.reason}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyQuestion(q.question)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(245,247,255,0.12)] px-3 py-1.5 text-xs font-medium text-[#F5F7FF] hover:bg-[#11172A] cursor-pointer"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingQuestionId(isEditing ? null : q.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(245,247,255,0.12)] px-3 py-1.5 text-xs font-medium text-[#929BB3] hover:text-[#F5F7FF] hover:bg-[#11172A] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={rewordingQuestionId === q.id}
                      onClick={() => void handleRewordQuestion(q)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(245,247,255,0.12)] px-3 py-1.5 text-xs font-medium text-[#37D6E8] hover:border-[#37D6E8]/40 hover:bg-[#11172A] cursor-pointer disabled:opacity-50"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      {rewordingQuestionId === q.id ? 'Polishing…' : 'Polish wording'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
