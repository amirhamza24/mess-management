"use client"

import type { LucideIcon } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { AnimatedNumber } from "./animated-number"

type Tone = "default" | "primary" | "success" | "warning" | "danger"

const TONES: Record<Tone, string> = {
  default: "bg-muted text-muted-foreground",
  primary: "bg-accent text-accent-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-destructive",
}

/**
 * Colourful card variant (dashboard): soft light gradient, decorative circles and a
 * round gradient icon. Class strings are literal so Tailwind can see them.
 */
export const STAT_COLORS = {
  violet: { card: "from-violet-50 dark:from-violet-500/10", blob: "bg-violet-200/50 dark:bg-violet-500/15", ring: "border-violet-200/70 dark:border-violet-400/20", icon: "from-violet-500 to-purple-600 shadow-violet-500/30" },
  indigo: { card: "from-indigo-50 dark:from-indigo-500/10", blob: "bg-indigo-200/50 dark:bg-indigo-500/15", ring: "border-indigo-200/70 dark:border-indigo-400/20", icon: "from-indigo-500 to-blue-600 shadow-indigo-500/30" },
  sky: { card: "from-sky-50 dark:from-sky-500/10", blob: "bg-sky-200/50 dark:bg-sky-500/15", ring: "border-sky-200/70 dark:border-sky-400/20", icon: "from-sky-400 to-cyan-600 shadow-sky-500/30" },
  teal: { card: "from-teal-50 dark:from-teal-500/10", blob: "bg-teal-200/50 dark:bg-teal-500/15", ring: "border-teal-200/70 dark:border-teal-400/20", icon: "from-teal-400 to-teal-600 shadow-teal-500/30" },
  emerald: { card: "from-emerald-50 dark:from-emerald-500/10", blob: "bg-emerald-200/50 dark:bg-emerald-500/15", ring: "border-emerald-200/70 dark:border-emerald-400/20", icon: "from-emerald-400 to-green-600 shadow-emerald-500/30" },
  amber: { card: "from-amber-50 dark:from-amber-500/10", blob: "bg-amber-200/50 dark:bg-amber-500/15", ring: "border-amber-200/70 dark:border-amber-400/20", icon: "from-amber-400 to-orange-500 shadow-amber-500/30" },
  orange: { card: "from-orange-50 dark:from-orange-500/10", blob: "bg-orange-200/50 dark:bg-orange-500/15", ring: "border-orange-200/70 dark:border-orange-400/20", icon: "from-orange-400 to-red-500 shadow-orange-500/30" },
  rose: { card: "from-rose-50 dark:from-rose-500/10", blob: "bg-rose-200/50 dark:bg-rose-500/15", ring: "border-rose-200/70 dark:border-rose-400/20", icon: "from-rose-400 to-pink-600 shadow-rose-500/30" },
  fuchsia: { card: "from-fuchsia-50 dark:from-fuchsia-500/10", blob: "bg-fuchsia-200/50 dark:bg-fuchsia-500/15", ring: "border-fuchsia-200/70 dark:border-fuchsia-400/20", icon: "from-fuchsia-500 to-purple-600 shadow-fuchsia-500/30" },
} as const

export type StatColor = keyof typeof STAT_COLORS

export function StatCard({
  icon: Icon,
  label,
  value,
  format,
  hint,
  tone = "default",
  color,
  className,
}: {
  icon: LucideIcon
  label: string
  value: number
  format: (n: number) => string
  hint?: React.ReactNode
  tone?: Tone
  /** Colourful variant; without it the plain card is used. */
  color?: StatColor
  className?: string
}) {
  if (color) {
    const c = STAT_COLORS[color]
    return (
      <Card
        className={cn(
          "group relative gap-3 overflow-hidden bg-linear-to-br to-card to-70% p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md",
          c.card,
          className
        )}
      >
        {/* Decorative circles */}
        <span aria-hidden className={cn("pointer-events-none absolute -top-10 -right-10 size-32 rounded-full transition-transform duration-500 group-hover:scale-110", c.blob)} />
        <span aria-hidden className={cn("pointer-events-none absolute -top-4 -right-4 size-20 rounded-full border", c.ring)} />
        <span aria-hidden className={cn("pointer-events-none absolute -bottom-8 -left-6 size-20 rounded-full opacity-60", c.blob)} />

        <div className="relative flex items-start justify-between gap-3">
          <p className="text-[0.8rem] font-medium text-muted-foreground">{label}</p>
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-white shadow-lg ring-4 ring-white/70 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-6 dark:ring-white/10",
              c.icon
            )}
          >
            <Icon className="size-[1.1rem]" />
          </span>
        </div>
        <div className="relative">
          <p className="tabular truncate text-2xl font-semibold tracking-tight">
            <AnimatedNumber value={value} format={format} />
          </p>
          {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
        </div>
      </Card>
    )
  }
  return (
    <Card className={cn("gap-3 p-4 shadow-xs transition-shadow hover:shadow-sm", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.8rem] font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", TONES[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <div>
        <p className="tabular truncate text-2xl font-semibold tracking-tight">
          <AnimatedNumber value={value} format={format} />
        </p>
        {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
    </Card>
  )
}

export function StatCardSkeleton() {
  return (
    <Card className="gap-3 p-4 shadow-xs">
      <div className="flex items-start justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="size-8 rounded-lg" />
      </div>
      <Skeleton className="h-7 w-28" />
    </Card>
  )
}

export function StatGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  )
}

/** Card background for the colourful style: soft gradient from the top-left. */
export const colorCardClass = (color: StatColor, stop = "to-45%") =>
  cn("group relative overflow-hidden bg-linear-to-br to-card", stop, STAT_COLORS[color].card)

/** Decorative corner circles for a colourful card (place first inside a `relative overflow-hidden` card). */
export function ColorDecor({ color }: { color: StatColor }) {
  const c = STAT_COLORS[color]
  return (
    <>
      <span aria-hidden className={cn("pointer-events-none absolute -top-16 -right-16 size-44 rounded-full transition-transform duration-500 group-hover:scale-110", c.blob)} />
      <span aria-hidden className={cn("pointer-events-none absolute -top-6 -right-6 size-28 rounded-full border", c.ring)} />
    </>
  )
}

/** Round gradient icon badge. */
export function ColorIcon({ color, icon: Icon, className }: { color: StatColor; icon: LucideIcon; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-white shadow-lg ring-4 ring-white/70 dark:ring-white/10",
        STAT_COLORS[color].icon,
        className
      )}
    >
      <Icon className="size-[1.1rem]" />
    </span>
  )
}
