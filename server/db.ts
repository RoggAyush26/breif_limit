import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  BriefRecord,
  ChatMessage,
  DeliverableItem,
  ProjectBriefContent,
  QuestionItem,
  RequirementItem,
  UserPreferences,
  UserProfile,
} from '../src/types/brief.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'briefready.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role_title TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    preferences_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS briefs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_name TEXT NOT NULL,
    raw_request TEXT NOT NULL,
    requirements_json TEXT NOT NULL,
    project_brief_json TEXT NOT NULL,
    deliverables_json TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    brief_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (brief_id) REFERENCES briefs(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    reset_code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultPdfTheme: 'clean-white',
  defaultQuestionPriority: 'all',
  showConfidenceScores: true,
};

interface UserRow {
  id: string;
  name: string;
  email: string;
  role_title: string;
  password_hash: string;
  preferences_json: string;
  created_at: string;
}

interface BriefRow {
  id: string;
  user_id: string;
  project_name: string;
  raw_request: string;
  requirements_json: string;
  project_brief_json: string;
  deliverables_json: string;
  questions_json: string;
  created_at: string;
  updated_at: string;
}

interface ChatRow {
  id: string;
  brief_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

function mapUser(row: UserRow): UserProfile {
  let preferences = DEFAULT_PREFERENCES;
  try {
    preferences = { ...DEFAULT_PREFERENCES, ...JSON.parse(row.preferences_json) };
  } catch {
    preferences = DEFAULT_PREFERENCES;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    roleTitle: row.role_title,
    preferences,
    createdAt: row.created_at,
  };
}

function mapBrief(row: BriefRow): BriefRecord {
  return {
    id: row.id,
    userId: row.user_id,
    projectName: row.project_name,
    rawRequest: row.raw_request,
    requirements: JSON.parse(row.requirements_json) as RequirementItem[],
    projectBrief: JSON.parse(row.project_brief_json) as ProjectBriefContent,
    deliverables: JSON.parse(row.deliverables_json) as DeliverableItem[],
    questions: JSON.parse(row.questions_json) as QuestionItem[],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getUserById(id: string): UserProfile | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function getUserRowByEmail(email: string): (UserRow & { profile: UserProfile }) | null {
  const normalized = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalized) as UserRow | undefined;
  if (!row) return null;
  return { ...row, profile: mapUser(row) };
}

export function createUser(input: {
  name: string;
  email: string;
  roleTitle?: string;
  passwordHash: string;
}): UserProfile {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const roleTitle = input.roleTitle?.trim() || 'Product & Delivery Lead';

  db.prepare(
    `INSERT INTO users (id, name, email, role_title, password_hash, preferences_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.name.trim(),
    normalizedEmail,
    roleTitle,
    input.passwordHash,
    JSON.stringify(DEFAULT_PREFERENCES),
    now
  );

  return getUserById(id)!;
}

export function updateUserProfile(
  userId: string,
  updates: { name?: string; roleTitle?: string; preferences?: Partial<UserPreferences> }
): UserProfile | null {
  const existing = getUserById(userId);
  if (!existing) return null;

  const nextName = updates.name?.trim() || existing.name;
  const nextRole = updates.roleTitle?.trim() || existing.roleTitle;
  const nextPrefs: UserPreferences = {
    ...existing.preferences,
    ...(updates.preferences ?? {}),
  };

  db.prepare(
    `UPDATE users SET name = ?, role_title = ?, preferences_json = ? WHERE id = ?`
  ).run(nextName, nextRole, JSON.stringify(nextPrefs), userId);

  return getUserById(userId);
}

export function updateUserPassword(userId: string, passwordHash: string): void {
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, userId);
}

export function getUserPasswordHash(userId: string): string | null {
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
    | { password_hash: string }
    | undefined;
  return row ? row.password_hash : null;
}

export function createPasswordReset(userId: string): { resetCode: string; expiresAt: string } {
  const id = crypto.randomUUID();
  const resetCode = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(userId);
  db.prepare(
    `INSERT INTO password_resets (id, user_id, reset_code, expires_at, used)
     VALUES (?, ?, ?, ?, 0)`
  ).run(id, userId, resetCode, expiresAt);

  return { resetCode, expiresAt };
}

export function verifyAndConsumePasswordReset(email: string, resetCode: string): string | null {
  const userRow = getUserRowByEmail(email);
  if (!userRow) return null;

  const resetRow = db
    .prepare(
      `SELECT * FROM password_resets
       WHERE user_id = ? AND reset_code = ? AND used = 0
       ORDER BY expires_at DESC LIMIT 1`
    )
    .get(userRow.id, resetCode.trim()) as
    | { id: string; expires_at: string }
    | undefined;

  if (!resetRow) return null;
  if (new Date(resetRow.expires_at).getTime() < Date.now()) return null;

  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);
  return userRow.id;
}

export function listBriefsByUser(userId: string): BriefRecord[] {
  const rows = db
    .prepare('SELECT * FROM briefs WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as BriefRow[];
  return rows.map(mapBrief);
}

export function getBriefByIdForUser(briefId: string, userId: string): BriefRecord | null {
  const row = db
    .prepare('SELECT * FROM briefs WHERE id = ? AND user_id = ?')
    .get(briefId, userId) as BriefRow | undefined;
  return row ? mapBrief(row) : null;
}

export function createBrief(input: {
  userId: string;
  projectName: string;
  rawRequest: string;
  requirements: RequirementItem[];
  projectBrief: ProjectBriefContent;
  deliverables: DeliverableItem[];
  questions: QuestionItem[];
}): BriefRecord {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO briefs (
      id, user_id, project_name, raw_request,
      requirements_json, project_brief_json, deliverables_json, questions_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.userId,
    input.projectName.trim(),
    input.rawRequest,
    JSON.stringify(input.requirements),
    JSON.stringify(input.projectBrief),
    JSON.stringify(input.deliverables),
    JSON.stringify(input.questions),
    now,
    now
  );

  return getBriefByIdForUser(id, input.userId)!;
}

export function updateBriefForUser(
  briefId: string,
  userId: string,
  updates: Partial<{
    projectName: string;
    requirements: RequirementItem[];
    projectBrief: ProjectBriefContent;
    deliverables: DeliverableItem[];
    questions: QuestionItem[];
  }>
): BriefRecord | null {
  const existing = getBriefByIdForUser(briefId, userId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextName = updates.projectName?.trim() || existing.projectName;
  const nextRequirements = updates.requirements ?? existing.requirements;
  const nextProjectBrief = updates.projectBrief ?? existing.projectBrief;
  const nextDeliverables = updates.deliverables ?? existing.deliverables;
  const nextQuestions = updates.questions ?? existing.questions;

  db.prepare(
    `UPDATE briefs SET
      project_name = ?,
      requirements_json = ?,
      project_brief_json = ?,
      deliverables_json = ?,
      questions_json = ?,
      updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextName,
    JSON.stringify(nextRequirements),
    JSON.stringify(nextProjectBrief),
    JSON.stringify(nextDeliverables),
    JSON.stringify(nextQuestions),
    now,
    briefId,
    userId
  );

  return getBriefByIdForUser(briefId, userId);
}

export function deleteBriefForUser(briefId: string, userId: string): boolean {
  const result = db
    .prepare('DELETE FROM briefs WHERE id = ? AND user_id = ?')
    .run(briefId, userId);
  return result.changes > 0;
}

export function listChatMessages(briefId: string, userId: string): ChatMessage[] {
  const rows = db
    .prepare(
      `SELECT * FROM chat_messages
       WHERE brief_id = ? AND user_id = ?
       ORDER BY created_at ASC`
    )
    .all(briefId, userId) as ChatRow[];

  return rows.map((r) => ({
    id: r.id,
    briefId: r.brief_id,
    role: r.role,
    content: r.content,
    createdAt: r.created_at,
  }));
}

export function addChatMessage(input: {
  briefId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
}): ChatMessage {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO chat_messages (id, brief_id, user_id, role, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, input.briefId, input.userId, input.role, input.content, now);

  return {
    id,
    briefId: input.briefId,
    role: input.role,
    content: input.content,
    createdAt: now,
  };
}

export function clearChatMessages(briefId: string, userId: string): void {
  db.prepare('DELETE FROM chat_messages WHERE brief_id = ? AND user_id = ?').run(briefId, userId);
}

export function ensureJudgeDemoAccount(): UserProfile {
  const demoEmail = 'demo@briefready.ai';
  const existing = getUserRowByEmail(demoEmail);
  if (existing) {
    return existing.profile;
  }

  const demoUserId = 'demo-judge-user-001';
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const yesterday = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

  // Demo user uses the dedicated /api/auth/demo endpoint rather than password login
  const demoLockedHash = `demo:${crypto.randomBytes(32).toString('hex')}`;

  db.prepare(
    `INSERT INTO users (id, name, email, role_title, password_hash, preferences_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    demoUserId,
    'Elena Vance',
    demoEmail,
    'Agency Principal · Northstar Digital',
    demoLockedHash,
    JSON.stringify(DEFAULT_PREFERENCES),
    earlier
  );

  const brief1Raw = `Hi team,

We need to rebuild our B2B wholesale ordering portal before our Q3 distributor summit. Right now, salon owners have to email PDF order sheets to our ops desk and it's causing huge delays.

Must-haves we already signed off on internally:
- Role-based login so regional distributors only see their assigned pricing tier.
- A fast SKU quick-order grid where buyers can upload a CSV or type product codes in bulk.
- Automated invoice PDF generation right after an order is submitted.
- Needs to look super clean and trustworthy like Stripe or Linear, ideally dark slate and crisp white.

We're hoping to connect it to our warehouse ERP (we think it's NetSuite, let me confirm with IT) so inventory updates in real time. Also maybe add an AI reorder recommendation widget if there's time? Target launch is sometime around late August, budget is flexible depending on whether we phase the ERP piece.

Thanks,
Marcus Chen
VP Operations, Lumina Botanicals`;

  const brief1Requirements: RequirementItem[] = [
    {
      id: 'req-101',
      title: 'Role-Based Pricing Tier Access',
      description: 'Authenticated regional distributors must only view catalog pricing tied to their assigned tier.',
      status: 'confirmed',
      evidence: 'Role-based login so regional distributors only see their assigned pricing tier.',
      reason: 'Explicitly listed under signed-off internal must-haves.',
      confidence: 98,
    },
    {
      id: 'req-102',
      title: 'Bulk SKU Quick-Order & CSV Upload Grid',
      description: 'Buyers need a high-speed ordering table supporting direct SKU entry and CSV file uploads.',
      status: 'confirmed',
      evidence: 'A fast SKU quick-order grid where buyers can upload a CSV or type product codes in bulk.',
      reason: 'Explicitly requested core ordering workflow.',
      confidence: 97,
    },
    {
      id: 'req-103',
      title: 'Automated Post-Order Invoice PDF Generation',
      description: 'Generate downloadable invoice PDFs immediately upon order submission.',
      status: 'confirmed',
      evidence: 'Automated invoice PDF generation right after an order is submitted.',
      reason: 'Explicitly listed as a signed-off must-have.',
      confidence: 99,
    },
    {
      id: 'req-104',
      title: 'Visual Direction: Clean Dark Slate & Crisp White UI',
      description: 'Interface should adopt a modern, trustworthy aesthetic modeled after Stripe or Linear.',
      status: 'confirmed',
      evidence: 'Needs to look super clean and trustworthy like Stripe or Linear, ideally dark slate and crisp white.',
      reason: 'Direct aesthetic preference stated by stakeholder.',
      confidence: 93,
    },
    {
      id: 'req-105',
      title: 'Real-Time Warehouse ERP Integration',
      description: 'Client wants live inventory sync with warehouse ERP, tentatively identified as NetSuite pending IT confirmation.',
      status: 'unclear',
      evidence: "we think it's NetSuite, let me confirm with IT",
      reason: 'ERP vendor, API availability, and phase inclusion are unconfirmed.',
      confidence: 62,
    },
    {
      id: 'req-106',
      title: 'AI Reorder Recommendation Widget',
      description: 'Optional feature idea mentioned tentatively without acceptance criteria or priority.',
      status: 'unclear',
      evidence: "Also maybe add an AI reorder recommendation widget if there's time?",
      reason: 'Marked as tentative ("maybe", "if there\'s time") and undefined in scope.',
      confidence: 55,
    },
    {
      id: 'req-107',
      title: 'Approved Project Budget',
      description: 'No numeric budget cap, range, or milestone payment structure was provided.',
      status: 'missing',
      evidence: 'budget is flexible depending on whether we phase the ERP piece.',
      reason: 'Stakeholder stated budget is flexible without specifying figures or approval ceiling.',
      confidence: 95,
    },
    {
      id: 'req-108',
      title: 'Payment Processing & Net Terms Rules',
      description: 'Unclear whether buyers pay via credit card/ACH at checkout or place Net-30 invoice orders.',
      status: 'missing',
      evidence: 'Not mentioned in client request.',
      reason: 'Essential checkout architecture detail absent from message.',
      confidence: 94,
    },
  ];

  const brief1Content: ProjectBriefContent = {
    overview:
      'Rebuild the Lumina Botanicals B2B wholesale ordering portal to replace manual PDF email order sheets with a self-serve portal ahead of the Q3 distributor summit.',
    objectives: [
      'Eliminate manual PDF order-sheet emailing to the internal operations desk.',
      'Enable regional salon distributors to place bulk SKU orders efficiently.',
      'Automate invoice PDF generation immediately after order submission.',
    ],
    targetAudience: 'Regional salon owners and B2B wholesale distributors',
    scope: [
      'Authenticated distributor portal with role-based pricing tier visibility',
      'Bulk SKU quick-order grid with CSV upload support',
      'Automated invoice PDF generation on order submission',
    ],
    features: [
      'Role-based login and pricing tier scoping',
      'Fast SKU quick-order table with bulk code entry and CSV import',
      'Automated post-submission invoice PDF generator',
    ],
    designRequirements: [
      'Clean, trustworthy B2B SaaS interface referencing Stripe and Linear with dark slate and crisp white contrast',
    ],
    technicalRequirements: ['To be confirmed (pending IT confirmation on warehouse ERP system)'],
    timeline: 'Target launch around late August (ahead of Q3 distributor summit) — exact milestone dates to be confirmed',
    budget: 'To be confirmed',
    constraints: ['ERP integration scope may need to be phased depending on budget and IT readiness'],
  };

  const brief1Deliverables: DeliverableItem[] = [
    {
      id: 'del-101',
      title: 'Distributor authentication & role-based pricing tier engine',
      completed: true,
      sourceRequirement: 'Role-Based Pricing Tier Access',
    },
    {
      id: 'del-102',
      title: 'Bulk SKU quick-order grid with CSV parser and validation',
      completed: true,
      sourceRequirement: 'Bulk SKU Quick-Order & CSV Upload Grid',
    },
    {
      id: 'del-103',
      title: 'Automated order-submission invoice PDF generator',
      completed: false,
      sourceRequirement: 'Automated Post-Order Invoice PDF Generation',
    },
    {
      id: 'del-104',
      title: 'High-contrast dark slate & white UI design system',
      completed: false,
      sourceRequirement: 'Visual Direction: Clean Dark Slate & Crisp White UI',
    },
  ];

  const brief1Questions: QuestionItem[] = [
    {
      id: 'q-101',
      question: 'Can your IT team confirm the exact warehouse ERP platform (NetSuite or another system) and whether API credentials or sandbox access are available?',
      priority: 'high',
      reason: 'ERP architecture drives backend complexity, timeline feasibility, and Phase 1 vs. Phase 2 scoping.',
      relatedRequirement: 'Real-Time Warehouse ERP Integration',
      resolved: false,
    },
    {
      id: 'q-102',
      question: 'What is the target budget range for Phase 1 (core portal) versus Phase 2 (live ERP sync and optional features)?',
      priority: 'high',
      reason: 'A defined budget boundary is required to lock scope and avoid over-engineering.',
      relatedRequirement: 'Approved Project Budget',
      resolved: false,
    },
    {
      id: 'q-103',
      question: 'Do distributors pay online at checkout (card/ACH), or are orders submitted strictly on Net payment terms against the generated invoice?',
      priority: 'high',
      reason: 'Payment gateway integration is a major architectural decision not mentioned in the initial email.',
      relatedRequirement: 'Payment Processing & Net Terms Rules',
      resolved: false,
    },
    {
      id: 'q-104',
      question: 'What is the exact date of the Q3 distributor summit so we can work backward for QA and distributor onboarding?',
      priority: 'medium',
      reason: 'Late August is approximate; a hard event deadline sets UAT freeze dates.',
      relatedRequirement: 'Timeline',
      resolved: false,
    },
    {
      id: 'q-105',
      question: 'Should the AI reorder recommendation widget be excluded from the initial summit release and scoped as a post-launch enhancement?',
      priority: 'low',
      reason: 'Clarifies whether a tentative nice-to-have affects launch readiness.',
      relatedRequirement: 'AI Reorder Recommendation Widget',
      resolved: false,
    },
  ];

  const brief1Id = 'demo-brief-lumina-001';
  db.prepare(
    `INSERT INTO briefs (
      id, user_id, project_name, raw_request,
      requirements_json, project_brief_json, deliverables_json, questions_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    brief1Id,
    demoUserId,
    'Lumina Botanicals B2B Wholesale Portal',
    brief1Raw,
    JSON.stringify(brief1Requirements),
    JSON.stringify(brief1Content),
    JSON.stringify(brief1Deliverables),
    JSON.stringify(brief1Questions),
    earlier,
    yesterday
  );

  const brief2Raw = `Hey! Looking to launch a patient intake & appointment booking web app for our 3-location physical therapy clinic (MotionCare). Patients should be able to pick a clinic location, choose a therapist, and fill out digital intake forms before arriving so we stop using clipboards. We definitely need HIPAA-compliant hosting and automated SMS reminders 24 hours before appointments. Not sure yet if we want insurance card scanning at launch or later. Can we get this live in 6 weeks?`;

  const brief2Requirements: RequirementItem[] = [
    {
      id: 'req-201',
      title: 'Multi-Location Clinic & Therapist Selection',
      description: 'Patients must select from 3 clinic locations and choose an available physical therapist when booking.',
      status: 'confirmed',
      evidence: 'Patients should be able to pick a clinic location, choose a therapist',
      reason: 'Explicitly stated core booking workflow across 3 locations.',
      confidence: 97,
    },
    {
      id: 'req-202',
      title: 'Digital Patient Intake Forms',
      description: 'Pre-visit digital intake questionnaire replacing paper clipboards.',
      status: 'confirmed',
      evidence: 'fill out digital intake forms before arriving so we stop using clipboards.',
      reason: 'Explicitly stated operational goal.',
      confidence: 98,
    },
    {
      id: 'req-203',
      title: 'HIPAA-Compliant Infrastructure & Storage',
      description: 'Hosting, database encryption, and BAA-eligible infrastructure required for patient health data.',
      status: 'confirmed',
      evidence: 'We definitely need HIPAA-compliant hosting',
      reason: 'Explicit compliance mandate.',
      confidence: 99,
    },
    {
      id: 'req-204',
      title: 'Automated 24-Hour SMS Appointment Reminders',
      description: 'Send automated SMS notifications to patients 24 hours prior to scheduled sessions.',
      status: 'confirmed',
      evidence: 'automated SMS reminders 24 hours before appointments.',
      reason: 'Explicitly requested notification timing and channel.',
      confidence: 96,
    },
    {
      id: 'req-205',
      title: 'Insurance Card Scanning Capability',
      description: 'Uncertain whether OCR/camera insurance card capture belongs in launch scope or Phase 2.',
      status: 'unclear',
      evidence: 'Not sure yet if we want insurance card scanning at launch or later.',
      reason: 'Client explicitly expressed indecision regarding launch timing.',
      confidence: 88,
    },
    {
      id: 'req-206',
      title: 'EHR / Practice Management Integration & Budget',
      description: 'No mention of existing clinic EHR system, calendar sync API, or approved project budget.',
      status: 'missing',
      evidence: 'Not mentioned in client request.',
      reason: 'Critical technical dependency and commercial budget are absent.',
      confidence: 95,
    },
  ];

  const brief2Content: ProjectBriefContent = {
    overview:
      'Build a HIPAA-compliant patient intake and appointment booking web application for MotionCare across 3 physical therapy clinic locations.',
    objectives: [
      'Replace physical paper intake clipboards with pre-visit digital forms.',
      'Allow patients to book appointments by clinic location and therapist.',
      'Reduce no-shows via automated 24-hour pre-appointment SMS reminders.',
    ],
    targetAudience: 'Physical therapy patients across 3 MotionCare clinic locations',
    scope: [
      'Location and therapist booking flow (3 clinics)',
      'Digital pre-visit patient intake forms',
      'Automated 24-hour SMS reminder workflow',
      'HIPAA-compliant hosting architecture',
    ],
    features: [
      '3-location clinic and therapist availability selector',
      'Digital patient intake form submission',
      '24-hour automated SMS appointment reminders',
    ],
    designRequirements: ['To be confirmed'],
    technicalRequirements: ['HIPAA-compliant hosting environment and encrypted PHI storage'],
    timeline: 'Client requested 6-week launch target (feasibility subject to HIPAA BAA and EHR clarity)',
    budget: 'To be confirmed',
    constraints: ['Must maintain full HIPAA compliance across hosting, intake storage, and SMS messaging'],
  };

  const brief2Deliverables: DeliverableItem[] = [
    {
      id: 'del-201',
      title: 'HIPAA-compliant cloud architecture & signed BAA setup',
      completed: false,
      sourceRequirement: 'HIPAA-Compliant Infrastructure & Storage',
    },
    {
      id: 'del-202',
      title: '3-location clinic & therapist appointment booking module',
      completed: false,
      sourceRequirement: 'Multi-Location Clinic & Therapist Selection',
    },
    {
      id: 'del-203',
      title: 'Pre-visit digital patient intake form & secure submission flow',
      completed: false,
      sourceRequirement: 'Digital Patient Intake Forms',
    },
    {
      id: 'del-204',
      title: '24-hour automated SMS reminder scheduler',
      completed: false,
      sourceRequirement: 'Automated 24-Hour SMS Appointment Reminders',
    },
  ];

  const brief2Questions: QuestionItem[] = [
    {
      id: 'q-201',
      question: 'Which EHR or practice management software do your clinics currently use, and do therapist schedules need two-way sync?',
      priority: 'high',
      reason: 'A 6-week timeline depends heavily on whether we integrate with an existing EHR API or build standalone scheduling.',
      relatedRequirement: 'EHR / Practice Management Integration & Budget',
      resolved: false,
    },
    {
      id: 'q-202',
      question: 'What is your approved budget range for the initial 6-week release including HIPAA-compliant hosting setup?',
      priority: 'high',
      reason: 'HIPAA-eligible infrastructure and SMS/BAA services carry specific recurring and implementation costs.',
      relatedRequirement: 'EHR / Practice Management Integration & Budget',
      resolved: false,
    },
    {
      id: 'q-203',
      question: 'Given the 6-week target, can we defer insurance card scanning to Phase 2 and collect payer ID via simple form fields at launch?',
      priority: 'medium',
      reason: 'Locks Phase 1 scope cleanly while meeting the desired launch window.',
      relatedRequirement: 'Insurance Card Scanning Capability',
      resolved: false,
    },
  ];

  const brief2Id = 'demo-brief-motioncare-002';
  db.prepare(
    `INSERT INTO briefs (
      id, user_id, project_name, raw_request,
      requirements_json, project_brief_json, deliverables_json, questions_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    brief2Id,
    demoUserId,
    'MotionCare PT Patient Intake & Booking',
    brief2Raw,
    JSON.stringify(brief2Requirements),
    JSON.stringify(brief2Content),
    JSON.stringify(brief2Deliverables),
    JSON.stringify(brief2Questions),
    yesterday,
    now
  );

  db.prepare(
    `INSERT INTO chat_messages (id, brief_id, user_id, role, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    brief1Id,
    demoUserId,
    'assistant',
    'I have reviewed the Lumina Botanicals wholesale portal brief. Four requirements are confirmed with direct quotes, two items remain unclear (ERP vendor confirmation and the optional AI reorder widget), and two critical items are missing (approved budget and checkout/Net-terms payment rules). Ask me to draft client follow-ups, simplify the scope, or double-check any requirement.',
    yesterday
  );

  return getUserById(demoUserId)!;
}

export default db;
