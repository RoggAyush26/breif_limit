import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { MotionButton } from '../components/MotionButton';
import { api, ApiError } from '../services/api';
import type { UserProfile } from '../types/brief';
import { LUXURY_EASE, SNAPPY_SPRING } from '../utils/motion';

export type AuthMode = 'login' | 'register' | 'forgot';

interface AuthPageProps {
  initialMode?: AuthMode;
  onBackToLanding: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

export function AuthPage({
  initialMode = 'login',
  onBackToLanding,
  onAuthenticated,
  onJudgeDemo,
  isDemoLoading,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setResetStep('request');
    setPreviewResetCode(null);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setErrorMessage('Please enter your password.');
          setSubmitting(false);
          return;
        }
        const res = await api.login({ email: trimmedEmail, password });
        onAuthenticated(res.token, res.user);
        return;
      }

      if (mode === 'register') {
        if (name.trim().length < 2) {
          setErrorMessage('Please enter your full name (at least 2 characters).');
          setSubmitting(false);
          return;
        }
        if (password.length < 8) {
          setErrorMessage('Password must be at least 8 characters long.');
          setSubmitting(false);
          return;
        }
        const res = await api.register({
          name: name.trim(),
          email: trimmedEmail,
          password,
          roleTitle: roleTitle.trim() || undefined,
        });
        onAuthenticated(res.token, res.user);
        return;
      }

      if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await api.forgotPassword(trimmedEmail);
          setSuccessMessage(res.message);
          if (res.previewResetCode) {
            setPreviewResetCode(res.previewResetCode);
          }
          setResetStep('confirm');
        } else {
          if (resetCode.trim().length !== 6) {
            setErrorMessage('Enter the 6-digit verification code.');
            setSubmitting(false);
            return;
          }
          if (newPassword.length < 8) {
            setErrorMessage('New password must be at least 8 characters.');
            setSubmitting(false);
            return;
          }
          const res = await api.resetPassword({
            email: trimmedEmail,
            resetCode: resetCode.trim(),
            newPassword,
          });
          setSuccessMessage(res.message);
          setPassword('');
          setMode('login');
          setResetStep('request');
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.75rem)] bg-[#080B16] text-[#F5F7FF] lg:grid lg:grid-cols-12">
      {/* Left Editorial Context Column */}
      <div className="flex flex-col justify-between border-b border-[rgba(245,247,255,0.08)] bg-[#0C1020] px-6 py-8 lg:col-span-5 lg:border-b-0 lg:border-r lg:px-12 lg:py-12">
        <div>
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm text-[#929BB3] hover:text-[#F5F7FF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to BriefReady
          </button>

          <div className="mt-10 flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="font-display text-xl font-bold tracking-tight">BriefReady</span>
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold leading-snug text-[#F5F7FF] headline-balance lg:text-3xl">
            Every requirement backed by the client’s own words.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#929BB3]">
            Sign in to review active briefs, track open follow-up questions, and export client
            handoff documents.
          </p>
        </div>

        {/* One-Click Judge Demo Access */}
        <div className="mt-10 rounded-xl border border-[rgba(245,247,255,0.1)] bg-[#11172A] p-5">
          <p className="text-xs font-semibold text-[#37D6E8]">Instant preview for reviewers</p>
          <p className="mt-1.5 text-sm font-medium text-[#F5F7FF]">
            Judge Demo Workspace
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#929BB3]">
            Step straight into a pre-populated agency workspace with two client briefs, verified
            quotes, and follow-up questions.
          </p>
          <MotionButton
            type="button"
            variant="cyan"
            onClick={() => void onJudgeDemo()}
            disabled={isDemoLoading}
            className="mt-4 w-full px-4 py-2.5 text-sm font-semibold"
          >
            {isDemoLoading ? 'Opening demo workspace…' : 'Enter Judge Demo Workspace'}
            <ArrowRight className="h-4 w-4" />
          </MotionButton>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="flex items-center justify-center px-6 py-12 lg:col-span-7 lg:px-12">
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md"
        >
          {mode !== 'forgot' ? (
            <div className="mb-8">
              <div className="flex gap-6 border-b border-[rgba(245,247,255,0.08)]">
                {(
                  [
                    { id: 'login', label: 'Log in' },
                    { id: 'register', label: 'Create account' },
                  ] as const
                ).map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchMode(tab.id)}
                      className={`relative pb-3 text-sm font-semibold transition-colors cursor-pointer ${
                        active ? 'text-[#F5F7FF]' : 'text-[#929BB3] hover:text-[#F5F7FF]'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <motion.span
                          layoutId="auth-mode-underline"
                          transition={SNAPPY_SPRING}
                          className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#8257FF]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to log in
              </button>
              <h2 className="mt-3 font-display text-2xl font-bold text-[#F5F7FF]">
                Reset your password
              </h2>
              <p className="mt-1 text-xs text-[#929BB3]">
                {resetStep === 'request'
                  ? 'Enter your email address to receive a 6-digit verification code.'
                  : 'Enter the 6-digit code and set your new password.'}
              </p>
            </div>
          )}

          <AnimatePresence mode="wait">
            {errorMessage && (
              <motion.div
                key="auth-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: LUXURY_EASE }}
                className="mb-5 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200"
              >
                {errorMessage}
              </motion.div>
            )}

            {successMessage && (
              <motion.div
                key="auth-success"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: LUXURY_EASE }}
                className="mb-5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
              >
                <p>{successMessage}</p>
                {previewResetCode && (
                  <p className="mt-1.5 font-mono text-xs text-[#37D6E8]">
                    Verification code: <strong className="select-all">{previewResetCode}</strong>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#929BB3]">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#929BB3]/50 focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-role" className="block text-xs font-medium text-[#929BB3]">
                    Role or studio (optional)
                  </label>
                  <input
                    id="auth-role"
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Product Lead · Studio North"
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#929BB3]/50 focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#929BB3]">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#929BB3]/50 focus:border-[#8257FF] focus:outline-none"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#929BB3]"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-[#3987FF] hover:text-[#37D6E8] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                    className="w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 pr-10 text-sm text-[#F5F7FF] placeholder-[#929BB3]/50 focus:border-[#8257FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'forgot' && resetStep === 'confirm' && (
              <>
                <div>
                  <label htmlFor="reset-code" className="block text-xs font-medium text-[#929BB3]">
                    6-digit verification code
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 font-mono text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-medium text-[#929BB3]"
                  >
                    New password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#11172A] px-3.5 py-2.5 pr-10 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <MotionButton
              type="submit"
              variant="primary"
              disabled={submitting}
              className="mt-2 w-full px-4 py-2.5 text-sm font-semibold"
            >
              {mode === 'forgot' && <KeyRound className="h-4 w-4" />}
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                ? 'Log In'
                : mode === 'register'
                ? 'Create Account'
                : resetStep === 'request'
                ? 'Send Reset Code'
                : 'Update Password'}
            </MotionButton>
          </form>
        </motion.main>
      </div>
    </div>
  );
}
