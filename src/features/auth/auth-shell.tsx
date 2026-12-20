"use client";

import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "framer-motion";
import {
  Calculator,
  CalendarCheck2,
  Home,
  Receipt,
  ShieldCheck,
  ShoppingBasket,
  Users,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useCallback } from "react";
import { LogoMark } from "@/components/brand/logo";
import { LanguageSwitch, ThemeToggle } from "@/components/layout/preferences";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Auth layout: a centred glass card over a soft aurora (white + pastel in light theme, deep violet in dark). Frosted icons of the
 * mess's daily life (bazar, meals, rent, hisab) float at different depths — far ones
 * small and out of focus, near ones crisp — and every layer drifts with the pointer
 * by its depth. Pure decoration: no figures or sample data. Animations deliberately
 * ignore prefers-reduced-motion (owner request).
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const x = useSpring(px, { stiffness: 40, damping: 18, mass: 0.6 });
  const y = useSpring(py, { stiffness: 40, damping: 18, mass: 0.6 });

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      px.set((e.clientX / window.innerWidth) * 2 - 1);
      py.set((e.clientY / window.innerHeight) * 2 - 1);
    },
    [px, py]
  );

  return (
    <div
      onPointerMove={onPointerMove}
      className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-white text-slate-900 selection:bg-fuchsia-300/50 dark:bg-[#110726] dark:text-white dark:selection:bg-fuchsia-400/30 dark:bg-fuchsia-400/40"
    >
      <Backdrop x={x} y={y} />

      <header className="relative z-10 flex items-center justify-end gap-1.5 p-4 sm:p-6">
        <LanguageSwitch />
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pt-2 pb-12 sm:px-6 sm:pb-16">
        <Brand />
        {children}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ backdrop */

type Float = {
  icon: LucideIcon;
  top: string;
  left: string;
  /** 0 = far (small, blurred, slow) … 1 = near (large, sharp, fast). */
  depth: number;
  tint: string;
  delay: number;
  mobile?: boolean;
};

const FLOATS: Float[] = [
  { icon: ShoppingBasket, top: "12%", left: "9%", depth: 1, tint: "text-fuchsia-500 dark:text-fuchsia-300", delay: 0, mobile: true },
  { icon: Wallet, top: "70%", left: "85%", depth: 1, tint: "text-emerald-500 dark:text-emerald-300", delay: 1.4, mobile: true },
  { icon: UtensilsCrossed, top: "76%", left: "11%", depth: 0.7, tint: "text-amber-500 dark:text-amber-300", delay: 0.6 },
  { icon: Calculator, top: "16%", left: "82%", depth: 0.7, tint: "text-sky-500 dark:text-sky-300", delay: 2.1 },
  { icon: Receipt, top: "44%", left: "4%", depth: 0.35, tint: "text-violet-500 dark:text-violet-300", delay: 1 },
  { icon: Home, top: "40%", left: "93%", depth: 0.35, tint: "text-indigo-500 dark:text-indigo-300", delay: 2.8 },
  { icon: CalendarCheck2, top: "90%", left: "28%", depth: 0.2, tint: "text-pink-500 dark:text-pink-300", delay: 1.8 },
  { icon: Users, top: "5%", left: "50%", depth: 0.2, tint: "text-teal-500 dark:text-teal-300", delay: 0.3 },
];

function Backdrop({ x, y }: { x: MotionValue<number>; y: MotionValue<number> }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      {/* Aurora: large, heavily blurred colour fields drifting on their own and with the pointer */}
      <Layer x={x} y={y} shift={-18} className="absolute inset-0">
        <div className="animate-auth-blob absolute -top-[18%] -left-[12%] size-[38rem] rounded-full bg-violet-300/45 blur-[110px] dark:bg-violet-600/55" />
        <div
          className="animate-auth-blob absolute top-[30%] -right-[14%] size-[34rem] rounded-full bg-fuchsia-200/55 blur-[110px] dark:bg-fuchsia-600/40"
          style={{ animationDelay: "-6s" }}
        />
      </Layer>
      <Layer x={x} y={y} shift={26} className="absolute inset-0">
        <div
          className="animate-auth-blob absolute -bottom-[22%] left-[18%] size-[36rem] rounded-full bg-indigo-200/60 blur-[120px] dark:bg-indigo-500/45"
          style={{ animationDelay: "-11s" }}
        />
        <div
          className="animate-auth-blob absolute top-[8%] left-[46%] size-[22rem] rounded-full bg-sky-200/50 blur-[100px] dark:bg-sky-500/20"
          style={{ animationDelay: "-3s" }}
        />
      </Layer>

      {/* Fine dot field, faded toward the edges */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(76,29,149,0.10)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] mask-[radial-gradient(ellipse_at_center,black_10%,transparent_70%)] bg-size-[28px_28px]" />

      {/* Floating frosted icons with depth of field */}
      {FLOATS.map((f, i) => (
        <FloatIcon key={i} f={f} index={i} x={x} y={y} />
      ))}

      {/* Vignette keeps the eye on the card */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(255,255,255,0.6)_100%)] dark:bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(9,3,22,0.75)_100%)]" />
    </div>
  );
}

