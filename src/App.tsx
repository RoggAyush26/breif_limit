/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { ToastProvider, useToast } from './components/Toast';
import { TopNav, type SitePage } from './components/TopNav';
import { AccountPage } from './pages/AccountPage';
import { AnalyzePage } from './pages/AnalyzePage';
import { BriefsHubPage } from './pages/BriefsHubPage';
import { LandingPage } from './pages/LandingPage';
import { api, ApiError, setAuthToken } from './services/api';
import type { BriefRecord, UserProfile } from './types/brief';
import { PAGE_TRANSITION } from './utils/motion';

function BriefReadyWebsite() {
  const { showToast } = useToast();
  const [activePage, setActivePage] = useState<SitePage>('home');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loadingBriefs, setLoadingBriefs] = useState(false);

  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [analyzeMode, setAnalyzeMode] = useState<'create' | 'results'>('create');
  const [briefsSubTab, setBriefsSubTab] = useState<'library' | 'assistant'>('library');
  const [demoLoading, setDemoLoading] = useState(false);

  const loadUserBriefs = useCallback(async () => {
    setLoadingBriefs(true);
    try {
      const res = await api.listBriefs();
      setBriefs(res.briefs);
      if (res.briefs.length > 0) {
        setSelectedBriefId((prev) => prev ?? res.briefs[0].id);
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to load saved briefs.',
        'error'
      );
    } finally {
      setLoadingBriefs(false);
    }
  }, [showToast]);

  const navigateTo = useCallback((page: SitePage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAuthenticated = useCallback(
    (token: string, nextUser: UserProfile) => {
      setAuthToken(token);
      setUser(nextUser);
      void loadUserBriefs();
      navigateTo('briefs');
    },
    [loadUserBriefs, navigateTo]
  );

  const handleJudgeDemo = useCallback(async () => {
    setDemoLoading(true);
    try {
      const res = await api.loginJudgeDemo();
      setAuthToken(res.token);
      setUser(res.user);
      await loadUserBriefs();
      setBriefsSubTab('library');
      navigateTo('briefs');
      showToast('Signed into Judge Demo workspace.', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Could not open Judge Demo.',
        'error'
      );
    } finally {
      setDemoLoading(false);
    }
  }, [loadUserBriefs, navigateTo, showToast]);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setBriefs([]);
    setSelectedBriefId(null);
    setAnalyzeMode('create');
    navigateTo('home');
    showToast('Signed out of BriefReady.', 'info');
  }, [navigateTo, showToast]);

  const activeBrief =
    briefs.find((b) => b.id === selectedBriefId) ?? briefs[0] ?? null;

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F5F7FF]">
      <TopNav
        activePage={activePage}
        user={user}
        onNavigate={navigateTo}
        onJudgeDemo={handleJudgeDemo}
        isDemoLoading={demoLoading}
      />

      <AnimatePresence mode="wait">
        {activePage === 'home' && (
          <motion.div
            key="page-home"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={PAGE_TRANSITION}
          >
            <LandingPage
              onGoAnalyze={() => {
                setAnalyzeMode('create');
                navigateTo('analyze');
              }}
              onGoBriefs={() => {
                setBriefsSubTab('library');
                navigateTo('briefs');
              }}
              onGoAccount={() => navigateTo('account')}
              onJudgeDemo={handleJudgeDemo}
              isDemoLoading={demoLoading}
            />
          </motion.div>
        )}

        {activePage === 'analyze' && (
          <motion.div
            key="page-analyze"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={PAGE_TRANSITION}
          >
            <AnalyzePage
              user={user}
              activeBrief={activeBrief}
              mode={analyzeMode}
              onModeChange={setAnalyzeMode}
              onAnalysisComplete={(created) => {
                setBriefs((prev) => [created, ...prev]);
                setSelectedBriefId(created.id);
                setAnalyzeMode('results');
                showToast('Client request analyzed and saved.', 'success');
              }}
              onBriefUpdated={(updated) => {
                setBriefs((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
              }}
              onOpenAssistant={(briefId) => {
                setSelectedBriefId(briefId);
                setBriefsSubTab('assistant');
                navigateTo('briefs');
              }}
              onGoToBriefs={() => {
                setBriefsSubTab('library');
                navigateTo('briefs');
              }}
              onGoAccount={() => navigateTo('account')}
              onJudgeDemo={handleJudgeDemo}
              isDemoLoading={demoLoading}
            />
          </motion.div>
        )}

        {activePage === 'briefs' && (
          <motion.div
            key="page-briefs"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={PAGE_TRANSITION}
          >
            <BriefsHubPage
              user={user}
              briefs={briefs}
              loading={loadingBriefs}
              selectedBriefId={selectedBriefId}
              subTab={briefsSubTab}
              onSubTabChange={setBriefsSubTab}
              onSelectBrief={(id) => setSelectedBriefId(id)}
              onOpenBriefInAnalyze={(briefId) => {
                setSelectedBriefId(briefId);
                setAnalyzeMode('results');
                navigateTo('analyze');
              }}
              onCreateNew={() => {
                setAnalyzeMode('create');
                navigateTo('analyze');
              }}
              onBriefUpdated={(updated) => {
                setBriefs((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
              }}
              onBriefDeleted={(deletedId) => {
                setBriefs((prev) => prev.filter((item) => item.id !== deletedId));
                if (selectedBriefId === deletedId) {
                  setSelectedBriefId(null);
                }
              }}
              onGoAccount={() => navigateTo('account')}
              onJudgeDemo={handleJudgeDemo}
              isDemoLoading={demoLoading}
            />
          </motion.div>
        )}

        {activePage === 'account' && (
          <motion.div
            key="page-account"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={PAGE_TRANSITION}
          >
            <AccountPage
              user={user}
              onBackToHome={() => navigateTo('home')}
              onAuthenticated={handleAuthenticated}
              onUserUpdated={(nextUser) => setUser(nextUser)}
              onLogout={handleLogout}
              onJudgeDemo={handleJudgeDemo}
              isDemoLoading={demoLoading}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BriefReadyWebsite />
      </ToastProvider>
    </MotionConfig>
  );
}
