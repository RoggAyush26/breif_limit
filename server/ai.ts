import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BriefRecord,
  ChatMessage,
  DeliverableItem,
  ProjectBriefContent,
  QuestionItem,
  QuestionPriority,
  RequirementItem,
  RequirementStatus,
} from '../src/types/brief.ts';

export class AiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'AI_ERROR') {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to run live AI analysis.',
      503,
      'MISSING_API_KEY'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout')
  );
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        const delayMs = 700 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function handleGeminiError(err: unknown): never {
  if (err instanceof AiServiceError) throw err;
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    throw new AiServiceError(
      'The configured GEMINI_API_KEY was rejected. Please verify your API key in Settings > Secrets.',
      403,
      'INVALID_API_KEY'
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    throw new AiServiceError(
      'Gemini API rate limit or quota reached. Please wait a moment and try again, or check your billing settings in Settings > Secrets.',
      429,
      'RATE_LIMITED'
    );
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    throw new AiServiceError(
      'The Gemini service is temporarily experiencing high demand. Please retry in a few seconds.',
      503,
      'MODEL_UNAVAILABLE'
    );
  }
  throw new AiServiceError(`AI analysis could not be completed: ${message}`, 502, 'UPSTREAM_AI_ERROR');
}

export interface AnalyzedBriefPayload {
  projectName: string;
  requirements: RequirementItem[];
  projectBrief: ProjectBriefContent;
  deliverables: DeliverableItem[];
  questions: QuestionItem[];
}

const ANALYSIS_SYSTEM_INSTRUCTION = `You are BriefReady, a precision requirements analyst and technical project architect.
Your core principle is: "Clarity without assumptions. Structure without guesswork."

Analyze the client's raw request and return strictly grounded structured JSON following these mandatory rules:
1. Extract every concrete requirement, goal, preference, or constraint mentioned, PLUS detect critical missing project dimensions (e.g., missing budget, missing timeline, missing target audience, missing technical/hosting details, missing payment or auth rules if applicable).
2. Classify every requirement strictly as:
   - "confirmed": Explicitly and unambiguously requested by the client.
   - "unclear": Mentioned tentatively ("maybe", "we think", "if there's time", "not sure"), ambiguously, or pending confirmation.
   - "missing": Critical project execution information not specified in the message.
3. For every "confirmed" or "unclear" requirement, the "evidence" field MUST be an exact verbatim quotation copied directly from the client's message. For "missing" items, set "evidence" to "Not mentioned in client request." (or quote the vague phrase if they explicitly said they don't know yet).
4. NEVER invent deadlines, budgets, user personas, tech stacks, integrations, or features that the client did not state.
5. In projectBrief:
   - Populate overview, objectives, scope, features, designRequirements, technicalRequirements, timeline, budget, targetAudience, constraints ONLY from "confirmed" client statements.
   - For any single string field (targetAudience, timeline, budget) without confirmed information, set it to exactly "To be confirmed".
   - For any array field (designRequirements, technicalRequirements, constraints, objectives, scope, features) without confirmed statements, return ["To be confirmed"].
6. Generate "deliverables" STRICTLY from "confirmed" requirements only. Never generate deliverables for unclear or missing items.
7. Generate prioritized client follow-up "questions" ("high", "medium", "low") mapped to the unclear and missing requirements so the user knows exactly what to ask before quoting or building.
8. Provide an integer confidence score from 0 to 100 reflecting how unambiguous the client statement is for each item.`;

