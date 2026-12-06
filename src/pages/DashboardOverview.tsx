import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  FilePlus2,
  FolderOpen,
  Search,
} from 'lucide-react';
import type { BriefRecord, UserProfile } from '../types/brief';

interface DashboardOverviewProps {
  user: UserProfile;
  briefs: BriefRecord[];
  loading: boolean;
  onCreateNew: () => void;
  onOpenBrief: (briefId: string) => void;
}

function useAnimatedNumber(target: number) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    const start = 0;
    const duration = 320;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target]);
  return value;
}

export function DashboardOverview({
  user,
  briefs,
  loading,
  onCreateNew,
  onOpenBrief,
}: DashboardOverviewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'has-gaps' | 'complete'>('all');

  const stats = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    let openQuestions = 0;

    for (const brief of briefs) {
      for (const req of brief.requirements) {
        if (req.status === 'confirmed') confirmed += 1;
        else if (req.status === 'unclear') unclear += 1;
        else missing += 1;
      }
      openQuestions += brief.questions.filter((q) => !q.resolved).length;
    }

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentlyEdited = briefs.filter(
      (b) => new Date(b.updatedAt).getTime() >= sevenDaysAgo
    ).length;

    return {
      totalBriefs: briefs.length,
      confirmed,
      unclear,
      missing,
      openQuestions,
      recentlyEdited,
    };
  }, [briefs]);

  const animTotal = useAnimatedNumber(stats.totalBriefs);
  const animConfirmed = useAnimatedNumber(stats.confirmed);
  const animQuestions = useAnimatedNumber(stats.openQuestions);
  const animRecent = useAnimatedNumber(stats.recentlyEdited);

  const filteredBriefs = useMemo(() => {
    return briefs.filter((brief) => {
      const matchesSearch =
        !searchQuery.trim() ||
        brief.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        brief.projectBrief.overview.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      const openQ = brief.questions.filter((q) => !q.resolved).length;
      if (statusFilter === 'has-gaps') return openQ > 0;
      if (statusFilter === 'complete') return openQ === 0;
      return true;
    });
  }, [briefs, searchQuery, statusFilter]);

  const totalRequirements = stats.confirmed + stats.unclear + stats.missing;
  const confirmedPct = totalRequirements
    ? Math.round((stats.confirmed / totalRequirements) * 100)
    : 0;
  const unclearPct = totalRequirements
    ? Math.round((stats.unclear / totalRequirements) * 100)
    : 0;
  const missingPct = totalRequirements
    ? Math.max(0, 100 - confirmedPct - unclearPct)
    : 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-14 w-2/3 animate-pulse rounded-lg bg-[#11172A]" />
        <div className="h-24 animate-pulse rounded-xl bg-[#11172A]" />
        <div className="h-64 animate-pulse rounded-xl bg-[#11172A]" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-8"
    >
      {/* Welcome Row */}
      <div className="flex flex-col gap-4 border-b border-[rgba(245,247,255,0.08)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#929BB3]">
            {user.name} · {user.roleTitle}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#F5F7FF] sm:text-3xl headline-balance">
            Good morning! Ready to bring clarity to your projects?
          </h1>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#8257FF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7144F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          Create New Brief
        </button>
      </div>

      {/* Unified Architectural Metrics Strip (replaces 4 detached stat boxes) */}
      <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[rgba(245,247,255,0.08)] rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] sm:grid-cols-4">
        <div className="p-5">
          <p className="text-xs text-[#929BB3]">Briefs generated</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F5F7FF] tabular-nums">
            {animTotal}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#929BB3]">Confirmed requirements</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {animConfirmed}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#929BB3]">Open client questions</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
            {animQuestions}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#929BB3]">Edited this week</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#37D6E8] tabular-nums">
            {animRecent}
          </p>
        </div>
      </div>

      {/* Main Split: Clarity Breakdown + Brief History Ledger */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
              Clarity across briefs
            </h2>
            <p className="mt-1 text-xs text-[#929BB3]">
              {totalRequirements} total extracted points
            </p>
          </div>

          {totalRequirements > 0 ? (
            <div className="space-y-4 rounded-xl border border-[rgba(245,247,255,0.08)] bg-[#0C1020] p-5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#080B16]">
                {confirmedPct > 0 && (
                  <div style={{ width: `${confirmedPct}%` }} className="bg-emerald-500" />
                )}
                {unclearPct > 0 && (
                  <div style={{ width: `${unclearPct}%` }} className="bg-amber-400" />
                )}
                {missingPct > 0 && (
                  <div style={{ width: `${missingPct}%` }} className="bg-red-500" />
                )}
              </div>

              <div className="divide-y divide-[rgba(245,247,255,0.06)] text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#F5F7FF]">Confirmed with quotes</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {stats.confirmed} ({confirmedPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#F5F7FF]">Unclear / pending</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {stats.unclear} ({unclearPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#F5F7FF]">Missing information</span>
                  <span className="font-mono text-red-400 tabular-nums">
                    {stats.missing} ({missingPct}%)
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[rgba(245,247,255,0.12)] p-6 text-xs text-[#929BB3]">
              Your requirement breakdown will appear here once you analyze your first client
              request.
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
              Recent projects & history
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#929BB3]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter briefs…"
                  className="w-48 rounded-lg border border-[rgba(245,247,255,0.12)] bg-[#0C1020] py-1.5 pl-8 pr-3 text-xs text-[#F5F7FF] placeholder-[#929BB3]/60 focus:border-[#8257FF] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#0C1020] p-0.5 border border-[rgba(245,247,255,0.08)]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'has-gaps', label: 'Open Questions' },
                    { id: 'complete', label: 'Resolved' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === tab.id
                        ? 'bg-[#8257FF] text-white'
                        : 'text-[#929BB3] hover:text-[#F5F7FF]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredBriefs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[rgba(245,247,255,0.12)] p-10 text-center">
              <FolderOpen className="mx-auto h-7 w-7 text-[#929BB3]" />
              <p className="mt-3 text-sm font-medium text-[#F5F7FF]">
                {briefs.length === 0 ? 'No project briefs yet' : 'No matching briefs found'}
              </p>
              <p className="mt-1 text-xs text-[#929BB3]">
                {briefs.length === 0
                  ? 'Paste a client email or project note to create your first structured brief.'
                  : 'Try clearing the search box or switching the filter.'}
              </p>
              {briefs.length === 0 && (
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#8257FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7144F5] cursor-pointer"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Create First Brief
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020] divide-y divide-[rgba(245,247,255,0.07)]">
              {filteredBriefs.slice(0, 6).map((brief) => {
                const confirmedCount = brief.requirements.filter(
                  (r) => r.status === 'confirmed'
                ).length;
                const unclearCount = brief.requirements.filter(
                  (r) => r.status === 'unclear'
                ).length;
                const missingCount = brief.requirements.filter(
                  (r) => r.status === 'missing'
                ).length;
                const doneDeliverables = brief.deliverables.filter((d) => d.completed).length;

                return (
                  <button
                    key={brief.id}
                    type="button"
                    onClick={() => onOpenBrief(brief.id)}
                    className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[rgba(245,247,255,0.03)] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#F5F7FF] group-hover:text-[#37D6E8] transition-colors">
                        {brief.projectName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#929BB3] tabular-nums">
                        <span className="text-emerald-400">{confirmedCount} confirmed</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">{unclearCount} unclear</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-300">{missingCount} missing</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {doneDeliverables}/{brief.deliverables.length} deliverables
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline font-mono text-xs text-[#929BB3] tabular-nums">
                        {new Date(brief.updatedAt).toLocaleDateString()}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#929BB3] group-hover:text-[#F5F7FF] transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
