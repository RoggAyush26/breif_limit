import { AuthPage } from './AuthPage';
import { SettingsPage } from './SettingsPage';
import type { UserProfile } from '../types/brief';

interface AccountPageProps {
  user: UserProfile | null;
  onBackToHome: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

export function AccountPage({
  user,
  onBackToHome,
  onAuthenticated,
  onUserUpdated,
  onLogout,
  onJudgeDemo,
  isDemoLoading,
}: AccountPageProps) {
  if (!user) {
    return (
      <AuthPage
        initialMode="login"
        onBackToLanding={onBackToHome}
        onAuthenticated={onAuthenticated}
        onJudgeDemo={onJudgeDemo}
        isDemoLoading={isDemoLoading}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <SettingsPage user={user} onUserUpdated={onUserUpdated} onLogout={onLogout} />
    </div>
  );
}