export async function analyzeClientRequest(rawRequest: string): Promise<AnalyzedBriefPayload> {
  const ai = getAiClient();

  try {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze the following unstructured client request and extract the structured brief JSON:\n\n"""\n${rawRequest}\n"""`,
        config: {
          systemInstruction: ANALYSIS_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            projectName: {
              type: Type.STRING,
              description: 'Concise, professional project title inferred strictly from client request context.',
            },
            requirements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'Must be confirmed, unclear, or missing.' },
                  evidence: { type: Type.STRING, description: 'Exact verbatim quote from client text, or Not mentioned in client request.' },
                  reason: { type: Type.STRING },
                  confidence: { type: Type.INTEGER },
                },
                required: ['title', 'description', 'status', 'evidence', 'reason', 'confidence'],
              },
            },
            projectBrief: {
              type: Type.OBJECT,
              properties: {
                overview: { type: Type.STRING },
                objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                targetAudience: { type: Type.STRING },
                scope: { type: Type.ARRAY, items: { type: Type.STRING } },
                features: { type: Type.ARRAY, items: { type: Type.STRING } },
                designRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
                technicalRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
                timeline: { type: Type.STRING },
                budget: { type: Type.STRING },
                constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'overview',
                'objectives',
                'targetAudience',
                'scope',
                'features',
                'designRequirements',
                'technicalRequirements',
                'timeline',
                'budget',
                'constraints',
              ],
            },
            deliverables: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  sourceRequirement: { type: Type.STRING },
                },
                required: ['title', 'sourceRequirement'],
              },
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  priority: { type: Type.STRING, description: 'Must be high, medium, or low.' },
                  reason: { type: Type.STRING },
                  relatedRequirement: { type: Type.STRING },
                },
                required: ['question', 'priority', 'reason', 'relatedRequirement'],
              },
            },
          },
          required: ['projectName', 'requirements', 'projectBrief', 'deliverables', 'questions'],
        },
      },
      })
    );

    const rawJson = (response.text ?? '').trim();
    if (!rawJson) {
      throw new AiServiceError('The AI returned an empty analysis response. Please try again.', 502, 'EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    return validateAndNormalizeAnalysis(parsed, rawRequest);
  } catch (err) {
    handleGeminiError(err);
  }
}

function normalizeStatus(value: unknown): RequirementStatus {
  const s = String(value ?? '').toLowerCase().trim();
  if (s === 'confirmed' || s === 'unclear' || s === 'missing') return s;
  return 'unclear';
}

function normalizePriority(value: unknown): QuestionPriority {
  const p = String(value ?? '').toLowerCase().trim();
  if (p === 'high' || p === 'medium' || p === 'low') return p;
  return 'medium';
}

function normalizeStringField(value: unknown, fallback = 'To be confirmed'): string {
  const str = typeof value === 'string' ? value.trim() : '';
  return str.length > 0 ? str : fallback;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return ['To be confirmed'];
  const cleaned = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
  return cleaned.length > 0 ? cleaned : ['To be confirmed'];
}

export function validateAndNormalizeAnalysis(
  raw: Record<string, unknown>,
  originalClientRequest: string
): AnalyzedBriefPayload {
  const normalizedLowerSource = originalClientRequest.toLowerCase().replace(/\s+/g, ' ');

  const rawRequirements = Array.isArray(raw.requirements) ? raw.requirements : [];
  const requirements: RequirementItem[] = rawRequirements.map((item) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    let status = normalizeStatus(rec.status);
    let evidence = normalizeStringField(rec.evidence, 'Not mentioned in client request.');
    let reason = normalizeStringField(rec.reason, 'Extracted from client statement.');

    // Backend anti-hallucination verification:
    // Every confirmed requirement must carry supporting evidence grounded in the client's message.
    if (status === 'confirmed') {
      const cleanQuote = evidence.replace(/^["'“”]+|["'“”]+$/g, '').trim();
      const isMissingPhrase =
        !cleanQuote ||
        cleanQuote.toLowerCase().includes('not mentioned') ||
        cleanQuote.length < 4;

      if (isMissingPhrase) {
        status = 'unclear';
        evidence = 'No verbatim client quotation provided.';
        reason = `${reason} (Downgraded to unclear during verification due to missing verbatim client evidence.)`;
      } else {
        // Check loose substring alignment (first 4 words or 24 chars) to guard against fabricated quotes
        const probe = cleanQuote.toLowerCase().replace(/\s+/g, ' ').slice(0, 24);
        if (probe.length >= 8 && !normalizedLowerSource.includes(probe)) {
          // Keep evidence if semantic paraphrase, but flag lower confidence unless words overlap
          const words = cleanQuote.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
          const matchedWords = words.filter((w) => normalizedLowerSource.includes(w));
          if (words.length >= 3 && matchedWords.length === 0) {
            status = 'unclear';
            reason = `${reason} (Needs human verification: quote could not be matched directly to source text.)`;
          }
        }
      }
    }

    const rawConfidence = Number(rec.confidence);
    const confidence = Number.isFinite(rawConfidence)
      ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
      : status === 'confirmed'
      ? 92
      : status === 'unclear'
      ? 60
      : 90;

    return {
      id: crypto.randomUUID(),
      title: normalizeStringField(rec.title, 'Untitled Requirement'),
      description: normalizeStringField(rec.description, 'No description provided.'),
      status,
      evidence,
      reason,
      confidence,
    };
  });

  const confirmedTitles = new Set(
    requirements.filter((r) => r.status === 'confirmed').map((r) => r.title.toLowerCase())
  );

  const rawBrief = (raw.projectBrief ?? {}) as Record<string, unknown>;
  const projectBrief: ProjectBriefContent = {
    overview: normalizeStringField(rawBrief.overview, 'To be confirmed'),
    objectives: normalizeStringArray(rawBrief.objectives),
    targetAudience: normalizeStringField(rawBrief.targetAudience, 'To be confirmed'),
    scope: normalizeStringArray(rawBrief.scope),
    features: normalizeStringArray(rawBrief.features),
    designRequirements: normalizeStringArray(rawBrief.designRequirements),
    technicalRequirements: normalizeStringArray(rawBrief.technicalRequirements),
    timeline: normalizeStringField(rawBrief.timeline, 'To be confirmed'),
    budget: normalizeStringField(rawBrief.budget, 'To be confirmed'),
    constraints: normalizeStringArray(rawBrief.constraints),
  };

  const rawDeliverables = Array.isArray(raw.deliverables) ? raw.deliverables : [];
  const deliverables: DeliverableItem[] = rawDeliverables
    .map((item): DeliverableItem | null => {
      const rec = (item ?? {}) as Record<string, unknown>;
      const title = normalizeStringField(rec.title, '');
      const sourceReq = normalizeStringField(rec.sourceRequirement, '');
      if (!title) return null;

      // Keep deliverables tied to confirmed requirements when sourceRequirement matches a non-confirmed requirement
      const matchingReq = requirements.find(
        (r) => r.title.toLowerCase() === sourceReq.toLowerCase()
      );
      if (matchingReq && matchingReq.status !== 'confirmed') {
        return null;
      }

      return {
        id: crypto.randomUUID(),
        title,
        completed: false,
        sourceRequirement: sourceReq || (confirmedTitles.size > 0 ? undefined : 'Confirmed scope'),
      };
    })
    .filter((d): d is DeliverableItem => d !== null);

  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const priorityOrder: Record<QuestionPriority, number> = { high: 0, medium: 1, low: 2 };
  const questions: QuestionItem[] = rawQuestions
    .map((item): QuestionItem | null => {
      const rec = (item ?? {}) as Record<string, unknown>;
      const question = normalizeStringField(rec.question, '');
      if (!question) return null;
      return {
        id: crypto.randomUUID(),
        question,
        priority: normalizePriority(rec.priority),
        reason: normalizeStringField(rec.reason, 'Required to clarify project scope.'),
        relatedRequirement: normalizeStringField(rec.relatedRequirement, 'General Scope'),
        resolved: false,
      };
    })
    .filter((q): q is QuestionItem => q !== null)
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return {
    projectName: normalizeStringField(raw.projectName, 'Untitled Client Project'),
    requirements,
    projectBrief,
    deliverables,
    questions,
  };
}

export async function runAssistantChat(params: {
  brief: BriefRecord;
  history: ChatMessage[];
  userMessage: string;
}): Promise<string> {
  const ai = getAiClient();
  const { brief, history, userMessage } = params;

  const briefContext = JSON.stringify(
    {
      projectName: brief.projectName,
      rawClientMessage: brief.rawRequest,
      requirements: brief.requirements,
      projectBrief: brief.projectBrief,
      deliverables: brief.deliverables,
      questions: brief.questions,
    },
    null,
    2
  );

  const systemInstruction = `You are BriefReady Assistant, an expert project analyst helping a freelancer, agency, or PM review a specific client project brief.

STRICT GROUNDING RULES:
1. Base every answer strictly on the provided client message and verified brief context below.
2. NEVER invent deadlines, budgets, features, client preferences, or technical stacks that are not present in the context.
3. If the user asks about something missing or not yet confirmed, explicitly say it is currently unavailable / "To be confirmed" and suggest the exact question to ask the client.
4. Keep responses concise, structured, practical, and tailored to helping the user communicate professionally with their client.

CURRENT PROJECT CONTEXT:
${briefContext}`;

  const contents = [
    ...history.slice(-14).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }],
    },
  ];

  try {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const text = (response.text ?? '').trim();
    if (!text) {
      throw new AiServiceError('BriefReady Assistant returned an empty response.', 502, 'EMPTY_RESPONSE');
    }
    return text;
  } catch (err) {
    handleGeminiError(err);
  }
}

export async function rewordClientQuestion(params: {
  question: string;
  reason: string;
  projectName: string;
}): Promise<string> {
  const ai = getAiClient();
  try {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Project: ${params.projectName}
Original question: ${params.question}
Reason for asking: ${params.reason}

Rewrite this single question so it sounds warm, concise, diplomatic, and client-ready in an email without changing its meaning or adding assumptions. Return only the rewritten question text.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const text = (response.text ?? '').trim().replace(/^["']|["']$/g, '');
    return text || params.question;
  } catch (err) {
    handleGeminiError(err);
  }
}
