'use client';

import { motion, useMotionValue, useSpring, useTransform, type Variants } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

const STAGGER_CONTAINER: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
};

const RISE_ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
};

/**
 * Staggers its direct children in with a soft fade + rise. Wrap a grid of
 * cards in this, and each one (give it `<Reveal.Item>` or just a plain
 * child — both animate) enters in sequence instead of popping in at once.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useMediaQuery(REDUCE_QUERY);
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} variants={STAGGER_CONTAINER} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

Reveal.Item = function RevealItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useMediaQuery(REDUCE_QUERY);
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} variants={RISE_ITEM}>
      {children}
    </motion.div>
  );
};

/** Fades the page's content in on mount and whenever `routeKey` changes. */
export function PageFade({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const reduce = useMediaQuery(REDUCE_QUERY);
  if (reduce) return <>{children}</>;
  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="absolute inset-0"
    >
      {children}
    </motion.div>
  );
}

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  /** Maximum tilt, in degrees. Kept small: this is a hint of depth, not a gimmick. */
  maxTilt?: number;
}

/** A card that tilts gently in 3D toward the pointer, and lifts on hover. */
export function TiltCard({ children, className, maxTilt = 6 }: TiltCardProps) {
  const reduce = useMediaQuery(REDUCE_QUERY);
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const springX = useSpring(x, { stiffness: 220, damping: 22 });
  const springY = useSpring(y, { stiffness: 220, damping: 22 });
  const rotateX = useTransform(springY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(springX, [0, 1], [-maxTilt, maxTilt]);
  const lift = useSpring(0, { stiffness: 220, damping: 22 });

  if (reduce) return <div className={cn('card', className)}>{children}</div>;

  return (
    <motion.div
      ref={ref}
      className={cn('card', className)}
      style={{ rotateX, rotateY, y: lift, transformPerspective: 800 }}
      onPointerMove={(event) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        x.set((event.clientX - rect.left) / rect.width);
        y.set((event.clientY - rect.top) / rect.height);
      }}
      onPointerEnter={() => lift.set(-3)}
      onPointerLeave={() => {
        x.set(0.5);
        y.set(0.5);
        lift.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedNumberProps {
  /** The number to count toward. */
  value: number;
  /** Formats the in-progress value every frame, e.g. formatInteger. */
  format: (value: number) => string;
  className?: string;
}

/** Counts up (or down) to `value` whenever it changes, instead of jumping. */
export function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const reduce = useMediaQuery(REDUCE_QUERY);
  const spring = useSpring(value, { stiffness: 90, damping: 24, restDelta: 0.5 });
  const ref = useRef<HTMLSpanElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    if (reduce) return;
    spring.set(value);
  }, [value, spring, reduce]);

  useEffect(() => {
    if (reduce) return;
    const unsubscribe = spring.on('change', (latest) => {
      if (ref.current) ref.current.textContent = format(Math.round(latest));
    });
    return unsubscribe;
  }, [spring, format, reduce]);

  // First paint (and reduced-motion): show the real value immediately, no count-up.
  useEffect(() => {
    mounted.current = true;
  }, []);

  if (reduce) return <span className={className}>{format(value)}</span>;
  return (
    <span ref={ref} className={cn('tabular', className)}>
      {format(value)}
    </span>
  );
}