function Layer({
  x,
  y,
  shift,
  className,
  children,
}: {
  x: MotionValue<number>;
  y: MotionValue<number>;
  shift: number;
  className?: string;
  children: React.ReactNode;
}) {
  const tx = useTransform(x, (v) => v * shift);
  const ty = useTransform(y, (v) => v * shift);
  return (
    <motion.div style={{ x: tx, y: ty }} className={className}>
      {children}
    </motion.div>
  );
}

function FloatIcon({ f, index, x, y }: { f: Float; index: number; x: MotionValue<number>; y: MotionValue<number> }) {
  const reach = 10 + f.depth * 46;
  const tx = useTransform(x, (v) => v * -reach);
  const ty = useTransform(y, (v) => v * -reach);
  const size = 2.4 + f.depth * 1.6; // rem
  const blur = (1 - f.depth) * 2.5; // px: far icons are out of focus
  const Icon = f.icon;

  return (
    <motion.div
      style={{ top: f.top, left: f.left, x: tx, y: ty }}
      className={cn("absolute", !f.mobile && "hidden sm:block")}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.6, filter: `blur(${blur + 10}px)` }}
        animate={{
          opacity: 0.5 + f.depth * 0.45,
          scale: 1,
          filter: `blur(${blur}px)`,
          y: [0, -14 - f.depth * 10, 0],
          rotate: [index % 2 ? -6 : 6, index % 2 ? 4 : -4, index % 2 ? -6 : 6],
        }}
        transition={{
          opacity: { duration: 1.2, delay: 0.3 + index * 0.12, ease: EASE },
          scale: { duration: 1.2, delay: 0.3 + index * 0.12, ease: EASE },
          filter: { duration: 1.4, delay: 0.3 + index * 0.12, ease: EASE },
          y: { duration: 7 - f.depth * 2, delay: f.delay, repeat: Infinity, ease: "easeInOut" },
          rotate: { duration: 9 - f.depth * 2, delay: f.delay, repeat: Infinity, ease: "easeInOut" },
        }}
        className="-translate-x-1/2 -translate-y-1/2"
      >
        <span
          className="flex items-center justify-center rounded-2xl bg-white/60 shadow-[0_14px_32px_-12px_rgba(91,33,182,0.25)] ring-1 ring-violet-200/70 backdrop-blur-md dark:bg-white/[0.07] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.55)] dark:ring-white/15"
          style={{ width: `${size}rem`, height: `${size}rem` }}
        >
          <Icon className={f.tint} style={{ width: `${size * 0.42}rem`, height: `${size * 0.42}rem` }} strokeWidth={1.75} />
        </span>
      </motion.div>
    </motion.div>
  );
}

/* --------------------------------------------------------------------- brand */

function Brand() {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0, y: -10, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.8, ease: EASE }}
      className="mb-7 flex flex-col items-center text-center"
    >
      <span className="relative shrink-0">
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-2xl bg-fuchsia-400/40"
          animate={{ scale: [1, 1.7], opacity: [0.55, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
        />
        <LogoMark className="relative size-12 rounded-2xl bg-linear-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/30 ring-1 ring-white/40 dark:shadow-violet-900/50 dark:ring-white/25" />
      </span>
      <span className="mt-3 text-xl font-semibold tracking-tight">MessHisab</span>
      <span className="mt-0.5 text-sm text-slate-500 dark:text-violet-200/75">{t("app.tagline")}</span>
    </motion.div>
  );
}

/* ---------------------------------------------------------------------- card */

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0, y: 34, scale: 0.95, filter: "blur(14px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
      className="w-full max-w-[27rem]"
    >
      {/* 1px animated gradient border */}
      <div className="relative rounded-[1.4rem] p-px shadow-[0_24px_60px_-20px_rgba(91,33,182,0.28)] dark:shadow-[0_30px_80px_-20px_rgba(10,2,30,0.8)]">
        <div aria-hidden className="absolute inset-0 rounded-[1.4rem] bg-violet-200/70 dark:bg-white/15" />
        <div aria-hidden className="auth-glow-border absolute inset-0 rounded-[1.4rem] opacity-90" />
        <div className="relative overflow-hidden rounded-[calc(1.4rem-1px)] bg-card/90 p-6 text-card-foreground backdrop-blur-2xl sm:p-8">
          {/* One light sweep across the glass once the card lands */}
          <motion.span
            aria-hidden
            initial={{ x: "-120%" }}
            animate={{ x: "220%" }}
            transition={{ duration: 1.4, delay: 0.85, ease: [0.45, 0, 0.2, 1] }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/35 to-transparent dark:via-white/10"
          />
          <div className="relative mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <div className="relative">{children}</div>
          <p className="relative mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            {t("auth.secureNote")}
          </p>
        </div>
      </div>
      {footer && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.6, ease: EASE }}
          className="mt-5 text-center text-sm text-slate-600 dark:text-violet-100/80"
        >
          {footer}
        </motion.div>
      )}
    </motion.div>
  );
}

/** Fade-up wrapper for form rows, staggered by index (starts as the card sharpens). */
export function AuthRow({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.45 + index * 0.07, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
