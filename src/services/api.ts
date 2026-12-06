import type {
  AnalysisStageEvent,
  BriefRecord,
  ChatMessage,
  DeliverableItem,
  ProjectBriefContent,
  QuestionItem,
  RequirementItem,
  UserPreferences,
  UserProfile,
} from '../types/brief';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    const code = typeof data.code === 'string' ? data.code : undefined;
    throw new ApiError(message, res.status, code);
  }
  return data as T;
}

export const api = {
  async health(): Promise<{ status: string; aiConfigured: boolean }> {
    return request('/api/health');
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
    roleTitle?: string;
  }): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async login(input: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async loginJudgeDemo(): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/demo', {
      method: 'POST',
    });
  },

  async forgotPassword(email: string): Promise<{
    message: string;
    previewResetCode?: string;
    expiresAt?: string;
  }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(input: {
    email: string;
    resetCode: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateProfile(input: {
    name?: string;
    roleTitle?: string;
    preferences?: Partial<UserPreferences>;
  }): Promise<{ user: UserProfile }> {
    return request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async updatePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return request('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async listBriefs(): Promise<{ briefs: BriefRecord[] }> {
    return request('/api/briefs');
  },

  async getBrief(id: string): Promise<{ brief: BriefRecord }> {
    return request(`/api/briefs/${encodeURIComponent(id)}`);
  },

  async analyzeBriefStream(
    rawRequest: string,
    onStage: (event: AnalysisStageEvent) => void
  ): Promise<BriefRecord> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch('/api/briefs/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({ rawRequest, stream: true }),
    });

    if (!response.ok) {
      const errBody = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      throw new ApiError(
        typeof errBody.error === 'string' ? errBody.error : 'Unable to analyze request.',
        response.status,
        typeof errBody.code === 'string' ? errBody.code : undefined
      );
    }

    if (!response.body) {
      throw new ApiError('Streaming response unavailable.', 500);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let completedBrief: BriefRecord | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const event = JSON.parse(trimmed) as AnalysisStageEvent;
        onStage(event);
        if (event.type === 'error') {
          throw new ApiError(event.error || 'Analysis failed.', 500, event.code);
        }
        if (event.type === 'complete' && event.brief) {
          completedBrief = event.brief;
        }
      }
    }

    if (!completedBrief) {
      throw new ApiError('Analysis finished without returning a project brief.', 500);
    }

    return completedBrief;
  },

  async updateBrief(
    id: string,
    updates: Partial<{
      projectName: string;
      requirements: RequirementItem[];
      projectBrief: ProjectBriefContent;
      deliverables: DeliverableItem[];
      questions: QuestionItem[];
    }>
  ): Promise<{ brief: BriefRecord }> {
    return request(`/api/briefs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteBrief(id: string): Promise<{ deleted: boolean }> {
    return request(`/api/briefs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async getChatMessages(briefId: string): Promise<{ messages: ChatMessage[] }> {
    return request(`/api/chat/${encodeURIComponent(briefId)}`);
  },

  async sendChatMessage(input: {
    briefId: string;
    message: string;
  }): Promise<{ userMessage: ChatMessage; assistantMessage: ChatMessage }> {
    return request('/api/chat', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async clearChatMessages(briefId: string): Promise<{ cleared: boolean }> {
    return request(`/api/chat/${encodeURIComponent(briefId)}`, {
      method: 'DELETE',
    });
  },

  async rewordQuestion(input: {
    briefId: string;
    question: string;
    reason: string;
  }): Promise<{ reworded: string }> {
    return request('/api/chat/reword', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
