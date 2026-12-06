import type { Transition, Variants } from 'motion/react';

// Smooth editorial deceleration curve (Ralph Lauren / luxury editorial pacing)
export const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

// Crisp interactive deceleration (Jitter / Sofi micro-interactions)
export const SNAPPY_EASE = [0.16, 1, 0.3, 1] as const;

export const SNAPPY_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.28,
  ease: LUXURY_EASE,
};

export const REVEAL_UP_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: LUXURY_EASE },
  },
};

export const STAGGER_CONTAINER_VARIANTS: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04,
    },
  },
};

export const MASKED_LINE_VARIANTS: Variants = {
  hidden: { y: '105%', opacity: 0 },
  visible: {
    y: '0%',
    opacity: 1,
    transition: { duration: 0.65, ease: LUXURY_EASE },
  },
};
