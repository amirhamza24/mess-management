"use client";

import { motion } from "framer-motion";
import {
  Calculator,
  CalendarCheck2,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Rings } from "@/components/brand/rings";
import { LanguageSwitch, ThemeToggle } from "@/components/layout/preferences";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Sides swap with a sliding transition: register = form left / design right. */
/** Split-screen auth layout: design on the left, form on the right (same on every auth page). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="hidden lg:block">
        <BrandPanel />
      </div>
      <div className="relative flex min-h-dvh flex-col overflow-hidden">
        <FormBackdrop />
        <header className="relative z-10 flex items-center justify-between p-4 sm:p-6">
          <span className="lg:invisible">
            <Logo />
          </span>
          <div className="flex items-center gap-1.5">
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </header>
        <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Soft colour glows + dot grid behind the form. */
function FormBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="animate-auth-blob absolute -top-32 -right-24 size-96 rounded-full bg-violet-400/25 blur-3xl dark:bg-violet-600/20" />
      <div
        className="animate-auth-blob absolute -bottom-40 -left-24 size-[28rem] rounded-full bg-fuchsia-300/20 blur-3xl dark:bg-fuchsia-700/15"
        style={{ animationDelay: "-6s" }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] mask-[radial-gradient(ellipse_at_center,black_30%,transparent_75%)] bg-size-[22px_22px] opacity-70" />
      <Rings size={460} className="-top-40 -right-40 lg:hidden" />
    </div>
  );
}

const FEATURES = [
  { key: "auth.feature1", icon: Users },
  { key: "auth.feature2", icon: ShoppingBasket },
  { key: "auth.feature3", icon: CalendarCheck2 },
] as const

