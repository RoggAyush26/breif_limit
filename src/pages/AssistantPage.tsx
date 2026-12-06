import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  FilePlus2,
  Send,
  Trash2,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useToast } from '../components/Toast';
import { api, ApiError } from '../services/api';
import type { BriefRecord, ChatMessage } from '../types/brief';

interface AssistantPageProps {
  briefs: BriefRecord[];
  selectedBriefId: string | null;
  onSelectBrief: (briefId: string) => void;
  onCreateNew: () => void;
}

const SUGGESTED_PROMPTS = [
  'What other questions should I ask my client?',
  'Explain what is unclear in this project.',
  'Reword this question professionally.',
  'What information is still missing?',
  'Explain the project scope in simpler language.',
];

export function AssistantPage({
  briefs,
  selectedBriefId,
  onSelectBrief,
  onCreateNew,
}: AssistantPageProps) {
  const { showToast } = useToast();
  const activeBrief =
    briefs.find((b) => b.id === selectedBriefId) ?? briefs[0] ?? null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeBrief) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    setErrorBanner(null);

    api
      .getChatMessages(activeBrief.id)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorBanner(
            err instanceof ApiError ? err.message : 'Unable to load conversation history.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBrief?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !activeBrief || sending) return;

    setErrorBanner(null);
    setSending(true);
    setInput('');

    const optimisticUser: ChatMessage = {
      id: `temp-${Date.now()}`,
      briefId: activeBrief.id,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await api.sendChatMessage({
        briefId: activeBrief.id,
        message: trimmed,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setInput(trimmed);
      setErrorBanner(
        err instanceof ApiError ? err.message : 'BriefReady Assistant could not reply right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleClearConversation = async () => {
    if (!activeBrief) return;
    try {
      await api.clearChatMessages(activeBrief.id);
      setMessages([]);
      showToast('Conversation cleared.', 'info');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to clear chat.', 'error');
    }
  };

  if (!activeBrief) {
    return (
      <div className="rounded-2xl border border-dashed border-[rgba(245,247,255,0.14)] bg-[#0C1020] p-12 text-center">
        <BrandMark className="mx-auto h-9 w-9" />
        <h1 className="mt-4 font-display text-xl font-bold text-[#F5F7FF]">
          BriefReady Assistant
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#929BB3]">
          Analyze a client request first so the assistant has verified project context to answer
          your follow-up questions.
        </p>
        <button
          type="button"
          onClick={onCreateNew}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#8257FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7144F5] cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          Create New Brief
        </button>
      </div>
    );
  }

  const confirmedCount = activeBrief.requirements.filter((r) => r.status === 'confirmed').length;
  const unclearCount = activeBrief.requirements.filter((r) => r.status === 'unclear').length;
  const missingCount = activeBrief.requirements.filter((r) => r.status === 'missing').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex h-[calc(100vh-8.5rem)] min-h-[540px] flex-col rounded-2xl border border-[rgba(245,247,255,0.1)] bg-[#0C1020] overflow-hidden"
    >
      {/* Top Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(245,247,255,0.08)] px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark className="h-7 w-7 shrink-0" />
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold text-[#F5F7FF]">
              BriefReady Assistant
            </h1>
            <p className="text-xs text-[#929BB3] tabular-nums">
              {confirmedCount} confirmed · {unclearCount} unclear · {missingCount} missing in
              context
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select brief context"
            value={activeBrief.id}
            onChange={(e) => onSelectBrief(e.target.value)}
            className="max-w-[260px] rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3 py-2 text-xs font-medium text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
          >
            {briefs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.projectName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleClearConversation()}
            disabled={messages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(245,247,255,0.12)] px-3 py-2 text-xs font-medium text-[#929BB3] hover:text-red-300 hover:border-red-500/35 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </div>
      </div>

      {/* Chat Messages Viewport */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
        {loadingHistory ? (
          <div className="space-y-3">
            <div className="h-14 w-2/3 animate-pulse rounded-xl bg-[#11172A]" />
            <div className="ml-auto h-14 w-1/2 animate-pulse rounded-xl bg-[#11172A]" />
          </div>
        ) : messages.length === 0 ? (
          <div className="mx-auto max-w-lg py-10 text-center">
            <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
              Reviewing “{activeBrief.projectName}”
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#929BB3]">
              Ask for clearer client phrasing, missing scope checks, or plain-language explanations
              based strictly on the saved brief.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <span className="mb-1 text-[11px] font-medium text-[#929BB3]">
                  {isUser ? 'You' : 'BriefReady Assistant'}
                </span>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[#8257FF] text-white'
                      : 'border border-[rgba(245,247,255,0.09)] bg-[#080B16] text-[#F5F7FF]'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex flex-col items-start">
            <span className="mb-1 text-[11px] font-medium text-[#929BB3]">
              BriefReady Assistant
            </span>
            <div className="rounded-xl border border-[rgba(245,247,255,0.09)] bg-[#080B16] px-4 py-3 text-xs text-[#929BB3]">
              Reviewing brief context…
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Error Banner */}
      {errorBanner && (
        <div className="mx-5 mb-3 flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Suggested Prompts & Input */}
      <div className="border-t border-[rgba(245,247,255,0.08)] bg-[#080B16]/80 px-5 py-4 space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => void sendPrompt(prompt)}
              className="rounded-lg border border-[rgba(245,247,255,0.12)] bg-[#0C1020] px-3 py-1.5 text-xs text-[#929BB3] hover:border-[#8257FF]/50 hover:text-[#F5F7FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about missing info, unclear lines, or client email wording…"
            className="flex-1 rounded-xl border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-4 py-2.5 text-sm text-[#F5F7FF] placeholder-[#929BB3]/55 focus:border-[#8257FF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8257FF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7144F5] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </motion.div>
  );
}
