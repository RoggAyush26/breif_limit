import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Edit3,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { api, ApiError } from '../services/api';
import type { BriefRecord } from '../types/brief';

interface MyBriefsPageProps {
  briefs: BriefRecord[];
  onOpenBrief: (briefId: string) => void;
  onCreateNew: () => void;
  onBriefUpdated: (brief: BriefRecord) => void;
  onBriefDeleted: (briefId: string) => void;
}

export function MyBriefsPage({
  briefs,
  onOpenBrief,
  onCreateNew,
  onBriefUpdated,
  onBriefDeleted,
}: MyBriefsPageProps) {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'open-questions' | 'completed-deliverables'>(
    'all'
  );

  const [renamingBrief, setRenamingBrief] = useState<BriefRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingBrief, setDeletingBrief] = useState<BriefRecord | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const filteredBriefs = useMemo(() => {
    return briefs.filter((brief) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        brief.projectName.toLowerCase().includes(q) ||
        brief.projectBrief.overview.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (filterMode === 'open-questions') {
        return brief.questions.some((item) => !item.resolved);
      }
      if (filterMode === 'completed-deliverables') {
        return (
          brief.deliverables.length > 0 &&
          brief.deliverables.every((d) => d.completed)
        );
      }
      return true;
    });
  }, [briefs, searchQuery, filterMode]);

  const handleConfirmRename = async () => {
    if (!renamingBrief) return;
    const trimmed = renameValue.trim();
    if (trimmed.length < 2) {
      showToast('Project name must be at least 2 characters.', 'error');
      return;
    }

    setBusyAction(true);
    try {
      const res = await api.updateBrief(renamingBrief.id, { projectName: trimmed });
      onBriefUpdated(res.brief);
      setRenamingBrief(null);
      showToast('Project brief renamed.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to rename brief.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBrief) return;
    setBusyAction(true);
    try {
      await api.deleteBrief(deletingBrief.id);
      onBriefDeleted(deletingBrief.id);
      setDeletingBrief(null);
      showToast('Project brief deleted.', 'info');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete brief.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-4 border-b border-[rgba(245,247,255,0.08)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FF]">
            My Briefs
          </h1>
          <p className="mt-1 text-sm text-[#929BB3]">
            Review, rename, search, or export any project brief in your workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#8257FF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7144F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          New Brief
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929BB3]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by project name or overview…"
            className="w-full rounded-lg border border-[rgba(245,247,255,0.12)] bg-[#0C1020] py-2 pl-9 pr-3 text-sm text-[#F5F7FF] placeholder-[#929BB3]/55 focus:border-[#8257FF] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#0C1020] p-1 border border-[rgba(245,247,255,0.08)]">
          {(
            [
              { id: 'all', label: `All (${briefs.length})` },
              { id: 'open-questions', label: 'Open Questions' },
              { id: 'completed-deliverables', label: 'Completed Deliverables' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterMode === f.id
                  ? 'bg-[#8257FF] text-white'
                  : 'text-[#929BB3] hover:text-[#F5F7FF]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Hairline Ledger */}
      {filteredBriefs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[rgba(245,247,255,0.14)] bg-[#0C1020] p-12 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-[#929BB3]" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#F5F7FF]">
            {briefs.length === 0 ? 'No project briefs created yet' : 'No matching briefs found'}
          </h2>
          <p className="mt-1 text-xs text-[#929BB3]">
            {briefs.length === 0
              ? 'Analyze your first client request to build your library.'
              : 'Try adjusting your search query or filter.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[rgba(245,247,255,0.08)] rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#0C1020]">
          {filteredBriefs.map((brief) => {
            const confirmed = brief.requirements.filter((r) => r.status === 'confirmed').length;
            const unclear = brief.requirements.filter((r) => r.status === 'unclear').length;
            const missing = brief.requirements.filter((r) => r.status === 'missing').length;
            const totalDeliv = brief.deliverables.length;
            const doneDeliv = brief.deliverables.filter((d) => d.completed).length;
            const completionPct = totalDeliv ? Math.round((doneDeliv / totalDeliv) * 100) : 0;

            return (
              <div
                key={brief.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenBrief(brief.id)}
                      className="truncate text-left font-display text-base font-semibold text-[#F5F7FF] hover:text-[#37D6E8] transition-colors cursor-pointer"
                    >
                      {brief.projectName}
                    </button>
                  </div>

                  <p className="mt-1 line-clamp-1 text-xs text-[#929BB3]">
                    {brief.projectBrief.overview}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#929BB3] tabular-nums">
                    <span className="text-emerald-400">{confirmed} confirmed</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">{unclear} unclear</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-300">{missing} missing</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#37D6E8]">
                      {completionPct}% deliverables ({doneDeliv}/{totalDeliv})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {new Date(brief.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingBrief(brief);
                      setRenameValue(brief.projectName);
                    }}
                    aria-label={`Rename ${brief.projectName}`}
                    className="rounded-lg border border-[rgba(245,247,255,0.1)] p-2 text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingBrief(brief)}
                    aria-label={`Delete ${brief.projectName}`}
                    className="rounded-lg border border-[rgba(245,247,255,0.1)] p-2 text-[#929BB3] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBrief(brief.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[rgba(245,247,255,0.06)] px-3.5 py-2 text-xs font-semibold text-[#F5F7FF] hover:bg-[#8257FF] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename Modal */}
      {renamingBrief && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[rgba(245,247,255,0.12)] bg-[#11172A] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F5F7FF]">
                Rename Project Brief
              </h3>
              <button
                type="button"
                onClick={() => setRenamingBrief(null)}
                className="rounded p-1 text-[#929BB3] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="mt-4 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
            />
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRenamingBrief(null)}
                className="rounded-lg border border-[rgba(245,247,255,0.14)] px-4 py-2 text-xs font-medium text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleConfirmRename()}
                className="rounded-lg bg-[#8257FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7144F5] cursor-pointer disabled:opacity-50"
              >
                {busyAction ? 'Saving…' : 'Save Name'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingBrief && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[#11172A] p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-[#F5F7FF]">
              Delete “{deletingBrief.projectName}”?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#929BB3]">
              This permanently removes the project brief, extracted requirements, deliverables, and
              chat history.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingBrief(null)}
                className="rounded-lg border border-[rgba(245,247,255,0.14)] px-4 py-2 text-xs font-medium text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer disabled:opacity-50"
              >
                {busyAction ? 'Deleting…' : 'Delete Brief'}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