/** Left side: compact brand story (fits a laptop screen; scrolls with the page when taller). */
function BrandPanel() {
  const { t } = useI18n()
  const words = t("app.tagline").split(" ")

  return (
    <aside className="relative flex h-full min-h-dvh flex-col overflow-hidden bg-[#1a0b3d] text-white">
      {/* Aurora */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="animate-auth-blob absolute -top-24 -left-24 size-[28rem] rounded-full bg-violet-600/60 blur-[90px]" />
        <div
          className="animate-auth-blob absolute top-1/3 -right-32 size-[24rem] rounded-full bg-fuchsia-600/40 blur-[90px]"
          style={{ animationDelay: "-5s" }}
        />
        <div
          className="animate-auth-blob absolute -bottom-32 left-1/4 size-[26rem] rounded-full bg-indigo-500/45 blur-[90px]"
          style={{ animationDelay: "-11s" }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.12)_1px,transparent_1px)] mask-[radial-gradient(ellipse_at_center,black_20%,transparent_70%)] bg-size-[26px_26px]" />
      </div>

      <div className="relative z-10 flex items-center justify-center gap-2.5 px-10 pt-8 xl:px-14">
        <LogoMark className="bg-white/10 ring-1 ring-white/20" />
        <span className="text-lg font-semibold tracking-tight">MessHisab</span>
      </div>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-8 px-10 py-8 text-center xl:px-14">
        <Emblem />
        <div>
          <motion.span
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-violet-100 ring-1 ring-white/15 backdrop-blur"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            {t("auth.heroBadge")}
          </motion.span>

          <h1 className="mx-auto mt-4 max-w-lg text-3xl leading-tight font-bold tracking-tight xl:text-4xl">
            {words.map((w, i) => (
              <motion.span
                key={`${w}-${i}`}
                initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.55, delay: 0.1 + i * 0.07, ease: EASE }}
                className="mr-[0.28em] inline-block"
              >
                {w}
              </motion.span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 + words.length * 0.07 }}
            className="animate-auth-gradient-text mt-2 bg-linear-to-r from-fuchsia-300 via-sky-300 to-fuchsia-300 bg-size-[200%_100%] bg-clip-text text-lg font-semibold text-transparent"
          >
            {t("auth.heroLine")}
          </motion.p>
        </div>


        <motion.ul
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.1, delayChildren: 1 } } }}
          className="flex max-w-lg flex-wrap justify-center gap-2"
        >
          {FEATURES.map(({ key, icon: Icon }) => (
            <motion.li
              key={key}
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
              className="flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-xs text-white/85 ring-1 ring-white/10"
            >
              <Icon className="size-3.5 text-violet-200" />
              {t(key)}
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </aside>
  )
}

const BUBBLES = [
  { icon: UtensilsCrossed, top: "6%", left: "10%", tone: "from-fuchsia-400 to-violet-500", delay: 0 },
  { icon: ShoppingBasket, top: "14%", left: "80%", tone: "from-sky-400 to-indigo-500", delay: 0.8 },
  { icon: Calculator, top: "74%", left: "86%", tone: "from-amber-300 to-pink-500", delay: 1.6 },
  { icon: Wallet, top: "80%", left: "4%", tone: "from-emerald-300 to-teal-500", delay: 2.4 },
] as const

/** Pure decoration: glowing core with spinning rings and floating icon bubbles (no data). */
function Emblem() {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, ease: EASE }}
      className="relative size-64 xl:size-72"
    >
      {/* Glow */}
      <div className="animate-auth-pulse absolute inset-[22%] rounded-full bg-linear-to-br from-fuchsia-500 via-violet-500 to-indigo-500 blur-2xl" />

      {/* Rings */}
      <div className="animate-auth-spin absolute inset-0 rounded-full border border-white/15">
        <span className="absolute top-0 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fuchsia-300 shadow-[0_0_12px_4px] shadow-fuchsia-400/60" />
      </div>
      <div className="animate-auth-spin-reverse absolute inset-[12%] rounded-full border border-dashed border-white/20">
        <span className="absolute bottom-0 left-1/2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-sky-300 shadow-[0_0_10px_3px] shadow-sky-400/60" />
      </div>
      <div className="animate-auth-spin-fast absolute inset-[26%] rounded-full border-2 border-transparent border-t-white/60 border-r-white/20" />

      {/* Core */}
      <div className="absolute inset-[34%] flex items-center justify-center rounded-full bg-white/10 ring-1 ring-white/25 backdrop-blur-md">
        <motion.div
          animate={{ rotate: [0, 8, -8, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        >
          <LogoMark className="size-14 bg-white/15 ring-1 ring-white/30" />
        </motion.div>
      </div>

      {/* Floating bubbles */}
      {BUBBLES.map(({ icon: Icon, top, left, tone, delay }, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1, y: [0, -10, 0] }}
          transition={{
            opacity: { delay: 0.6 + i * 0.15, duration: 0.4 },
            scale: { delay: 0.6 + i * 0.15, type: "spring", stiffness: 260, damping: 14 },
            y: { delay: 1 + delay, duration: 4, repeat: Infinity, ease: "easeInOut" },
          }}
          className={cn(
            "absolute flex size-11 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-lg shadow-black/30 ring-1 ring-white/30",
            tone
          )}
          style={{ top, left }}
        >
          <Icon className="size-5" />
        </motion.span>
      ))}

      {/* Sparkles */}
      {[
        { top: "2%", left: "52%", d: 0 },
        { top: "48%", left: "-4%", d: 1.2 },
        { top: "92%", left: "56%", d: 2.1 },
        { top: "40%", left: "100%", d: 0.6 },
      ].map((s, i) => (
        <motion.span
          key={`s${i}`}
          className="absolute text-white"
          style={{ top: s.top, left: s.left }}
          animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.4], rotate: [0, 90, 180] }}
          transition={{ duration: 2.6, delay: s.d, repeat: Infinity, ease: "easeInOut" }}
        >
          <Sparkles className="size-3.5" />
        </motion.span>
      ))}
    </motion.div>
  )
}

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
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="w-full max-w-[27rem]"
    >
      {/* 1px animated gradient border */}
      <div className="relative rounded-[1.4rem] p-px shadow-2xl shadow-violet-500/10">
        <div
          aria-hidden
          className="absolute inset-0 rounded-[1.4rem] bg-border"
        />
        <div
          aria-hidden
          className="auth-glow-border absolute inset-0 rounded-[1.4rem] opacity-90"
        />
        <div className="relative rounded-[calc(1.4rem-1px)] bg-card/95 p-6 backdrop-blur-xl sm:p-8">
          <div className="mb-6">
            <div className="relative mb-5 inline-flex">
              {(
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-xl bg-primary/40"
                  animate={{ scale: [1, 1.6], opacity: [0.5, 0] }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              )}
              <LogoMark className="relative size-11" />
              <motion.span
                aria-hidden
                initial={{ scale: 0, rotate: -45 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  delay: 0.5,
                  type: "spring",
                  stiffness: 260,
                  damping: 14,
                }}
                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow"
              >
                <Sparkles className="size-3" />
              </motion.span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          {children}
          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            {t("auth.secureNote")}
          </p>
        </div>
      </div>
      {footer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-5 text-center text-sm text-muted-foreground"
        >
          {footer}
        </motion.div>
      )}
    </motion.div>
  );
}

/** Fade-up wrapper for form rows, staggered by index. */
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
      transition={{ duration: 0.45, delay: 0.2 + index * 0.07, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
