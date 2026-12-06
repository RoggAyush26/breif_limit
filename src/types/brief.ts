export type RequirementStatus = 'confirmed' | 'unclear' | 'missing';

export type QuestionPriority = 'high' | 'medium' | 'low';

export interface RequirementItem {
  id: string;
  title: string;
  description: string;
  status: RequirementStatus;
  evidence: string;
  reason: string;
  confidence?: number;
  userNotes?: string;
}

export interface ProjectBriefContent {
  overview: string;
  objectives: string[];
  targetAudience: string;
  scope: string[];
  features: string[];
  designRequirements: string[];
  technicalRequirements: string[];
  timeline: string;
  budget: string;
  constraints: string[];
}

export interface DeliverableItem {
  id: string;
  title: string;
  completed: boolean;
  sourceRequirement?: string;
}

export interface QuestionItem {
  id: string;
  question: string;
  priority: QuestionPriority;
  reason: string;
  relatedRequirement: string;
  resolved?: boolean;
}

export interface BriefRecord {
  id: string;
  userId: string;
  projectName: string;
  rawRequest: string;
  requirements: RequirementItem[];
  projectBrief: ProjectBriefContent;
  deliverables: DeliverableItem[];
  questions: QuestionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultPdfTheme: 'clean-white' | 'executive-compact';
  defaultQuestionPriority: 'all' | QuestionPriority;
  showConfidenceScores: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  briefId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AnalysisStageEvent {
  type: 'stage' | 'complete' | 'error';
  stage?: string;
  label?: string;
  progress?: number;
  brief?: BriefRecord;
  error?: string;
  code?: string;
}
