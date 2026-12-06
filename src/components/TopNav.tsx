import { useState } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { MotionButton } from './MotionButton';
import { SNAPPY_SPRING } from '../utils/motion';
import type { UserProfile } from '../types/brief';

export type SitePage = 'home' | 'analyze' | 'briefs' | 'account';

interface TopNavProps {
  activePage: SitePage;
  user: UserProfile | null;
  onNavigate: (page: SitePage) => void;
  onJudgeDemo: () => Promise<void>;
  isDemoLoading: boolean;
}

const PAGES: { id: SitePage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'briefs', label: 'Briefs' },
  { id: 'account', label: 'Account' },
];

export function TopNav({
  activePage,
  user,
  onNavigate,
  onJudgeDemo,
  isDemoLoading,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <header className="sticky top-0 z-40 border-b border-[rgba(245,247,255,0.08)] bg-[#080B16]/88 backdrop-blur-xl">
      {/* Scroll progress narrative hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
        className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-[#8257FF] via-[#3987FF] to-[#37D6E8]"
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#F5F7FF] whitespace-nowrap shrink-0 font-display cursor-pointer"
        >
          <BrandMark className="h-6 w-6 shrink-0" />
          BriefReady
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary 4-page navigation">
          {PAGES.map((page) => {
            const isActive = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => onNavigate(page.id)}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#F5F7FF]' : 'text-[#929BB3] hover:text-[#F5F7FF]'
                }`}
              >
                {page.label}
                {isActive && (
                  <motion.span
                    layoutId="top-nav-underline"
                    transition={SNAPPY_SPRING}
                    className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-[#8257FF]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <MotionButton
              variant="primary"
              onClick={() => onNavigate('analyze')}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-semibold"
            >
              New Brief
            </MotionButton>
          ) : (
            <MotionButton
              variant="primary"
              disabled={isDemoLoading}
              onClick={() => void onJudgeDemo()}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-semibold"
            >
              {isDemoLoading ? 'Opening Demo…' : 'Try Judge Demo'}
            </MotionButton>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[rgba(245,247,255,0.12)] p-2 text-[#F5F7FF] hover:bg-[#11172A]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="border-t border-[rgba(245,247,255,0.08)] bg-[#080B16] px-6 py-4 md:hidden"
        >
          <div className="flex flex-col gap-2">
            {PAGES.map((page) => {
              const isActive = activePage === page.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate(page.id);
                  }}
                  className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    isActive
                      ? 'bg-[#8257FF]/18 text-[#F5F7FF]'
                      : 'text-[#929BB3] hover:text-[#F5F7FF]'
                  }`}
                >
                  {page.label}
                </button>
              );
            })}
            <div className="mt-2 border-t border-[rgba(245,247,255,0.08)] pt-3">
              {user ? (
                <MotionButton
                  variant="primary"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate('analyze');
                  }}
                  className="w-full py-2.5 text-sm font-semibold"
                >
                  New Brief
                </MotionButton>
              ) : (
                <MotionButton
                  variant="primary"
                  disabled={isDemoLoading}
                  onClick={() => {
                    setMobileOpen(false);
                    void onJudgeDemo();
                  }}
                  className="w-full py-2.5 text-sm font-semibold"
                >
                  {isDemoLoading ? 'Opening Demo…' : 'Try Judge Demo'}
                </MotionButton>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </header>
  );
}
