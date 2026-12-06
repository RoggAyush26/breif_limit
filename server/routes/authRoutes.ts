import { Router } from 'express';
import {
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth.ts';
import {
  createPasswordReset,
  createUser,
  ensureJudgeDemoAccount,
  getUserPasswordHash,
  getUserRowByEmail,
  updateUserPassword,
  updateUserProfile,
  verifyAndConsumePasswordReset,
} from '../db.ts';
import type { UserPreferences } from '../../src/types/brief.ts';

const router = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

router.post('/register', (req, res) => {
  const { name, email, password, roleTitle } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = getUserRowByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const user = createUser({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    roleTitle: typeof roleTitle === 'string' ? roleTitle.trim() : undefined,
    passwordHash,
  });

  const token = signSessionToken({ id: user.id, email: user.email });
  res.status(201).json({ token, user });
});

router.post('/login', (req, res) => {
  const { email, password } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length === 0) {
    res.status(400).json({ error: 'Please enter your password.' });
    return;
  }

  const row = getUserRowByEmail(email);
  if (!row || row.password_hash.startsWith('demo:') || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signSessionToken({ id: row.profile.id, email: row.profile.email });
  res.json({ token, user: row.profile });
});

router.post('/demo', (_req, res) => {
  const demoUser = ensureJudgeDemoAccount();
  const token = signSessionToken({ id: demoUser.id, email: demoUser.email });
  res.json({ token, user: demoUser });
});

router.post('/forgot-password', (req, res) => {
  const { email } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const userRow = getUserRowByEmail(email);
  if (!userRow || userRow.password_hash.startsWith('demo:')) {
    // Return uniform response while avoiding leaking account existence;
    // for registered accounts in local preview, include resetCode preview notice
    res.json({
      message: 'If an account matches that email, a 6-digit verification code has been generated.',
    });
    return;
  }

  const { resetCode, expiresAt } = createPasswordReset(userRow.id);
  res.json({
    message: 'A 6-digit password reset code has been generated and expires in 15 minutes.',
    previewResetCode: resetCode,
    expiresAt,
  });
});

router.post('/reset-password', (req, res) => {
  const { email, resetCode, newPassword } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ error: 'Valid email is required.' });
    return;
  }
  if (typeof resetCode !== 'string' || resetCode.trim().length !== 6) {
    res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
    return;
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const userId = verifyAndConsumePasswordReset(email, resetCode);
  if (!userId) {
    res.status(400).json({ error: 'Invalid or expired reset code.' });
    return;
  }

  updateUserPassword(userId, hashPassword(newPassword));
  res.json({ message: 'Password updated successfully. You can now sign in with your new password.' });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, roleTitle, preferences } = (req.body ?? {}) as {
    name?: unknown;
    roleTitle?: unknown;
    preferences?: Partial<UserPreferences>;
  };

  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
    res.status(400).json({ error: 'Name must be at least 2 characters.' });
    return;
  }

  const updated = updateUserProfile(req.user!.id, {
    name: typeof name === 'string' ? name : undefined,
    roleTitle: typeof roleTitle === 'string' ? roleTitle : undefined,
    preferences: preferences && typeof preferences === 'object' ? preferences : undefined,
  });

  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({ user: updated });
});

router.put('/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = (req.body ?? {}) as Record<string, unknown>;
  if (req.user!.email === 'demo@briefready.ai') {
    res.status(403).json({ error: 'Password changes are disabled on the shared Judge Demo account.' });
    return;
  }
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'Current and new passwords are required.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const existingHash = getUserPasswordHash(req.user!.id);
  if (!existingHash || !verifyPassword(currentPassword, existingHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  updateUserPassword(req.user!.id, hashPassword(newPassword));
  res.json({ message: 'Password updated successfully.' });
});

export default router;
