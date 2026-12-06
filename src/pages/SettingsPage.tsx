import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, LogOut, Save, UserCheck } from 'lucide-react';
import { useToast } from '../components/Toast';
import { api, ApiError } from '../services/api';
import type { QuestionPriority, UserProfile } from '../types/brief';

interface SettingsPageProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

export function SettingsPage({ user, onUserUpdated, onLogout }: SettingsPageProps) {
  const { showToast } = useToast();

  const [name, setName] = useState(user.name);
  const [roleTitle, setRoleTitle] = useState(user.roleTitle);
  const [pdfTheme, setPdfTheme] = useState(user.preferences.defaultPdfTheme);
  const [defaultPriority, setDefaultPriority] = useState<'all' | QuestionPriority>(
    user.preferences.defaultQuestionPriority
  );
  const [showConfidence, setShowConfidence] = useState(user.preferences.showConfidenceScores);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const isDemoAccount = user.email === 'demo@briefready.ai';

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast('Name must be at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        roleTitle: roleTitle.trim(),
        preferences: {
          defaultPdfTheme: pdfTheme,
          defaultQuestionPriority: defaultPriority,
          showConfidenceScores: showConfidence,
        },
      });
      onUserUpdated(res.user);
      showToast('Profile and workspace preferences saved.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl space-y-6"
    >
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FF]">
          Account & Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-[#929BB3]">
          Manage your profile, export defaults, and account security.
        </p>
      </div>

      {/* Profile & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-[rgba(245,247,255,0.09)] bg-[#11172A] p-6 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-[rgba(245,247,255,0.08)] pb-3">
          <UserCheck className="h-4 w-4 text-[#37D6E8]" />
          <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
            Profile & Preferences
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-name" className="block text-xs font-medium text-[#929BB3]">
              Full Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="settings-role" className="block text-xs font-medium text-[#929BB3]">
              Role or Agency Name
            </label>
            <input
              id="settings-role"
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#929BB3]">Account Email</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.08)] bg-[#080B16]/60 px-3.5 py-2.5 text-sm text-[#929BB3]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#929BB3]">Member Since</label>
            <input
              type="text"
              disabled
              value={new Date(user.createdAt).toLocaleDateString()}
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.08)] bg-[#080B16]/60 px-3.5 py-2.5 text-sm text-[#929BB3]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[rgba(245,247,255,0.08)] pt-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pdf-theme" className="block text-xs font-medium text-[#929BB3]">
              Default PDF Export Layout
            </label>
            <select
              id="pdf-theme"
              value={pdfTheme}
              onChange={(e) =>
                setPdfTheme(e.target.value as 'clean-white' | 'executive-compact')
              }
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
            >
              <option value="clean-white">Clean White Client-Ready Document</option>
              <option value="executive-compact">Compact Executive Brief</option>
            </select>
          </div>

          <div>
            <label htmlFor="default-priority" className="block text-xs font-medium text-[#929BB3]">
              Default Questions Tab Filter
            </label>
            <select
              id="default-priority"
              value={defaultPriority}
              onChange={(e) =>
                setDefaultPriority(e.target.value as 'all' | QuestionPriority)
              }
              className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority First</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm text-[#F5F7FF] cursor-pointer">
          <input
            type="checkbox"
            checked={showConfidence}
            onChange={(e) => setShowConfidence(e.target.checked)}
            className="h-4 w-4 rounded border-[rgba(245,247,255,0.2)] bg-[#080B16] accent-[#8257FF]"
          />
          <span>Display AI clarity confidence indicator on requirement cards</span>
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8257FF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7144F5] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {savingProfile ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Password Management */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-[rgba(245,247,255,0.09)] bg-[#11172A] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-[rgba(245,247,255,0.08)] pb-3">
          <KeyRound className="h-4 w-4 text-[#8257FF]" />
          <h2 className="font-display text-base font-semibold text-[#F5F7FF]">
            Password Management
          </h2>
        </div>

        {isDemoAccount ? (
          <p className="text-xs leading-relaxed text-[#929BB3]">
            You are signed into the shared Judge Demo workspace. Create your own account from the
            Sign Up screen to test custom password updates.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#929BB3]">
                  Current Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 pr-10 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#929BB3] hover:text-[#F5F7FF] cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#929BB3]">
                  New Password
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-lg border border-[rgba(245,247,255,0.14)] bg-[#080B16] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#8257FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-lg border border-[rgba(245,247,255,0.16)] px-4 py-2 text-xs font-semibold text-[#F5F7FF] hover:bg-[#080B16] transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </>
        )}
      </form>

      {/* Logout Card */}
      <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-[#11172A] p-6">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F5F7FF]">Sign Out</h2>
          <p className="mt-0.5 text-xs text-[#929BB3]">
            End your current BriefReady session and return to the homepage.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </motion.div>
  );
}
