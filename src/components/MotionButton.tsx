import { useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { SNAPPY_EASE } from '../utils/motion';

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface MotionButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart' | 'onDrag' | 'onDragEnd' | 'onDragStart'> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'cyan';
  children: ReactNode;
}

export function MotionButton({
  variant = 'primary',
  children,
  className = '',
  onClick,
  disabled,
  type = 'button',
  ...rest
}: MotionButtonProps) {
  const [ripples, setRipples] = useState<Ripple[]>([]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      const rect = e.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.9;
      const x = e.clientX ? e.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
      const y = e.clientY ? e.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 620);
    }
    onClick?.(e);
  };

  const variantClasses =
    variant === 'primary'
      ? 'bg-[#8257FF] text-white hover:bg-[#7144F5] shadow-[0_8px_24px_-8px_rgba(130,87,255,0.55)]'
      : variant === 'cyan'
      ? 'border border-[#37D6E8]/35 bg-[#37D6E8]/12 text-[#37D6E8] hover:bg-[#37D6E8]/20'
      : variant === 'secondary'
      ? 'border border-[rgba(245,247,255,0.16)] bg-[#0C1020] text-[#F5F7FF] hover:border-[rgba(245,247,255,0.32)] hover:bg-[#11172A]'
      : 'text-[#929BB3] hover:text-[#F5F7FF] hover:bg-[rgba(245,247,255,0.05)]';

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.16, ease: SNAPPY_EASE }}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${className}`}
      {...rest}
    >
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          aria-hidden="true"
          initial={{ scale: 0, opacity: 0.42 }}
          animate={{ scale: 1, opacity: 0 }}
          transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'absolute',
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
            borderRadius: '9999px',
            backgroundColor:
              variant === 'primary' ? 'rgba(255, 255, 255, 0.35)' : 'rgba(130, 87, 255, 0.32)',
            pointerEvents: 'none',
          }}
        />
      ))}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}
